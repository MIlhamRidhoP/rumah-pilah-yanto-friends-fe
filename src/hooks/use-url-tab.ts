'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * UA06: tab yang disimpan di URL (`?tab=`), supaya F5 dan Back kembali ke tab yang sama dan tautannya bisa dibagikan.
 * Dibaca setelah hidrasi (tanpa useSearchParams, jadi halaman tidak perlu Suspense); nilai bawaan tidak ditulis ke URL.
 * Memakai history.replaceState (didukung App Router Next 14.1+), jadi tidak menambah entri riwayat.
 */
export function useUrlTab<T extends string>(allowed: readonly T[], fallback: T, key = 'tab'): [T, (next: T) => void] {
  const [tab, setTabState] = useState<T>(fallback);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get(key);
    const match = allowed.find((t) => t === fromUrl);
    if (match) setTabState(match);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const setTab = useCallback(
    (next: T) => {
      setTabState(next);
      const url = new URL(window.location.href);
      if (next === fallback) url.searchParams.delete(key);
      else url.searchParams.set(key, next);
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    },
    [fallback, key]
  );

  return [tab, setTab];
}
