'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { BerandaPenjualan1, DaftarPenjualan1 } from '@/components/staf-1/penjualan';

/** Penjualan Pengurus 1.0 (section 21): Beranda (frame 115264); `?daftar=1` membuka Daftar penjualan (frame 115317). Petugas hanya lihat. */
function IsiPenjualan() {
  const params = useSearchParams();
  return params.get('daftar') === '1' ? <DaftarPenjualan1 /> : <BerandaPenjualan1 />;
}

export default function PenjualanPage() {
  return (
    <Suspense fallback={null}>
      <IsiPenjualan />
    </Suspense>
  );
}
