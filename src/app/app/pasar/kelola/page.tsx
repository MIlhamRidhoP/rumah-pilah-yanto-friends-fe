'use client';

import { Suspense } from 'react';
import { PasarKelolaStaf1 } from '@/components/staf-1/pasar-kelola';

/** PETUGAS/PENGURUS memakai Kelola Pasar staf 1.0 (Pengurus 1.0 section 25) (tampilan lama dihapus). */
export default function KelolaPasarPage() {
  return <Suspense fallback={null}><PasarKelolaStaf1 /></Suspense>;
}
