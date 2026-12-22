'use client';

import { DaftarHargaAnggota1 } from '@/components/anggota-1/daftar-harga';
import { DaftarHargaStaf1 } from '@/components/staf-1/katalog';
import { useActiveMembership } from '@/hooks/use-active-membership';

/** Peran aktif ANGGOTA memakai Daftar Harga 1.0 (frame 21959); PETUGAS (hanya lihat) dan PENGURUS (kelola) memakai Katalog dan harga staf 1.0. Tanpa peran memakai Daftar Harga 1.0 Anggota. */
export default function DaftarHargaPage() {
  const { membership } = useActiveMembership();
  if (membership?.role === 'ANGGOTA') return <DaftarHargaAnggota1 />;
  if (membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') return <DaftarHargaStaf1 />;
  return <DaftarHargaAnggota1 />;
}
