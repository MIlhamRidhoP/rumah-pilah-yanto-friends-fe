'use client';

import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { WAITING_POLL_MS } from '@/lib/query-keys';
import type {
  MarketManageOrderItem,
  MarketMyProduct,
  MarketOrderDetail,
  MarketOrderListItem,
  MarketOrderStatus,
  MarketOrdersMonthSummary,
  MarketOwnerOrderItem,
  MarketProductCategory,
  MarketProductManage,
  MarketProductStatus,
  MarketProductSummary,
  MarketSummary,
  PaginatedData
} from '@green-community/types';
import { bandingTeks } from '@/lib/banding-teks';

const KEYS = ['market-products', 'market-product', 'market-orders-mine', 'market-order', 'market-summary', 'market-my-products', 'market-manage-products', 'market-manage-orders', 'market-owner-orders'];

/** Kunci cache yang diperbarui setiap kali stok, produk, atau pesanan berubah. */
function useInvalidateMarket() {
  const queryClient = useQueryClient();
  return () => {
    for (const key of KEYS) void queryClient.invalidateQueries({ queryKey: [key] });
  };
}

/** Produk aktif komunitas untuk anggota. Tidak memanggil API sebelum sesi dan komunitas siap. */
export function useMarketProducts(komunitasId: string | undefined, params: { q?: string; category?: MarketProductCategory; fromProcessing?: boolean; pageSize?: number } = {}) {
  const api = useApi();
  const { data: session } = useSession();
  // T7: anggota nonaktif ditolak BE (403) untuk Pasar; jangan memanggil.
  const { bacaSaja } = useActiveMembership();
  const query = { q: params.q || undefined, category: params.category, fromProcessing: params.fromProcessing ? true : undefined, pageSize: params.pageSize ?? 50 };
  return useQuery({
    queryKey: ['market-products', komunitasId, query],
    queryFn: () => api<PaginatedData<MarketProductSummary>>(`/market/komunitas/${komunitasId}/products`, { query }),
    enabled: !!session && !!komunitasId && !bacaSaja,
    retry: 1,
    placeholderData: (previous) => previous
  });
}

/**
 * Periksa produk keranjang berdasarkan ID (harga dan stok terkini). ID yang tidak ikut dikembalikan = tidak tersedia lagi.
 * Tidak bergantung pada halaman daftar, jadi tetap benar untuk komunitas dengan banyak produk.
 */
export function useMarketLookup(komunitasId: string | undefined, ids: string[]) {
  const api = useApi();
  const { data: session } = useSession();
  const sorted = [...ids].sort(bandingTeks);
  return useQuery({
    queryKey: ['market-products', 'lookup', komunitasId, sorted],
    queryFn: () => api<{ items: MarketProductSummary[] }>(`/market/komunitas/${komunitasId}/products/lookup`, { query: { ids: sorted.join(',') } }),
    enabled: !!session && !!komunitasId && sorted.length > 0,
    retry: 1
  });
}

export function useMarketProduct(id: string | undefined) {
  const api = useApi();
  const { data: session } = useSession();
  const { bacaSaja } = useActiveMembership();
  return useQuery({
    queryKey: ['market-product', id],
    queryFn: () => api<MarketProductSummary>(`/market/products/${id}`),
    enabled: !!session && !!id && !bacaSaja,
    retry: 1
  });
}

export function useMarketSummary() {
  const api = useApi();
  const { data: session } = useSession();
  return useQuery({
    queryKey: ['market-summary'],
    queryFn: () => api<MarketSummary>('/market/me/summary'),
    enabled: !!session,
    retry: 1,
    staleTime: 30_000
  });
}

export function useMyOrders(params: { active?: boolean; pageSize?: number } = {}) {
  const api = useApi();
  const { data: session } = useSession();
  const query = { active: params.active || undefined, pageSize: params.pageSize ?? 30 };
  return useQuery({
    queryKey: ['market-orders-mine', query],
    queryFn: () => api<PaginatedData<MarketOrderListItem>>('/market/orders/mine', { query }),
    enabled: !!session,
    retry: 1
  });
}

export function useMarketOrder(id: string | undefined, asRole?: 'BUYER' | 'PENGURUS') {
  const api = useApi();
  const { data: session } = useSession();
  return useQuery({
    queryKey: ['market-order', id, asRole ?? 'auto'],
    queryFn: () =>
      api<MarketOrderDetail & { isOwnOrder?: boolean }>(`/market/orders/${id}`, {
        query: asRole ? { asRole } : undefined
      }),
    enabled: !!session && !!id,
    // UI02: pembeli menunggu Pengurus mengonfirmasi/menyelesaikan pesanan.
    refetchInterval: WAITING_POLL_MS,
    retry: 1
  });
}

export function useMyProducts() {
  const api = useApi();
  const { data: session } = useSession();
  return useQuery({
    queryKey: ['market-my-products'],
    queryFn: () => api<MarketMyProduct[]>('/market/me/products'),
    enabled: !!session,
    retry: 1
  });
}

export interface CreateOrderInput {
  komunitasId: string;
  items: { productId: string; qty: number }[];
  note?: string;
  idempotencyKey: string;
  expectedTotal?: number;
}

export function useCreateOrder() {
  const api = useApi();
  const invalidate = useInvalidateMarket();
  return useMutation({
    mutationFn: ({ komunitasId, ...body }: CreateOrderInput) => api<MarketOrderDetail>(`/market/komunitas/${komunitasId}/orders`, { method: 'POST', body }),
    onSuccess: invalidate
  });
}

export function useChangeOrderStatus() {
  const api = useApi();
  const invalidate = useInvalidateMarket();
  return useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: Exclude<MarketOrderStatus, 'PENDING'>; reason?: string }) =>
      api<MarketOrderDetail>(`/market/orders/${id}/status`, { method: 'PATCH', body: { status, reason: reason || undefined } }),
    onSuccess: invalidate
  });
}

// ----- Pengurus -----

export interface CreateDirectOrderInput {
  buyerMembershipId: string;
  items: { productId: string; qty: number }[];
  note?: string;
  idempotencyKey: string;
  expectedTotal?: number;
}

/** PDF Ilham 4.1 (F2): Pengurus mencatat pesanan langsung atas nama anggota aktif komunitas ini. */
export function useCreateDirectOrder(komunitasId: string | undefined) {
  const api = useApi();
  const invalidate = useInvalidateMarket();
  return useMutation({
    mutationFn: (body: CreateDirectOrderInput) =>
      api<MarketOrderDetail>(`/market/komunitas/${komunitasId}/manage/orders`, { method: 'POST', body }),
    onSuccess: invalidate
  });
}

export function useManageOrders(komunitasId: string | undefined, status?: MarketOrderStatus) {
  const api = useApi();
  const { data: session } = useSession();
  return useQuery({
    queryKey: ['market-manage-orders', komunitasId, status],
    queryFn: () => api<PaginatedData<MarketManageOrderItem>>(`/market/komunitas/${komunitasId}/manage/orders`, { query: { status, pageSize: 100 } }),
    enabled: !!session && !!komunitasId,
    // UI02: Pengurus menunggu pesanan baru atau pembatalan dari pembeli.
    refetchInterval: WAITING_POLL_MS,
    retry: 1
  });
}

/** GET manage/orders/summary?month=YYYY-MM (bulan WIB): pendapatan, pesanan selesai, dan pesanan baru dihitung server. Kunci di bawah 'market-manage-orders' agar ikut diperbarui. */
export function useManageOrdersSummary(komunitasId: string | undefined, month: string) {
  const api = useApi();
  const { data: session } = useSession();
  return useQuery({
    queryKey: ['market-manage-orders', 'summary', komunitasId, month],
    queryFn: () => api<MarketOrdersMonthSummary>(`/market/komunitas/${komunitasId}/manage/orders/summary`, { query: { month } }),
    enabled: !!session && !!komunitasId,
    refetchInterval: WAITING_POLL_MS,
    retry: 1
  });
}

/** GET /market/me/owner-orders: pesanan atas produk milik saya (pemilik produk anggota), lintas komunitas. */
export function useOwnerOrders(params: { status?: MarketOrderStatus; pageSize?: number } = {}, enabled = true) {
  const api = useApi();
  const { data: session } = useSession();
  const query = { status: params.status, pageSize: params.pageSize ?? 100 };
  return useQuery({
    queryKey: ['market-owner-orders', query],
    queryFn: () => api<PaginatedData<MarketOwnerOrderItem>>('/market/me/owner-orders', { query }),
    enabled: !!session && enabled,
    refetchInterval: WAITING_POLL_MS,
    retry: 1
  });
}

export function useManageProducts(komunitasId: string | undefined, status?: MarketProductStatus) {
  const api = useApi();
  const { data: session } = useSession();
  return useQuery({
    queryKey: ['market-manage-products', komunitasId, status],
    queryFn: () => api<PaginatedData<MarketProductManage>>(`/market/komunitas/${komunitasId}/manage/products`, { query: { status, pageSize: 100 } }),
    enabled: !!session && !!komunitasId,
    retry: 1
  });
}

/** Satu produk untuk form edit Pengurus (data segar dari server, bukan dari cache daftar). */
export function useManageProduct(komunitasId: string | undefined, id: string | undefined) {
  const api = useApi();
  const { data: session } = useSession();
  return useQuery({
    queryKey: ['market-manage-products', 'one', komunitasId, id],
    queryFn: () => api<MarketProductManage>(`/market/komunitas/${komunitasId}/manage/products/${id}`),
    enabled: !!session && !!komunitasId && !!id,
    retry: 1,
    gcTime: 0
  });
}

export interface ProductInput {
  name: string;
  description?: string;
  category: MarketProductCategory;
  fromProcessing?: boolean;
  unit: string;
  price: number;
  stock?: number;
  photoUrl?: string;
  status?: 'DRAFT' | 'ACTIVE' | 'INACTIVE';
  ownerType?: 'KOMUNITAS' | 'ANGGOTA';
  ownerMembershipId?: string;
}

export function useSaveProduct(komunitasId: string | undefined) {
  const api = useApi();
  const invalidate = useInvalidateMarket();
  return useMutation({
    mutationFn: ({ id, ...body }: ProductInput & { id?: string }) =>
      id
        ? api<MarketProductManage>(`/market/komunitas/${komunitasId}/manage/products/${id}`, { method: 'PATCH', body })
        : api<MarketProductManage>(`/market/komunitas/${komunitasId}/manage/products`, { method: 'POST', body }),
    onSuccess: invalidate
  });
}

export function useAdjustStock(komunitasId: string | undefined) {
  const api = useApi();
  const invalidate = useInvalidateMarket();
  return useMutation({
    mutationFn: ({ id, delta }: { id: string; delta: number }) => api<{ id: string; stock: number }>(`/market/komunitas/${komunitasId}/manage/products/${id}/stock`, { method: 'POST', body: { delta } }),
    onSuccess: invalidate
  });
}
