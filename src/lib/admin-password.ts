/**
 * UD07: kebijakan kata sandi yang diisi admin (Tambah Pengguna, Setel Ulang Kata Sandi, Buat akun Admin Wilayah), disamakan dengan DTO BE
 * (`@MinLength(6)`, `@MaxLength(72)` pada CreateAdminUserDto, ResetUserPasswordDto, AddMemberDto). Panjang dihitung dari teks apa adanya
 * (tanpa trim), sama seperti BE. Mengubah kebijakan (mis. minimal 12 untuk admin, cek sandi bocor) adalah keputusan tim dan harus diubah di
 * BE dulu.
 */
export const ADMIN_PASSWORD_MIN = 6;
export const ADMIN_PASSWORD_MAX = 72;

export const ADMIN_PASSWORD_HINT = `${ADMIN_PASSWORD_MIN} sampai ${ADMIN_PASSWORD_MAX} karakter`;

/** Pesan galat bila sandi tidak memenuhi kebijakan BE, atau null bila sah. Kolom kosong dianggap belum diisi (null). */
export function adminPasswordProblem(password: string): string | null {
  if (password.length === 0) return null;
  if (password.length < ADMIN_PASSWORD_MIN) return `Kata sandi minimal ${ADMIN_PASSWORD_MIN} karakter`;
  if (password.length > ADMIN_PASSWORD_MAX) return `Kata sandi maksimal ${ADMIN_PASSWORD_MAX} karakter`;
  return null;
}

export function isAdminPasswordValid(password: string): boolean {
  return password.length > 0 && adminPasswordProblem(password) === null;
}
