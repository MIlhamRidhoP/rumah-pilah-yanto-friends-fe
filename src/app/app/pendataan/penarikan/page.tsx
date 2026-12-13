'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CatatPenarikan1 } from '@/components/staf-1/penarikan';
import { CatatPenarikanPengurus1 } from '@/components/staf-1/penarikan-pengurus';
import { useActiveMembership } from '@/hooks/use-active-membership';

/** Catat penarikan Petugas/Pengurus 1.0. `?anggota=<membershipId>` membuka layar dengan anggota terpilih (dari profil anggota). */
function IsiPenarikan() {
  const params = useSearchParams();
  const { membership } = useActiveMembership();
  const anggotaAwal = params.get('anggota') ?? undefined;
  // Pengurus punya frame sendiri (Pengurus 1.0 section 7, dua langkah); Petugas tetap layar Petugas 1.0.
  return membership?.role === 'PENGURUS' ? <CatatPenarikanPengurus1 anggotaAwal={anggotaAwal} /> : <CatatPenarikan1 anggotaAwal={anggotaAwal} />;
}

export default function CatatPenarikanPage() {
  return (
    <Suspense fallback={null}>
      <IsiPenarikan />
    </Suspense>
  );
}
