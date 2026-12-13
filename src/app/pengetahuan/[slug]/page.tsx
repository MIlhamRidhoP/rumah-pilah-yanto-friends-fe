'use client';

import { useParams } from 'next/navigation';
import { PengetahuanPublikDetail1 } from '@/components/pengetahuan/publik-1';

export default function PublicPengetahuanDetailPage() {
  const params = useParams<{ slug: string }>();
  return <PengetahuanPublikDetail1 slug={params.slug} />;
}
