'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Recycle, ShieldCheck, Trophy, Wallet } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { TIERS, tierForPoints } from '@/components/badges/rank-badges';
import { FACILITY_ICONS } from '@/components/icons/waste-facility-icons';
import { WithdrawalDialog } from '@/components/tabungan/withdrawal-dialog';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useDaftarAnggota } from '@/components/staf-1/anggota';
import { ProfilAnggotaStaf1 } from '@/components/staf-1/profil-anggota';
import { useSavingsConfig } from '@/hooks/use-savings';
import { avatarColor, displayName, initialsOf } from '@/lib/utils';
import { formatDate, formatKg, formatNumber, formatRupiah } from '@/lib/format';
import { depositDate } from '@/lib/contribution';
import { WASTE_FACILITY_LABEL } from '@/lib/labels';
import { anggotaProfileKey } from '@/lib/query-keys';
import type {
  AnggotaPublicProfile,
  PaginatedData,
  PointsBalance,
  PointsLedgerEntrySummary,
  SavingsBalance,
  SavingsLedgerEntrySummary
} from '@green-community/types';

/** Tint per waste facility, matched to its illustrated icon (mirrors the Daftar Harga category colors). */
const FACILITY_COLOR_CLASS: Record<string, string> = {
  PLASTIK: 'bg-plastic-soft text-plastic',
  KERTAS: 'bg-[#E8DCC4] text-[#8A5B00]',
  BESI: 'bg-metal-soft text-metal',
  LOGAM: 'bg-logam-soft text-logam',
  KACA: 'bg-[#E0EBF0] text-[#4A8FAE]',
  ORGANIK: 'bg-organic-soft text-organic'
};

function RankChip({ label, rank }: { label: string; rank: number | null }) {
  return (
    <div className="flex-1 rounded-lg border border-border bg-card px-3 py-2.5 text-center">
      <div className="font-display text-base font-extrabold text-ink">{rank !== null ? `#${formatNumber(rank)}` : '—'}</div>
      <div className="text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</div>
    </div>
  );
}

function AnggotaProfileLama() {
  const params = useParams<{ id: string }>();
  const api = useApi();
  const { data: session, status: sessionStatus } = useSession();
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [ledgerTab, setLedgerTab] = useState<'tabungan' | 'poin'>('tabungan');
  const enabled = !!params.id && sessionStatus === 'authenticated';

  const { data: savingsConfig } = useSavingsConfig();
  const savingsEnabled = savingsConfig?.ledgerWriteEnabled ?? true;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: anggotaProfileKey(params.id),
    queryFn: () => api<AnggotaPublicProfile>(`/leaderboard/anggota/${params.id}/profile`),
    enabled
  });

  // Keputusan tim No. 20: petugas dan pengurus komunitas anggota ini (atau admin) boleh melihat tabungan & riwayat poin (baca saja).
  const myMemberships = session?.user?.memberships ?? [];
  const isStaffOfMember =
    !!data &&
    (!!session?.user?.globalRole ||
      myMemberships.some((m) => m.komunitasId === data.komunitasId && (m.role === 'PETUGAS' || m.role === 'PENGURUS')));

  const savingsBalanceQuery = useQuery({
    queryKey: ['staff-member-savings-balance', data?.membershipId],
    queryFn: () => api<SavingsBalance>(`/savings/${data!.membershipId}/balance`),
    enabled: enabled && isStaffOfMember
  });
  const savingsLedgerQuery = useQuery({
    queryKey: ['staff-member-savings-ledger', data?.membershipId],
    queryFn: () => api<PaginatedData<SavingsLedgerEntrySummary>>(`/savings/${data!.membershipId}/ledger`, { query: { pageSize: 5 } }),
    enabled: enabled && isStaffOfMember
  });
  const pointsBalanceQuery = useQuery({
    queryKey: ['staff-member-points-balance', data?.membershipId],
    queryFn: () => api<PointsBalance>(`/points-wallet/${data!.membershipId}/balance`),
    enabled: enabled && isStaffOfMember
  });
  const pointsLedgerQuery = useQuery({
    queryKey: ['staff-member-points-ledger', data?.membershipId],
    queryFn: () =>
      api<PaginatedData<PointsLedgerEntrySummary>>(`/points-wallet/${data!.membershipId}/ledger`, { query: { pageSize: 5 } }),
    enabled: enabled && isStaffOfMember
  });

  if (isError) {
    return (
      <div>
        <AppBar title="Profil Anggota" />
        <div className="flex flex-col items-center gap-3 p-8 text-center">
          <p className="text-sm text-muted">Gagal memuat profil anggota.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Coba Lagi
          </Button>
        </div>
      </div>
    );
  }

  if (isLoading || !data) {
    return (
      <div>
        <AppBar title="Profil Anggota" />
        <p className="p-6 text-center text-sm text-muted">Memuat profil anggota...</p>
      </div>
    );
  }

  const tier = tierForPoints(data.lifetimePoints);
  const nextTier = TIERS[TIERS.findIndex((t) => t.id === tier.id) + 1] ?? null;
  const remainingToNext = nextTier ? nextTier.minPoints - data.lifetimePoints : 0;
  const progress = nextTier
    ? ((data.lifetimePoints - tier.minPoints) / (nextTier.minPoints - tier.minPoints)) * 100
    : 100;
  const name = displayName(data.name);
  // Catat Penarikan: hanya PETUGAS atau PENGURUS komunitas anggota ini, dan tidak untuk keanggotaan milik sendiri (BE juga menolak).
  const canWithdraw =
    myMemberships.some((m) => m.komunitasId === data.komunitasId && (m.role === 'PETUGAS' || m.role === 'PENGURUS')) &&
    !myMemberships.some((m) => m.membershipId === data.membershipId);

  return (
    <div className="pb-10">
      <AppBar title={name} subtitle={data.komunitasName} />

      <div className="flex flex-col gap-4 p-4">
        <Card className="overflow-hidden border-none bg-brand-gradient text-white shadow-lg">
          <CardContent className="relative flex flex-col items-center gap-3 p-5 text-center">
            <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
            <div className="relative z-10 flex items-center justify-center">
              <div
                className={`flex h-16 w-16 items-center justify-center rounded-2xl text-xl font-bold text-white ${avatarColor(data.membershipId)}`}
              >
                {initialsOf(data.name)}
              </div>
            </div>
            <div className="relative z-10">
              <div className="font-display text-base font-bold">{name}</div>
              <div className="mt-1 text-xs opacity-80">{tier.name}</div>
            </div>
            <Link
              href={`/app/komunitas/${data.komunitasId}`}
              className="relative z-10 flex min-h-11 items-center gap-1 rounded-full border border-white/25 bg-white/15 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/25"
            >
              {data.komunitasName}
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>

        {canWithdraw ? (
          savingsEnabled ? (
            <>
              <Button className="w-full" onClick={() => setWithdrawOpen(true)}>
                <Wallet className="mr-1.5 h-4 w-4" /> Catat Penarikan
              </Button>
              <WithdrawalDialog open={withdrawOpen} onOpenChange={setWithdrawOpen} membershipId={data.membershipId} anggotaName={data.name} komunitasId={data.komunitasId} />
            </>
          ) : (
            <div className="rounded-xl border border-border bg-surface px-3.5 py-2.5 text-center text-xs text-muted">
              Fitur Tabungan Rupiah &amp; penarikan belum diaktifkan di server.
            </div>
          )
        ) : null}

        {isStaffOfMember ? (
          <Card>
            <CardContent className="flex flex-col gap-3 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-ink">Tabungan &amp; Poin Anggota</h3>
                <span className="text-[11px] text-muted">Hanya lihat</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-surface p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-muted">Saldo Tabungan</div>
                  <div className="mt-0.5 font-display text-sm font-extrabold text-ink">
                    {savingsBalanceQuery.data ? `Rp ${formatRupiah(savingsBalanceQuery.data.balance)}` : '—'}
                  </div>
                </div>
                <div className="rounded-lg bg-surface p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-muted">Saldo Poin</div>
                  <div className="mt-0.5 font-display text-sm font-extrabold text-primary">
                    {pointsBalanceQuery.data ? `${formatNumber(pointsBalanceQuery.data.balance)} poin` : '—'}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-surface p-1">
                {(
                  [
                    ['tabungan', 'Buku Tabungan'],
                    ['poin', 'Riwayat Poin']
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setLedgerTab(key)}
                    className={`min-h-11 rounded-md text-xs font-semibold transition-colors ${
                      ledgerTab === key ? 'bg-card text-ink shadow-sm' : 'text-muted'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {ledgerTab === 'tabungan' ? (
                <div className="flex flex-col gap-1.5">
                  {savingsLedgerQuery.isLoading ? <p className="py-2 text-center text-xs text-muted">Memuat buku tabungan...</p> : null}
                  {(savingsLedgerQuery.data?.items ?? []).map((e) => (
                    <div key={e.id} className="flex items-center justify-between gap-2 rounded-md bg-surface px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-ink-2">{e.note || e.type}</div>
                        <div className="text-[10px] text-muted">{formatDate(e.occurredAt)}</div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className={`font-bold ${e.amount >= 0 ? 'text-primary' : 'text-danger'}`}>
                          {e.amount >= 0 ? '+' : ''}Rp {formatRupiah(e.amount)}
                        </div>
                        <div className="text-[10px] text-muted">Saldo Rp {formatRupiah(e.balanceAfter)}</div>
                      </div>
                    </div>
                  ))}
                  {savingsLedgerQuery.data && savingsLedgerQuery.data.items.length === 0 ? (
                    <p className="py-2 text-center text-xs text-muted">Belum ada catatan tabungan.</p>
                  ) : null}
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {pointsLedgerQuery.isLoading ? <p className="py-2 text-center text-xs text-muted">Memuat riwayat poin...</p> : null}
                  {(pointsLedgerQuery.data?.items ?? []).map((e) => {
                    const signed = e.type === 'REDEEM' ? -Math.abs(e.points) : e.points;
                    return (
                      <div key={e.id} className="flex items-center justify-between gap-2 rounded-md bg-surface px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-ink-2">{e.description}</div>
                          <div className="text-[10px] text-muted">{formatDate(e.createdAt)}</div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className={`font-bold ${signed >= 0 ? 'text-primary' : 'text-danger'}`}>
                            {signed >= 0 ? '+' : ''}
                            {formatNumber(signed)} poin
                          </div>
                          <div className="text-[10px] text-muted">Saldo {formatNumber(e.balanceAfter)}</div>
                        </div>
                      </div>
                    );
                  })}
                  {pointsLedgerQuery.data && pointsLedgerQuery.data.items.length === 0 ? (
                    <p className="py-2 text-center text-xs text-muted">Belum ada riwayat poin.</p>
                  ) : null}
                </div>
              )}
            </CardContent>
          </Card>
        ) : null}

        <div className="flex gap-2">
          <RankChip label="Peringkat Global" rank={data.globalRank} />
          <RankChip label="Peringkat Komunitas" rank={data.komunitasRank} />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Card>
            <CardContent className="flex flex-col items-center gap-1 p-3 text-center">
              <Trophy className="h-5 w-5 text-primary" />
              <div className="font-display text-base font-extrabold text-ink">{formatNumber(data.lifetimePoints)}</div>
              <div className="text-[10px] text-muted">Poin seumur hidup</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col items-center gap-1 p-3 text-center">
              <Recycle className="h-5 w-5 text-primary" />
              <div className="font-display text-base font-extrabold text-ink">{formatNumber(data.totalWeightKg)} kg</div>
              <div className="text-[10px] text-muted">Setoran terverifikasi</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col items-center gap-1 p-3 text-center">
              <ShieldCheck className="h-5 w-5 text-primary" />
              <div className="font-display text-base font-extrabold text-ink">{formatNumber(data.transactionCount)}</div>
              <div className="text-[10px] text-muted">Transaksi terverifikasi</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="p-4">
            {nextTier ? (
              <>
                <div className="mb-1.5 flex justify-between text-[11px]">
                  <span className="text-muted">Menuju {nextTier.name}</span>
                  <span className="font-semibold text-primary">{formatNumber(Math.max(0, remainingToNext))} poin lagi</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-primary/60"
                    style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                  />
                </div>
              </>
            ) : (
              <div className="text-[11px] text-muted">
                Sudah di tingkat tertinggi: <span className="font-semibold text-ink">{tier.name}</span>
              </div>
            )}
            <div className="mt-1.5 text-[11px] text-muted">Bergabung sejak {formatDate(data.joinedAt)}</div>
          </CardContent>
        </Card>

        <div>
          <h3 className="mb-2 text-sm font-bold text-ink">Setoran Terbaru</h3>
          <div className="flex flex-col gap-2">
            {data.recentActivity.map((entry) => {
              const FacilityIcon = FACILITY_ICONS[entry.wasteType];
              return (
                <div key={entry.id} className="flex items-center gap-3 rounded-lg border border-border bg-card p-3.5">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${FACILITY_COLOR_CLASS[entry.wasteType] ?? 'bg-primary-50 text-primary'}`}
                  >
                    {FacilityIcon ? <FacilityIcon className="h-[18px] w-[18px]" /> : <Recycle className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-ink">{WASTE_FACILITY_LABEL[entry.wasteType] ?? entry.wasteType}</div>
                    <div className="text-[11px] text-muted">{formatDate(depositDate(entry))}</div>
                  </div>
                  <div className="shrink-0 text-sm font-extrabold text-ink">{formatKg(entry.totalWeightKg)} kg</div>
                </div>
              );
            })}
            {data.recentActivity.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">Belum ada setoran terverifikasi.</p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Profil anggota: PETUGAS dan PENGURUS yang membuka anggota komunitasnya memakai tampilan staf 1.0 (Petugas 1.0 Detail 42001, Pengurus 1.0 Profil 98270);
 * selain itu (Anggota, atau anggota komunitas lain dari Peringkat) tetap tampilan lama.
 */
export default function AnggotaProfilePage() {
  const params = useParams<{ id: string }>();
  const { membership } = useActiveMembership();
  const staf = membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS';
  const daftar = useDaftarAnggota();
  if (!staf) return <AnggotaProfileLama />;
  if (daftar.isLoading) return <p className="p-6 text-center text-sm text-tinta-500">Memuat profil anggota...</p>;
  const ada = (daftar.data?.items ?? []).some((b) => b.id === params.id);
  return ada ? <ProfilAnggotaStaf1 /> : <AnggotaProfileLama />;
}
