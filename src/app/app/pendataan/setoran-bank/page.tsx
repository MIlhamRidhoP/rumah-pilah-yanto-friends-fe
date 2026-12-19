'use client';

import { Suspense } from 'react';
import { SetoranBankStaf1 } from '@/components/staf-1/setoran-bank';

/** PETUGAS dan PENGURUS memakai Setoran Bank staf 1.0 (Pengurus 1.0 section 15 dan 16) (tampilan lama dihapus). */
export default function SetoranBankPage() {
  return (
    // useSearchParams (?penyelesaian=) di SetoranBankStaf1 perlu batas Suspense agar build tidak gagal.
    <Suspense fallback={null}>
      <SetoranBankStaf1 />
    </Suspense>
  );
}

