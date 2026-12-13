'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { DetailPenukaran1 } from '@/components/anggota-1/hadiah';
import { useActiveMembership } from '@/hooks/use-active-membership';

export default function DetailPenukaranPage() {
  const { id } = useParams<{ id: string }>();
  const { membership } = useActiveMembership();
  const router = useRouter();
  const bukanAnggota = !!membership && membership.role !== 'ANGGOTA';
  useEffect(() => {
    if (bukanAnggota) router.replace(membership?.role === 'PETUGAS' ? '/app/hadiah' : '/app/tabungan');
  }, [bukanAnggota, membership?.role, router]);
  if (membership?.role !== 'ANGGOTA') return null;
  return <DetailPenukaran1 id={id} />;
}
