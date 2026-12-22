import type { TransactionStatus, WasteCatalogItemSummary } from '@green-community/types';
import { evaluateItemWeighings, galatBeratSetoran } from '@/lib/weighings';
import { buatKunciIdempoten } from '@/lib/catat-setoran';

/*
 * Draf sesi "Input dari kertas" (Petugas 1.0 section 2). BE belum punya konsep draf atau sesi: draf disimpan di perangkat (localStorage) per
 * komunitasId + userId petugas + tanggal sesi, dihapus setelah semua baris terkirim sukses. Tiap nasabah punya `kunci` (clientRequestId)
 * yang disimpan di draf, jadi kirim ulang setelah jaringan putus tidak menggandakan setoran (BE membalas setoran yang sama).
 */

/** Ambang peringatan "Berat tidak lazim" (frame 39565), tidak memblokir: jumlah satu jenis bersatuan KG untuk satu nasabah. Belum ada ambang di Catat langsung maupun BE. */
export const BERAT_TIDAK_LAZIM_KG = 50;

/** 'dilewati': nasabah terdeteksi duplikat dan sengaja tidak dikirim ("Lewati yang duplikat"); draf tetap tersimpan dengan kunci yang sama. */
export type StatusKirimBaris = 'belum' | 'terkirim' | 'gagal' | 'dilewati';

export interface BarisDraf {
  membershipId: string;
  nomor: number;
  nama: string;
  kode: string | null;
  /** Rincian teks timbangan per jenis (id katalog), sama dengan draf Catat langsung (tanpa pembulatan diam-diam). */
  timbangan: Record<string, string[]>;
  /** Jumlah per jenis yang sudah dikonfirmasi petugas sebagai benar walau tidak lazim; hanya berlaku selama jumlahnya tidak berubah. */
  dikonfirmasi: Record<string, number>;
  /** clientRequestId baris ini (BE: 8-64 karakter, unik per komunitas). */
  kunci: string;
  status: StatusKirimBaris;
  galat?: string;
  terkirim?: { transactionId: string; totalValue: number; status: TransactionStatus };
  diubah: number;
}

export interface DrafSesi {
  versi: 1;
  komunitasId: string;
  userId: string;
  /** YYYY-MM-DD. */
  tanggal: string;
  dibuat: number;
  diubah: number;
  /** Total di kertas (opsional), hanya angka; tidak dikirim ke BE (BE belum punya field). */
  totalKertas: string;
  /** Salinan item katalog yang dipakai (supaya draf tetap utuh setelah dimuat ulang). */
  item: Record<string, WasteCatalogItemSummary>;
  baris: Record<string, BarisDraf>;
  /** Jumlah nasabah komunitas saat draf terakhir dibuka (untuk kemajuan di Pilih sesi sebelum daftar termuat). */
  jumlahNasabah: number;
}

const AWALAN = 'rp:kertas-draf:';

export function kunciDraf(komunitasId: string, userId: string, tanggal: string): string {
  return `${AWALAN}${komunitasId}:${userId}:${tanggal}`;
}

function baca(kunci: string): DrafSesi | null {
  try {
    const raw = window.localStorage.getItem(kunci);
    if (!raw) return null;
    const d = JSON.parse(raw) as DrafSesi;
    return d && d.versi === 1 && d.baris && typeof d.baris === 'object' ? d : null;
  } catch {
    return null;
  }
}

export function bacaDraf(komunitasId: string, userId: string, tanggal: string): DrafSesi | null {
  if (typeof window === 'undefined') return null;
  return baca(kunciDraf(komunitasId, userId, tanggal));
}

export function tulisDraf(draf: DrafSesi): void {
  try {
    window.localStorage.setItem(kunciDraf(draf.komunitasId, draf.userId, draf.tanggal), JSON.stringify({ ...draf, diubah: Date.now() }));
  } catch {
    // diabaikan: tanpa penyimpanan, isian tetap ada selama halaman terbuka
  }
}

export function hapusDraf(komunitasId: string, userId: string, tanggal: string): void {
  try {
    window.localStorage.removeItem(kunciDraf(komunitasId, userId, tanggal));
  } catch {
    // diabaikan
  }
}

/** Semua draf milik petugas ini di komunitas ini, yang terbaru dulu; draf tanpa isian ikut dibuang. */
export function daftarDraf(komunitasId: string, userId: string): DrafSesi[] {
  if (typeof window === 'undefined') return [];
  const awalan = `${AWALAN}${komunitasId}:${userId}:`;
  const hasil: DrafSesi[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith(awalan)) continue;
      const d = baca(k);
      if (d && jumlahTerisi(d) > 0) hasil.push(d);
    }
  } catch {
    return [];
  }
  return hasil.sort((a, b) => b.diubah - a.diubah);
}

export function drafBaru(komunitasId: string, userId: string, tanggal: string): DrafSesi {
  const sekarang = Date.now();
  return { versi: 1, komunitasId, userId, tanggal, dibuat: sekarang, diubah: sekarang, totalKertas: '', item: {}, baris: {}, jumlahNasabah: 0 };
}

export function barisBaru(nasabah: { membershipId: string; nomor: number; nama: string; kode: string | null }): BarisDraf {
  return { ...nasabah, timbangan: {}, dikonfirmasi: {}, kunci: buatKunciIdempoten(), status: 'belum', diubah: Date.now() };
}

/** Pindah draf ke tanggal baru (kunci per baris tetap; baris yang belum terkirim ikut tanggal baru saat dikirim). */
export function pindahTanggalDraf(draf: DrafSesi, tanggalBaru: string): DrafSesi {
  hapusDraf(draf.komunitasId, draf.userId, draf.tanggal);
  const baru = { ...draf, tanggal: tanggalBaru };
  tulisDraf(baru);
  return baru;
}

export interface RincianJenis {
  item: WasteCatalogItemSummary;
  qty: number;
  weighings: number[];
  /** Nilai rupiah menurut harga katalog hari ini (perkiraan). */
  nilai: number;
}

export interface HitungBaris {
  rincian: RincianJenis[];
  /** Hanya jenis bersatuan KG masuk berat dan dasar poin (sama dengan Catat langsung, UP01). */
  totalKg: number;
  totalPcs: number;
  totalNilai: number;
  ada: boolean;
  adaGalat: boolean;
  /** Galat berat TOTAL setoran nasabah ini (> 5.000 kg, atau tanpa berat KG); sama dengan BE. Ikut menyalakan `adaGalat`. */
  galatBerat: string | null;
  /** Jenis KG yang jumlahnya tidak lazim dan belum dikonfirmasi. */
  tidakLaziBelumDikonfirmasi: string[];
}

/** `ambangKg`: setelan komunitas unusualWeightKg (Pengurus tahap 4); bawaan konstanta di atas bila belum terbaca. */
export function hitungBaris(baris: BarisDraf, itemById: Record<string, WasteCatalogItemSummary>, ambangKg: number = BERAT_TIDAK_LAZIM_KG): HitungBaris {
  const rincian: RincianJenis[] = [];
  let adaGalat = false;
  const tidakLazi: string[] = [];
  for (const [id, entries] of Object.entries(baris.timbangan)) {
    const item = itemById[id];
    if (!item) continue;
    const ev = evaluateItemWeighings(entries, item.uom);
    if (ev.itemError) adaGalat = true;
    if (ev.sum > 0 && !ev.itemError) {
      rincian.push({ item, qty: ev.sum, weighings: ev.values, nilai: ev.sum * (Number(item.currentPrice) || 0) });
      if (item.uom === 'KG' && ev.sum > ambangKg && baris.dikonfirmasi[id] !== ev.sum) tidakLazi.push(id);
    }
  }
  rincian.sort((a, b) => a.item.name.localeCompare(b.item.name, 'id'));
  const totalKg = rincian.reduce((s, r) => s + (r.item.uom === 'KG' ? r.qty : 0), 0);
  const galatBerat = rincian.length > 0 ? galatBeratSetoran(totalKg) : null;
  return {
    rincian,
    totalKg,
    totalPcs: rincian.reduce((s, r) => s + (r.item.uom === 'KG' ? 0 : r.qty), 0),
    totalNilai: rincian.reduce((s, r) => s + r.nilai, 0),
    ada: rincian.length > 0,
    adaGalat: adaGalat || galatBerat !== null,
    galatBerat,
    tidakLaziBelumDikonfirmasi: tidakLazi
  };
}

/** Jumlah nasabah yang sudah punya isian timbangan. */
export function jumlahTerisi(draf: DrafSesi): number {
  return Object.values(draf.baris).filter((b) => hitungBaris(b, draf.item).ada).length;
}

/** Hari antara tanggal sesi (YYYY-MM-DD) dan hari ini. */
export function hariLalu(tanggal: string, hariIni: string): number {
  const a = new Date(`${tanggal}T12:00:00`).getTime();
  const b = new Date(`${hariIni}T12:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}
