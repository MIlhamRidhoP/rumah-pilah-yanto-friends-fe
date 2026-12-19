/**
 * K3: nama (profil, komunitas, produk, hadiah, event, anggota) tidak boleh memuat `<` atau `>`, sama dengan BE (`TanpaTandaKurung`).
 * B-10/N-4: nama juga tidak boleh memuat karakter kendali, pengarah teks (bidi), lebar-nol, atau karakter tak terlihat lain, sama dengan
 * BE (`KARAKTER_TAK_TAMPAK` dan `variationSelectorMenyamar` di `common/validation.ts`; ubah di sini HARUS diikuti BE).
 * Pemeriksaan klien hanya mempercepat umpan balik; BE tetap pemutus akhir.
 */
export const PESAN_NAMA_TANDA_KURUNG = 'Nama tidak boleh memuat karakter < atau >';
export const PESAN_NAMA_TAK_TAMPAK = 'Nama tidak boleh memuat karakter kendali atau karakter tak terlihat';

export function namaMemuatTandaKurung(nama: string): boolean {
  return /[<>]/.test(nama);
}

/**
 * Salinan IDENTIK `KARAKTER_TAK_TAMPAK` BE: kendali C0/C1, bidi, lebar-nol, pengisi Hangul, braille kosong, tag Unicode, dan variation
 * selector U+FE00-FE0E / U+E0100-E01EF. U+FE0F ditangani terpisah (`variationSelectorMenyamar`).
 */
export const KARAKTER_TAK_TAMPAK =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u001F\u007F-\u009F\u00AD\u061C\u115F\u1160\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\u2800\u3164\uFEFF\uFFA0\u{E0000}-\u{E007F}]|\u034F|[\uFE00-\uFE0E]|[\u{E0100}-\u{E01EF}]/u;

/** True bila ada U+FE0F yang TIDAK menempel pada piktograf emoji/dasar keycap (0-9, #, *): dipakai menyamarkan nama. */
export function variationSelectorMenyamar(s: string): boolean {
  if (!s.includes('️')) return false;
  return s.replace(/(?:\p{Extended_Pictographic}|[0-9#*])️/gu, '').includes('️');
}

/** True bila nama memuat karakter kendali/tak terlihat (aturan BE `tanpaKarakterTakTampak`). */
export function namaMemuatKarakterTakTampak(nama: string): boolean {
  return KARAKTER_TAK_TAMPAK.test(nama) || variationSelectorMenyamar(nama);
}

/** Pesan galat bila nama memuat `<`/`>` atau karakter tak terlihat, selain itu null. */
export function masalahTandaKurung(nama: string): string | null {
  if (namaMemuatTandaKurung(nama)) return PESAN_NAMA_TANDA_KURUNG;
  if (namaMemuatKarakterTakTampak(nama)) return PESAN_NAMA_TAK_TAMPAK;
  return null;
}
