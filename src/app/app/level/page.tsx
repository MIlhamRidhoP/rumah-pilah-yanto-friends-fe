'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Trophy } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { NoKomunitasNotice } from '@/components/app-shell/no-komunitas-notice';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import RankBadges, { RankBadge, TIERS, tierForPoints } from '@/components/badges/rank-badges';
import type { PointsBalance } from '@green-community/types';
import { LevelSaya1 } from '@/components/anggota-1/level-peringkat';

function LevelSayaLama() {
  const api = useApi();
  const { membership } = useActiveMembership();
  const isAnggota = membership?.role === 'ANGGOTA';

  const { data: balance } = useQuery({
    queryKey: ['points-balance', membership?.membershipId],
    queryFn: () => api<PointsBalance>(`/points-wallet/${membership?.membershipId}/balance`),
    enabled: !!membership?.membershipId && isAnggota
  });

  if (!membership) {
    return <NoKomunitasNotice title="Level Saya" />;
  }

  // Tier is based on lifetime points earned — spending reward points must not drop your level.
  const points = balance?.lifetimePoints ?? balance?.balance ?? 0;
  const currentTier = tierForPoints(points);
  const nextIdx = TIERS.findIndex((t) => t.id === currentTier.id) + 1;
  const nextTier = TIERS[nextIdx] ?? null;
  const remaining = nextTier ? nextTier.minPoints - points : 0;
  const progress = nextTier ? ((points - currentTier.minPoints) / (nextTier.minPoints - currentTier.minPoints)) * 100 : 100;

  return (
    <div>
      <AppBar
        title="Level Saya"
        subtitle={isAnggota ? 'Kumpulkan poin, naikkan levelmu' : '5 tingkat level anggota'}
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
        {isAnggota ? (
          <div className="w-full">
            <RankBadge tier={currentTier} />
            {nextTier ? (
              <div className="mt-4 rounded-lg border border-border bg-card p-3.5">
                <div className="mb-2 flex justify-between text-[11px]">
                  <span className="text-muted">Menuju {nextTier.name}</span>
                  <span className="font-semibold text-primary">{remaining} poin lagi</span>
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
        ) : null}

        <div>
          <h3 className="mb-3 font-display text-base font-bold text-ink">Semua Level</h3>
          <RankBadges />
        </div>
      </div>
    </div>
  );
}

/** Peran aktif ANGGOTA memakai Level Saya 1.0; peran lain tetap layar lama. */
export default function LevelSayaPage() {
  const { membership } = useActiveMembership();
  return membership?.role === 'ANGGOTA' ? <LevelSaya1 /> : <LevelSayaLama />;
}
