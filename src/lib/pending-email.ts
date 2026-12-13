/**
 * A21: email yang sedang diverifikasi (daftar akun / lupa sandi) disimpan di sessionStorage, bukan di URL (`?email=`), supaya tidak
 * tercatat di riwayat peramban, log server, atau header Referer. Pola sama dengan token MFA dan token reset sandi.
 * sessionStorage bisa tidak tersedia (mode privat ketat): pembacaan/penulisan dibungkus try/catch dan gagal diam-diam.
 */
export const REGISTER_EMAIL_STORAGE_KEY = 'rp.register.email';
export const RESET_EMAIL_STORAGE_KEY = 'rp.reset.email';
/** UA28/UX20: email dan pesan keberhasilan untuk halaman masuk setelah verifikasi email (dibaca sekali lalu dihapus). */
export const LOGIN_EMAIL_STORAGE_KEY = 'rp.login.email';
export const LOGIN_NOTICE_STORAGE_KEY = 'rp.login.notice';

export function savePendingEmail(key: string, email: string): void {
  try {
    sessionStorage.setItem(key, email);
  } catch {
    // diabaikan: halaman verifikasi akan meminta pengguna mengulang dari awal
  }
}

export function readPendingEmail(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function clearPendingEmail(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // diabaikan
  }
}
