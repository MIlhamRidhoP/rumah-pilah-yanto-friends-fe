'use client';

import { useParams, useRouter } from 'next/navigation';
import { AppBar } from '@/components/app-shell/app-bar';
import { KnowledgeDetail } from '@/components/pengetahuan/knowledge-detail';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { PengetahuanDetailAnggota1 } from '@/components/anggota-1/pengetahuan';
import { useActiveMembership } from '@/hooks/use-active-membership';

export default function PengetahuanDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { membership } = useActiveMembership();
  // Pengurus ikut tampilan 1.0 (dibuka dari menu Lainnya: Panduan), sama dengan Anggota dan Petugas.
  if (membership?.role === 'ANGGOTA' || membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') {
    return (
      <div>
        <AppBarDetail1 judul="Pengetahuan" onKembali={() => router.push('/app/pengetahuan')} />
        <PengetahuanDetailAnggota1 slug={params.slug} />
      </div>
    );
  }
  return (
    <div className="pb-6">
      <AppBar title="Pengetahuan" onBack={() => router.push('/app/pengetahuan')} />
      <div className="p-4">
        <KnowledgeDetail mode="app" slug={params.slug} />
      </div>
    </div>
  );
}
