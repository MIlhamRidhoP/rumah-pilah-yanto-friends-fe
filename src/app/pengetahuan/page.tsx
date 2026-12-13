'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { PengetahuanPublikDaftar1 } from '@/components/pengetahuan/publik-1';
import { KNOWLEDGE_KINDS } from '@/components/pengetahuan/labels';

function Content() {
  const searchParams = useSearchParams();
  const jenis = searchParams.get('jenis')?.toUpperCase();
  const kode = searchParams.get('kode') ?? undefined;
  const initialKind = KNOWLEDGE_KINDS.find((k) => k === jenis);
  return <PengetahuanPublikDaftar1 initialKind={initialKind} kode={kode} />;
}

export default function PublicPengetahuanPage() {
  return (
    <Suspense fallback={null}>
      <Content />
    </Suspense>
  );
}
