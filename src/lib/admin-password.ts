import { masalahSandiBaru, SANDI_MAX, SANDI_MIN } from '@/lib/sandi';

/**
 * UD07 + K5: kebijakan kata sandi yang diisi admin (Tambah Pengguna, Setel Ulang Kata Sandi, Buat akun Admin Wilayah), disamakan dengan DTO BE
 * (`SandiBaru`: 8-128 karakter, bukan sandi umum; lihat lib/sandi.ts). Panjang efektif dihitung setelah trim (spasi di pinggir tidak dihitung), sama seperti BE.
 * Mengubah kebijakan adalah keputusan tim dan harus diubah di BE dulu.
 */
export const ADMIN_PASSWORD_MIN = SANDI_MIN;
export const ADMIN_PASSWORD_MAX = SANDI_MAX;

export const ADMIN_PASSWORD_HINT = `Minimal ${ADMIN_PASSWORD_MIN} karakter, bukan sandi umum`;

/** Pesan galat bila sandi tidak memenuhi kebijakan BE, atau null bila sah. Kolom kosong dianggap belum diisi (null). */
export function adminPasswordProblem(password: string): string | null {
  const masalah = masalahSandiBaru(password);
  return masalah;
}

export function isAdminPasswordValid(password: string): boolean {
  return password.length > 0 && adminPasswordProblem(password) === null;
}
