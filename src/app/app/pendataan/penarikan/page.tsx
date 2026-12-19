'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CatatPenarikan1 } from '@/components/staf-1/penarikan';
import { CatatPenarikanPengurus1 } from '@/components/staf-1/penarikan-pengurus';
import { useActiveMembership, useBolehCatatPenarikan } from '@/hooks/use-active-membership';

/** Catat penarikan Petugas/Pengurus 1.0. `?anggota=<membershipId>` membuka layar dengan anggota terpilih (dari profil anggota). */
function IsiPenarikan() {
  const params = useSearchParams();
  const { membership } = useActiveMembership();
  const pengurusAsli = useBolehCatatPenarikan();
  const anggotaAwal = params.get('anggota') ?? undefined;
  // Pengurus punya frame sendiri (Pengurus 1.0 section 7, dua langkah). Hanya Pengurus yang mencatat penarikan (gerbang di layout); Pengurus
  // dalam tampilan Petugas tetap memakai layar Pengurus. Layar Petugas 1.0 dipertahankan sebagai cadangan.
  return membership?.role === 'PENGURUS' || pengurusAsli ? <CatatPenarikanPengurus1 anggotaAwal={anggotaAwal} /> : <CatatPenarikan1 anggotaAwal={anggotaAwal} />;
}

export default function CatatPenarikanPage() {
  return (
    <Suspense fallback={null}>
      <IsiPenarikan />
    </Suspense>
  );
}
