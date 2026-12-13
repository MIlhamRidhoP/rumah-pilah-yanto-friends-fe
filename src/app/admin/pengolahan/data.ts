import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { useApi } from '@/hooks/use-api';
import type { LaporanOlahan } from '../laporan/data';

/** Satu baris GET /admin/processing/records (admin-a5.service.ts processingRows). */
export interface CatatanOlahan {
  id: string;
  komunitasId: string;
  komunitasName: string;
  typeId: string;
  typeName: string;
  unit: string;
  quantityKg: number;
  usedKg: number;
  /** quantityKg dikurangi kg yang sudah dipakai produk Pasar. */
  sisaKg: number;
  jumlahProduk: number;
  recordedOn: string;
  note: string | null;
  correctedAt: string | null;
  createdAt: string;
  dicatatOleh: { membershipId: string; name: string; memberCode: string | null };
}

export interface HalamanOlahan {
  items: CatatanOlahan[];
  total: number;
  page: number;
  pageSize: number;
  ringkasan: { totalKg: number };
}

export interface JenisOlahan {
  id: string;
  name: string;
  unit: string;
  active: boolean;
}

export const kg2 = (n: number) => `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(n)} kg`;

/** GET /komunitas/:id/processing-types: jenis olahan milik satu komunitas (untuk koreksi jenis). */
export function useJenisOlahan(komunitasId: string | undefined) {
  const api = useApi();
  const { status } = useSession();
  return useQuery({
    queryKey: ['admin-pengolahan-jenis', komunitasId],
    queryFn: () => api<JenisOlahan[]>(`/komunitas/${komunitasId}/processing-types`),
    enabled: status === 'authenticated' && !!komunitasId
  });
}

/** GET /reports/processing: total, perJenis, perKomunitas, perPeriode (periode kosong = semua data, BE memakai bulan bawaan laporan). */
export function useLaporanOlahan(dateFrom: string, dateTo: string, komunitasId?: string) {
  const api = useApi();
  const { status } = useSession();
  return useQuery({
    queryKey: ['admin-pengolahan-laporan', dateFrom, dateTo, komunitasId ?? null],
    queryFn: () => api<LaporanOlahan>('/reports/processing', { query: { dateFrom: dateFrom || undefined, dateTo: dateTo || undefined, komunitasId } }),
    enabled: status === 'authenticated'
  });
}
