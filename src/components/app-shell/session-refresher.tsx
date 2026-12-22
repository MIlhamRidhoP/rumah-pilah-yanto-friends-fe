'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { tandaAkses, type SumberAkses } from '@/lib/access-change';
import { WAITING_POLL_MS } from '@/lib/query-keys';
import { isSessionEnding } from '@/lib/session-end';

const THROTTLE_MS = 30_000;

/**
 * Re-pulls the session (memberships, role) from the backend whenever the app regains
 * focus. A user who was approved into a komunitas — or had their role changed — while
 * the app was backgrounded then sees the right view on reopen, without logging out.
 * Juga saat pindah halaman (dibatasi THROTTLE_MS), supaya perubahan peran oleh pengguna lain terlihat tanpa menunggu fokus ulang
 * (AccessChangeNotice memberi tahu pengguna). Dipasang di shell /app dan konsol /admin.
 * Pengguna yang diam di satu halaman atau memuat ulang halaman: GET /auth/me dibaca saat dibuka lalu tiap WAITING_POLL_MS selama tab
 * terlihat, dan sesi hanya diperbarui bila aksesnya memang berbeda (update() membuat status sesi sempat 'loading').
 */
export function SessionRefresher() {
  const { data: session, status, update } = useSession();
  const api = useApi();
  const pathname = usePathname();
  const lastRunRef = useRef(0);
  const firstPathRef = useRef(true);
  const userRef = useRef(session?.user);
  userRef.current = session?.user;

  const akses = useQuery({
    queryKey: ['akses-sesi', session?.user?.id],
    queryFn: () => api<SumberAkses>('/auth/me'),
    enabled: status === 'authenticated' && !session?.error && !isSessionEnding(),
    staleTime: 0,
    refetchInterval: WAITING_POLL_MS
  });
  // Dipicu per jawaban server (dataUpdatedAt), bukan per perubahan sesi, jadi paling banyak satu pembaruan per pengecekan.
  useEffect(() => {
    if (isSessionEnding() || !akses.data || !userRef.current) return;
    if (tandaAkses(akses.data) === tandaAkses(userRef.current)) return;
    lastRunRef.current = Date.now();
    void update({ refresh: true });
    // update berganti identitas tiap sesi berubah; sengaja tidak jadi dependensi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [akses.dataUpdatedAt]);

  useEffect(() => {
    if (status !== 'authenticated') return;

    const refresh = () => {
      if (isSessionEnding()) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastRunRef.current < THROTTLE_MS) return;
      lastRunRef.current = now;
      void update({ refresh: true });
    };

    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [status, update]);

  useEffect(() => {
    if (status !== 'authenticated') return;
    // Halaman pertama sudah memakai sesi yang baru dimuat; cek ulang hanya saat pindah halaman.
    if (firstPathRef.current) {
      firstPathRef.current = false;
      lastRunRef.current = Date.now();
      return;
    }
    if (isSessionEnding()) return;
    const now = Date.now();
    if (now - lastRunRef.current < THROTTLE_MS) return;
    lastRunRef.current = now;
    void update({ refresh: true });
  }, [pathname, status, update]);

  return null;
}
