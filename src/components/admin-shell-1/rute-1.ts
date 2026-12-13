/**
 * Rute Admin yang sudah dimigrasi ke tema 1.0 dan memakai shell 1.0 (frame "Admin 1.0 / ... / Normal").
 * Rute lain tetap memakai shell lama. Tambahkan rute di sini saat halamannya selesai dimigrasi.
 */
export const RUTE_ADMIN_1: readonly string[] = ['/admin/dashboard', '/admin/transaksi', '/admin/jejak-audit', '/admin/antrean', '/admin/pengguna', '/admin/katalog', '/admin/hadiah', '/admin/moderasi', '/admin/laporan', '/admin/aturan-poin', '/admin/peringkat', '/admin/event', '/admin/hub', '/admin/pengaturan', '/admin/komunitas', '/admin/penjualan', '/admin/pasar', '/admin/pengolahan', '/admin/anggota'];

/**
 * Rute yang dicocokkan persis (tanpa anak). Komunitas: daftar dan Terhapus sudah 1.0; profil lengkap `/admin/komunitas/:id`
 * belum punya frame dan tetap memakai shell lama. (13 Des, A2: profil :id dan /peta kini 1.0, jadi '/admin/komunitas' masuk RUTE_ADMIN_1 sebagai awalan.)
 */
export const RUTE_ADMIN_1_PERSIS: readonly string[] = ['/admin/komunitas', '/admin/komunitas/riwayat'];

/** Rute yang memakai pemilih periode di header (periode dibaca halamannya dari query URL). */
export const RUTE_PERIODE_1: readonly string[] = ['/admin/transaksi', '/admin/jejak-audit', '/admin/dashboard', '/admin/penjualan', '/admin/pasar', '/admin/pengolahan'];

export function pakaiShell1(pathname: string | null): boolean {
  if (!pathname) return false;
  if (RUTE_ADMIN_1_PERSIS.includes(pathname)) return true;
  return RUTE_ADMIN_1.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

export function pakaiPemilihPeriode(pathname: string | null): boolean {
  if (!pathname) return false;
  return RUTE_PERIODE_1.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}
