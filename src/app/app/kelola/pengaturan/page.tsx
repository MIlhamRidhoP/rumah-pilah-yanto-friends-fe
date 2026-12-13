'use client';

import { Suspense } from 'react';
import { PengaturanStaf1 } from '@/components/staf-1/pengaturan';

/** Pengaturan komunitas (Pengurus 1.0 section Pengaturan, frame 112189). PengaturanStaf1 memakai useSearchParams (?kurs=1), jadi dibungkus Suspense. */
export default function PengaturanKomunitasPage() {
  return (
    <Suspense fallback={null}>
      <PengaturanStaf1 />
    </Suspense>
  );
}
