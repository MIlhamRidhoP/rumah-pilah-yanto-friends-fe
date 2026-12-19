'use client';

import { useActiveMembership } from '@/hooks/use-active-membership';
import { PasarAnggota1 } from '@/components/anggota-1/pasar';

/** Peran aktif ANGGOTA memakai Pasar Anggota 1.0; Petugas dan Pengurus juga (menu Lainnya, lihat saja: tanpa keranjang; Pengurus mengelola lewat Kelola Pasar). */
export default function PasarPage() {
  const { membership } = useActiveMembership();
  if (membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') return <PasarAnggota1 lihatSaja />;
  return membership?.role === 'ANGGOTA' ? <PasarAnggota1 /> : <PasarAnggota1 />;
}
