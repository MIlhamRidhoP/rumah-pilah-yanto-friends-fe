'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * UD29: setelah aksi berhasil, tombol lawannya muncul di posisi yang sama (mis. "Aktifkan Kembali" -> "Suspend Komunitas"). Jeda singkat
 * mencegah klik ganda membalik aksi yang baru dijalankan.
 */
export function useActionCooldown(ms = 1500): [boolean, () => void] {
  const [cooling, setCooling] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => (timer.current ? clearTimeout(timer.current) : undefined), []);
  const start = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setCooling(true);
    timer.current = setTimeout(() => setCooling(false), ms);
  }, [ms]);
  return [cooling, start];
}
