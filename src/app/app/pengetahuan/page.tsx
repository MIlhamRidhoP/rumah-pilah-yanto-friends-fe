'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FileEdit } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { BadgeExplainer } from '@/components/pengetahuan/badge-explainer';
import { KnowledgeList } from '@/components/pengetahuan/knowledge-list';
import { KNOWLEDGE_KINDS } from '@/components/pengetahuan/labels';
import { Button } from '@/components/ui/button';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { PengetahuanDaftarAnggota1 } from '@/components/anggota-1/pengetahuan';
import { useActiveMembership, useTanpaKomunitas } from '@/hooks/use-active-membership';

function PengetahuanContent() {
  const router = useRouter();
  const { membership, memberships } = useActiveMembership();
  const isPengurus = membership?.role === 'PENGURUS' || memberships.some((m) => m.role === 'PENGURUS');
  const jenis = useSearchParams().get('jenis')?.toUpperCase();
  const kode = useSearchParams().get('kode') ?? undefined;
  const initialKind = KNOWLEDGE_KINDS.find((k) => k === jenis);
  const tanpaKomunitas = useTanpaKomunitas();
  // Anggota 1.0 (Pengetahuan 21458): data lewat sesi login.
  // Petugas (menu Lainnya) juga memakai tampilan Anggota 1.0; kembali ke menu Lainnya. Pengurus tetap tampilan lama (tombol Kelola Konten).
  if (membership?.role === 'ANGGOTA' || membership?.role === 'PETUGAS' || tanpaKomunitas) {
    return (
      <div>
        <AppBarDetail1 judul="Pengetahuan" onKembali={() => router.push(membership?.role === 'PETUGAS' ? '/app/lainnya' : '/app')} />
        <PengetahuanDaftarAnggota1 initialKind={initialKind} kode={kode} />
      </div>
    );
  }
  return (
    <div className="pb-6">
      <AppBar title="Pengetahuan" subtitle="Artikel, panduan, SOP, dan FAQ" onBack={() => router.push('/app')} />
      <div className="flex flex-col gap-3 p-4">
        {isPengurus ? (
          <Button asChild variant="outline" className="h-11 w-full">
            <Link href="/app/pengetahuan/kelola">
              <FileEdit className="mr-2 h-4 w-4" aria-hidden="true" />
              Kelola Konten Komunitas
            </Link>
          </Button>
        ) : null}
        <KnowledgeList mode="app" basePath="/app/pengetahuan" initialKind={initialKind} kode={kode} faqExtra={<BadgeExplainer />} />
      </div>
    </div>
  );
}

export default function PengetahuanPage() {
  return (
    <Suspense fallback={null}>
      <PengetahuanContent />
    </Suspense>
  );
}
