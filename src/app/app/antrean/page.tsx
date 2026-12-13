'use client';

import { Suspense } from 'react';
import { AntreanPengurus1 } from '@/components/staf-1/antrean';

/** Antrean gabungan Pengurus (Pengurus 1.0 section 2, frame Semua 82743). Menu bawah tab Antrean. Suspense: useSearchParams (?jenis=) perlu batas agar build tidak gagal. */
export default function AntreanPage() {
  return (
    <Suspense fallback={null}>
      <AntreanPengurus1 />
    </Suspense>
  );
}
