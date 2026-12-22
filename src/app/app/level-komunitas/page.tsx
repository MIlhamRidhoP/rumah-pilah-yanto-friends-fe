'use client';

import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Trophy } from 'lucide-react';
import { AppBarDetail1, Kartu1 } from '@/components/anggota-1/umum';
import { Tombol1 } from '@/components/pwa-1/elemen';
import { NoKomunitasNotice } from '@/components/app-shell/no-komunitas-notice';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import CommunityBadges, { CommunityBadge, COMMUNITY_TIERS, communityTierForPoints } from '@/components/badges/community-badges';
import { formatNumber } from '@/lib/format';
import type { KomunitasAchievements } from '@green-community/types';

export default function LevelKomunitasPage() {
  const api = useApi();
  const router = useRouter();
  const { membership } = useActiveMembership();

  const { data: achievements } = useQuery({
    queryKey: ['komunitas-achievements', membership?.komunitasId],
    queryFn: () => api<KomunitasAchievements>(`/komunitas/${membership?.komunitasId}/achievements`),
    enabled: !!membership?.komunitasId
  });

  if (!membership) {
    return <NoKomunitasNotice title="Level Komunitas" />;
  }

  const points = achievements?.totalPointsAllTime ?? 0;
  const currentTier = communityTierForPoints(points);
  const nextIdx = COMMUNITY_TIERS.findIndex((t) => t.id === currentTier.id) + 1;
  const nextTier = COMMUNITY_TIERS[nextIdx] ?? null;
  const remaining = nextTier ? nextTier.minPoints - points : 0;
  const progress = nextTier ? ((points - currentTier.minPoints) / (nextTier.minPoints - currentTier.minPoints)) * 100 : 100;

  return (
    <div>
      <AppBarDetail1 judul="Level Komunitas" onKembali={() => router.push('/app/peringkat')} aksi={<Tombol1 varian="garis" className="h-11 w-auto px-4" onClick={() => router.push('/app/peringkat')}><Trophy className="h-4 w-4" aria-hidden="true" />Peringkat</Tombol1>} />
      <div className="flex flex-col gap-5 px-5 pb-8 pt-1">
        <p className="text-base text-tinta-500">5 tingkat lambang kolektif komunitas</p>
        <div className="mx-auto flex w-full max-w-xs flex-col gap-3.5">
          <CommunityBadge tier={currentTier} />
          {nextTier ? (
            <Kartu1 className="p-3.5">
              <div className="mb-2 flex justify-between text-sm">
                <span className="text-tinta-500">Menuju {nextTier.name}</span>
                <span className="font-bold text-hutan-700">{formatNumber(remaining)} poin lagi</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-krem-200">
                <div className="h-full rounded-full bg-daun-600" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
              </div>
            </Kartu1>
          ) : null}
        </div>

        <div>
          <h3 className="mb-3 text-base font-bold text-tinta-900">Semua Level Komunitas</h3>
          <CommunityBadges />
        </div>
      </div>
    </div>
  );
}
