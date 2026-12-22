'use client';

import { Suspense } from 'react';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { RiwayatAnggota1 } from '@/components/anggota-1/riwayat';
import { RiwayatStaf1 } from '@/components/staf-1/riwayat';

/** Peran aktif ANGGOTA memakai Riwayat Anggota 1.0; PETUGAS dan PENGURUS memakai Riwayat staf 1.0 (Petugas 1.0 section 5). Tanpa peran memakai Riwayat Anggota 1.0. */
function RiwayatPerPeran() {
  const { membership } = useActiveMembership();
  if (membership?.role === 'ANGGOTA') return <RiwayatAnggota1 />;
  if (membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') return <RiwayatStaf1 />;
  return <RiwayatAnggota1 />;
}

export default function RiwayatPage() {
  return (
    <Suspense fallback={null}>
      <RiwayatPerPeran />
    </Suspense>
  );
}

