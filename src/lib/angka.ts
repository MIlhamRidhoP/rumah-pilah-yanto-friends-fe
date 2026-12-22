/**
 * Saringan isian angka yang menolak tanda minus secara eksplisit (audit M11/N7): sebelumnya "-5" diam-diam menjadi 5 karena karakter bukan
 * angka dibuang. Sekarang tanda minus tetap dibuang dari nilai, tetapi `negatif` bernilai true sehingga layar menampilkan `PESAN_ANGKA_NEGATIF`.
 */
export const PESAN_ANGKA_NEGATIF = 'Angka tidak boleh negatif.';

/** Harga katalog dan produk Pasar harus lebih dari Rp 0 (BE M6). */
export const PESAN_HARGA_NOL = 'Harga harus lebih dari Rp 0.';

const TANDA_MINUS = /[-−]/;

/** Hanya digit (bilangan bulat). `negatif` true bila isian memuat tanda minus. */
export function saringBulat(mentah: string): { nilai: string; negatif: boolean } {
  return { nilai: mentah.replace(/\D/g, ''), negatif: TANDA_MINUS.test(mentah) };
}

/** Digit, titik, dan koma (desimal gaya Indonesia). `negatif` true bila isian memuat tanda minus. */
export function saringDesimal(mentah: string): { nilai: string; negatif: boolean } {
  return { nilai: mentah.replace(/[^\d.,]/g, ''), negatif: TANDA_MINUS.test(mentah) };
}
