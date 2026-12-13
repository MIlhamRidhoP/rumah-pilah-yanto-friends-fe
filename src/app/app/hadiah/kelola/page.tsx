'use client';

import { Suspense } from 'react';
import { HadiahKelola1 } from '@/components/staf-1/hadiah-kelola';

/** Kelola hadiah Pengurus 1.0 (section 22). Petugas dan Anggota melihat layar Tanpa hak (hanya lihat). Suspense: useSearchParams (?tab=permintaan) perlu batas agar build tidak gagal. */
export default function HadiahKelolaPage() {
  return (
    <Suspense fallback={null}>
      <HadiahKelola1 />
    </Suspense>
  );
}
