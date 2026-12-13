'use client';

import { Award, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Medal, TIERS } from '@/components/badges/rank-badges';
import { CommunityMedal, COMMUNITY_TIERS } from '@/components/badges/community-badges';

/**
 * Penjelasan badge Anggota dan Komunitas (dulu bagian dari panel FAQ lama). Ini bukan tanya-jawab dan datanya berasal dari definisi tingkat
 * di aplikasi, jadi tetap statis; tampil di bawah daftar FAQ di dalam aplikasi.
 */
export function BadgeExplainer() {
  return (
    <div className="mt-4 flex flex-col gap-4">
      <Card>
        <CardContent className="pt-5">
          <div className="mb-1 flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gold-soft text-gold-deep">
              <Award className="h-4 w-4" />
            </div>
            <h3 className="font-display text-sm font-bold text-ink">Badge & Level Anggota</h3>
          </div>
          <p className="mt-2 text-xs text-muted">
            Level Anda naik secara otomatis berdasarkan total poin yang terkumpul dari setoran sampah yang sudah diverifikasi.
          </p>
          <div className="mt-3 flex flex-col gap-2.5">
            {TIERS.map((tier) => (
              <div key={tier.id} className="flex items-center gap-3 rounded-lg border border-border bg-surface/60 p-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden">
                  <Medal tier={tier} scale={0.16} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold text-ink-2">
                    {tier.name} &middot; {tier.points}
                  </div>
                  <p className="mt-0.5 text-xs text-muted">{tier.description}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-5">
          <div className="mb-1 flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary">
              <Users className="h-4 w-4" />
            </div>
            <h3 className="font-display text-sm font-bold text-ink">Badge Komunitas</h3>
          </div>
          <p className="mt-2 text-xs text-muted">
            Tingkat komunitas naik secara otomatis berdasarkan total poin kolektif seluruh anggota dari setoran sampah yang sudah diverifikasi.
          </p>
          <div className="mt-3 flex flex-col gap-2.5">
            {COMMUNITY_TIERS.map((tier) => (
              <div key={tier.id} className="flex items-center gap-3 rounded-lg border border-border bg-surface/60 p-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden">
                  <CommunityMedal tier={tier} scale={0.16} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold text-ink-2">
                    {tier.name} &middot; {tier.points}
                  </div>
                  <p className="mt-0.5 text-xs text-muted">{tier.description}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
