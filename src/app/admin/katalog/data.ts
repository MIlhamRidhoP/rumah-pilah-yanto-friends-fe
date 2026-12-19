import { useQuery } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { formatDate, formatRupiah } from '@/lib/format';
import { CATALOG_CATEGORY_LABEL } from '@/lib/labels';
import type { VarianLencana } from '@/components/admin-1';
import type { PaginatedData, WasteCatalogItemSummary } from '@green-community/types';

export type Lingkup = 'ACUAN' | 'KOMUNITAS';
export type StatusItem = WasteCatalogItemSummary['status'];

/** Item daftar katalog + harga terjadwal dari BE (GET /waste-catalog menyertakan `scheduledPrice`, tabel WasteCatalogScheduledPrice). */
export type ItemKatalog = WasteCatalogItemSummary & {
  scheduledPrice?: { id: string; price: number; effectiveFrom: string; createdByName?: string | null } | null;
};

/** Awal bulan depan (WIB) sebagai YYYY-MM-DD: nilai `effectiveFrom` untuk "Berlaku mulai bulan depan". */
export function awalBulanDepan(now: Date = new Date()): string {
  const [y, m] = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).split('-').map(Number);
  const depan = m === 12 ? { y: y + 1, m: 1 } : { y, m: m + 1 };
  return `${depan.y}-${String(depan.m).padStart(2, '0')}-01`;
}

/** Hasil GET /waste-catalog/:id/compare: harga item yang sama di komunitas dalam lingkup Admin. */
export interface BarisBandingHarga {
  komunitasId: string;
  komunitasName: string;
  itemId: string;
  sku: string;
  name: string;
  status: StatusItem;
  price: number | null;
  effectiveFrom: string;
  acuanPrice: number | null;
  selisihDariAcuan: number | null;
}

/** Hasil POST /waste-catalog/import (khusus Super Admin). */
export interface HasilImpor {
  mode: 'pratinjau' | 'terapkan';
  valid: { baris: number; sku: string; name: string; category: string; uom: string; price: number | null; exampleHints: string | null }[];
  dilewati: { baris: number; alasan: string }[];
  galat: { baris: number; alasan: string }[];
  dibuat?: number;
}

export const pesanGalat = (err: unknown, cadangan: string) => (err instanceof ApiError && err.message ? err.message : cadangan);

/** Kategori yang bisa dipilih saat membuat atau mengubah item (enum WasteCatalogCategory di BE). */
export const KATEGORI = ['PLASTIK', 'KERTAS', 'BESI', 'LOGAM', 'SENG_KAWAT', 'KACA', 'ELEKTRONIK', 'ORGANIK', 'LAIN'] as const;
export const labelKategori = (k: string) => CATALOG_CATEGORY_LABEL[k] ?? k;

/** Satuan (enum UnitOfMeasure di BE). */
export const SATUAN = ['KG', 'PCS'] as const;
export const labelSatuan = (u: string) => u.toLowerCase();

export const LABEL_STATUS: Record<StatusItem, string> = { ACTIVE: 'Aktif', PENDING: 'Menunggu harga', ARCHIVED: 'Diarsipkan' };
export const VARIAN_STATUS: Record<StatusItem, VarianLencana> = { ACTIVE: 'sukses', PENDING: 'peringatan', ARCHIVED: 'nonaktif' };

export const rupiah = (n: number) => `Rp ${formatRupiah(n)}`;
export const hargaPerSatuan = (n: number | null, uom: string) => (n == null ? 'Belum ada harga' : `${rupiah(Number(n))}/${labelSatuan(uom)}`);

/** Harga rupiah bulat >= 1 (BE M6: IsInt, Min 1, harga mengaktifkan jenis). Kosong dianggap tidak valid; pemanggil yang opsional memeriksa kosong dulu. */
export function hargaTidakValid(nilai: string): boolean {
  if (nilai.trim() === '') return true;
  const n = Number(nilai);
  return Number.isNaN(n) || n < 1 || !Number.isInteger(n);
}

export const URUTAN = {
  kategori: { label: 'kategori', sortBy: 'category', sortOrder: 'asc' },
  diubah: { label: 'terakhir diubah', sortBy: 'updatedAt', sortOrder: 'desc' },
  nama: { label: 'nama A ke Z', sortBy: 'name', sortOrder: 'asc' },
  harga: { label: 'harga tertinggi', sortBy: 'currentPrice', sortOrder: 'desc' }
} as const;
export type KunciUrutan = keyof typeof URUTAN;

export interface TitikHarga {
  date: string;
  price: number;
}

/** GET /waste-catalog/:id/price-timeline: harga berlaku sejak tanggal tertentu, terlama dulu. */
export function useTimelineHarga(itemId: string | null) {
  const api = useApi();
  return useQuery({
    queryKey: ['waste-catalog-timeline', itemId],
    queryFn: () => api<{ items: TitikHarga[] }>(`/waste-catalog/${itemId}/price-timeline`),
    enabled: Boolean(itemId)
  });
}

export interface BarisRiwayat {
  id: string;
  /** Harga lama; null bila sebelumnya belum ada harga. */
  price: number | null;
  effectiveDate: string;
}

/** GET /waste-catalog/:id/price-history: tiap baris menyimpan harga LAMA dan saat diganti, terbaru dulu. */
export function useRiwayatHarga(itemId: string | null) {
  const api = useApi();
  return useQuery({
    queryKey: ['waste-catalog-price-history', itemId],
    queryFn: () => api<PaginatedData<BarisRiwayat>>(`/waste-catalog/${itemId}/price-history`, { query: { page: 1, pageSize: 20 } }),
    enabled: Boolean(itemId)
  });
}

export interface MasaHarga {
  mulai: string;
  /** Hari terakhir harga berlaku; null untuk harga yang masih berlaku. */
  selesai: string | null;
  harga: number;
  /** Selisih terhadap harga sebelumnya; null untuk harga paling awal. */
  selisih: number | null;
}

/** Mengubah titik timeline (terlama dulu) menjadi masa berlaku, terbaru dulu. */
export function susunMasaHarga(titik: TitikHarga[]): MasaHarga[] {
  const hasil = titik.map((t, i): MasaHarga => {
    const berikut = titik[i + 1];
    let selesai: string | null = null;
    if (berikut) {
      const hari = new Date(berikut.date);
      hari.setDate(hari.getDate() - 1);
      // Dua perubahan harga di hari yang sama: masa pertama berakhir di hari itu juga (bukan sehari sebelum mulai; audit M6).
      selesai = (hari < new Date(t.date) ? new Date(t.date) : hari).toISOString();
    }
    return { mulai: t.date, selesai, harga: Number(t.price), selisih: i === 0 ? null : Number(t.price) - Number(titik[i - 1].price) };
  });
  return hasil.reverse();
}

/** "1 Agu – 31 Okt 2026" (tahun pertama dihilangkan bila sama dengan tahun akhir); masa berlaku sekarang: "Sejak 1 Nov 2026". */
export function labelMasa(m: MasaHarga): string {
  if (!m.selesai) return `Sejak ${formatDate(m.mulai)}`;
  const a = new Date(m.mulai);
  const b = new Date(m.selesai);
  if (formatDate(a) === formatDate(b)) return formatDate(a);
  const awal =
    a.getFullYear() === b.getFullYear() ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(a) : formatDate(a);
  return `${awal} – ${formatDate(b)}`;
}

export function labelSelisih(selisih: number | null): string {
  if (selisih === null) return 'harga awal';
  if (selisih === 0) return 'harga tetap';
  return `${selisih > 0 ? 'naik' : 'turun'} ${rupiah(Math.abs(selisih))}`;
}
