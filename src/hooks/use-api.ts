'use client';

import { getSession, useSession } from 'next-auth/react';
import type { Session } from 'next-auth';
import { useCallback, useEffect, useRef } from 'react';
import { apiFetch, apiFetchBerkas, ApiError, MEMBERSHIP_INACTIVE_CODE, MUST_CHANGE_PASSWORD_CODE, type BerkasUnduhan } from '@/lib/api-client';
import { toast } from 'sonner';
import { endSession, isSessionEnding } from '@/lib/session-end';
import { callWithSessionRetry, isTokenStale, sesiDitolak, type RefreshedSession } from '@/lib/session-retry';
import { dedupeWrite, writeRequestKey } from '@/lib/write-dedupe';

type UpdateSession = (data?: unknown) => Promise<Session | null>;

// Satu pembaruan sesi untuk semua query yang 401 bersamaan (state modul, dibagi semua pemakai hook ini).
let pendingRefresh: Promise<RefreshedSession | null> | null = null;
function refreshSessionOnce(update: UpdateSession): Promise<RefreshedSession | null> {
  if (isSessionEnding()) return Promise.resolve(null);
  if (!pendingRefresh) {
    // `{ refresh: true }` memicu pullAuthUser di server (src/server/auth/config.ts): /auth/me, dan bila token akses ditolak, /auth/refresh.
    pendingRefresh = update({ refresh: true })
      .catch(() => null)
      .finally(() => {
        pendingRefresh = null;
      });
  }
  return pendingRefresh;
}

// 403 bisa berarti peran/keanggotaan baru saja dicabut orang lain (tanpa logout). Perbarui sesi supaya AccessChangeNotice memberi
// tahu pengguna dan menyesuaikan halaman; dibatasi supaya 403 biasa (aturan bisnis) tidak memicu pembaruan beruntun.
const FORBIDDEN_REFRESH_MS = 15_000;
let lastForbiddenRefresh = 0;
function refreshAfterForbidden(update: UpdateSession): void {
  const now = Date.now();
  if (now - lastForbiddenRefresh < FORBIDDEN_REFRESH_MS) return;
  lastForbiddenRefresh = now;
  void refreshSessionOnce(update);
}

// Sandi sementara: BE membalas 403 { data.code: MUST_CHANGE_PASSWORD } untuk semua endpoint ber-JWT selain GET /auth/me, PATCH
// /auth/change-password, POST /auth/logout. Sesi disegarkan dulu (flag di cookie ikut true, sehingga middleware setuju), lalu pindah ke
// /ganti-sandi. Anti-loop: sekali per halaman, dan tidak berbuat apa-apa bila sudah di /ganti-sandi.
let alihkanKeGantiSandi = false;
function keLayarGantiSandi(update: UpdateSession): void {
  if (alihkanKeGantiSandi || typeof window === 'undefined' || window.location.pathname === '/ganti-sandi') return;
  alihkanKeGantiSandi = true;
  void refreshSessionOnce(update).finally(() => window.location.assign('/ganti-sandi'));
}

function useJalankanDenganSesi() {
  const { data: session, status, update } = useSession();
  const token = session?.accessToken ?? null;
  // Lewat ref supaya identitas fungsi tetap hanya bergantung pada token (dipakai di deps efek di beberapa halaman).
  const updateRef = useRef(update);
  useEffect(() => {
    updateRef.current = update;
  }, [update]);

  return useCallback(
    async <T,>(call: (t: string | null) => Promise<T>): Promise<T> => {
      if (isSessionEnding()) {
        throw new ApiError('Sesi sedang diakhiri', 0);
      }
      const startToken = token ?? (status === 'loading' ? ((await getSession())?.accessToken ?? null) : null);
      if (isSessionEnding()) {
        throw new ApiError('Sesi sedang diakhiri', 0);
      }
      try {
        return await callWithSessionRetry<T>({
          token: startToken,
          call,
          isUnauthorized: (err) => !isSessionEnding() && err instanceof ApiError && sesiDitolak(err.status, err.code),
          refreshSession: () => refreshSessionOnce(updateRef.current),
          endSession,
          // RGS04: semua permintaan dengan token basi menunggu satu pembaruan sesi yang sama, bukan berangkat lalu 401 bersamaan.
          isStale: (t) => !isSessionEnding() && isTokenStale(t)
        });
      } catch (err) {
        if (isSessionEnding()) throw err;
        if (err instanceof ApiError && err.status === 403 && err.code === MUST_CHANGE_PASSWORD_CODE) {
          keLayarGantiSandi(updateRef.current);
        } else if (err instanceof ApiError && err.status === 403 && err.code === MEMBERSHIP_INACTIVE_CODE) {
          // Anggota dinonaktifkan Pengurus: semua tulis ditolak. Tampilkan pesan BE sekali (pagar toast ganda menggabung toast pemanggil
          // yang berteks sama) dan segarkan sesi supaya Beranda masuk mode baca-saja tanpa harus login ulang.
          toast.error(err.message);
          if (startToken) refreshAfterForbidden(updateRef.current);
        } else if (err instanceof ApiError && err.status === 403 && startToken) refreshAfterForbidden(updateRef.current);
        throw err;
      }
    },
    [token, status]
  );
}

/**
 * Returns a fetch function pre-bound with the current session's access token.
 * Use inside React Query queryFn/mutationFn: `const api = useApi(); useQuery({queryFn: () => api('/rewards')})`
 *
 * B34: 401 tidak lagi langsung mengeluarkan pengguna. Token akses di sesi klien bisa sudah kedaluwarsa (15 menit) walau refresh token
 * masih sah, jadi sesi diperbarui sekali lalu permintaan diulang. Pengguna baru dikeluarkan bila pembaruan gagal (akun dinonaktifkan,
 * tokenVersion naik, refresh token kedaluwarsa), dengan alasan untuk halaman login (UI06).
 * A03: bila sesi masih dimuat (reload/buka langsung), tunggu sesi dulu, jangan kirim permintaan tanpa token.
 */
export function useApi() {
  const jalankan = useJalankanDenganSesi();
  return useCallback(
    <T,>(path: string, options?: Parameters<typeof apiFetch<T>>[1]): Promise<T> =>
      // RGS01: permintaan tulis identik yang masih berjalan (klik ganda) tidak dikirim lagi; lihat lib/write-dedupe.ts.
      dedupeWrite(writeRequestKey(path, options), () => jalankan((t) => apiFetch<T>(path, { ...options, token: t }))),
    [jalankan]
  );
}

/** Seperti `useApi` tetapi untuk GET yang menjawab berkas (mis. ekspor CSV): token dan pembaruan sesi sama, hasil berupa blob. */
export function useApiBerkas() {
  const jalankan = useJalankanDenganSesi();
  return useCallback(
    (path: string, query?: Record<string, string | number | boolean | undefined>): Promise<BerkasUnduhan> =>
      jalankan((t) => apiFetchBerkas(path, { token: t, query })),
    [jalankan]
  );
}
