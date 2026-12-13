import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import type { ReportByKomunitas } from '@green-community/types';

export { pesanGalat } from '../dashboard/data';

/** GET /reports/summary (BE: src/reports). Dibatasi wilayah Admin Wilayah di BE. */
export interface RingkasanLaporan {
  dateFrom: string;
  dateTo: string;
  totalWeightKg: number;
  totalTransactions: number;
  totalPointsAwarded: number;
  totalCashPaid: number;
  totalCashPending: number;
  totalActiveKomunitas: number;
  totalAnggota: number;
}

/** Selisih terhadap periode lalu (percent null bila periode lalu 0 dan sekarang tidak 0). */
export interface DeltaLaporan {
  abs: number;
  percent: number | null;
}

/** Tambahan GET /reports/summary?compare=prev. */
export interface PembandingRingkasan {
  previous: { dateFrom: string; dateTo: string; totalWeightKg: number; totalTransactions: number; totalPointsAwarded: number; totalCashPaid: number; totalCashPending: number };
  delta: Record<'totalWeightKg' | 'totalTransactions' | 'totalPointsAwarded' | 'totalCashPaid' | 'totalCashPending', DeltaLaporan>;
}

/** GET /reports/sales (C5). */
export interface LaporanPenjualan {
  total: { penjualan: number; kg: number; nilai: number };
  perJenis: { sku: string; name: string; kg: number; nilai: number }[];
  perKomunitas: { komunitasId: string; name: string; penjualan: number; kg: number; nilai: number }[];
  perPeriode: { period: string; penjualan: number; kg: number; nilai: number }[];
}

/** GET /reports/processing (C5). */
export interface LaporanOlahan {
  total: { catatan: number; kg: number };
  perJenis: { name: string; kg: number; catatan: number }[];
  perKomunitas: { komunitasId: string; name: string; kg: number; catatan: number }[];
  perPeriode: { period: string; kg: number; catatan: number }[];
}

/** GET /reports/trend. */
export interface TitikTrenLaporan {
  period: string;
  totalWeightKg: number;
  memberCount: number;
  pointsAwarded: number;
}

/** GET /reports/by-region (per kecamatan, bukan per komunitas). */
export interface PerKecamatan {
  kecamatan: string;
  totalWeightKg: number;
  totalValue: number;
  percentage?: number;
}

/** GET /reports/by-waste-type. */
export interface PerJenisLaporan {
  wasteType: string;
  totalWeightKg: number;
  percentage: number;
}

export type Preset = 'month' | 'quarter' | 'year';
export type Granularitas = 'day' | 'week' | 'month';

const WIB_MS = 7 * 3_600_000;
const BULAN_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
/** Bulanan pada preset "Bulan ini" menampilkan 6 bulan terakhir (bawaan BE, frame 238138). */
const BULAN_ENAM = 6;

/** Komponen tanggal kalender WIB (UTC+7) dari sebuah instan. */
function wib(sekarang: Date) {
  const t = new Date(sekarang.getTime() + WIB_MS);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate() };
}

/** Awal periode kalender berjalan menurut WIB, sebagai instan ISO (UTC) untuk dateFrom. Sama dengan "bulan ini" di Dasbor. */
export function awalPeriodeWib(preset: Preset, sekarang = new Date()): Date {
  const { y, m } = wib(sekarang);
  const bulanAwal = preset === 'year' ? 0 : preset === 'quarter' ? m - (m % 3) : m;
  return new Date(Date.UTC(y, bulanAwal, 1) - WIB_MS);
}

/** Jumlah hari kalender dari awal periode sampai hari ini (WIB), termasuk hari ini. */
export function hariBerjalan(preset: Preset, sekarang = new Date()): number {
  const a = wib(awalPeriodeWib(preset, sekarang));
  const b = wib(sekarang);
  return Math.round((Date.UTC(b.y, b.m, b.d) - Date.UTC(a.y, a.m, a.d)) / 86_400_000) + 1;
}

const fmtTanggal = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
const fmtHariBulan = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' });

/** Teks rentang periode, mis. "1–5 Des 2026" atau "1 Okt–5 Des 2026". */
export function labelPeriode(preset: Preset, sekarang = new Date()): string {
  const awal = awalPeriodeWib(preset, sekarang);
  if (preset === 'month') {
    const a = wib(awal);
    const b = wib(sekarang);
    return `${a.d}–${b.d} ${BULAN_SINGKAT[b.m]} ${b.y}`;
  }
  return `${fmtHariBulan.format(awal)}–${fmtTanggal.format(sekarang)}`;
}

/** Kunci minggu sama dengan periodKey BE (src/reports/reports.service.ts) untuk tanggal WIB. */
function kunciMinggu(instan: Date): string {
  const t = new Date(instan.getTime() + WIB_MS);
  const awalTahun = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const hari = Math.floor((t.getTime() - awalTahun.getTime()) / 86_400_000);
  const minggu = Math.ceil((hari + awalTahun.getUTCDay() + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(minggu).padStart(2, '0')}`;
}

export interface BatangTren {
  kunci: string;
  /** Label sumbu X (singkat) dan label panjang untuk pembaca layar, tooltip, dan tabel. */
  singkat: string;
  panjang: string;
  nilai: number;
}

/**
 * Bulan yang diminta ke /reports/trend (`months` = berapa bulan ke belakang dari awal bulan ini; BE menambah bulan berjalan).
 * Harian dan mingguan cukup mundur ke bulan awal periode; bulanan "Bulan ini" mundur enam bulan.
 */
export function bulanKeBelakang(preset: Preset, g: Granularitas, sekarang = new Date()): number {
  if (g === 'month' && preset === 'month') return BULAN_ENAM;
  const { m } = wib(sekarang);
  const awal = wib(awalPeriodeWib(preset, sekarang)).m;
  return Math.max(1, m - awal);
}

/** Menyusun batang tren dari titik BE. Hari dan bulan tanpa setoran diisi 0 (BE hanya mengirim yang punya data); minggu hanya yang ada. */
export function susunBatang(data: TitikTrenLaporan[], preset: Preset, g: Granularitas, sekarang = new Date()): BatangTren[] {
  const peta = new Map(data.map((p) => [p.period, p.totalWeightKg]));
  const awal = awalPeriodeWib(preset, sekarang);
  const a = wib(awal);
  const b = wib(sekarang);

  if (g === 'day') {
    const hasil: BatangTren[] = [];
    for (let t = Date.UTC(a.y, a.m, a.d); t <= Date.UTC(b.y, b.m, b.d); t += 86_400_000) {
      const tgl = new Date(t);
      const kunci = tgl.toISOString().slice(0, 10);
      hasil.push({ kunci, singkat: String(tgl.getUTCDate()), panjang: `${tgl.getUTCDate()} ${BULAN_SINGKAT[tgl.getUTCMonth()]}`, nilai: peta.get(kunci) ?? 0 });
    }
    return hasil;
  }

  if (g === 'week') {
    const batas = kunciMinggu(awal);
    return data
      .filter((p) => p.period >= batas)
      .map((p) => {
        const mgg = Number(p.period.split('-W')[1]);
        return { kunci: p.period, singkat: `M${mgg}`, panjang: `Minggu ke-${mgg} ${p.period.slice(0, 4)}`, nilai: p.totalWeightKg };
      });
  }

  // Bulanan: dari bulan awal sampai bulan berjalan, atau enam bulan terakhir untuk "Bulan ini".
  const hasil: BatangTren[] = [];
  const jumlah = preset === 'month' ? BULAN_ENAM : (b.y - a.y) * 12 + (b.m - a.m) + 1;
  for (let i = jumlah - 1; i >= 0; i--) {
    const t = new Date(Date.UTC(b.y, b.m - i, 1));
    const kunci = `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`;
    hasil.push({ kunci, singkat: BULAN_SINGKAT[t.getUTCMonth()], panjang: `${BULAN_PANJANG[t.getUTCMonth()]} ${t.getUTCFullYear()}`, nilai: peta.get(kunci) ?? 0 });
  }
  return hasil;
}

/** Jumlah hari yang dihitung untuk rata-rata sebuah bulan "YYYY-MM": hari penuh, atau hari yang sudah berlalu bila bulan berjalan. */
export function hariDalamBulan(kunci: string, sekarang = new Date()): number {
  const [y, m] = kunci.split('-').map(Number);
  const b = wib(sekarang);
  if (b.y === y && b.m === m - 1) return b.d;
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function useAktif() {
  const { status } = useSession();
  return status === 'authenticated';
}

/** Galat 403 (Admin Wilayah tanpa wilayah) tidak diulang. */
const ulang = (n: number, err: unknown) => !(err instanceof ApiError && err.status === 403) && n < 2;

export function useRingkasan(preset: Preset, komunitasId?: string, bandingkan = false) {
  const api = useApi();
  const enabled = useAktif();
  const dateFrom = awalPeriodeWib(preset).toISOString();
  return useQuery({
    queryKey: ['laporan-ringkasan', preset, dateFrom, komunitasId ?? null, bandingkan],
    queryFn: () => api<RingkasanLaporan & Partial<PembandingRingkasan>>('/reports/summary', { query: { dateFrom, komunitasId, compare: bandingkan ? 'prev' : undefined } }),
    enabled,
    retry: ulang
  });
}

export function useTrenLaporan(preset: Preset, g: Granularitas, komunitasId?: string) {
  const api = useApi();
  const enabled = useAktif();
  const months = bulanKeBelakang(preset, g);
  return useQuery({
    queryKey: ['laporan-tren', g, months, komunitasId ?? null],
    queryFn: () => api<TitikTrenLaporan[]>('/reports/trend', { query: { granularity: g, months, komunitasId } }),
    enabled,
    retry: ulang
  });
}

/**
 * Pembanding tren (periode lalu). Bulanan: GET /reports/trend?compare=prev (jendela sama panjang tepat sebelumnya, dipasangkan menurut urutan).
 * Harian dan mingguan: jendela compare=prev BE berupa kelipatan bulan sehingga tidak sejajar dengan bulan berjalan; dipakai data
 * non-compare yang mundur satu bulan lagi, dan titik dipasangkan dengan tanggal yang sama bulan lalu (harian) atau empat minggu sebelumnya.
 */
export function useTrenPembanding(preset: Preset, g: Granularitas, aktifBanding: boolean, komunitasId?: string) {
  const api = useApi();
  const enabled = useAktif() && aktifBanding;
  const months = bulanKeBelakang(preset, g);
  return useQuery({
    queryKey: ['laporan-tren-banding', g, months, komunitasId ?? null],
    queryFn: async (): Promise<TitikTrenLaporan[]> => {
      if (g === 'month') {
        const r = await api<{ current: TitikTrenLaporan[]; previous: TitikTrenLaporan[] }>('/reports/trend', { query: { granularity: g, months, komunitasId, compare: 'prev' } });
        return r.previous;
      }
      return api<TitikTrenLaporan[]>('/reports/trend', { query: { granularity: g, months: months + 1, komunitasId } });
    },
    enabled,
    retry: ulang
  });
}

/** Menempelkan nilai pembanding ke batang. Bulanan: menurut urutan (batang ke-i dengan bulan ke-i jendela lalu); harian: tanggal sama bulan lalu; mingguan: empat minggu sebelumnya. */
export function pembandingBatang(batang: BatangTren[], banding: TitikTrenLaporan[], g: Granularitas): { nilai: number | null; label?: string }[] {
  if (g === 'month') {
    const awal = banding.length - batang.length;
    return batang.map((_, i) => {
      const t = banding[Math.max(0, awal) + i];
      return t ? { nilai: t.totalWeightKg, label: t.period } : { nilai: null };
    });
  }
  const peta = new Map(banding.map((p) => [p.period, p.totalWeightKg]));
  if (g === 'day') {
    return batang.map((b) => {
      const [y, m, d] = b.kunci.split('-').map(Number);
      const t = new Date(Date.UTC(y, m - 2, d));
      // Tanggal 31 pada bulan yang hanya 30 hari melompat ke bulan berikutnya: tidak dianggap sepadan.
      if (t.getUTCDate() !== d) return { nilai: null };
      const kunci = t.toISOString().slice(0, 10);
      return peta.has(kunci) ? { nilai: peta.get(kunci) as number, label: `${t.getUTCDate()} ${BULAN_SINGKAT[t.getUTCMonth()]}` } : { nilai: 0, label: `${t.getUTCDate()} ${BULAN_SINGKAT[t.getUTCMonth()]}` };
    });
  }
  return batang.map((b) => {
    const [th, mg] = b.kunci.split('-W').map(Number);
    const kunci = `${th}-W${String(mg - 4).padStart(2, '0')}`;
    return mg - 4 >= 1 ? { nilai: peta.get(kunci) ?? 0, label: `M${mg - 4}` } : { nilai: null };
  });
}

export function usePerKecamatan(preset: Preset, aktif = true) {
  const api = useApi();
  const enabled = useAktif() && aktif;
  const dateFrom = awalPeriodeWib(preset).toISOString();
  return useQuery({
    queryKey: ['laporan-per-kecamatan', preset, dateFrom],
    queryFn: () => api<PerKecamatan[]>('/reports/by-region', { query: { dateFrom } }),
    enabled,
    retry: ulang
  });
}

export function usePerJenis(preset: Preset, komunitasId?: string) {
  const api = useApi();
  const enabled = useAktif();
  const dateFrom = awalPeriodeWib(preset).toISOString();
  return useQuery({
    queryKey: ['laporan-per-jenis', preset, dateFrom, komunitasId ?? null],
    queryFn: () => api<PerJenisLaporan[]>('/reports/by-waste-type', { query: { dateFrom, komunitasId } }),
    enabled,
    retry: ulang
  });
}

/** Rentang ISO (dateFrom, dateTo) bila `rentang` diberikan (mis. satu hari yang dipilih di grafik), jika tidak awal periode sampai sekarang. */
export function useTabelKomunitas(preset: Preset, komunitasId: string | undefined, rentang: { dari: string; sampai: string } | null) {
  const api = useApi();
  const enabled = useAktif();
  const dateFrom = rentang?.dari ?? awalPeriodeWib(preset).toISOString();
  const dateTo = rentang?.sampai;
  return useQuery({
    queryKey: ['laporan-per-komunitas', dateFrom, dateTo ?? null, komunitasId ?? null],
    queryFn: () => api<ReportByKomunitas>('/reports/by-komunitas', { query: { dateFrom, dateTo, komunitasId } }),
    enabled,
    retry: ulang
  });
}

export function usePenjualan(preset: Preset, komunitasId?: string) {
  const api = useApi();
  const enabled = useAktif();
  const dateFrom = awalPeriodeWib(preset).toISOString();
  return useQuery({
    queryKey: ['laporan-penjualan', dateFrom, komunitasId ?? null],
    queryFn: () => api<LaporanPenjualan>('/reports/sales', { query: { dateFrom, komunitasId } }),
    enabled,
    retry: ulang
  });
}

export function useOlahan(preset: Preset, komunitasId?: string) {
  const api = useApi();
  const enabled = useAktif();
  const dateFrom = awalPeriodeWib(preset).toISOString();
  return useQuery({
    queryKey: ['laporan-olahan', dateFrom, komunitasId ?? null],
    queryFn: () => api<LaporanOlahan>('/reports/processing', { query: { dateFrom, komunitasId } }),
    enabled,
    retry: ulang
  });
}

/** Rentang satu hari (WIB) atau satu bulan dari kunci batang tren; null untuk mingguan (kunci minggu tidak dipetakan ke tanggal). */
export function rentangDariKunci(kunci: string, g: Granularitas): { dari: string; sampai: string } | null {
  if (g === 'day') {
    const [y, m, d] = kunci.split('-').map(Number);
    const awal = Date.UTC(y, m - 1, d) - WIB_MS;
    return { dari: new Date(awal).toISOString(), sampai: new Date(awal + 86_400_000 - 1).toISOString() };
  }
  if (g === 'month') {
    const [y, m] = kunci.split('-').map(Number);
    const awal = Date.UTC(y, m - 1, 1) - WIB_MS;
    const akhir = Date.UTC(y, m, 1) - WIB_MS - 1;
    return { dari: new Date(awal).toISOString(), sampai: new Date(akhir).toISOString() };
  }
  return null;
}

export const persen1 = (n: number) => `${new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n)}%`;
export const kg1 = (n: number) => `${new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n)} kg`;
