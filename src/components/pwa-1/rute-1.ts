/**
 * Rute PWA staf yang sudah dimigrasi ke tema 1.0 dan memakai shell PWA 1.0 (menu bawah 1.0, latar krem/50).
 * Rute lain tetap memakai shell lama tanpa perubahan visual. Tambahkan rute di sini saat halamannya selesai dimigrasi.
 */
export const RUTE_PWA_1: readonly string[] = ['/app/verifikasi', '/app/antrean', '/app/lainnya', '/app/pendataan/koreksi', '/app/scan-qr', '/app/pendataan/catat', '/app/pendataan/kertas', '/app/anggota', '/app/akun', '/app/notifikasi', '/app/kelola', '/app/riwayat', '/app/rekap', '/app/pendataan/setoran-bank', '/app/pendataan/penarikan', '/app/daftar-harga', '/app/pasar/kelola', '/app/pasar/pesanan', '/app/pengetahuan/kelola', '/app/pendataan/olahan', '/app/pendataan/olahan/jenis', '/app/pendataan/olahan/riwayat', '/app/pendataan/olahan/grafik', '/app/pendataan/olahan/produk', '/app/pendataan/statistik', '/app/hadiah/kelola', '/app/event/kelola', '/app/feed', '/app/penjualan'];

/** Rute ber-shell 1.0 yang tidak memakai menu bawah (layar Koreksi/Hapus punya bilah aksi bawah sendiri, tanpa menu: Petugas 1.0 section 33223; Catat penarikan section 33225 memakai bilah aksi bawah). */
export const RUTE_PWA_1_TANPA_MENU: readonly string[] = ['/app/pendataan/koreksi', '/app/pendataan/catat', '/app/pendataan/kertas', '/app/pendataan/setoran-bank', '/app/pendataan/penarikan', '/app/pendataan/olahan', '/app/pendataan/statistik', '/app/akun/ganti-sandi', '/app/akun/perangkat', '/app/penjualan'];

export function tanpaMenuBawah1(pathname: string | null): boolean {
  if (!pathname) return false;
  // Riwayat dan Grafik olahan (Pengurus 1.0 frame 139200, 142991) memakai menu bawah; Jenis dan Jadikan produk punya bilah aksi bawah sendiri.
  if (pathname === '/app/pendataan/olahan/riwayat' || pathname === '/app/pendataan/olahan/grafik') return false;
  // Detail sesi Rekap (/app/rekap/[tanggal]) punya bilah aksi bawah sendiri; daftar Rekap tetap bermenu.
  if (pathname.startsWith('/app/rekap/')) return true;
  return RUTE_PWA_1_TANPA_MENU.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

/**
 * Pilih anggota (/app/scan-qr): Petugas 1.0 memakai menu bawah (frame 33182), Pengurus 1.0 layar penuh tanpa menu (frame 96425).
 */
export function tanpaMenuBawahPeran1(pathname: string | null, peran: string | undefined): boolean {
  if (tanpaMenuBawah1(pathname)) return true;
  // Daftar anggota, Profil anggota (Pengurus 1.0 frame 98219, 98270) dan Anomali (frame 116349, 116670, 118888) layar penuh tanpa menu untuk Pengurus; Petugas tetap bermenu.
  // Katalog dan harga Pengurus punya bilah aksi bawah sendiri (Pengurus 1.0 frame 112075); Petugas hanya lihat dan tetap bermenu.
  // Kelola Hadiah (frame 119985: Aksi bawah Tambah hadiah) dan sub-layar Event (buat, detail, pendaftar: bilah aksi bawah; Daftar Event 134562 tetap bermenu) tanpa menu untuk Pengurus.
  return peran === 'PENGURUS' && !!pathname && (pathname === '/app/scan-qr' || pathname.startsWith('/app/scan-qr/') || pathname === '/app/daftar-harga' || pathname.startsWith('/app/daftar-harga/') || pathname === '/app/pasar/kelola' || pathname.startsWith('/app/pasar/kelola/produk') || pathname.startsWith('/app/pasar/pesanan/') || pathname === '/app/pengetahuan/kelola' || pathname === '/app/anggota' || pathname.startsWith('/app/anggota/') || pathname === '/app/kelola/anomali' || pathname === '/app/kelola/pengaturan/profil' || pathname === '/app/kelola/pengaturan/imbalan' || pathname === '/app/hadiah/kelola' || pathname.startsWith('/app/hadiah/kelola/') || pathname.startsWith('/app/event/kelola/') || pathname === '/app/feed' || pathname === '/app/feed/compose' || pathname === '/app/feed/moderasi' || /^\/app\/feed\/[^/]+\/ubah$/.test(pathname));
}

/** Beranda staf (/app persis; awalan /app mencakup semua rute) memakai shell 1.0 hanya untuk PETUGAS/PENGURUS. */
export function berandaStaf1(pathname: string | null): boolean {
  return pathname === '/app';
}

export function pakaiShellPwa1(pathname: string | null): boolean {
  if (!pathname) return false;
  // Pengurus 1.0 "Catat / Pilih cara" (frame 97069): rute /app/pendataan persis (awalan /app/pendataan mencakup form fasilitas lama, tetap shell lama).
  if (pathname === '/app/pendataan') return true;
  // Form produk Pasar (/app/pasar/kelola/produk/...) kini bergaya 1.0 (Pengurus 1.0 section 25): pengecualian shell lama dilepas.
  return RUTE_PWA_1.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

/**
 * Rute PWA Anggota 1.0 (Anggota 1.0, halaman 18913): shell 1.0 (menu bawah Anggota) hanya bila peran aktif ANGGOTA.
 * Peran lain tetap memakai tampilan lamanya pada rute yang sama. Tambahkan rute di sini saat halamannya selesai dimigrasi.
 */
export const RUTE_ANGGOTA_1: string[] = ['/app/akun', '/app/rating', '/app/pengetahuan', '/app/faq', '/app/setor', '/app/qr-saya', '/app/riwayat', '/app/level', '/app/peringkat', '/app/notifikasi', '/app/pasar', '/app/tabungan', '/app/daftar-harga', '/app/hadiah', '/app/komunitas', '/app/feed', '/app/event', '/app/linkage', '/app/pendataan/olahan'];

export function pakaiShellAnggota1(pathname: string | null): boolean {
  if (!pathname) return false;
  // Beranda (/app) hanya persis: awalan /app mencakup semua rute.
  if (pathname === '/app') return true;
  return RUTE_ANGGOTA_1.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

/**
 * Rute Anggota 1.0 yang dibuka PETUGAS dari menu Lainnya ("lihat saja", keputusan pemilik 9 Des 2026: Petugas juga Anggota): shell 1.0 staf
 * (krem + menu bawah staf, tab Lainnya menyala). Hanya dipakai bila peran aktif PETUGAS; Pengurus dan Anggota tidak terpengaruh.
 * Rute kelola Pasar/Pengetahuan dan Pesanan sudah ada di RUTE_PWA_1 dan dicek lebih dulu.
 */
export const RUTE_LAINNYA_PETUGAS_1: readonly string[] = ['/app/feed', '/app/event', '/app/pasar', '/app/hadiah', '/app/pengetahuan', '/app/peringkat', '/app/linkage'];

export function pakaiShellLainnyaPetugas1(pathname: string | null): boolean {
  if (!pathname) return false;
  // Buat post (/app/feed/compose) bukan bagian lihat saja dan Keranjang Pasar milik Anggota: tetap shell lama.
  if (pathname.startsWith('/app/feed/compose') || pathname.startsWith('/app/pasar/keranjang') || pathname.startsWith('/app/pasar/kelola/produk')) return false;
  // Profil Komunitas (/app/komunitas/[id]) dibuka dari Peringkat: Profil Komunitas Anggota 1.0 di shell staf 1.0 (hanya sub-rute; /app/komunitas persis milik Anggota).
  if (pathname.startsWith('/app/komunitas/')) return true;
  return RUTE_LAINNYA_PETUGAS_1.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

/**
 * Rute yang dibuka PENGURUS dari menu Lainnya 1.0 (Panduan, Peringkat, Jelajah, Pasar) dan Profil Komunitas (dari Peringkat/Jelajah):
 * shell staf 1.0 (krem + menu bawah Pengurus) agar menu tidak berganti ke menu lama. Pasar tetap lihat saja (tanpa keranjang), seperti layar lama.
 * Keranjang, Pesanan saya, dan rute kelola tidak termasuk (milik Anggota atau sudah di RUTE_PWA_1).
 */
const PASAR_BUKAN_LIHAT_PENGURUS = ['keranjang', 'kelola', 'pesanan', 'pesanan-saya'];

export function pakaiShellLainnyaPengurus1(pathname: string | null): boolean {
  if (!pathname) return false;
  if (pathname === '/app/peringkat' || pathname === '/app/linkage') return true;
  if (pathname === '/app/pengetahuan' || (pathname.startsWith('/app/pengetahuan/') && !pathname.startsWith('/app/pengetahuan/kelola'))) return true;
  if (pathname.startsWith('/app/komunitas/')) return true;
  if (pathname === '/app/pasar') return true;
  if (pathname.startsWith('/app/pasar/')) {
    const bagian = pathname.split('/')[3];
    return !!bagian && !PASAR_BUKAN_LIHAT_PENGURUS.includes(bagian) && pathname.split('/').length === 4;
  }
  return false;
}

/** Layar Anggota 1.0 yang punya bilah aksi bawah sendiri, tanpa menu bawah (detail hadiah, detail penukaran; detail event, detail post, buat post bermenu: frame 21457, 21455, 21456). */
export function tanpaMenuAnggota1(pathname: string | null): boolean {
  // Layar Tanpa hak (Anggota) Catat hasil olahan (Petugas 1.0 frame 146723) punya Aksi bawah sendiri, tanpa menu.
  return !!pathname && (pathname.startsWith('/app/akun/ganti-sandi') || pathname.startsWith('/app/akun/perangkat') || pathname.startsWith('/app/hadiah/') || pathname === '/app/pendataan/olahan' || pathname.startsWith('/app/pendataan/olahan/'));
}
