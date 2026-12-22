/**
 * Logika murni (tanpa React/next-auth) untuk menangani 401 dari BE, supaya bisa diuji sendiri (session-retry.spec.ts).
 *
 * B34: token akses berumur pendek (bawaan 15 menit). Sesi di klien bisa masih memegang token lama, sehingga BE membalas 401 walaupun
 * refresh token masih sah. Pada 401: minta sesi diperbarui SEKALI (server Next memakai refresh token), lalu ulangi permintaan dengan
 * token baru. Sesi baru diakhiri hanya bila pembaruan gagal (UI06: dengan alasan, supaya halaman login bisa menjelaskan).
 */

/** Alasan sesi berakhir yang ditampilkan di halaman login lewat `?sesi=` (tanpa data pribadi). */
export type SessionEndReason = 'dicabut' | 'kedaluwarsa' | 'berakhir';

export const SESSION_END_PARAM = 'sesi';

export const SESSION_END_MESSAGES: Record<SessionEndReason, string> = {
  dicabut: 'Sesi masuk berakhir karena perubahan akun, kata sandi, atau keluar di perangkat lain. Silakan masuk lagi.',
  kedaluwarsa: 'Sesi masuk Anda sudah kedaluwarsa. Silakan masuk lagi.',
  berakhir: 'Sesi masuk Anda sudah berakhir. Silakan masuk lagi.'
};

/** Jalur login sesudah sesi diakhiri paksa. `null` = tanpa pesan (mis. sudah keluar di tab lain). */
export function sessionEndedPath(reason: SessionEndReason | null): string {
  return reason ? `/login?${SESSION_END_PARAM}=${reason}` : '/login';
}

/** Membaca alasan dari query string halaman login; nilai lain diabaikan (tidak pernah memantulkan teks dari URL). */
export function sessionEndMessageFromSearch(search: string): string | null {
  const value = new URLSearchParams(search).get(SESSION_END_PARAM);
  return value && Object.prototype.hasOwnProperty.call(SESSION_END_MESSAGES, value)
    ? SESSION_END_MESSAGES[value as SessionEndReason]
    : null;
}

/**
 * Kode 401 yang berarti "isian salah" (kode 2FA atau kata sandi), bukan sesi mati. BE baru memeriksa isian setelah token diterima, jadi
 * sesi tidak perlu diperbarui dan permintaan tidak boleh diulang: pengulangan menghabiskan jatah percobaan 2FA, dan pembaruan sesi
 * sempat membongkar dialog sehingga pesan galatnya hilang.
 */
const KODE_ISIAN_SALAH: ReadonlySet<string> = new Set(['MFA_CODE_INVALID', 'INVALID_CREDENTIALS']);

/** True bila galat BE ini berarti token ditolak, sehingga sesi perlu diperbarui. */
export function sesiDitolak(status: number, code?: string): boolean {
  return status === 401 && !(code && KODE_ISIAN_SALAH.has(code));
}

export interface RefreshedSession {
  accessToken?: string | null;
  error?: string;
  endReason?: SessionEndReason;
}

export interface SessionRetryDeps<T> {
  token: string | null;
  call: (token: string | null) => Promise<T>;
  isUnauthorized: (err: unknown) => boolean;
  /** Memperbarui sesi (sekali, di-dedupe pemanggil). `null` = tidak ada sesi lagi (cookie sudah hilang). */
  refreshSession: () => Promise<RefreshedSession | null>;
  endSession: (reason: SessionEndReason | null) => void;
  /** RGS04: token yang sudah (hampir) kedaluwarsa diperbarui dulu, supaya permintaan tidak dikirim hanya untuk dibalas 401. */
  isStale?: (token: string) => boolean;
}

/** Token dianggap basi sedikit sebelum `exp`, supaya tidak kedaluwarsa di perjalanan. */
export const TOKEN_STALE_MARGIN_MS = 10_000;

/** Waktu kedaluwarsa (ms) dari payload JWT, atau `null` bila tidak terbaca. Hanya membaca, tidak memverifikasi tanda tangan. */
export function tokenExpiresAt(token: string): number | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
    const payload = JSON.parse(atob(b64)) as { exp?: unknown };
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function isTokenStale(token: string, now: number = Date.now(), marginMs: number = TOKEN_STALE_MARGIN_MS): boolean {
  const exp = tokenExpiresAt(token);
  return exp !== null && now >= exp - marginMs;
}

export async function callWithSessionRetry<T>(deps: SessionRetryDeps<T>): Promise<T> {
  let token = deps.token;
  if (token && deps.isStale?.(token)) {
    // Bila pembaruan gagal, permintaan tetap dikirim dengan token lama; jalur 401 di bawah yang memutuskan keluar.
    const fresh = await deps.refreshSession();
    if (fresh?.accessToken && !fresh.error) token = fresh.accessToken;
  }
  try {
    return await deps.call(token);
  } catch (err) {
    if (!deps.isUnauthorized(err)) throw err;
    if (!token) {
      deps.endSession(null);
      throw err;
    }

    const fresh = await deps.refreshSession();
    if (!fresh) {
      deps.endSession(null);
      throw err;
    }
    if (fresh.error || !fresh.accessToken) {
      deps.endSession(fresh.endReason ?? 'berakhir');
      throw err;
    }
    // Sesi masih sah dengan token yang sama: 401 ini galat domain (mis. "Kata sandi salah"), bukan sesi mati. Jangan keluarkan pengguna.
    if (fresh.accessToken === token) throw err;

    // Diulang sekali saja. 401 lagi dengan token yang baru diperbarui juga dianggap galat domain.
    return deps.call(fresh.accessToken);
  }
}

/** Menggabungkan pemanggilan yang bersamaan menjadi satu (mis. beberapa query 401 sekaligus hanya memicu satu pembaruan sesi). */
export function singleFlight<R>(fn: () => Promise<R>): () => Promise<R> {
  let inflight: Promise<R> | null = null;
  return () => {
    if (!inflight) {
      inflight = fn().finally(() => {
        inflight = null;
      });
    }
    return inflight;
  };
}
