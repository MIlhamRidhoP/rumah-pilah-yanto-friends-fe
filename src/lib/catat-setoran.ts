import type { CreateWasteTransactionInput, WasteCatalogItemSummary, WasteTransactionDuplicate, WasteTransactionDuplicateCheck } from '@green-community/types';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { wasteTypeForCatalogCategory } from '@/lib/waste-types';

/*
 * Aturan bersama pencatatan setoran oleh staf: Catat langsung (/app/pendataan/catat) dan Input dari kertas (/app/pendataan/kertas).
 * Dipindah apa adanya dari halaman Catat langsung supaya kedua alur memakai satu sumber (validasi berat ada di src/lib/weighings.ts).
 */

/** Tanggal lokal perangkat sebagai YYYY-MM-DD (untuk input tanggal). */
export function localDateString(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * UP13: batas bawah tanggal timbang sama dengan aturan BE (paling lama 1 tahun ke belakang). Satu hari cadangan karena tanggal lampau
 * dikirim pukul 12.00 waktu perangkat dan BE membandingkan dengan saat ini dikurangi tepat 1 tahun.
 */
export function tanggalTimbangTerlama(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 1);
  d.setDate(d.getDate() + 1);
  return localDateString(d);
}

/**
 * Batas mundur tanggal timbang per komunitas (diatur Pengurus; BE default 14 hari): hari ini dikurangi `hari` hari.
 * Tanpa nilai (komunitas belum terbaca) jatuh ke batas lama 1 tahun supaya pemilih tidak terkunci; BE tetap yang memutuskan.
 */
export function tanggalTimbangTerlamaHari(hari: number | undefined | null): string {
  if (!hari || hari < 1) return tanggalTimbangTerlama();
  const d = new Date();
  d.setDate(d.getDate() - hari);
  return localDateString(d);
}

/** Petunjuk di bawah pemilih tanggal timbang. */
export function petunjukBatasMundur(hari: number | undefined | null): string | null {
  return hari && hari >= 1 ? `Paling lama ${hari} hari ke belakang (diatur Pengurus).` : null;
}

type ApiPanggil = <T>(path: string, options?: { method?: 'POST' | 'GET' | 'PATCH' | 'PUT' | 'DELETE'; body?: unknown; timeoutMs?: number }) => Promise<T>;

/**
 * Cek setoran serupa sebelum kirim (POST /waste-transactions/duplicate-check, hanya baca). Galat apa pun diabaikan:
 * pengecekan tidak boleh menghalangi kirim, jadi hasilnya daftar kosong.
 */
export async function cekDuplikat(
  api: ApiPanggil,
  input: { komunitasId: string; anggotaMembershipId?: string; weighedAt?: string; totalWeightKg: number; lines: CreateWasteTransactionInput['lines'] }
): Promise<WasteTransactionDuplicate[]> {
  try {
    const res = await api<WasteTransactionDuplicateCheck>('/waste-transactions/duplicate-check', { method: 'POST', body: input, timeoutMs: 8_000 });
    return res.duplicates ?? [];
  } catch {
    return [];
  }
}

/** Tanggal pendek id-ID dari ISO atau YYYY-MM-DD, mis. "18 Nov" (frame Duplikat terdeteksi 35320). */
export function tanggalPendekId(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(new Date(iso));
}

/** Tanggal timbang lengkap id-ID dari ISO, mis. "Rabu, 18 Nov 2026". */
export function tanggalTimbangPanjangId(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
}

/** Label status setoran serupa di kartu "Sudah tercatat"; null bila status tidak dikenal atau tidak ada. */
export function labelStatusDuplikat(status: string | undefined): { label: string; varian: 'menunggu' | 'terverifikasi' } | null {
  if (status === 'VERIFIED') return { label: 'Terverifikasi', varian: 'terverifikasi' };
  if (status === 'SUBMITTED') return { label: 'Menunggu verifikasi', varian: 'menunggu' };
  return null;
}

/** Teks peringatan duplikat (desain Banner petugas / Duplikat terdeteksi; kalimat dari instruksi pemilik). */
export function pesanDuplikat(d: WasteTransactionDuplicate): string {
  const tglTimbang = d.weighedAt ? ` (tanggal timbang ${tanggalPendekId(d.weighedAt)})` : '';
  return `Setoran serupa sudah dicatat ${formatDateTime(d.createdAt)} oleh ${d.recordedByName ?? 'petugas lain'}${tglTimbang}: ${Number(d.totalWeightKg).toLocaleString('id-ID', { maximumFractionDigits: 2 })} kg · Rp ${formatRupiah(Number(d.totalValue))}. Kirim lagi hanya bila memang setoran baru.`;
}

/** Kunci idempoten: 8-64 karakter [A-Za-z0-9_-] (aturan BE). randomUUID hanya ada di konteks aman; cadangan memakai getRandomValues. */
export function buatKunciIdempoten(): string {
  const c = typeof crypto !== 'undefined' ? crypto : undefined;
  if (c?.randomUUID) return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Angka dari isian teks timbangan (koma atau titik desimal); null bila kosong atau bukan angka. */
export function angkaDariIsian(raw: string | undefined): number | null {
  const t = (raw ?? '').trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Tanggal panjang id-ID untuk kartu setoran, mis. "Selasa, 17 Nov 2026". */
export function tanggalPanjangId(yyyyMmDd: string): string {
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${yyyyMmDd}T12:00:00`));
}

/** Hari ini: biarkan kosong supaya BE memakai waktu sekarang. Tanggal lampau: pukul 12.00 waktu perangkat. */
export function weighedAtDariTanggal(tanggal: string, hariIni: string): string | undefined {
  return tanggal === hariIni ? undefined : new Date(`${tanggal}T12:00:00`).toISOString();
}

export interface BarisTimbangan {
  item: WasteCatalogItemSummary;
  qty: number;
  weighings: number[];
}

/** Baris `lines` untuk POST /waste-transactions; baris yang kategorinya tidak cocok dengan fasilitas komunitas dibuang. */
export function buatBarisSetoran(rows: BarisTimbangan[], facilities: readonly string[] | null | undefined): NonNullable<CreateWasteTransactionInput['lines']> {
  return rows
    .map((r) => {
      const wasteType = wasteTypeForCatalogCategory(r.item.category, facilities);
      if (!wasteType) return null;
      return {
        catalogItemId: r.item.id,
        material: r.item.name,
        wasteType,
        qty: r.qty,
        uom: r.item.uom,
        unitPrice: Number(r.item.currentPrice) || 0,
        ...(r.weighings.length > 0 ? { weighings: r.weighings } : {})
      };
    })
    .filter((l): l is NonNullable<typeof l> => !!l);
}
