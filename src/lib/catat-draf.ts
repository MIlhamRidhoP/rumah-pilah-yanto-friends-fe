import type { WasteCatalogItemSummary } from '@green-community/types';
import type { ScannedMember } from '@/lib/scan-handoff';

/*
 * Draf Catat Setoran. Draf kerja ada di sessionStorage (hanya tab ini, supaya dua tab tidak saling menimpa). Salinannya ada di localStorage per
 * petugas dan anggota, supaya setoran yang belum terkirim masih bisa dilanjutkan setelah tab atau aplikasi ditutup (temuan QA offline 22 Des 2026).
 * `clientRequestId` ikut tersimpan, jadi melanjutkan dari salinan tidak menggandakan setoran yang ternyata sudah sampai ke server.
 */
export interface CatatDraft {
  anggota: ScannedMember;
  qtyByItem: Record<string, number>;
  /** PDF Ilham 6.1 (F5): rincian teks timbangan per item (tanpa pembulatan diam-diam). */
  weighingsByItem?: Record<string, string[]>;
  notes: string;
  weighedDate: string;
  selectedSlug?: string;
  aktifItemId?: string;
  itemsById?: Record<string, WasteCatalogItemSummary>;
  clientRequestId?: string;
  /** R-7: langkah terakhir yang dibuka ('isi' atau 'konfirmasi'), dipulihkan bila halaman terpasang ulang (mis. setelah offline lalu online). */
  tahap?: 'isi' | 'konfirmasi';
  /** True bila draf ini baru saja diambil dari salinan localStorage (untuk pemberitahuan di layar). */
  dipulihkan?: boolean;
}

interface Salinan {
  versi: 1;
  komunitasId: string;
  diubah: number;
  draf: CatatDraft;
}

const KUNCI_KERJA = 'rp:catat-draft';
const AWALAN_SALINAN = 'rp:catat-salinan:';
/** Salinan yang lebih tua dari ini dibuang. */
export const UMUR_SALINAN_MS = 7 * 24 * 3_600_000;

const kunciSalinan = (userId: string, membershipId: string) => `${AWALAN_SALINAN}${userId}:${membershipId}`;

export function bacaDrafKerja(): CatatDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(KUNCI_KERJA);
    return raw ? (JSON.parse(raw) as CatatDraft) : null;
  } catch {
    return null;
  }
}

export function tulisDrafKerja(draf: CatatDraft): void {
  try {
    window.sessionStorage.setItem(KUNCI_KERJA, JSON.stringify(draf));
  } catch {
    // diabaikan: tanpa draf, isian tetap ada selama halaman terbuka
  }
}

export function hapusDrafKerja(): void {
  try {
    window.sessionStorage.removeItem(KUNCI_KERJA);
  } catch {
    // diabaikan
  }
}

const adaIsian = (draf: CatatDraft) => Object.values(draf.qtyByItem ?? {}).some((q) => q > 0);

/** Simpan salinan; draf tanpa berat tidak perlu dilanjutkan, jadi salinannya dihapus. */
export function simpanSalinan(userId: string, komunitasId: string, draf: CatatDraft): void {
  if (!adaIsian(draf)) return hapusSalinan(userId, draf.anggota.membershipId);
  try {
    const salinan: Salinan = { versi: 1, komunitasId, diubah: Date.now(), draf };
    window.localStorage.setItem(kunciSalinan(userId, draf.anggota.membershipId), JSON.stringify(salinan));
  } catch {
    // diabaikan: draf kerja di tab ini tetap ada
  }
}

export function hapusSalinan(userId: string, membershipId: string): void {
  try {
    window.localStorage.removeItem(kunciSalinan(userId, membershipId));
  } catch {
    // diabaikan
  }
}

function bacaSalinan(kunci: string): Salinan | null {
  try {
    const s = JSON.parse(window.localStorage.getItem(kunci) ?? 'null') as Salinan | null;
    return s && s.versi === 1 && s.draf?.anggota?.membershipId ? s : null;
  } catch {
    return null;
  }
}

/** Setoran belum terkirim milik petugas ini di komunitas ini, terbaru dulu. Salinan rusak atau kedaluwarsa ikut dibuang. */
export function daftarSalinan(userId: string, komunitasId: string, sekarang = Date.now()): CatatDraft[] {
  if (typeof window === 'undefined') return [];
  const awalan = `${AWALAN_SALINAN}${userId}:`;
  try {
    const kunci = Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i)).filter((k): k is string => !!k && k.startsWith(awalan));
    const sah: Salinan[] = [];
    for (const k of kunci) {
      const s = bacaSalinan(k);
      if (!s || sekarang - s.diubah > UMUR_SALINAN_MS) window.localStorage.removeItem(k);
      else if (s.komunitasId === komunitasId) sah.push(s);
    }
    return sah.sort((a, b) => b.diubah - a.diubah).map((s) => s.draf);
  } catch {
    return [];
  }
}

/** Sebelum membuka Catat untuk anggota ini: bila tab ini belum punya drafnya, ambil dari salinan. */
export function pulihkanSalinan(userId: string, komunitasId: string, membershipId: string): void {
  if (bacaDrafKerja()?.anggota.membershipId === membershipId) return;
  const draf = daftarSalinan(userId, komunitasId).find((d) => d.anggota.membershipId === membershipId);
  if (draf) tulisDrafKerja({ ...draf, dipulihkan: true });
}
