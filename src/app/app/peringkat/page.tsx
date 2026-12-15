'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { CloudOff, ChevronRight, Trophy } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useApi } from '@/hooks/use-api';
import { formatNumber } from '@/lib/format';
import { useUrlTab } from '@/hooks/use-url-tab';
import { cn } from '@/lib/utils';
import { Medal, tierForPoints } from '@/components/badges/rank-badges';
import { CommunityMedal, communityTierForPoints } from '@/components/badges/community-badges';
import type { LeaderboardAnggotaEntry, LeaderboardKomunitasEntry, LeaderboardResult } from '@green-community/types';
import { PeringkatAnggota1 } from '@/components/anggota-1/level-peringkat';
import { useActiveMembership, useTanpaKomunitas } from '@/hooks/use-active-membership';

const BOARD_PAGE_SIZE = 10;

function RankPill({ rank }: { rank: number }) {
  const medal = rank <= 3;
  return (
    <span
      className={cn(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold',
        rank === 1 && 'bg-gold-soft text-gold-deep',
        rank === 2 && 'bg-metal-soft text-metal',
        rank === 3 && 'bg-organic-soft text-organic',
        !medal && 'bg-surface text-muted'
      )}
    >
      {rank}
    </span>
  );
}

function KomunitasRow({ entry, highlight }: { entry: LeaderboardKomunitasEntry; highlight?: boolean }) {
  const tier = communityTierForPoints(entry.totalPoints);
  return (
    <Link
      href={`/app/komunitas/${entry.komunitasId}`}
      className={cn(
        'flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors active:bg-surface',
        highlight ? 'border-primary bg-primary-50' : 'border-border bg-card'
      )}
    >
      <RankPill rank={entry.rank} />
      <CommunityMedal tier={tier} scale={0.16} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-[13px] font-bold text-ink">{entry.name}</p>
        <p className="text-[11px] text-muted">
          {formatNumber(entry.memberCount)} anggota · {formatNumber(entry.totalPoints)} poin
        </p>
      </div>
      {/* UA01: angka utama = dasar urutan (kg terverifikasi, BE leaderboard.service); poin jadi keterangan. */}
      <div className="shrink-0 text-right">
        <p className="font-display text-sm font-extrabold text-primary">{formatNumber(Math.round(entry.totalWeightKg * 10) / 10)}</p>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">kg</p>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
    </Link>
  );
}

function AnggotaRow({ entry, highlight }: { entry: LeaderboardAnggotaEntry; highlight?: boolean }) {
  const tier = tierForPoints(entry.lifetimePoints);
  return (
    <Link
      href={`/app/anggota/${entry.membershipId}`}
      className={cn(
        'flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors active:bg-surface',
        highlight ? 'border-primary bg-primary-50' : 'border-border bg-card'
      )}
    >
      <RankPill rank={entry.rank} />
      <Medal tier={tier} scale={0.16} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-[13px] font-bold text-ink">{entry.name}</p>
        <p className="truncate text-[11px] text-muted">
          {entry.komunitasName} · {formatNumber(entry.lifetimePoints)} poin
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="font-display text-sm font-extrabold text-primary">{formatNumber(Math.round(entry.totalWeightKg * 10) / 10)}</p>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">kg</p>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
    </Link>
  );
}

function BoardState({ isLoading, isError, isEmpty, onRetry }: { isLoading: boolean; isError: boolean; isEmpty: boolean; onRetry: () => void }) {
  if (isLoading) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-[58px] animate-pulse rounded-lg border border-border bg-surface" />
        ))}
      </div>
    );
  }
  // Gagal memuat harus terlihat berbeda dari kosong: kosong adalah keadaan normal, gagal berarti koneksi bermasalah.
  if (isError) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-card px-4 py-10 text-center">
        <CloudOff className="h-8 w-8 text-muted" />
        <p className="text-sm font-semibold text-ink">Peringkat gagal dimuat</p>
        <p className="text-xs text-muted">Periksa koneksi internet, lalu coba lagi.</p>
        <Button size="sm" variant="outline" className="mt-1" onClick={onRetry}>
          Coba Lagi
        </Button>
      </div>
    );
  }
  if (isEmpty) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-card px-4 py-10 text-center">
        <Trophy className="h-8 w-8 text-muted" />
        <p className="text-sm font-semibold text-ink">Peringkat belum terbentuk</p>
        <p className="text-xs text-muted">Peringkat muncul setelah ada setoran yang terverifikasi oleh pencatat komunitas.</p>
      </div>
    );
  }
  return null;
}

function ShowMoreButton({ hiddenCount, onClick }: { hiddenCount: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-2 w-full rounded-lg border border-border bg-card px-3 py-2.5 text-[13px] font-semibold text-primary transition-colors hover:bg-primary-50"
    >
      Lihat selengkapnya ({formatNumber(hiddenCount)})
    </button>
  );
}

function PeringkatLama() {
  const api = useApi();
  // Tunggu sesi siap: bila dibuka langsung lewat alamat, permintaan tanpa token dijawab 401 dan useApi mengeluarkan pengguna ke /login.
  const { data: session, status: sessionStatus } = useSession();
  const sessionLoading = sessionStatus === 'loading';
  const [tab, setTab] = useUrlTab(['komunitas', 'anggota'] as const, 'komunitas');
  const [komunitasExpanded, setKomunitasExpanded] = useState(false);
  const [anggotaExpanded, setAnggotaExpanded] = useState(false);

  const komunitasQuery = useQuery({
    queryKey: ['leaderboard', 'komunitas'],
    queryFn: () => api<LeaderboardResult<LeaderboardKomunitasEntry>>('/leaderboard/komunitas', { query: { limit: 50 } }),
    enabled: !!session,
    // Satu kali ulang (±1 dtk) sebelum pesan gagal tampil; bawaan 3 kali membuat layar tampak macet ±7 dtk saat BE tidak terjangkau.
    retry: 1
  });
  const anggotaQuery = useQuery({
    queryKey: ['leaderboard', 'anggota', 'global'],
    queryFn: () =>
      api<LeaderboardResult<LeaderboardAnggotaEntry>>('/leaderboard/anggota', { query: { scope: 'global', limit: 50 } }),
    enabled: !!session,
    // Satu kali ulang (±1 dtk) sebelum pesan gagal tampil; bawaan 3 kali membuat layar tampak macet ±7 dtk saat BE tidak terjangkau.
    retry: 1
  });

  const komunitasMeInList = komunitasQuery.data?.me
    ? komunitasQuery.data.items.some((e) => e.komunitasId === komunitasQuery.data!.me!.komunitasId)
    : false;
  const anggotaMeInList = anggotaQuery.data?.me
    ? anggotaQuery.data.items.some((e) => e.membershipId === anggotaQuery.data!.me!.membershipId)
    : false;

  return (
    <div className="pb-24">
      <AppBar title="Papan Peringkat" subtitle="Berdasarkan berat setoran terverifikasi (kg), sepanjang waktu" />
      <div className="p-4">
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList className="w-full">
            <TabsTrigger value="komunitas" className="flex-1">
              Komunitas
            </TabsTrigger>
            <TabsTrigger value="anggota" className="flex-1">
              Anggota
            </TabsTrigger>
          </TabsList>

          <TabsContent value="komunitas">
            {komunitasQuery.data?.me && !komunitasMeInList ? (
              <div className="mb-3">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">Komunitas kamu</p>
                <KomunitasRow entry={komunitasQuery.data.me} highlight />
              </div>
            ) : null}
            <BoardState
              isLoading={komunitasQuery.isLoading || sessionLoading}
              isError={komunitasQuery.isError && !komunitasQuery.data}
              isEmpty={!sessionLoading && !komunitasQuery.isLoading && !(komunitasQuery.isError && !komunitasQuery.data) && (komunitasQuery.data?.items.length ?? 0) === 0}
              onRetry={() => komunitasQuery.refetch()}
            />
            <div className="flex flex-col gap-2">
              {(komunitasExpanded
                ? (komunitasQuery.data?.items ?? [])
                : (komunitasQuery.data?.items ?? []).slice(0, BOARD_PAGE_SIZE)
              ).map((entry) => (
                <KomunitasRow
                  key={entry.komunitasId}
                  entry={entry}
                  highlight={entry.komunitasId === komunitasQuery.data?.me?.komunitasId}
                />
              ))}
            </div>
            {!komunitasExpanded && (komunitasQuery.data?.items.length ?? 0) > BOARD_PAGE_SIZE ? (
              <ShowMoreButton
                hiddenCount={(komunitasQuery.data?.items.length ?? 0) - BOARD_PAGE_SIZE}
                onClick={() => setKomunitasExpanded(true)}
              />
            ) : null}
          </TabsContent>

          <TabsContent value="anggota">
            {anggotaQuery.data?.me && !anggotaMeInList ? (
              <div className="mb-3">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">Peringkat kamu</p>
                <AnggotaRow entry={anggotaQuery.data.me} highlight />
              </div>
            ) : null}
            <BoardState
              isLoading={anggotaQuery.isLoading || sessionLoading}
              isError={anggotaQuery.isError && !anggotaQuery.data}
              isEmpty={!sessionLoading && !anggotaQuery.isLoading && !(anggotaQuery.isError && !anggotaQuery.data) && (anggotaQuery.data?.items.length ?? 0) === 0}
              onRetry={() => anggotaQuery.refetch()}
            />
            <div className="flex flex-col gap-2">
              {(anggotaExpanded
                ? (anggotaQuery.data?.items ?? [])
                : (anggotaQuery.data?.items ?? []).slice(0, BOARD_PAGE_SIZE)
              ).map((entry) => (
                <AnggotaRow
                  key={entry.membershipId}
                  entry={entry}
                  highlight={entry.membershipId === anggotaQuery.data?.me?.membershipId}
                />
              ))}
            </div>
            {!anggotaExpanded && (anggotaQuery.data?.items.length ?? 0) > BOARD_PAGE_SIZE ? (
              <ShowMoreButton
                hiddenCount={(anggotaQuery.data?.items.length ?? 0) - BOARD_PAGE_SIZE}
                onClick={() => setAnggotaExpanded(true)}
              />
            ) : null}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

/** Peran aktif ANGGOTA memakai Peringkat Anggota 1.0; Petugas dan Pengurus juga (dibuka dari menu Lainnya, shell staf 1.0). */
export default function PeringkatPage() {
  const { membership } = useActiveMembership();
  const tanpaKomunitas = useTanpaKomunitas();
  return membership?.role === 'ANGGOTA' || membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS' || tanpaKomunitas ? <PeringkatAnggota1 /> : <PeringkatLama />;
}
