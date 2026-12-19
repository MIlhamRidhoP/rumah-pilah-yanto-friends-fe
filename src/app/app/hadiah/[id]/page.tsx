'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { HadiahDetail1 } from '@/components/anggota-1/hadiah';
import { useActiveMembership } from '@/hooks/use-active-membership';

export default function HadiahDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { membership, bacaSaja } = useActiveMembership();
  const router = useRouter();
  const bukanAnggota = !!membership && membership.role !== 'ANGGOTA' && membership.role !== 'PETUGAS';
  useEffect(() => {
    if (bukanAnggota) router.replace('/app/tabungan');
  }, [bukanAnggota, router]);
  if (membership?.role !== 'ANGGOTA' && membership?.role !== 'PETUGAS') return null;
  // Anggota nonaktif (baca-saja) hanya melihat katalog; tombol Tukar disembunyikan lewat mode lihat saja.
  return <HadiahDetail1 id={id} lihatSaja={membership?.role === 'PETUGAS' || bacaSaja} />;
}
