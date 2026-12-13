import type { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api-client';
import { REWARD_CATEGORY_LABEL } from '@/lib/labels';
import { invalidateDomains, invalidateNavCount } from '@/lib/query-keys';
import {
  RewardCategory,
  RewardFulfillmentMethod,
  type ManagedRewardRedemption,
  type RewardCatalogItemSummary
} from '@green-community/types';

/** Hadiah katalog dari GET /rewards (admin) dengan tambahan A4 dari BE: lingkup, pembuat, jumlah penukaran. */
export interface HadiahAdmin extends RewardCatalogItemSummary {
  komunitasId: string | null;
  scope: 'GLOBAL' | 'KOMUNITAS';
  komunitasName: string | null;
  /** ADMIN | PENGURUS; null bila hadiah lama tanpa pembuat. */
  dibuatOleh: 'ADMIN' | 'PENGURUS' | null;
  /** Penukaran semua status. */
  redemptionCount: number;
}

/** Penukaran dari GET /rewards/redemptions/manage dengan nama pemroses (A4). */
export interface PenukaranAdmin extends ManagedRewardRedemption {
  code?: string | null;
  fulfilledByName?: string | null;
  cancelledByName?: string | null;
}

export const labelDibuatOleh = (d: HadiahAdmin['dibuatOleh']) => (d === 'ADMIN' ? 'Admin' : d === 'PENGURUS' ? 'Pengurus' : 'Tanpa pembuat');
export const labelLingkup = (h: HadiahAdmin) => (h.scope === 'GLOBAL' ? 'Global' : 'Komunitas');

/** Admin pada hadiah komunitas buatan Pengurus (atau tanpa pembuat): alasan 5..300 wajib (A4). Global dan buatan Admin: opsional. */
export const perluAlasan = (h: HadiahAdmin) => h.scope === 'KOMUNITAS' && h.dibuatOleh !== 'ADMIN';

/** Hadiah Global hanya diubah Super Admin; hadiah komunitas boleh Admin (Admin Wilayah sewilayah, dipagari BE). */
export const bisaKelolaHadiah = (h: HadiahAdmin, superAdmin: boolean) => superAdmin || h.scope === 'KOMUNITAS';

/** Kelas tambahan PanelSamping agar lebar 520 sudah berlaku di tablet 1024 (frame tablet 281503); bawaan baru dari 1280. */
export const PANEL_TABLET = 'lg:inset-y-0 lg:left-auto lg:right-0 lg:w-[520px] lg:min-w-[480px] lg:rounded-l-r1-20';

export const pesanGalat = (err: unknown, cadangan: string) => (err instanceof ApiError && err.message ? err.message : cadangan);

export const KATEGORI = Object.values(RewardCategory) as RewardCategory[];
export const METODE = Object.values(RewardFulfillmentMethod) as RewardFulfillmentMethod[];
export const labelKategori = (k: string) => REWARD_CATEGORY_LABEL[k] ?? k;

/** Label pendek cara penyerahan untuk tabel dan kartu. */
export const LABEL_METODE_PENDEK: Record<string, string> = { AMBIL_DI_KOMUNITAS: 'Ambil', DIGITAL: 'Digital', PARTNER: 'Partner' };
/** Label panjang untuk segmen formulir dan kartu hadiah. */
export const LABEL_METODE: Record<string, string> = {
  AMBIL_DI_KOMUNITAS: 'Ambil di komunitas',
  DIGITAL: 'Dikirim digital',
  PARTNER: 'Diurus partner'
};

export const poin = (n: number) => `${new Intl.NumberFormat('id-ID').format(n)} poin`;

/** Hadiah digital dan partner diproses Admin; yang diambil di komunitas menjadi giliran Pengurus (BE: canProcess). */
export const giliranAdmin = (m: string) => m !== RewardFulfillmentMethod.AMBIL_DI_KOMUNITAS;

export function kedaluwarsa(r: RewardCatalogItemSummary): boolean {
  return !!r.expiresAt && new Date(r.expiresAt) < new Date();
}

export type StatusHadiah = 'AKTIF' | 'HABIS' | 'KEDALUWARSA' | 'NONAKTIF';
export function statusHadiah(r: RewardCatalogItemSummary): StatusHadiah {
  if (!r.isActive) return 'NONAKTIF';
  if (kedaluwarsa(r)) return 'KEDALUWARSA';
  if (r.stock !== null && r.stock <= 0) return 'HABIS';
  return 'AKTIF';
}

export function labelStok(stock: number | null): string {
  if (stock === null) return 'Stok tanpa batas';
  return stock <= 0 ? 'Stok habis' : `Stok ${stock}`;
}

/** Sel Stok tabel (frame 277978): "Sisa 28 dari 30" bila stok awal diketahui, "Stok 12", "Tanpa batas", "Stok habis". */
export function ringkasStok(h: RewardCatalogItemSummary): string {
  if (h.stock === null) return 'Tanpa batas';
  if (h.stock <= 0) return 'Stok habis';
  return h.initialStock !== null && h.initialStock >= h.stock ? `Sisa ${h.stock} dari ${h.initialStock}` : `Stok ${h.stock}`;
}

/** Selisih hari kalender (zona waktu perangkat) sejak tanggal tukar. */
export function umurHari(iso: string, sekarang: Date = new Date()): number {
  const a = new Date(iso);
  return Math.max(
    0,
    Math.round(
      (Date.UTC(sekarang.getFullYear(), sekarang.getMonth(), sekarang.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) /
        86_400_000
    )
  );
}
export const labelUmur = (iso: string) => {
  const h = umurHari(iso);
  return h === 0 ? 'Hari ini' : `${h} hari`;
};

export const namaHadiah = (r: ManagedRewardRedemption) => r.reward?.name ?? 'Hadiah';

/** Setelah hadiah atau penukaran berubah: sama dengan halaman lama (domain poin + penghitung menu). */
export function muatUlangHadiah(queryClient: QueryClient) {
  void invalidateDomains(queryClient, 'poin');
  void invalidateNavCount(queryClient, 'hadiah');
}

export const URUTAN = {
  nama: { label: 'nama A ke Z' },
  poinRendah: { label: 'poin terendah' },
  poinTinggi: { label: 'poin tertinggi' },
  stok: { label: 'stok tersedikit' }
} as const;
export type KunciUrutan = keyof typeof URUTAN;

export function urutkanHadiah(daftar: RewardCatalogItemSummary[], kunci: KunciUrutan): RewardCatalogItemSummary[] {
  const salin = [...daftar];
  switch (kunci) {
    case 'poinRendah':
      return salin.sort((a, b) => a.costPoints - b.costPoints);
    case 'poinTinggi':
      return salin.sort((a, b) => b.costPoints - a.costPoints);
    case 'stok':
      return salin.sort((a, b) => (a.stock ?? Infinity) - (b.stock ?? Infinity));
    default:
      return salin.sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }
}
