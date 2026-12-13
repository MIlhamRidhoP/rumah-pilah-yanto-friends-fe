import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import type { PaginatedData } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import type { VarianLencana } from '@/components/admin-1';

/**
 * Kontrak BE A5 untuk Pasar Admin (admin-a5.controller.ts, admin-a1.service.ts marketSummary). Tipe ditulis di sini karena
 * packages/types tidak boleh diubah di tahap ini dan AdminMarketSummary di sana belum memuat perStatus/perKomunitas.
 */
export type StatusPesanan = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'REJECTED' | 'CANCELLED';
export type StatusProduk = 'DRAFT' | 'ACTIVE' | 'INACTIVE';

export const URUT_STATUS: StatusPesanan[] = ['COMPLETED', 'CONFIRMED', 'PENDING', 'REJECTED', 'CANCELLED'];
export const LABEL_STATUS_PESANAN: Record<StatusPesanan, string> = {
  PENDING: 'Menunggu',
  CONFIRMED: 'Dikonfirmasi',
  COMPLETED: 'Selesai',
  REJECTED: 'Ditolak',
  CANCELLED: 'Dibatalkan'
};
/**
 * Warna irisan donat dan titik legenda (frame 290420-290446). Desain memakai #157049, #7BB661, #E8A317, #B42318, #8A948E; dua di antaranya
 * bukan token Warna 1.0, jadi dipetakan ke token terdekat: dikonfirmasi daun/600, menunggu amber/500, dibatalkan tinta/500.
 */
export const WARNA_STATUS: Record<StatusPesanan, { titik: string; irisan: string }> = {
  COMPLETED: { titik: 'bg-hutan-700', irisan: 'stroke-hutan-700' },
  CONFIRMED: { titik: 'bg-daun-600', irisan: 'stroke-daun-600' },
  PENDING: { titik: 'bg-kuning-500', irisan: 'stroke-kuning-500' },
  REJECTED: { titik: 'bg-bahaya-600', irisan: 'stroke-bahaya-600' },
  CANCELLED: { titik: 'bg-tinta-500', irisan: 'stroke-tinta-500' }
};
export const VARIAN_STATUS_PESANAN: Record<StatusPesanan, VarianLencana> = {
  PENDING: 'peringatan',
  CONFIRMED: 'daun',
  COMPLETED: 'sukses',
  REJECTED: 'bahaya',
  CANCELLED: 'nonaktif'
};
export const LABEL_STATUS_PRODUK: Record<StatusProduk, string> = { DRAFT: 'Draf', ACTIVE: 'Tayang', INACTIVE: 'Nonaktif' };
export const VARIAN_STATUS_PRODUK: Record<StatusProduk, VarianLencana> = { DRAFT: 'netral', ACTIVE: 'sukses', INACTIVE: 'nonaktif' };

export interface RingkasanPasar {
  bulan: string;
  dateFrom: string;
  dateTo: string;
  perStatus: Record<StatusPesanan, { jumlah: number; nilai: number }>;
  perKomunitas: {
    komunitasId: string;
    komunitasName: string;
    menunggu: number;
    diproses: number;
    selesai: number;
    nilaiSelesai: number;
    ditolak: number;
    dibatalkan: number;
  }[];
  produkAktif: number;
  menungguTerlama: { orderId: string; orderNumber: string; komunitasId: string; komunitasName: string; createdAt: string; ageHours: number } | null;
}

export interface PesananAdmin {
  id: string;
  orderNumber: string;
  komunitasId: string;
  komunitasName: string;
  buyerName: string;
  status: StatusPesanan;
  total: number;
  jumlahBaris: number;
  /** Jam sejak dibuat; hanya untuk pesanan terbuka (menunggu/dikonfirmasi), selain itu null. */
  ageHours: number | null;
  pemilikProduk: string[];
  note: string | null;
  statusReason: string | null;
  createdAt: string;
  confirmedAt: string | null;
  completedAt: string | null;
  rejectedAt: string | null;
  cancelledAt: string | null;
}

export interface ProdukAdmin {
  id: string;
  name: string;
  komunitasId: string;
  komunitasName: string;
  category: string;
  unit: string;
  price: number;
  stock: number;
  status: StatusProduk;
  fromProcessing: boolean;
  ownerType: 'KOMUNITAS' | 'ANGGOTA';
  ownerName: string | null;
  photoUrl: string | null;
  updatedAt: string;
}

export type HalamanAdmin<T> = PaginatedData<T>;

/** Lama pesanan terbuka: "2 hari", "5 jam", "Hari ini" (<24 jam). Batas "terlambat" = lebih dari 2 hari (KPI "Menunggu > 2 hari"). */
export const BATAS_TERLAMBAT_JAM = 48;
export function labelUmurJam(jam: number | null): string {
  if (jam === null) return '—';
  if (jam < 24) return 'Hari ini';
  return `${Math.floor(jam / 24)} hari`;
}
export const terlambat = (jam: number | null) => jam !== null && jam > BATAS_TERLAMBAT_JAM;

export function useRingkasanPasar(dateFrom: string, dateTo: string) {
  const api = useApi();
  const { status } = useSession();
  return useQuery({
    queryKey: ['admin-pasar-ringkasan', dateFrom, dateTo],
    queryFn: () => api<RingkasanPasar>('/admin/market/summary', { query: { dateFrom: dateFrom || undefined, dateTo: dateTo || undefined } }),
    enabled: status === 'authenticated'
  });
}
