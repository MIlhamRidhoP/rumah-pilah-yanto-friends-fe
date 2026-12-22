'use client';

import { DetailSetoranAnggota1 } from '@/components/anggota-1/riwayat';
import { DetailSetoranStaf1 } from '@/components/staf-1/riwayat';
import { useActiveMembership } from '@/hooks/use-active-membership';

/** Peran aktif ANGGOTA memakai Detail Setoran Anggota 1.0; PETUGAS/PENGURUS memakai Detail setoran staf 1.0; tanpa peran memakai Detail Setoran Anggota 1.0. */
export default function DetailSetoranPage() {
  const { membership } = useActiveMembership();
  if (membership?.role === 'ANGGOTA') return <DetailSetoranAnggota1 />;
  if (membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') return <DetailSetoranStaf1 />;
  return <DetailSetoranAnggota1 />;
}
