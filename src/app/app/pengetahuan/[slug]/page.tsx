'use client';

import { useParams, useRouter } from 'next/navigation';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { PengetahuanDetailAnggota1 } from '@/components/anggota-1/pengetahuan';

export default function PengetahuanDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  // Semua peran (Anggota, Petugas, Pengurus) memakai detail Pengetahuan 1.0.
  return (
    <div>
      <AppBarDetail1 judul="Pengetahuan" onKembali={() => router.push('/app/pengetahuan')} />
      <PengetahuanDetailAnggota1 slug={params.slug} />
    </div>
  );
}
