'use client';

import { useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ChevronRight, Gift, History, Hourglass, Repeat, Sparkles, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { invalidateDomains } from '@/lib/query-keys';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { PointRulesInfo } from '@/components/komunitas/point-rules-info';
import { tierForPoints } from '@/components/badges/rank-badges';
import {
  REWARD_FULFILLMENT_METHOD_LABEL,
  TRANSACTION_STATUS_LABEL,
  WASTE_FACILITY_LABEL
} from '@/lib/labels';
import type {
  PaginatedData,
  PointsBalance,
  PointsLedgerEntrySummary,
  RewardCategory,
  RewardFulfillmentMethod,
  RewardRedemptionSummary,
  WasteTransactionSummary
} from '@green-community/types';

interface RewardItem {
  id: string;
  name: string;
  category: RewardCategory;
  fulfillmentMethod: RewardFulfillmentMethod;
  fulfillmentInfo: string | null;
  costPoints: number;
  stock: number | null;
  provider: string | null;
  expiresAt: string | null;
  isFeatured: boolean;
}

/** Days until a reward expires, or null when it has no expiry. */
function daysLeft(expiresAt: string | null): number | null {
  if (!expiresAt) return null;
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

const REWARD_ICON_COLOR: Record<string, string> = {
  VOUCHER: 'bg-danger-soft text-danger',
  SEMBAKO: 'bg-gold-soft text-gold-deep',
  DONASI: 'bg-primary-50 text-primary',
  EVENT: 'bg-organic-soft text-organic',
  PULSA: 'bg-gold-soft text-gold-deep',
  LAINNYA: 'bg-plastic-soft text-plastic'
};

// B1 & B8: semua kategori (termasuk DONASI, PULSA, LAINNYA) tampil ke warga bila hadiahnya aktif.
const CATEGORY_FILTERS: { label: string; value: string }[] = [
  { label: 'Semua', value: 'ALL' },
  { label: '🔥 Populer', value: 'FEATURED' },
  { label: 'Voucher', value: 'VOUCHER' },
  { label: 'Sembako', value: 'SEMBAKO' },
  { label: 'Donasi', value: 'DONASI' },
  { label: 'Pulsa', value: 'PULSA' },
  { label: 'Event', value: 'EVENT' },
  { label: 'Lainnya', value: 'LAINNYA' }
];

// Deskripsi ledger (baris pembalik koreksi/hapus, dan data lama) bisa memuat ID setoran mentah.
const RAW_ID_IN_TEXT = / ?(?<![a-z0-9])c[a-z0-9]{24}(?![a-z0-9])/g;
function cleanLedgerDescription(description: string): string {
  return description.replace(RAW_ID_IN_TEXT, '').replace(/ {2,}/g, ' ').trim();
}

const REDEMPTION_STATUS: Record<string, { label: string; variant: 'gold' | 'default' | 'muted' }> = {
  PENDING: { label: 'Menunggu', variant: 'gold' },
  FULFILLED: { label: 'Selesai', variant: 'default' },
  CANCELLED: { label: 'Dibatalkan', variant: 'muted' }
};

function depositTypeLabel(tx: WasteTransactionSummary): string {
  const types = tx.wasteTypeBreakdown?.length ? tx.wasteTypeBreakdown.map((b) => b.wasteType) : [tx.wasteType];
  return types.map((t) => WASTE_FACILITY_LABEL[t] ?? t).join(' + ');
}

/** Tab "Poin" di /app/tabungan: Tukar Poin, Riwayat Poin, dan Hadiah saya (keputusan tim No. 12). */
export function PoinTab() {
  const { data: session } = useSession();
  const api = useApi();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const membershipId = membership?.membershipId;

  const [filter, setFilter] = useState<string>('ALL');
  const [selectedReward, setSelectedReward] = useState<RewardItem | null>(null);
  const [successResult, setSuccessResult] = useState<{ rewardName: string; method?: string; fulfillmentInfo?: string | null } | null>(null);
  const [cancelTarget, setCancelTarget] = useState<RewardRedemptionSummary | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [tab, setTab] = useState<'tukar' | 'riwayat' | 'penukaran'>('tukar');
  const rewardsRef = useRef<HTMLDivElement>(null);

  const balanceQuery = useQuery({
    queryKey: ['points-balance', membershipId],
    queryFn: () => api<PointsBalance>(`/points-wallet/${membershipId}/balance`),
    enabled: !!membershipId
  });

  const ledgerQuery = useQuery({
    queryKey: ['points-ledger', membershipId],
    queryFn: () => api<PaginatedData<PointsLedgerEntrySummary>>(`/points-wallet/${membershipId}/ledger`, { query: { pageSize: 30 } }),
    enabled: !!membershipId
  });

  const depositsQuery = useQuery({
    queryKey: ['riwayat-setoran', membershipId, 'saldo'],
    queryFn: () =>
      api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', { query: { anggotaMembershipId: membershipId, pageSize: 50 } }),
    enabled: !!membershipId && membership?.role === 'ANGGOTA'
  });
  const depositsById = new Map((depositsQuery.data?.items ?? []).map((t) => [t.id, t]));

  const redemptionsQuery = useQuery({
    queryKey: ['reward-redemptions', membershipId],
    queryFn: () => api<PaginatedData<RewardRedemptionSummary>>('/rewards/redemptions', { query: { membershipId, pageSize: 30 } }),
    enabled: !!membershipId && tab === 'penukaran'
  });

  const rewardsQuery = useQuery({
    queryKey: ['rewards'],
    queryFn: () => api<RewardItem[]>('/rewards'),
    enabled: !!session
  });

  const redeemMutation = useMutation({
    mutationFn: (reward: RewardItem) =>
      api<{ redemptionId: string; rewardName: string; pointsSpent: number; balanceAfter: number; status: string }>(
        `/rewards/${reward.id}/redeem`,
        { method: 'POST', body: { membershipId } }
      ),
    onSuccess: (data, reward) => {
      void invalidateDomains(queryClient, 'poin');
      setSelectedReward(null);
      setSuccessResult({ rewardName: data.rewardName, method: reward.fulfillmentMethod, fulfillmentInfo: reward.fulfillmentInfo });
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : 'Gagal menukar poin');
    }
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      api(`/rewards/redemptions/${id}/cancel`, { method: 'POST', body: reason ? { reason } : {} }),
    onSuccess: () => {
      void invalidateDomains(queryClient, 'poin');
      setCancelTarget(null);
      setCancelReason('');
      toast.success('Penukaran dibatalkan dan poin Anda telah dikembalikan');
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : 'Gagal membatalkan penukaran');
    }
  });

  const rewards = (rewardsQuery.data ?? []).filter((r) => {
    if (filter === 'ALL') return true;
    if (filter === 'FEATURED') return r.isFeatured;
    return r.category === filter;
  });
  const orderedRewards = [...rewards].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
  const pointBalance = balanceQuery.data?.balance ?? 0;
  const allRewards = rewardsQuery.data ?? [];
  const cheapest = allRewards.length > 0 ? Math.min(...allRewards.map((r) => r.costPoints)) : null;
  const pointsStatus = !balanceQuery.data
    ? ''
    : cheapest === null
      ? 'Belum ada hadiah yang bisa ditukar'
      : pointBalance >= cheapest
        ? 'Siap ditukar hadiah'
        : `Kumpulkan ${formatRupiah(cheapest - pointBalance)} poin lagi untuk hadiah termurah`;

  const lifetimePoints = balanceQuery.data?.lifetimePoints ?? balanceQuery.data?.balance ?? 0;
  const currentTier = tierForPoints(lifetimePoints);

  return (
    <div>
      <div className="relative mx-4 mt-4 overflow-hidden rounded-xl bg-brand-gradient p-6 text-white shadow-md">
        <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/5" />
        <div className="relative flex items-center justify-between">
          <div className="text-xs font-semibold uppercase tracking-wide opacity-80">Saldo Poin Anda</div>
          <span className="inline-flex items-center gap-1 rounded-full bg-gold px-2.5 py-1 text-[10px] font-bold text-ink">
            <Star className="h-2.5 w-2.5 fill-ink" /> {currentTier.name}
          </span>
        </div>
        <div className="relative mt-1 font-display text-3xl font-extrabold">
          {balanceQuery.data ? formatRupiah(balanceQuery.data.balance) : '—'} <small className="text-base font-semibold opacity-80">poin</small>
        </div>
        <div className="relative mt-1 text-xs opacity-80">{pointsStatus}</div>
        <button
          type="button"
          onClick={() => {
            setTab('tukar');
            rewardsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          className="relative mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gold py-3 text-sm font-bold text-ink"
        >
          <Star className="h-3.5 w-3.5 fill-ink" /> Tukar Sekarang
        </button>
      </div>

      <div className="p-4">
        <PointRulesInfo collapsible className="mb-4" />
        <Tabs value={tab} onValueChange={(v) => setTab(v as 'tukar' | 'riwayat' | 'penukaran')}>
          <TabsList className="max-w-full overflow-x-auto no-scrollbar">
            <TabsTrigger value="tukar" className="data-[state=active]:bg-ink data-[state=active]:text-white">
              <Repeat className="mr-1 inline h-3.5 w-3.5" /> Tukar Poin
            </TabsTrigger>
            <TabsTrigger value="riwayat" className="data-[state=active]:bg-ink data-[state=active]:text-white">
              <History className="mr-1 inline h-3.5 w-3.5" /> Riwayat Poin
            </TabsTrigger>
            <TabsTrigger value="penukaran" className="data-[state=active]:bg-ink data-[state=active]:text-white">
              <Gift className="mr-1 inline h-3.5 w-3.5" /> Hadiah saya
            </TabsTrigger>
          </TabsList>

          <TabsContent value="tukar">
            <div className="mb-3 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {CATEGORY_FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={filter === f.value}
                  onClick={() => setFilter(f.value)}
                  className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-xs font-semibold ${
                    filter === f.value ? 'bg-ink text-white' : 'bg-surface text-ink-2'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div ref={rewardsRef} className="mb-3 flex items-baseline justify-between pt-1">
              <h3 className="font-display text-base font-bold text-ink">Tukar Hadiah</h3>
              <span className="text-xs font-semibold text-primary">{orderedRewards.length} hadiah</span>
            </div>

            <div className="flex flex-col gap-3">
              {orderedRewards.map((reward) => {
                const affordable = (balanceQuery.data?.balance ?? 0) >= reward.costPoints;
                const remaining = daysLeft(reward.expiresAt);
                return (
                  <button
                    key={reward.id}
                    onClick={() => setSelectedReward(reward)}
                    className={`flex w-full items-center gap-4 rounded-xl border border-border bg-card p-3.5 text-left shadow-sm ${affordable ? '' : 'opacity-60'}`}
                  >
                    <div
                      className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl ${REWARD_ICON_COLOR[reward.category] ?? 'bg-surface text-ink-2'}`}
                    >
                      <Gift className="h-6 w-6" />
                    </div>
                    <div className="min-w-0 flex-1">
                      {reward.isFeatured ? (
                        <div className="mb-1 inline-flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold text-white">
                          <Sparkles className="h-2.5 w-2.5" /> Paling Populer
                        </div>
                      ) : remaining !== null && remaining >= 0 && remaining <= 7 ? (
                        <div className="mb-1 inline-flex items-center gap-1 rounded-full bg-danger-soft px-2 py-0.5 text-[10px] font-bold text-danger">
                          <Hourglass className="h-2.5 w-2.5" /> Sisa {remaining} Hari
                        </div>
                      ) : null}
                      <div className="truncate text-sm font-bold text-ink">{reward.name}</div>
                      {reward.provider ? <div className="truncate text-xs text-muted">Dari: {reward.provider}</div> : null}
                      <div className="mt-0.5 text-[11px] text-muted">
                        {REWARD_FULFILLMENT_METHOD_LABEL[reward.fulfillmentMethod] ?? reward.fulfillmentMethod}
                        {reward.fulfillmentInfo ? ` · ${reward.fulfillmentInfo}` : ''}
                      </div>
                      <Badge variant={affordable ? 'gold' : 'muted'} className="mt-1.5">
                        {formatRupiah(reward.costPoints)} poin{affordable ? '' : ' · kurang'}
                      </Badge>
                    </div>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
                      <ChevronRight className="h-5 w-5" />
                    </span>
                  </button>
                );
              })}
              {orderedRewards.length === 0 ? <p className="py-6 text-center text-sm text-muted">Belum ada hadiah pada kategori ini.</p> : null}
            </div>
          </TabsContent>

          <TabsContent value="riwayat">
            <div className="flex flex-col gap-2">
              {(ledgerQuery.data?.items ?? []).map((entry) => {
                const linked = !!entry.transactionId;
                const deposit = entry.transactionId ? depositsById.get(entry.transactionId) : undefined;
                const label = !linked ? cleanLedgerDescription(entry.description) : deposit ? `Setoran ${depositTypeLabel(deposit)}` : 'Setoran sampah';
                const estimate = !!deposit && deposit.status !== 'VERIFIED';
                const signed = entry.type === 'REDEEM' ? -Math.abs(entry.points) : entry.points;
                const adjustLabel = entry.type === 'ADJUST' ? (signed < 0 ? 'Pembalikan' : 'Penyesuaian') : null;
                return (
                  <div key={entry.id} className="flex items-center justify-between rounded-xl border border-border bg-card p-3">
                    <div>
                      <div className="text-sm font-semibold text-ink">{label}</div>
                      <div className="flex items-center gap-1.5 text-[11px] text-muted">
                        <span>{formatDateTime(entry.createdAt)}</span>
                        {adjustLabel ? (
                          <Badge variant="muted" className="py-0">
                            {adjustLabel}
                          </Badge>
                        ) : null}
                        {deposit ? (
                          <Badge variant={deposit.status === 'VERIFIED' ? 'default' : deposit.status === 'REJECTED' ? 'danger' : 'gold'} className="py-0">
                            {TRANSACTION_STATUS_LABEL[deposit.status] ?? deposit.status}
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                    <div
                      className={`font-display text-sm font-bold ${estimate ? 'text-muted' : signed >= 0 ? 'text-primary' : 'text-danger'}`}
                    >
                      {estimate ? '±' : signed >= 0 ? '+' : '−'}
                      {formatRupiah(Math.abs(signed))}
                    </div>
                  </div>
                );
              })}
              {(ledgerQuery.data?.items.length ?? 0) === 0 ? <p className="py-6 text-center text-sm text-muted">Belum ada riwayat poin.</p> : null}
            </div>
          </TabsContent>

          <TabsContent value="penukaran">
            <div className="flex flex-col gap-2.5">
              {(redemptionsQuery.data?.items ?? []).map((r) => {
                const st = REDEMPTION_STATUS[r.status] ?? { label: r.status, variant: 'muted' as const };
                const methodLabel = REWARD_FULFILLMENT_METHOD_LABEL[r.fulfillmentMethod] ?? r.fulfillmentMethod;
                return (
                  <div key={r.id} className="rounded-xl border border-border bg-card p-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-ink">{r.reward?.name ?? 'Hadiah'}</div>
                        {r.provider ? <div className="text-xs text-muted">Dari: {r.provider}</div> : null}
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                          <span>{formatDateTime(r.redeemedAt)}</span>
                          <Badge variant={st.variant} className="py-0">
                            {st.label}
                          </Badge>
                          <Badge variant="muted" className="py-0">
                            {methodLabel}
                          </Badge>
                        </div>
                      </div>
                      <div className="shrink-0 font-display text-sm font-bold text-danger">−{formatRupiah(r.pointsSpent)}</div>
                    </div>

                    {r.fulfillmentInfo ? (
                      <div className="mt-2 rounded-lg bg-surface px-2.5 py-2 text-xs text-ink-2">
                        <span className="font-semibold">Info penyerahan:</span> {r.fulfillmentInfo}
                      </div>
                    ) : null}

                    {r.deliveryNote ? (
                      <div className="mt-2 rounded-lg border border-primary/25 bg-primary-50 px-2.5 py-2 text-xs text-ink">
                        <div className="font-semibold text-primary">Kode / Keterangan</div>
                        <div className="mt-0.5 break-all font-mono text-xs font-bold text-ink">{r.deliveryNote}</div>
                      </div>
                    ) : null}

                    {r.status === 'CANCELLED' && r.cancelReason ? (
                      <div className="mt-2 rounded-lg border border-danger/25 bg-danger-soft px-2.5 py-2 text-xs text-danger">
                        <span className="font-semibold">Alasan batal:</span> {r.cancelReason}
                      </div>
                    ) : null}

                    {r.status === 'PENDING' ? (
                      <div className="mt-2.5 flex justify-end">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-danger"
                          disabled={cancelMutation.isPending}
                          onClick={() => {
                            setCancelTarget(r);
                            setCancelReason('');
                          }}
                        >
                          Batalkan
                        </Button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
              {redemptionsQuery.isLoading ? <p className="py-6 text-center text-sm text-muted">Memuat hadiah saya...</p> : null}
              {redemptionsQuery.isError ? <p className="py-6 text-center text-sm text-muted">Gagal memuat daftar penukaran.</p> : null}
              {redemptionsQuery.data && redemptionsQuery.data.items.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted">Belum ada penukaran hadiah.</p>
              ) : null}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={!!selectedReward} onOpenChange={(open) => !open && setSelectedReward(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedReward?.name}</DialogTitle>
            <DialogDescription>
              Tukar {selectedReward ? formatRupiah(selectedReward.costPoints) : 0} poin untuk hadiah ini?
            </DialogDescription>
          </DialogHeader>
          {selectedReward ? (
            <div className="mb-2 flex flex-col gap-1.5 rounded-lg bg-surface p-3 text-xs text-ink-2">
              {selectedReward.provider ? (
                <div>
                  <span className="text-muted">Sponsor: </span>
                  <span className="font-semibold">Dari: {selectedReward.provider}</span>
                </div>
              ) : null}
              <div>
                <span className="text-muted">Cara penyerahan: </span>
                <span className="font-semibold">
                  {REWARD_FULFILLMENT_METHOD_LABEL[selectedReward.fulfillmentMethod] ?? selectedReward.fulfillmentMethod}
                </span>
              </div>
              {selectedReward.fulfillmentInfo ? (
                <div>
                  <span className="text-muted">Keterangan: </span>
                  <span>{selectedReward.fulfillmentInfo}</span>
                </div>
              ) : null}
            </div>
          ) : null}
          {selectedReward && (balanceQuery.data?.balance ?? 0) < selectedReward.costPoints ? (
            <p className="mb-2 text-sm font-semibold text-danger">
              Poin Anda belum cukup — kurang {formatRupiah(selectedReward.costPoints - (balanceQuery.data?.balance ?? 0))} poin.
            </p>
          ) : null}
          <Button
            className="w-full"
            disabled={
              redeemMutation.isPending || !selectedReward || (balanceQuery.data?.balance ?? 0) < selectedReward.costPoints
            }
            onClick={() => selectedReward && redeemMutation.mutate(selectedReward)}
          >
            {redeemMutation.isPending ? 'Memproses...' : 'Konfirmasi Tukar'}
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={!!successResult} onOpenChange={(open) => !open && setSuccessResult(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Penukaran dicatat</DialogTitle>
            <DialogDescription>
              {successResult?.rewardName} — status Menunggu diproses{' '}
              {successResult?.method === 'AMBIL_DI_KOMUNITAS' ? 'oleh petugas komunitas Anda.' : 'oleh admin.'}
            </DialogDescription>
          </DialogHeader>
          {successResult?.fulfillmentInfo ? (
            <p className="rounded-lg bg-surface p-2.5 text-xs text-ink-2">{successResult.fulfillmentInfo}</p>
          ) : null}
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                setSuccessResult(null);
                setTab('penukaran');
              }}
            >
              Lihat Hadiah saya
            </Button>
            <Button className="flex-1" onClick={() => setSuccessResult(null)}>
              Selesai
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!cancelTarget} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Batalkan penukaran ini?</DialogTitle>
            <DialogDescription>
              {cancelTarget
                ? `${cancelTarget.reward?.name ?? 'Hadiah'} (${formatRupiah(cancelTarget.pointsSpent)} poin akan dikembalikan ke saldo Anda).`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div>
              <Label htmlFor="warga-cancel-reason">Alasan pembatalan (opsional)</Label>
              <Input
                id="warga-cancel-reason"
                maxLength={300}
                placeholder="Mis. Salah pilih hadiah"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setCancelTarget(null)}>
                Kembali
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={cancelMutation.isPending || !cancelTarget}
                onClick={() =>
                  cancelTarget && cancelMutation.mutate({ id: cancelTarget.id, reason: cancelReason.trim() || undefined })
                }
              >
                {cancelMutation.isPending ? 'Membatalkan...' : 'Ya, Batalkan'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
