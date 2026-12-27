import { ApiError } from '@/lib/api-client';

/** Aturan unggah gambar di klien, sama dengan BE (POST /media/upload): JPEG, PNG, GIF, WebP, maksimal 10 MB. */
export const TIPE_FOTO = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
export const MAKS_FOTO_BYTE = 10 * 1024 * 1024;
/** Nilai atribut `accept` untuk semua input berkas foto (satu daftar dengan TIPE_FOTO). */
export const ACCEPT_FOTO = TIPE_FOTO.join(',');

/** Pesan galat bila berkas bukan gambar yang diterima atau terlalu besar; null bila sah. */
export function periksaFoto(file: File): string | null {
  if (!TIPE_FOTO.includes(file.type)) return 'Pilih berkas gambar JPG, PNG, GIF, atau WebP.';
  if (file.size > MAKS_FOTO_BYTE) return 'Foto terlalu besar. Maksimal 10 MB.';
  return null;
}

/** Pesan galat bila isi berkas tidak bisa dibaca sebagai gambar (mis. dokumen yang dinamai .jpg); null bila sah. Dipanggil sebelum pratinjau. */
export async function periksaIsiFoto(file: File): Promise<string | null> {
  if (typeof createImageBitmap !== 'function') return null;
  try {
    (await createImageBitmap(file)).close();
    return null;
  } catch {
    return 'Berkas ini bukan gambar atau rusak. Pilih foto lain.';
  }
}

/** Galat validasi klien (jenis atau ukuran) yang pesannya aman ditampilkan apa adanya. */
export class GalatFoto extends Error {}

/** Melempar GalatFoto bila berkas tidak sah; dipakai di awal unggahan yang galatnya ditangkap `pesanGalatUnggah`. Batas sama dengan BE (MAX_UPLOAD_BYTES = 10 MB). */
export function pastikanFoto(file: File): void {
  const salah = periksaFoto(file);
  if (salah) throw new GalatFoto(salah);
}

/**
 * Pesan untuk galat unggah foto (POST /media/upload): 429 dari pembatas unggah BE diberi kalimat seragam, 413 (berkas terlalu besar)
 * memakai pesan umum, galat lain dari BE (mis. 403 entityId tidak sesuai, 400 bukan gambar) tampil apa adanya; selain itu `cadangan`.
 */
export function pesanGalatUnggah(err: unknown, cadangan: string): string {
  if (err instanceof GalatFoto) return err.message;
  if (err instanceof ApiError) {
    if (err.status === 429) return 'Terlalu banyak unggahan, coba sebentar lagi.';
    if (err.status === 413) return 'Foto terlalu besar. Maksimal 10 MB.';
    return err.message || cadangan;
  }
  return cadangan;
}
