import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { useApi } from '@/hooks/use-api';
import type { VarianLencana } from '@/components/admin-1';
import type { LaporanPenjualan } from '../laporan/data';

export type JalurJual = 'BANK_SAMPAH_INDUK' | 'PENGEPUL';
export type StatusJual = 'ACTIVE' | 'CANCELLED';

export const LABEL_JALUR: Record<JalurJual, string> = { BANK_SAMPAH_INDUK: 'Bank sampah induk', PENGEPUL: 'Pengepul' };
export const LABEL_STATUS_JUAL: Record<StatusJual, string> = { ACTIVE: 'Aktif', CANCELLED: 'Dibatalkan' };
export const VARIAN_STATUS_JUAL: Record<StatusJual, VarianLencana> = { ACTIVE: 'sukses', CANCELLED: 'nonaktif' };

/** Satu baris GET /admin/sales (admin-a5.service.ts listSales). */
export interface PenjualanAdmin {
  id: string;
  komunitasId: string;
  komunitasName: string;
  channel: JalurJual;
  buyerName: string;
  soldAt: string;
  note: string | null;
  totalValue: number;
  totalKg: number;
  jumlahBaris: number;
  status: StatusJual;
  cancelReason: string | null;
  cancelledAt: string | null;
  createdAt: string;
  dicatatOleh: string | null;
}

export interface HalamanPenjualan {
  items: PenjualanAdmin[];
  total: number;
  page: number;
  pageSize: number;
  /** Penjualan AKTIF di bawah filter yang sama (status diabaikan). */
  ringkasan: { penjualan: number; totalValue: number; totalKg: number };
}

/** GET /komunitas/:id/sales/:saleId. */
export interface DetailPenjualan {
  id: string;
  komunitasId: string;
  channel: JalurJual;
  buyerName: string;
  soldAt: string;
  note: string | null;
  status: StatusJual;
  totalKg: number;
  totalValue: number;
  createdAt: string;
  createdBy: { id: string; name: string; role: string | null };
  cancelReason: string | null;
  cancelledAt: string | null;
  cancelledBy: { id: string; name: string; role: string | null } | null;
  lines: { id: string; itemId: string; sku: string; name: string; quantityKg: number; pricePerKg: number; value: number }[];
}

export function useDetailPenjualan(komunitasId: string | undefined, id: string | undefined) {
  const api = useApi();
  const { status } = useSession();
  return useQuery({
    queryKey: ['admin-penjualan-detail', komunitasId, id],
    queryFn: () => api<DetailPenjualan>(`/komunitas/${komunitasId}/sales/${id}`),
    enabled: status === 'authenticated' && !!komunitasId && !!id
  });
}

export function useLaporanPenjualan(dateFrom: string, dateTo: string, komunitasId?: string) {
  const api = useApi();
  const { status } = useSession();
  return useQuery({
    queryKey: ['admin-penjualan-laporan', dateFrom, dateTo, komunitasId ?? null],
    queryFn: () => api<LaporanPenjualan>('/reports/sales', { query: { dateFrom: dateFrom || undefined, dateTo: dateTo || undefined, komunitasId } }),
    enabled: status === 'authenticated'
  });
}
