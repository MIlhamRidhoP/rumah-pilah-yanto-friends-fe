'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useActiveMembership } from '@/hooks/use-active-membership';

/**
 * Feed dan Event untuk Anggota dipindah ke tab Komunitas (/app/komunitas). Rute lama tetap hidup untuk
 * Petugas dan Pengurus, yang navigasinya belum berubah. Mengembalikan true selama Anggota sedang dialihkan.
 */
export function useAnggotaRedirect(tab: 'feed' | 'event'): boolean {
  const router = useRouter();
  const { membership } = useActiveMembership();
  const isAnggota = membership?.role === 'ANGGOTA';

  useEffect(() => {
    if (isAnggota) router.replace(`/app/komunitas?tab=${tab}`);
  }, [isAnggota, router, tab]);

  return isAnggota;
}
