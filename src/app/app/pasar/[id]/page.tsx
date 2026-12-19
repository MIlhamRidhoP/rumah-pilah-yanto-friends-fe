'use client';

import { useActiveMembership } from '@/hooks/use-active-membership';
import { ProdukDetailAnggota1 } from '@/components/anggota-1/pasar';

/** Peran aktif ANGGOTA memakai Pasar detail 1.0; Petugas dan Pengurus juga (lihat saja: tanpa keranjang). */
export default function ProdukDetailPage() {
  const { membership } = useActiveMembership();
  if (membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') return <ProdukDetailAnggota1 lihatSaja />;
  return membership?.role === 'ANGGOTA' ? <ProdukDetailAnggota1 /> : <ProdukDetailAnggota1 />;
}
