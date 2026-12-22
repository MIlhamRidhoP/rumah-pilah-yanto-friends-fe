'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateSaleInput, SaleChannel, SaleEntry, SalePage, SaleStatus, SaleStock } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';

/*
 * Penjualan (Pengurus 1.0 section 21, keputusan pemilik 12 Des 2026). BE: /komunitas/:komunitasId/sales.
 * Catat dan batal hanya Pengurus; Petugas boleh lihat stok, daftar, dan detail. Semua kunci query diawali ['penjualan', komunitasId]
 * sehingga satu invalidasi menyegarkan stok, daftar, dan detail.
 */

export interface FilterPenjualan {
  status?: SaleStatus;
  channel?: SaleChannel;
  page?: number;
  pageSize?: number;
}

/** Stok per jenis (GET sales/stock): kg setoran VERIFIED dikurangi kg penjualan ACTIVE. */
export function useStokPenjualan(aktif = true) {
  const api = useApi();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useQuery({
    queryKey: ['penjualan', komunitasId, 'stok'],
    queryFn: () => api<SaleStock>(`/komunitas/${komunitasId}/sales/stock`),
    enabled: !!komunitasId && aktif
  });
}

/** Saran nama pembeli (GET sales/buyers?channel=): nama dari penjualan sebelumnya pada jalur itu. */
export function useSaranPembeli(channel: SaleChannel | null) {
  const api = useApi();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useQuery({
    queryKey: ['penjualan', komunitasId, 'pembeli', channel],
    queryFn: () => api<string[]>(`/komunitas/${komunitasId}/sales/buyers`, { query: { channel: channel ?? undefined } }),
    enabled: !!komunitasId && !!channel
  });
}

/** Daftar penjualan (GET sales) dengan ringkasan bulan berjalan. */
export function useDaftarPenjualan(filter: FilterPenjualan = {}, aktif = true) {
  const api = useApi();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const { status, channel, page = 1, pageSize = 20 } = filter;
  return useQuery({
    queryKey: ['penjualan', komunitasId, 'daftar', status ?? null, channel ?? null, page, pageSize],
    queryFn: () => api<SalePage>(`/komunitas/${komunitasId}/sales`, { query: { status, channel, page, pageSize } }),
    enabled: !!komunitasId && aktif
  });
}

/** Detail satu penjualan (GET sales/:saleId). */
export function useDetailPenjualan(saleId: string | undefined) {
  const api = useApi();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useQuery({
    queryKey: ['penjualan', komunitasId, 'detail', saleId],
    queryFn: () => api<SaleEntry>(`/komunitas/${komunitasId}/sales/${saleId}`),
    enabled: !!komunitasId && !!saleId
  });
}

/** Catat penjualan (POST sales). Pesan galat BE (mis. "Berat melebihi stok. ...", 423 komunitas ditangguhkan) diteruskan apa adanya lewat ApiError. */
export function useCatatPenjualan() {
  const api = useApi();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useMutation({
    mutationFn: (masukan: CreateSaleInput) => api<SaleEntry>(`/komunitas/${komunitasId}/sales`, { method: 'POST', body: masukan, timeoutMs: 20_000 }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['penjualan', komunitasId] });
    }
  });
}

/** Batalkan penjualan (POST sales/:saleId/cancel), alasan 5 sampai 300 karakter. Stok kembali otomatis di BE. */
export function useBatalPenjualan(saleId: string | undefined) {
  const api = useApi();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useMutation({
    mutationFn: (reason: string) => api<SaleEntry>(`/komunitas/${komunitasId}/sales/${saleId}/cancel`, { method: 'POST', body: { reason } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['penjualan', komunitasId] });
    }
  });
}
