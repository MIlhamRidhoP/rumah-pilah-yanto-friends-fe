import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { usePeriode } from '@/components/admin-shell-1/pemilih-periode';

/** Pesan galat dari server bila ada, jika tidak teks cadangan. */
export const pesanGalat = (err: unknown, cadangan: string) => (err instanceof ApiError && err.message ? err.message : cadangan);

export interface MetrikKpi {
  value: number;
  deltaPercent: number;
  trend: number[];
}

/** GET /dashboard/kpis (BE: src/dashboard). Dibatasi wilayah Admin Wilayah di BE. */
export interface Kpi {
  totalKomunitas: MetrikKpi;
  totalKomunitasPendingVerification: number;
  totalAnggota: MetrikKpi;
  totalPetugas: number;
  totalWasteWeightKgThisMonth: MetrikKpi;
  totalTransactionsThisMonth: number;
  totalPointsAwardedThisMonth: MetrikKpi;
}

/** GET /reports/summary. */
export interface Ringkasan {
  dateFrom: string;
  dateTo: string;
  totalWeightKg: number;
  totalTransactions: number;
  totalCashPending: number;
  totalAnggota: number;
}

/** GET /reports/trend?granularity=day|week. */
export interface TitikTren {
  period: string;
  totalWeightKg: number;
  memberCount: number;
  pointsAwarded: number;
}

export interface PerJenis {
  wasteType: string;
  totalWeightKg: number;
  percentage: number;
}

export interface Aktivitas {
  id: string;
  komunitasName: string;
  wasteType: string;
  totalWeightKg: number;
  createdAt: string;
  petugasName: string;
}

export interface KomunitasTop {
  id: string;
  name: string;
  kecamatan: string;
  totalWeightKg: number;
}

/** GET /komunitas/attention. */
export interface KomunitasPerhatian {
  komunitasId: string;
  name: string;
  kecamatan: string;
  pendingCount: number;
  pendingOlderThan48h: number;
  noActiveStaff: boolean;
  suspended: boolean;
}

/** GET /komunitas/stats-admin. */
export interface StatistikKomunitas {
  total: number;
  approved: number;
  pending: number;
  rejected: number;
  suspended: number;
  deleted: number | null;
}

const WIB_MS = 7 * 3_600_000;

/** Tanggal "hari ini" menurut WIB (UTC+7) sebagai YYYY-MM-DD, sama dengan pengelompokan harian BE. */
export function hariIniWib(sekarang = new Date()): string {
  return new Date(sekarang.getTime() + WIB_MS).toISOString().slice(0, 10);
}

/** Awal bulan berjalan WIB sebagai instan ISO (UTC) untuk dateFrom. */
export function awalBulanWibIso(sekarang = new Date()): string {
  const wib = new Date(sekarang.getTime() + WIB_MS);
  return new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), 1) - WIB_MS).toISOString();
}

/**
 * Rentang dari pemilih periode di header (query `dari` dan `sampai`, hari WIB). Dikirim ke /dashboard/* sebagai dateFrom/dateTo;
 * kosong = bawaan BE (bulan berjalan). Memakai useSearchParams: halaman wajib di dalam <Suspense>.
 */
export function useRentangDasbor(): { dateFrom?: string; dateTo?: string } {
  const { dari, sampai } = usePeriode();
  return {
    dateFrom: dari ? `${dari}T00:00:00+07:00` : undefined,
    dateTo: sampai ? `${sampai}T23:59:59.999+07:00` : undefined
  };
}

function useAktif() {
  const { status } = useSession();
  return status === 'authenticated';
}

/** Galat 403 (Admin Wilayah tanpa wilayah) tidak diulang. */
const ulang = (n: number, err: unknown) => !(err instanceof ApiError && err.status === 403) && n < 2;

export function useKpi() {
  const api = useApi();
  const enabled = useAktif();
  const r = useRentangDasbor();
  return useQuery({ queryKey: ['dashboard-kpis', r], queryFn: () => api<Kpi>('/dashboard/kpis', { query: r }), enabled, retry: ulang });
}

export function useRupiahBelumSelesai() {
  const api = useApi();
  const enabled = useAktif();
  const r = useRentangDasbor();
  const dari = r.dateFrom ?? awalBulanWibIso();
  return useQuery({
    queryKey: ['dashboard-summary-bulan', dari, r.dateTo ?? null],
    queryFn: () => api<Ringkasan>('/reports/summary', { query: { dateFrom: dari, dateTo: r.dateTo ?? new Date().toISOString() } }),
    enabled,
    retry: ulang
  });
}

export type Granularitas = 'day' | 'week';

export function useTren(g: Granularitas) {
  const api = useApi();
  const enabled = useAktif();
  return useQuery({
    queryKey: ['dashboard-tren', g],
    // Harian: 2 bulan kalender cukup untuk 30 hari terakhir; mingguan: 3 bulan cukup untuk 8 minggu.
    queryFn: () => api<TitikTren[]>('/reports/trend', { query: { granularity: g, months: g === 'day' ? 2 : 3 } }),
    enabled,
    retry: ulang
  });
}

export function useJenis() {
  const api = useApi();
  const enabled = useAktif();
  const r = useRentangDasbor();
  return useQuery({ queryKey: ['dashboard-waste-breakdown', r], queryFn: () => api<PerJenis[]>('/dashboard/waste-type-breakdown', { query: r }), enabled, retry: ulang });
}

export function useAktivitas() {
  const api = useApi();
  const enabled = useAktif();
  const r = useRentangDasbor();
  return useQuery({ queryKey: ['dashboard-recent-activity', r], queryFn: () => api<Aktivitas[]>('/dashboard/recent-activity', { query: r }), enabled, retry: ulang });
}

export function useTopKomunitas() {
  const api = useApi();
  const enabled = useAktif();
  const r = useRentangDasbor();
  return useQuery({ queryKey: ['dashboard-top-komunitas', r], queryFn: () => api<KomunitasTop[]>('/dashboard/top-komunitas', { query: r }), enabled, retry: ulang });
}

export function usePerhatian() {
  const api = useApi();
  const enabled = useAktif();
  return useQuery({
    queryKey: ['komunitas-attention'],
    queryFn: () => api<{ items: KomunitasPerhatian[]; total: number }>('/komunitas/attention'),
    enabled,
    retry: ulang
  });
}

export function useStatistikKomunitas() {
  const api = useApi();
  const enabled = useAktif();
  return useQuery({ queryKey: ['komunitas-stats-admin'], queryFn: () => api<StatistikKomunitas>('/komunitas/stats-admin'), enabled, retry: ulang });
}

/** Persen berformat id-ID dengan tanda, mis. +3,8%. */
export function persenBertanda(n: number): string {
  const teks = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1, minimumFractionDigits: 0 }).format(Math.abs(n));
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${teks}%`;
}

export const kg = (n: number) => `${new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n)} kg`;

/** Pengelompokan tujuh jenis tampilan menjadi lima baris (catatan desain 150129). Jenis lain (mis. pensiun) ikut "Kaca dan lainnya". */
export interface KelompokJenis {
  id: 'kertas' | 'organik' | 'plastik' | 'kaca' | 'logam';
  label: string;
  /** Kelas warna token penuh (isi titik legenda dan garis segmen). */
  bg: string;
  stroke: string;
  kode: string[];
}

export const KELOMPOK_JENIS: KelompokJenis[] = [
  { id: 'kertas', label: 'Kertas dan kardus', bg: 'bg-hutan-900', stroke: 'stroke-hutan-900', kode: ['KERTAS'] },
  { id: 'organik', label: 'Organik', bg: 'bg-hutan-700', stroke: 'stroke-hutan-700', kode: ['ORGANIK'] },
  { id: 'plastik', label: 'Plastik', bg: 'bg-langit-700', stroke: 'stroke-langit-700', kode: ['PLASTIK'] },
  { id: 'kaca', label: 'Kaca dan lainnya', bg: 'bg-tanah-500', stroke: 'stroke-tanah-500', kode: ['KACA'] },
  { id: 'logam', label: 'Besi, logam, elektronik', bg: 'bg-limau-400', stroke: 'stroke-limau-400', kode: ['BESI', 'LOGAM', 'ELEKTRONIK'] }
];

export function kelompokkanJenis(data: PerJenis[]): { kelompok: KelompokJenis; kg: number }[] {
  const hasil = KELOMPOK_JENIS.map((k) => ({ kelompok: k, kg: 0 }));
  const kaca = hasil.find((h) => h.kelompok.id === 'kaca')!;
  for (const d of data) {
    const h = hasil.find((x) => x.kelompok.kode.includes(d.wasteType)) ?? kaca;
    h.kg += d.totalWeightKg;
  }
  return hasil;
}

export const LABEL_JENIS: Record<string, string> = {
  KERTAS: 'kertas',
  ORGANIK: 'organik',
  PLASTIK: 'plastik',
  KACA: 'kaca',
  BESI: 'besi',
  LOGAM: 'logam',
  ELEKTRONIK: 'elektronik',
  CAMPUR: 'sampah campur',
  INSENERATOR: 'insenerator',
  LAIN_LAIN: 'lain-lain',
  BIJIH_PLASTIK: 'bijih plastik'
};
