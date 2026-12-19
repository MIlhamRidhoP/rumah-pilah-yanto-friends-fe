'use client';

import { useRef } from 'react';
import { useSession } from 'next-auth/react';

/**
 * R-7: `useSession().status` sempat 'loading' setiap sesi diperbarui (fokus ulang, kembali online, 403). Layout pagar yang mengganti
 * isinya dengan "Memuat..." saat itu membongkar halaman di dalamnya, sehingga wizard kembali ke langkah awal. Hook ini mengembalikan
 * status sesi yang "dikunci": sekali sesi pernah `authenticated` selama layout hidup, pembaruan berikutnya tidak lagi dianggap
 * 'loading' (anak tetap terpasang). Keluar sesungguhnya (`unauthenticated`) tetap diteruskan.
 */
export function useStatusSesiStabil(): 'loading' | 'authenticated' | 'unauthenticated' {
  const { status } = useSession();
  const pernahSiap = useRef(false);
  if (status === 'authenticated') pernahSiap.current = true;
  if (status === 'unauthenticated') pernahSiap.current = false;
  return status === 'loading' && pernahSiap.current ? 'authenticated' : status;
}
