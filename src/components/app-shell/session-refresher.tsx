'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { isSessionEnding } from '@/lib/session-end';

const THROTTLE_MS = 30_000;

/**
 * Re-pulls the session (memberships, role) from the backend whenever the app regains
 * focus. A user who was approved into a komunitas — or had their role changed — while
 * the app was backgrounded then sees the right view on reopen, without logging out.
 * Juga saat pindah halaman (dibatasi THROTTLE_MS), supaya perubahan peran oleh pengguna lain terlihat tanpa menunggu fokus ulang
 * (AccessChangeNotice memberi tahu pengguna). Dipasang di shell /app dan konsol /admin.
 */
export function SessionRefresher() {
  const { status, update } = useSession();
  const pathname = usePathname();
  const lastRunRef = useRef(0);
  const firstPathRef = useRef(true);

  useEffect(() => {
    if (status !== 'authenticated') return;

    const refresh = () => {
      if (isSessionEnding()) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (isSessionEnding()) return;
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
