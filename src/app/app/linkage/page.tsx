'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { ChevronRight, Search, Users2 } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { Button } from '@/components/ui/button';
import { CommunityMedal, communityTierForPoints } from '@/components/badges/community-badges';
import { Jelajah1 } from '@/components/anggota-1/jelajah';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { avatarColor } from '@/lib/utils';
import { formatDate } from '@/lib/format';
import type { KomunitasAchievements, KomunitasSummary, PaginatedData } from '@green-community/types';

interface KomunitasExploreItem extends KomunitasSummary {
  description: string | null;
  photoUrl: string | null;
}

function LinkageLama() {
  const api = useApi();
  const router = useRouter();
  // On a direct visit or a hard reload the session token isn't ready on first render;
  // firing the query before then returns an empty list that never refetches, so the page
  // shows "0 komunitas" permanently. Gate the fetch on an authenticated session.
  const { status: sessionStatus } = useSession();

  const [search, setSearch] = useState('');

  const exploreQuery = useQuery({
    queryKey: ['komunitas-explore', search],
    queryFn: () =>
      api<PaginatedData<KomunitasExploreItem>>('/komunitas', {
        query: { search: search || undefined, pageSize: 30 }
      }),
    enabled: sessionStatus === 'authenticated'
  });

  const exploreResults = exploreQuery.data?.items ?? [];

  const achievementsQueries = useQueries({
    queries: exploreResults.map((k) => ({
      queryKey: ['komunitas-achievements', k.id],
      queryFn: () => api<KomunitasAchievements>(`/komunitas/${k.id}/achievements`),
      enabled: exploreQuery.isSuccess
    }))
  });

  const tierById = new Map(
    exploreResults.map((k, i) => {
      const achievements = achievementsQueries[i]?.data;
      const points = achievements?.totalPointsAllTime ?? 0;
      return [k.id, communityTierForPoints(points)];
    })
  );

  return (
    <div>
      <AppBar
        title="Jelajah Komunitas"
        subtitle={exploreQuery.isSuccess ? `${exploreResults.length} komunitas` : 'Memuat komunitas...'}
      />

      <div className="p-4">
        <div className="mb-3 flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5">
          <Search className="h-4 w-4 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama komunitas..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
          />
        </div>

        <div className="flex flex-col gap-2">
          {exploreResults.map((k) => (
            <button
              key={k.id}
              onClick={() => router.push(`/app/komunitas/${k.id}`)}
              className="flex items-center gap-3 rounded-lg border border-border bg-card p-3.5 text-left transition-colors active:bg-surface"
            >
              <div className="relative shrink-0">
                {k.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={k.photoUrl} alt="" className="h-11 w-11 rounded-lg object-cover" />
                ) : (
                  <div className={`flex h-11 w-11 items-center justify-center rounded-lg text-sm font-bold text-white ${avatarColor(k.id)}`}>
                    {k.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center overflow-hidden">
                  <CommunityMedal tier={tierById.get(k.id)!} scale={0.13} />
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold text-ink-2">{k.name}</div>
                <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                  <Users2 className="h-3 w-3 shrink-0" /> {k.memberCount} anggota · Sejak {formatDate(k.createdAt)}
                </div>
                {k.description ? <p className="mt-1 line-clamp-2 text-[11px] text-muted">{k.description}</p> : null}
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
            </button>
          ))}
          {exploreQuery.isLoading ? <p className="py-8 text-center text-sm text-muted">Memuat komunitas...</p> : null}
          {exploreQuery.isError ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <p className="text-sm text-muted">Gagal memuat daftar komunitas.</p>
              <Button size="sm" variant="outline" onClick={() => exploreQuery.refetch()}>
                Coba Lagi
              </Button>
            </div>
          ) : null}
          {exploreQuery.isSuccess && exploreResults.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">
              {search ? 'Tidak ada komunitas yang cocok dengan pencarian ini.' : 'Belum ada komunitas terdaftar.'}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function LinkagePage() {
  const { membership } = useActiveMembership();
  return membership?.role === 'ANGGOTA' || membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS' ? <Jelajah1 /> : <LinkageLama />;
}
