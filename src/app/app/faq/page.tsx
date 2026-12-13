'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { FaqAnggota1 } from '@/components/anggota-1/pengetahuan';
import { useActiveMembership, useTanpaKomunitas } from '@/hooks/use-active-membership';

/** Anggota 1.0 / FAQ (frame 21960). Peran lain tetap memakai daftar FAQ lama di /app/pengetahuan?jenis=FAQ. */
export default function FaqPage() {
  const router = useRouter();
  const { membership } = useActiveMembership();
  const tanpaKomunitas = useTanpaKomunitas();
  const anggota = membership?.role === 'ANGGOTA' || tanpaKomunitas;
  useEffect(() => {
    if (membership && !anggota) router.replace('/app/pengetahuan?jenis=FAQ');
  }, [membership, anggota, router]);
  if (!anggota) return null;
  return (
    <div>
      <AppBarDetail1 judul="FAQ" onKembali={() => router.push('/app')} />
      <FaqAnggota1 />
    </div>
  );
}
