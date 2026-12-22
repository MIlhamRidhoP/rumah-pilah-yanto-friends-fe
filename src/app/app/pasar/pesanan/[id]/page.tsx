'use client';

import { useActiveMembership } from '@/hooks/use-active-membership';
import { PesananDetailAnggota1 } from '@/components/anggota-1/pesanan';
import { PesananDetailStaf1 } from '@/components/staf-1/pasar-kelola';

/** ANGGOTA memakai tampilan Anggota 1.0 (frame 20396, 20782); PETUGAS/PENGURUS memakai detail pesanan staf 1.0 (Pengurus 1.0 128012); tanpa peran memakai tampilan Anggota 1.0. */
export default function PesananDetailPage() {
  const { membership } = useActiveMembership();
  if (membership?.role === 'ANGGOTA') return <PesananDetailAnggota1 />;
  if (membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') return <PesananDetailStaf1 />;
  return <PesananDetailAnggota1 />;
}
