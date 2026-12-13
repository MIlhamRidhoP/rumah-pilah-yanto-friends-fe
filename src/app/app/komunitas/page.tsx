'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { KomunitasAnggota1 } from '@/components/anggota-1/komunitas';
import { AppBar } from '@/components/app-shell/app-bar';
import { EventView } from '@/components/komunitas/event-view';
import { FeedView } from '@/components/komunitas/feed-view';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useActiveMembership } from '@/hooks/use-active-membership';

type KomunitasTab = 'feed' | 'event';

function KomunitasLama() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { membership } = useActiveMembership();
  const tab: KomunitasTab = searchParams.get('tab') === 'event' ? 'event' : 'feed';

  return (
    <div>
      <AppBar title="Komunitas" subtitle={membership?.komunitasName} onBack={() => router.push('/app')} />
      <div className="px-4 pt-4">
        <Tabs value={tab} onValueChange={(value) => router.replace(`/app/komunitas?tab=${value}`, { scroll: false })}>
          <TabsList>
            <TabsTrigger value="feed">Feed</TabsTrigger>
            <TabsTrigger value="event">Event</TabsTrigger>
          </TabsList>
        </Tabs>
        {/* UA29: Profil Komunitas dan Jelajah juga terjangkau dari tab Komunitas (sebelumnya hanya dari Akun/pintasan Home). */}
        <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
          {membership?.komunitasId ? (
            <Link href={`/app/komunitas/${membership.komunitasId}`} className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-4 text-primary">
              Profil Komunitas
            </Link>
          ) : null}
          <Link href="/app/linkage" className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-4 text-primary">
            Jelajah Komunitas
          </Link>
        </div>
      </div>
      {tab === 'feed' ? <FeedView embedded /> : <EventView embedded />}
    </div>
  );
}

/** Peran aktif ANGGOTA memakai Komunitas 1.0 (frame 21452); Petugas/Pengurus tetap tampilan lama. */
function KomunitasContent() {
  const { membership } = useActiveMembership();
  return membership?.role === 'ANGGOTA' ? <KomunitasAnggota1 /> : <KomunitasLama />;
}

export default function KomunitasPage() {
  return (
    <Suspense fallback={null}>
      <KomunitasContent />
    </Suspense>
  );
}
