'use client';

import { Suspense } from 'react';
import { JadikanProduk1 } from '@/components/staf-1/olahan-pengurus';

/** Jadikan produk dari catatan olahan (Pengurus 1.0 section 29). Query opsional: ?catatan=ID&jenis=ID. */
export default function JadikanProdukPage() {
  return (
    <Suspense fallback={null}>
      <JadikanProduk1 />
    </Suspense>
  );
}
