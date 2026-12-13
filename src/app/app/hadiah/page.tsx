'use client';

import { Suspense, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { HadiahAnggota1 } from '@/components/anggota-1/hadiah';
import { useActiveMembership } from '@/hooks/use-active-membership';

/** Hadiah & Penukaran hanya ada di tampilan Anggota 1.0; Petugas melihat katalog saja (menu Lainnya); Pengurus diarahkan ke Tabungan (tab Poin) yang sudah ada. */
export default function HadiahPage() {
  const { membership } = useActiveMembership();
  const router = useRouter();
  const bukanAnggota = !!membership && membership.role !== 'ANGGOTA' && membership.role !== 'PETUGAS';
  useEffect(() => {
    if (bukanAnggota) router.replace('/app/tabungan');
  }, [bukanAnggota, router]);
  if (membership?.role !== 'ANGGOTA' && membership?.role !== 'PETUGAS') return null;
  return (
    <Suspense fallback={null}>
      <HadiahAnggota1 lihatSaja={membership?.role === 'PETUGAS'} />
    </Suspense>
  );
}
