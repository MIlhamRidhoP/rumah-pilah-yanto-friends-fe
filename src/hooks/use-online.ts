'use client';

import { useSyncExternalStore } from 'react';

function berlangganan(callback: () => void) {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

/** Status koneksi peramban (navigator.onLine + peristiwa online/offline). Di server dianggap online supaya tidak ada ketidakcocokan hidrasi. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    berlangganan,
    () => navigator.onLine,
    () => true
  );
}
