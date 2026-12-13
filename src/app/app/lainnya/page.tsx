'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { LainnyaPengurus1, LainnyaPetugas1 } from '@/components/staf-1/lainnya';
import { useActiveMembership } from '@/hooks/use-active-membership';

/** Lainnya Petugas 1.0 (frame 147709) dan Lainnya Pengurus 1.0 (frame 79903). Anggota memakai Akun. */
export default function LainnyaPage() {
  const { membership } = useActiveMembership();
  const router = useRouter();
  const bukanStaf = !!membership && membership.role !== 'PETUGAS' && membership.role !== 'PENGURUS';
  useEffect(() => {
    if (bukanStaf) router.replace('/app/akun');
  }, [bukanStaf, router]);
  if (bukanStaf) return null;
  return membership?.role === 'PENGURUS' ? <LainnyaPengurus1 /> : <LainnyaPetugas1 />;
}
