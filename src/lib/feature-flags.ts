/**
 * B29: Lapor Mandiri. Server (BE `SELF_REPORT_ENABLED`, bawaan MATI) yang menentukan; nilai FE ini hanya menyembunyikan jalan
 * masuk dan mengalihkan halaman supaya pengguna tidak mengisi form yang pasti ditolak 403. Nyalakan keduanya bersamaan:
 * hanya string persis `true` yang menyalakan. Dibaca saat build/dev start (NEXT_PUBLIC_*).
 */
export const SELF_REPORT_ENABLED = process.env.NEXT_PUBLIC_SELF_REPORT_ENABLED === 'true';
