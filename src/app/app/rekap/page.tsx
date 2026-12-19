'use client';

import { useActiveMembership } from '@/hooks/use-active-membership';
import { RekapPengurus1, RekapPetugas1 } from '@/components/staf-1/rekap';

/** Peran PETUGAS dan PENGURUS memakai Rekap staf 1.0; tanpa peran memakai Rekap Petugas 1.0. */
export default function RekapPage() {
  const { membership } = useActiveMembership();
  if (membership?.role === 'PENGURUS') return <RekapPengurus1 />;
  if (membership?.role === 'PETUGAS') return <RekapPetugas1 />;
  return <RekapPetugas1 />;
}

