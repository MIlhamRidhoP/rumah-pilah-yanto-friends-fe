'use client';

import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { VerificationStatus, type KomunitasDetail, type KomunitasSummary, type PaginatedData, type WasteTransactionSummary } from '@green-community/types';
import type { VarianLencana } from '@/components/admin-1';

/** Baris GET /komunitas: BE mengembalikan seluruh kolom komunitas, tipe bersama hanya memuat sebagian. */
export type BarisKomunitas = KomunitasSummary & {
  contactName?: string | null;
  rewardDisplay?: string | null;
  address?: string | null;
  /** Admin A2: agregat periode (bawaan Bulan ini WIB) dan penanda perhatian dari GET /komunitas. */
  weightKg?: number;
  depositCount?: number;
  pendingCount?: number;
  pendingOlderThan48h?: number;
  noActiveStaff?: boolean;
  attention?: boolean;
};

export type HalamanKomunitas = PaginatedData<BarisKomunitas> & { period?: { dateFrom: string; dateTo: string } };

/** Baris GET /komunitas/deleted. */
export interface BarisTerhapus {
  id: string;
  name: string;
  slug: string;
  kecamatan: string;
  kelurahan: string;
  verificationStatus: VerificationStatus;
  createdAt: string;
  deletedAt: string;
  memberCount: number;
  removedAt: string;
  removedReason: string | null;
  removedById: string | null;
  removedByName: string | null;
}

/** Masa pemulihan komunitas terhapus (A2-D3): 30 hari, hanya Super Admin. */
export const MASA_PULIH_HARI = 30;
export const sisaHariPulih = (dihapus: string, sekarang = Date.now()) =>
  Math.max(0, Math.ceil((new Date(dihapus).getTime() + MASA_PULIH_HARI * 86_400_000 - sekarang) / 86_400_000));

export const OPSI_STATUS_KOMUNITAS = [
  { value: 'ALL', label: 'Semua' },
  { value: 'PENDING', label: 'Menunggu' },
  { value: 'REVIEW', label: 'Ditinjau' },
  { value: 'APPROVED', label: 'Aktif' },
  { value: 'REJECTED', label: 'Ditolak' },
  { value: 'SUSPENDED', label: 'Ditangguhkan' }
];
export const OPSI_MODE_IMBALAN = [
  { value: 'ALL', label: 'Semua' },
  { value: 'POINTS', label: 'Poin' },
  { value: 'RUPIAH', label: 'Rupiah' },
  { value: 'BOTH', label: 'Poin dan Rupiah' }
];
export const OPSI_KONDISI_KOMUNITAS = [
  { value: 'ALL', label: 'Semua' },
  { value: 'true', label: 'Perlu perhatian' },
  { value: 'false', label: 'Normal' }
];

export interface AnggotaBaris {
  id: string;
  role: 'PENGURUS' | 'PETUGAS' | 'ANGGOTA';
  memberCode: string | null;
  status: string;
  user: { id: string; name: string; email: string };
}

export interface RiwayatFasilitas {
  id: string;
  facility: string;
  action: 'ACTIVATED' | 'DEACTIVATED';
  changedAt: string;
  changedBy: { id: string; name: string } | null;
}

export const pesanGalat = (err: unknown, cadangan: string) => (err instanceof ApiError && err.message ? err.message : cadangan);

export const MAKS_ALASAN = 300;
/** Admin A2: alasan wajib 5..300 untuk aksi yang mengubah data komunitas/akun. */
export const MIN_ALASAN = 5;

/** GET /komunitas/:id/delete-check (Admin A2). */
export interface CekHapus {
  bisaDihapus: boolean;
  syarat: { kode: string; label: string; nilai: number | boolean; total?: number; ok: boolean }[];
}

export const sedangMenunggu = (k: Pick<KomunitasSummary, 'verificationStatus'>) =>
  k.verificationStatus === VerificationStatus.PENDING || k.verificationStatus === VerificationStatus.REVIEW;

export function umurHari(createdAt: string, now: Date = new Date()): number {
  const mulai = new Date(createdAt);
  const a = new Date(mulai.getFullYear(), mulai.getMonth(), mulai.getDate()).getTime();
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

export const labelUmur = (n: number) => (n === 0 ? 'hari ini' : `${n} hari`);

/** "hari ini" / "3 hari lalu" (audit N12b: bukan "hari ini lalu"). */
export const labelUmurLalu = (n: number) => (n === 0 ? 'hari ini' : `${n} hari lalu`);

/** Kondisi komunitas dari data nyata: status verifikasi dan penangguhan. */
export function kondisiKomunitas(k: Pick<KomunitasSummary, 'verificationStatus' | 'suspendedAt'>): { label: string; varian: VarianLencana } {
  if (k.suspendedAt) return { label: 'Ditangguhkan', varian: 'bahaya' };
  switch (k.verificationStatus) {
    case VerificationStatus.APPROVED:
      return { label: 'Aktif', varian: 'sukses' };
    case VerificationStatus.REJECTED:
      return { label: 'Ditolak', varian: 'bahaya' };
    case VerificationStatus.REVIEW:
      return { label: 'Ditinjau', varian: 'peringatan' };
    default:
      return { label: 'Menunggu', varian: 'netral' };
  }
}

/** Nomor disamarkan: empat digit pertama dan empat terakhir. */
export function samarkanNomor(nomor: string | null | undefined): string | null {
  const n = (nomor ?? '').replace(/\s+/g, '');
  if (!n) return null;
  if (n.length <= 8) return `${n.slice(0, 2)}••••`;
  return `${n.slice(0, 4)}-••••-${n.slice(-4)}`;
}

/** GET /komunitas/:id/monthly-summary: berat dan jumlah setoran bulan berjalan (WIB), tanpa yang ditolak. Sejak BE 59ecdf6 (Pengurus tahap 4) hanya yang terverifikasi; yang menunggu verifikasi ada di `pending`. */
export function useBeratBulanIni(komunitasId: string | null | undefined) {
  const api = useApi();
  const { status } = useSession();
  return useQuery({
    queryKey: ['komunitas-monthly-summary', komunitasId],
    queryFn: () => api<{ totalWeightKg: number; transactionCount: number }>(`/komunitas/${komunitasId}/monthly-summary`),
    enabled: status === 'authenticated' && !!komunitasId
  });
}

/** Detail lengkap (admin global mendapat catatan penangguhan), anggota staf, dan berat bulan ini untuk satu komunitas. */
export function useDataKomunitas(komunitasId: string | null | undefined) {
  const api = useApi();
  const { status } = useSession();
  const aktif = status === 'authenticated' && !!komunitasId;
  const detail = useQuery({
    queryKey: ['komunitas-detail', komunitasId],
    queryFn: () => api<KomunitasDetail>(`/komunitas/${komunitasId}`),
    enabled: aktif
  });
  const anggota = useQuery({
    queryKey: ['komunitas-members', komunitasId],
    queryFn: () => api<PaginatedData<AnggotaBaris>>(`/komunitas/${komunitasId}/members`, { query: { pageSize: 50 } }),
    enabled: aktif
  });
  const bulan = useBeratBulanIni(komunitasId);
  const staf = (anggota.data?.items ?? []).filter((m) => m.status === 'ACTIVE');
  return {
    detail,
    anggota,
    bulan,
    pengurus: staf.filter((m) => m.role === 'PENGURUS'),
    petugas: staf.filter((m) => m.role === 'PETUGAS')
  };
}

/** GET /waste-transactions dibatasi satu komunitas, terbaru dulu. */
export function useSetoranTerbaru(komunitasId: string | null | undefined, jumlah = 3) {
  const api = useApi();
  const { status } = useSession();
  return useQuery({
    queryKey: ['komunitas-setoran-terbaru', komunitasId, jumlah],
    queryFn: () =>
      api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', {
        query: { komunitasId: komunitasId ?? undefined, page: 1, pageSize: jumlah, sortBy: 'createdAt', sortOrder: 'desc' }
      }),
    enabled: status === 'authenticated' && !!komunitasId
  });
}

export function useRiwayatFasilitas(komunitasId: string | null | undefined) {
  const api = useApi();
  const { status } = useSession();
  return useQuery({
    queryKey: ['komunitas-facility-history', komunitasId],
    queryFn: () => api<RiwayatFasilitas[]>(`/komunitas/${komunitasId}/facility-history`),
    enabled: status === 'authenticated' && !!komunitasId
  });
}
