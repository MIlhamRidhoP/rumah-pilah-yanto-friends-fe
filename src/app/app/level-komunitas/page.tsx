'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Trophy } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { NoKomunitasNotice } from '@/components/app-shell/no-komunitas-notice';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import CommunityBadges, { CommunityBadge, COMMUNITY_TIERS, communityTierForPoints } from '@/components/badges/community-badges';
import { formatNumber } from '@/lib/format';
import type { KomunitasAchievements } from '@green-community/types';

export default function LevelKomunitasPage() {
  const api = useApi();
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
      <AppBar
        title="Level Komunitas"
        subtitle="5 tingkat lambang kolektif komunitas"
        action={
          <Link
            href="/app/peringkat"
            className="flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-primary"
          >
            <Trophy className="h-3.5 w-3.5" />
            Peringkat
          </Link>
        }
      />
      <div className="flex flex-col gap-6 p-4">
        <div className="mx-auto w-full max-w-xs">
          <CommunityBadge tier={currentTier} />
          {nextTier ? (
            <div className="mt-4 rounded-lg border border-border bg-card p-3.5">
              <div className="mb-2 flex justify-between text-[11px]">
                <span className="text-muted">Menuju {nextTier.name}</span>
                <span className="font-semibold text-primary">{formatNumber(remaining)} poin lagi</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-primary to-primary/60"
                  style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                />
              </div>
            </div>
          ) : null}
        </div>

        <div>
          <h3 className="mb-3 font-display text-base font-bold text-ink">Semua Level Komunitas</h3>
          <CommunityBadges />
        </div>
      </div>
    </div>
  );
}
