import { ApiError } from './api-client';

/**
 * Kode galat auth dari BE (`data.code`). Tipe lokal FE; tidak memakai packages/types.
 * BE lama belum mengirim `code`, jadi `kodeGalatAuth` jatuh ke pemetaan teks pesan yang sudah ada.
 */
export type KodeGalatAuth =
  | 'EMAIL_TAKEN'
  | 'PHONE_TAKEN'
  | 'OTP_INVALID'
  | 'EMAIL_ALREADY_VERIFIED'
  | 'RESET_TOKEN_INVALID'
  | 'RESET_TOKEN_EXPIRED'
  | 'RATE_LIMITED'
  | 'MFA_CODE_INVALID'
  | 'MFA_LOCKED'
  | 'MFA_SESSION_INVALID'
  | 'KOMUNITAS_PENDING'
  | 'KOMUNITAS_REJECTED'
  | 'JARINGAN';

const KODE_DIKENAL: ReadonlySet<string> = new Set<KodeGalatAuth>([
  'EMAIL_TAKEN',
  'PHONE_TAKEN',
  'OTP_INVALID',
  'EMAIL_ALREADY_VERIFIED',
  'RESET_TOKEN_INVALID',
  'RESET_TOKEN_EXPIRED',
  'RATE_LIMITED',
  'MFA_CODE_INVALID',
  'MFA_LOCKED',
  'MFA_SESSION_INVALID',
  'KOMUNITAS_PENDING',
  'KOMUNITAS_REJECTED'
]);

/** Status 0 = tidak ada jawaban server. Selain itu: `code` BE bila ada, kalau tidak dari teks pesan BE lama. */
export function kodeGalatAuth(err: unknown): KodeGalatAuth | null {
  if (!(err instanceof ApiError)) return null;
  if (err.status === 0) return 'JARINGAN';
  if (err.code && KODE_DIKENAL.has(err.code)) return err.code as KodeGalatAuth;
  const pesan = err.message.toLowerCase();
  if (err.status === 429) return 'RATE_LIMITED';
  if (pesan === 'email sudah terdaftar') return 'EMAIL_TAKEN';
  if (pesan === 'nomor telepon sudah terdaftar') return 'PHONE_TAKEN';
  if (pesan.includes('sudah terverifikasi')) return 'EMAIL_ALREADY_VERIFIED';
  if (pesan.includes('tidak valid atau sudah kedaluwarsa') && pesan.includes('kode')) return 'OTP_INVALID';
  return null;
}

/** Lama tunggu galat 429: `retryAfterSeconds` BE, kalau tidak dari teks "dalam N detik". */
export function detikTunggu(err: unknown): number | null {
  if (!(err instanceof ApiError)) return null;
  if (typeof err.retryAfterSeconds === 'number' && err.retryAfterSeconds > 0) return err.retryAfterSeconds;
  const dariTeks = Number(/dalam (\d+) detik/.exec(err.message)?.[1]);
  return Number.isFinite(dariTeks) && dariTeks > 0 ? dariTeks : null;
}

export const PESAN_JARINGAN = 'Tidak bisa terhubung. Periksa koneksi Anda lalu coba lagi.';

export function pesanTerlaluBanyak(detik: number | null): string {
  return detik ? `Terlalu banyak percobaan. Coba lagi dalam ${detik} detik.` : 'Terlalu banyak percobaan. Coba lagi beberapa saat lagi.';
}

/** "ag***@contoh.id" (frame Verifikasi email). */
export function samarkanEmail(email: string): string {
  const [nama, domain] = email.split('@');
  if (!domain) return email;
  return `${nama.slice(0, 2)}***@${domain}`;
}

/*
 * Batas kirim kode (BE: maks 3 kode per jam per akun; kode yang melewati batas TIDAK dikirim dan BE tetap menjawab sukses).
 * BE tidak punya kode RESEND_LIMIT_REACHED, jadi FE menghitung sendiri per email di localStorage (tiap kode yang berhasil diminta).
 */
export const JEDA_KIRIM_ULANG_DETIK = 60;
export const BATAS_KIRIM_PER_JAM = 3;
const SATU_JAM_MS = 60 * 60 * 1000;

const parsedOtpTtl = Number(process.env.NEXT_PUBLIC_OTP_TTL_MINUTES);
/** Masa berlaku OTP yang ditampilkan pada layar verifikasi (menit, selaras dengan OTP_TTL_MINUTES di BE). */
export const OTP_TTL_MENIT = Number.isInteger(parsedOtpTtl) && parsedOtpTtl >= 1 && parsedOtpTtl <= 60 ? parsedOtpTtl : 10;

export type JenisKirim = 'daftar' | 'reset';

function kunciKirim(jenis: JenisKirim, email: string): string {
  let h = 5381;
  for (const c of email.trim().toLowerCase()) h = ((h << 5) + h + c.charCodeAt(0)) | 0;
  return `rp.kirim.${jenis}.${(h >>> 0).toString(36)}`;
}

function bacaKirim(jenis: JenisKirim, email: string): number[] {
  try {
    const mentah = JSON.parse(localStorage.getItem(kunciKirim(jenis, email)) ?? '[]') as unknown;
    const sekarang = Date.now();
    return Array.isArray(mentah) ? mentah.filter((t): t is number => typeof t === 'number' && sekarang - t < SATU_JAM_MS) : [];
  } catch {
    return [];
  }
}

/** Catat satu kode yang baru berhasil diminta. */
export function catatKirim(jenis: JenisKirim, email: string): void {
  try {
    localStorage.setItem(kunciKirim(jenis, email), JSON.stringify([...bacaKirim(jenis, email), Date.now()]));
  } catch {
    // diabaikan: tanpa localStorage batas hanya ditegakkan BE
  }
}

export function batasKirimTercapai(jenis: JenisKirim, email: string): boolean {
  return bacaKirim(jenis, email).length >= BATAS_KIRIM_PER_JAM;
}

/** Sisa detik jeda kirim ulang sejak kode terakhir diminta (0 bila sudah boleh). */
export function sisaJedaKirim(jenis: JenisKirim, email: string): number {
  const daftar = bacaKirim(jenis, email);
  if (daftar.length === 0) return 0;
  const lewat = (Date.now() - Math.max(...daftar)) / 1000;
  return Math.max(0, Math.ceil(JEDA_KIRIM_ULANG_DETIK - lewat));
}

/** Nama untuk sapaan di layar Berhasil (sessionStorage, dihapus setelah dibaca). */
export const REGISTER_NAME_STORAGE_KEY = 'rp.register.name';
