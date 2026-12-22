'use client';

import { useActiveMembership } from '@/hooks/use-active-membership';
import { BerandaAnggota1, BerandaMemuat1, BerandaTanpaKomunitas1 } from '@/components/anggota-1/beranda';
import { BerandaPengurus1, BerandaPetugas1 } from '@/components/staf-1/beranda';
import { useStatusSesiStabil } from '@/hooks/use-sesi-siap';

/**
 * Beranda: peran aktif ANGGOTA dan akun tanpa komunitas memakai tampilan Anggota 1.0 (frame 18699, 22474);
 * PETUGAS dan PENGURUS memakai Beranda staf 1.0 (frame 32965, 76996); kasus lain memakai Beranda Anggota 1.0 (tampilan lama dihapus).
 */
export default function AppHomePage() {
  const { membership, memberships } = useActiveMembership();
  const status = useStatusSesiStabil();
  if (membership?.role === 'ANGGOTA') return <BerandaAnggota1 />;
  if (membership?.role === 'PETUGAS') return <BerandaPetugas1 />;
  if (membership?.role === 'PENGURUS') return <BerandaPengurus1 />;
  if (!membership && memberships.length === 0 && status === 'authenticated') return <BerandaTanpaKomunitas1 />;
  if (status === 'loading') return <BerandaMemuat1 />;
  return <BerandaAnggota1 />;
}
