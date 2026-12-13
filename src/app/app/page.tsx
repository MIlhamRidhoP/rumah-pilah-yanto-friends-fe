'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Bell,
  BookOpen,
  Building2,
  Check,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Coins,
  Compass,
  FileText,
  HelpCircle,
  MapPin,
  MessageCircle,
  Recycle,
  Heart,
  RefreshCw,
  Scale,
  Star,
  Trophy,
  Users,
  Store
} from 'lucide-react';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useApi } from '@/hooks/use-api';
import { useMarketSummary } from '@/hooks/use-market';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { BankSampahLink } from '@/components/payout/bank-sampah-link';
import { PengurusRewardRedemptions } from '@/components/hadiah/pengurus-redemptions-section';
import { NotificationBellLink } from '@/components/app-shell/notification-bell';
import { RoleSwitcherChip } from '@/components/app-shell/role-switcher-chip';
import { SavingsCard } from '@/components/tabungan/savings-card';
import { useSavingsBalance, useSavingsConfig } from '@/hooks/use-savings';
import { formatDate, formatDateTime, formatNumber, formatKg, formatQty, formatRupiah, sapaanWib } from '@/lib/format';
import { depositDate, isSameDay, sumKg, weighedThisMonth } from '@/lib/contribution';
import { invalidateDomains, WAITING_POLL_MS } from '@/lib/query-keys';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import { recorderLabel } from '@/components/payout/self-recorded-notice';
import { ApiError } from '@/lib/api-client';
import { cn, initialsOf } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Medal, TIERS, tierForPoints, type Tier } from '@/components/badges/rank-badges';
import { CommunityMedal, COMMUNITY_TIERS, communityTierForPoints, type CommunityTier } from '@/components/badges/community-badges';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { VISIBLE_WASTE_TYPES, WASTE_TYPES } from '@/lib/waste-types';
import {
  KOMUNITAS_ROLE_LABEL,
  REWARD_DISPLAY_LABEL,
  TRANSACTION_STATUS_LABEL,
  TRANSACTION_STATUS_VARIANT as STATUS_VARIANT,
  wasteTypeLabel as typeLabel
} from '@/lib/labels';
import { FACILITY_ICONS } from '@/components/icons/waste-facility-icons';
import { VerificationStatus } from '@green-community/types';
import { BerandaAnggota1, BerandaMemuat1, BerandaTanpaKomunitas1 } from '@/components/anggota-1/beranda';
import { BerandaPengurus1, BerandaPetugas1 } from '@/components/staf-1/beranda';
import type {
  KomunitasAchievements,
  KomunitasJoinRequestSummary,
  PaginatedData,
  PointsBalance,
  WasteTransactionSummary
} from '@green-community/types';

const FACILITY_COLOR_CLASS: Record<string, string> = Object.fromEntries(WASTE_TYPES.map((w) => [w.wasteType, w.colorClass]));

interface WasteTransactionLineDetail {
  id: string;
  material: string;
  qty: number | string;
  uom: string;
  unitPrice: number | string;
  subtotal: number | string;
}

interface WasteTransactionDetail extends WasteTransactionSummary {
  notes: string | null;
  photoUrl: string | null;
  lines: WasteTransactionLineDetail[];
}

interface FeedPost {
  id: string;
  komunitasName: string | null;
  author: { id: string; name: string };
  content: string;
  mediaUrls: string[];
  likeCount: number;
  commentCount: number;
  isLiked: boolean;
  createdAt: string;
}

function pointsTier(points: number): { tier: Tier; next: Tier | null; remaining: number; progress: number } {
  const idx = TIERS.findIndex((t) => t.id === tierForPoints(points).id);
  const current = TIERS[idx];
  const next = TIERS[idx + 1] ?? null;
  if (!next) return { tier: current, next: null, remaining: 0, progress: 100 };
  const progress = ((points - current.minPoints) / (next.minPoints - current.minPoints)) * 100;
  return { tier: current, next, remaining: next.minPoints - points, progress };
}

function CommunityBadgeDialog({
  open,
  onOpenChange,
  tier,
  points,
  nextTier,
  remaining,
  progress
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tier: CommunityTier;
  points: number;
  nextTier: CommunityTier | null;
  remaining: number;
  progress: number;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Lambang Komunitas</DialogTitle>
          <DialogDescription>{tier.description}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3 py-2">
          <CommunityMedal tier={tier} scale={0.55} />
          <div className="font-display text-lg font-extrabold uppercase tracking-wide text-ink">{tier.name}</div>
          <div className="text-center">
            <div className="font-display text-2xl font-extrabold text-ink">{formatNumber(points)}</div>
            <div className="text-xs font-semibold uppercase tracking-wide text-muted">Poin kolektif komunitas</div>
          </div>
        </div>
        {nextTier ? (
          <div className="mt-2 rounded-lg border border-border bg-surface p-3.5">
            <div className="mb-2 flex justify-between text-[11px]">
              <span className="text-muted">Menuju {nextTier.name}</span>
              <span className="font-semibold text-primary">{formatNumber(remaining)} poin lagi</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-card">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-primary/60"
                style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
              />
            </div>
          </div>
        ) : (
          <p className="mt-2 rounded-lg border border-border bg-surface p-3.5 text-center text-sm font-semibold text-primary">
            Tingkat tertinggi tercapai — mantap!
          </p>
        )}
        <Link href="/app/level-komunitas" className="mt-1 text-center text-xs font-semibold text-primary hover:underline">
          Lihat penjelasan semua level komunitas
        </Link>
      </DialogContent>
    </Dialog>
  );
}

function organikSubKategori(tx: WasteTransactionSummary): string | null {
  if (tx.wasteType !== 'ORGANIK') return null;
  const subKategori = (tx.metadata as { subKategori?: string[] } | null | undefined)?.subKategori;
  return subKategori && subKategori.length > 0 ? subKategori.join(', ') : null;
}


function AppHomePageLama() {
  const { data: session } = useSession();
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { membership, memberships } = useActiveMembership();
  const role = membership?.role;
  const isPengurus = role === 'PENGURUS';
  // Angka pesanan Menunggu untuk tile Pasar di Home Pengurus (BE mengembalikan 0 bila tidak ada).
  const { data: marketSummary } = useMarketSummary();
  const isPetugas = role === 'PETUGAS';

  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [heroFacilitySlug, setHeroFacilitySlug] = useState<string | null>(null);
  const [communityBadgeOpen, setCommunityBadgeOpen] = useState(false);
  const confirm = useConfirm();
  const selectedTxDetail = useQuery({
    queryKey: ['waste-transaction-detail', selectedTxId],
    queryFn: () => api<WasteTransactionDetail>(`/waste-transactions/${selectedTxId}`),
    enabled: !!selectedTxId
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api(`/waste-transactions/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Laporan dibatalkan');
      // B21/E04: semua kunci setoran (Riwayat, Tabungan, pencapaian komunitas), bukan hanya ['waste-transactions'].
      void invalidateDomains(queryClient, 'setoran');
      setSelectedTxId(null);
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal membatalkan laporan')
  });

  const canEditOwnReport = (tx: WasteTransactionSummary) => role === 'ANGGOTA' && tx.selfReported && tx.status === 'SUBMITTED';

  const { data: recentTx } = useQuery({
    queryKey: ['waste-transactions', membership?.komunitasId, 'recent'],
    queryFn: () =>
      api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', {
        query: { komunitasId: membership?.komunitasId, page: 1, pageSize: 100 }
      }),
    enabled: !!membership?.komunitasId && (isPetugas || isPengurus)
  });

  // The komunitas's location and enabled facilities label the home header and the
  // "Pencapaian Fasilitas" grid — shared hook so the grid stays in step with a pengurus's
  // facility toggles (polls + refetches on focus).
  const { data: komunitasInfo } = useKomunitasDetail(membership?.komunitasId);

  const { data: achievements } = useQuery({
    queryKey: ['komunitas-achievements', membership?.komunitasId],
    queryFn: () => api<KomunitasAchievements>(`/komunitas/${membership?.komunitasId}/achievements`),
    enabled: !!membership?.komunitasId
  });
  const totalWeight = achievements?.totalWeightKgAllTime ?? 0;
  // E02: lambang komunitas dari poin kolektif (jumlah EARN, sama dengan Peringkat), tidak lagi jatuh ke kg.
  const communityPoints = achievements?.totalPointsAllTime ?? 0;
  const communityTier = communityTierForPoints(communityPoints);
  const nextCommunityTierIdx = COMMUNITY_TIERS.findIndex((t) => t.id === communityTier.id) + 1;
  const nextCommunityTier = COMMUNITY_TIERS[nextCommunityTierIdx] ?? null;
  const remainingToNextTier = nextCommunityTier ? nextCommunityTier.minPoints - communityPoints : 0;
  const communityProgress = nextCommunityTier
    ? ((communityPoints - communityTier.minPoints) / (nextCommunityTier.minPoints - communityTier.minPoints)) * 100
    : 100;

  // Deposits waiting for a pengurus (e.g. a petugas' own deposit); the 'riwayat-setoran' key prefix means verifying on /app/riwayat refreshes it.
  const { data: pendingVerification } = useQuery({
    queryKey: ['riwayat-setoran', membership?.membershipId, 'pending-count'],
    queryFn: () =>
      api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', {
        query: { komunitasId: membership?.komunitasId, status: 'SUBMITTED', page: 1, pageSize: 1 }
      }),
    enabled: !!membership?.komunitasId && isPengurus,
    // UI02: kartu "Menunggu Verifikasi" menunggu setoran yang dicatat Petugas.
    refetchInterval: WAITING_POLL_MS
  });
  // UG06: setoran atas nama Pengurus sendiri hanya bisa diverifikasi Petugas (assertCanVerify di BE), jadi tidak dihitung
  // sebagai tugas Pengurus; banner menyebutnya terpisah.
  const ownAnggotaMembershipId = memberships.find(
    (m) => m.komunitasId === membership?.komunitasId && m.role === 'ANGGOTA'
  )?.membershipId;
  const { data: ownPending } = useQuery({
    queryKey: ['riwayat-setoran', membership?.membershipId, 'pending-own-count'],
    queryFn: () =>
      api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', {
        query: { komunitasId: membership?.komunitasId, anggotaMembershipId: ownAnggotaMembershipId, status: 'SUBMITTED', page: 1, pageSize: 1 }
      }),
    enabled: !!membership?.komunitasId && isPengurus && !!ownAnggotaMembershipId,
    refetchInterval: WAITING_POLL_MS
  });
  const ownPendingCount = ownAnggotaMembershipId ? (ownPending?.total ?? 0) : 0;
  const pendingVerificationCount = Math.max(0, (pendingVerification?.total ?? 0) - (isPengurus ? ownPendingCount : 0));

  const { data: komunitasMembers } = useQuery({
    queryKey: ['komunitas-members', membership?.komunitasId, 'all'],
    queryFn: () =>
      api<PaginatedData<{ role: 'PENGURUS' | 'PETUGAS' | 'ANGGOTA'; status: string; user: { id: string } }>>(
        `/komunitas/${membership?.komunitasId}/members`,
        {
          query: { page: 1, pageSize: 300 }
        }
      ),
    enabled: !!membership?.komunitasId && isPengurus
  });
  // D16/A16: "anggota" = orang unik berkeanggotaan ACTIVE (keanggotaan nonaktif tidak dihitung); kartu dan tile memakai angka yang sama.
  const memberRows = (komunitasMembers?.items ?? []).filter((m) => m.status === 'ACTIVE');
  const uniquePeople = (role: 'ANGGOTA' | 'PETUGAS') => new Set(memberRows.filter((m) => m.role === role).map((m) => m.user.id)).size;
  const anggotaMembershipCount = uniquePeople('ANGGOTA');
  const petugasMembershipCount = uniquePeople('PETUGAS');

  // UX03: daftar langkah awal untuk Pengurus komunitas baru (tampil sampai ketiganya selesai). Data dari endpoint yang sudah ada.
  const { data: catalogCount } = useQuery({
    queryKey: ['waste-catalog', membership?.komunitasId, 'onboarding-count'],
    queryFn: () => api<PaginatedData<unknown>>('/waste-catalog', { query: { komunitasId: membership?.komunitasId, pageSize: 1 } }),
    enabled: !!membership?.komunitasId && isPengurus
  });
  const onboardingSteps =
    isPengurus && catalogCount && komunitasInfo && komunitasMembers
      ? [
          { label: 'Tambah item katalog di Harga & Poin', href: '/app/daftar-harga', done: catalogCount.total > 0 },
          { label: 'Lengkapi profil komunitas (deskripsi dan foto)', href: '/app/kelola/pengaturan/profil', done: !!komunitasInfo.description && !!komunitasInfo.photoUrl },
          { label: 'Ajak warga bergabung sebagai anggota', href: '/app/anggota', done: anggotaMembershipCount > 0 }
        ]
      : [];
  const showOnboarding = onboardingSteps.length > 0 && onboardingSteps.some((s) => !s.done);

  const { data: feed } = useQuery({
    queryKey: ['feed-posts', membership?.komunitasId, 'home-preview'],
    queryFn: () => api<PaginatedData<FeedPost>>('/community-feed/posts', { query: { komunitasId: membership?.komunitasId, pageSize: 2 } }),
    enabled: !!membership?.komunitasId && (isPengurus || isPetugas)
  });

  const likeMutation = useMutation({
    mutationFn: (postId: string) => api(`/community-feed/posts/${postId}/like`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['feed-posts'] }),
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menyukai postingan')
  });

  const { data: balance, isError: balanceFailed, refetch: refetchBalance } = useQuery({
    queryKey: ['points-balance', membership?.membershipId],
    queryFn: () => api<PointsBalance>(`/points-wallet/${membership?.membershipId}/balance`),
    enabled: !!membership?.membershipId && role === 'ANGGOTA',
    retry: 1
  });
  const savingsQuery = useSavingsBalance(role === 'ANGGOTA' ? membership?.membershipId : undefined);
  const savingsConfigQuery = useSavingsConfig();
  const savingsEnabled = savingsConfigQuery.data?.ledgerWriteEnabled ?? savingsQuery.data?.ledgerWriteEnabled ?? true;

  const { data: myTx, isError: myTxFailed, refetch: refetchMyTx } = useQuery({
    queryKey: ['waste-transactions', membership?.membershipId, 'mine'],
    queryFn: () =>
      // B02/B03: sama dengan Riwayat, setoran keanggotaan ini di komunitas mana pun (tanpa filter komunitasId).
      api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', {
        query: { anggotaMembershipId: membership?.membershipId, page: 1, pageSize: 100 }
      }),
    enabled: !!membership?.komunitasId && role === 'ANGGOTA',
    retry: 1
  });

  const name = session?.user?.name ?? '';
  const avatarUrl = session?.user?.avatarUrl;
  // E09: inisial avatar satu sumber (initialsOf), sama dengan avatar orang yang sama di layar lain.
  const initials = initialsOf(name);
  // Jam WIB (sama di server dan klien; server Next bisa UTC).
  const greeting = sapaanWib();

  // D16/UY02: "hari ini" menurut tanggal timbang (util bersama), sama dengan Riwayat dan Pendataan.
  const todaysTx = (recentTx?.items ?? []).filter((t) => isSameDay(depositDate(t)));
  // Stats/achievements only count what's actually been approved — a SUBMITTED report can
  // still be rejected, so it shouldn't inflate today's/period totals before a pengurus
  // verifies it. The activity feed below still lists pending ones so petugas can track them.
  const verifiedTodaysTx = todaysTx.filter((t) => t.status === 'VERIFIED');
  const sampahMasuk = verifiedTodaysTx.reduce((s, t) => s + Number(t.totalWeightKg), 0);
  const pendingToday = todaysTx.filter((t) => t.status === 'SUBMITTED').length;
  const anggotaSetor = new Set(verifiedTodaysTx.map((t) => t.anggotaName).filter(Boolean)).size;
  const todayKgByType = new Map<string, number>();
  for (const t of verifiedTodaysTx) {
    todayKgByType.set(t.wasteType, (todayKgByType.get(t.wasteType) ?? 0) + Number(t.totalWeightKg));
  }
  // Urut tanggal timbang terbaru, sama dengan Riwayat (B03).
  const monthlyOwn = [...(myTx?.items ?? [])].sort((a, b) => depositDate(b).getTime() - depositDate(a).getTime());
  const now = new Date();
  // "Kontribusi bulan ini" (K6, satu definisi yang sama dengan Riwayat, util bersama src/lib/contribution.ts): berat yang DITIMBANG
  // bulan ini, termasuk yang masih menunggu verifikasi, tidak termasuk yang ditolak.
  const contributionThisMonth = sumKg(monthlyOwn.filter((t) => weighedThisMonth(t, now)));
  // Level/tier tracks lifetime points earned — redeeming rewards must not lower it.
  const lifetimePoints = balance?.lifetimePoints ?? balance?.balance ?? 0;
  const tier = pointsTier(lifetimePoints);

  if (!membership) {
    return <NoKomunitasHome name={name} greeting={greeting} initials={initials} avatarUrl={avatarUrl} />;
  }

  if (role === 'ANGGOTA') {
    // Last 7 calendar days (oldest first, today last) of verified contribution, for the
    // saldo card's trend line — real data only, so a fresh account just shows a flat 0 line
    // rather than a fabricated upward trend.
    const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const last7Dates = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (6 - i));
      return d;
    });
    const weekKg = last7Dates.map((day) => {
      const next = new Date(day);
      next.setDate(next.getDate() + 1);
      return monthlyOwn
        .filter((t) => t.status === 'VERIFIED')
        .reduce((s, t) => {
          // Tanggal timbang (sama dengan K6/Riwayat), cadangan createdAt.
          const d = depositDate(t);
          return d >= day && d < next ? s + Number(t.totalWeightKg) : s;
        }, 0);
    });

    // Poin yang diperoleh per hari (pointsAwarded setoran terverifikasi), untuk tooltip puncak.
    const weekPts = last7Dates.map((day) => {
      const next = new Date(day);
      next.setDate(next.getDate() + 1);
      return monthlyOwn
        .filter((t) => t.status === 'VERIFIED' && showsPoints(t.rewardDisplay))
        .reduce((s, t) => {
          const d = depositDate(t);
          return d >= day && d < next ? s + Number(t.pointsAwarded ?? 0) : s;
        }, 0);
    });

    return (
      <div className="pb-6">
        <div className="px-5 pt-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-muted">{greeting},</div>
              <div className="font-display text-xl font-bold text-ink">{name}</div>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <NotificationBellLink />
              <Link
                href="/app/akun"
                aria-label="Akun saya"
                className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-plastic font-display text-sm font-bold text-white"
              >
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
                ) : (
                  initials
                )}
              </Link>
            </div>
          </div>
          {memberships.length >= 2 ? (
            <div className="mt-2.5">
              <RoleSwitcherChip compact />
            </div>
          ) : (
            <div className="mt-2.5 flex items-center gap-1.5 text-[13px] font-semibold text-muted">
              <Building2 className="h-3.5 w-3.5 shrink-0" />
              {membership?.komunitasName}
            </div>
          )}
          {komunitasInfo?.address ? (
            <div className="mt-1 flex items-center gap-1.5 text-[13px] text-muted">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              {komunitasInfo.address}
            </div>
          ) : null}
        </div>
        <SuspendedBanner suspendedAt={komunitasInfo?.suspendedAt} />

        <SavingsCard
          rewardDisplay={komunitasInfo?.rewardDisplay}
          savingsEnabled={savingsEnabled}
          rupiah={savingsQuery.data?.balance}
          points={balance?.balance}
          depositCount={savingsQuery.data?.verifiedDepositCount}
          minDeposits={savingsQuery.data?.withdrawMinDeposits}
          contributionKg={myTx ? contributionThisMonth : undefined}
          failed={(savingsEnabled && savingsQuery.isError) || (showsPoints(komunitasInfo?.rewardDisplay) && balanceFailed) || myTxFailed}
          onRetry={() => {
            if (savingsEnabled && savingsQuery.isError) void savingsQuery.refetch();
            if (balanceFailed) void refetchBalance();
            if (myTxFailed) void refetchMyTx();
          }}
          levelBadge={
            // Tanpa data poin atau mode Rupiah saja, level poin tidak ditampilkan (Keputusan No. 4).
            balance && showsPoints(komunitasInfo?.rewardDisplay) ? (
              <Link
                href="/app/level"
                className="flex shrink-0 flex-col items-center gap-0.5 rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-center text-[12px] font-bold text-gold"
              >
                <Medal tier={tier.tier} scale={0.4} />
                {tier.tier.name}
                <span className="text-[10px] font-semibold text-primary-50">
                  Level {TIERS.findIndex((t) => t.id === tier.tier.id) + 1}
                </span>
              </Link>
            ) : null
          }
          weekKg={weekKg}
          weekPoints={weekPts}
          dayLabels={last7Dates.map((d) => DAY_NAMES[d.getDay()])}
        />

        <div className="px-5 pt-6">
          <div className="grid grid-cols-4 gap-2.5">
            <ForYouTile href="/app/setor" icon={Recycle} label="Setor" colorClass="bg-primary-50 text-primary" />
            {showsPoints(komunitasInfo?.rewardDisplay) ? (
              <ForYouTile href="/app/tabungan?tab=poin" icon={Star} label="Tukar Poin" colorClass="bg-gold-soft text-gold-deep" />
            ) : null}
            <ForYouTile href="/app/daftar-harga" icon={Coins} label="Harga & Poin" colorClass="bg-logam-soft text-logam" />
            <ForYouTile href="/app/linkage" icon={Compass} label="Jelajah" colorClass="bg-organic-soft text-organic" />
            <ForYouTile href="/app/pengetahuan" icon={BookOpen} label="Pengetahuan" colorClass="bg-metal-soft text-metal" />
            <ForYouTile href="/app/peringkat" icon={Trophy} label="Peringkat" colorClass="bg-primary-50 text-primary" />
          </div>
        </div>

        <div className={cn('px-5 pt-6', (!balance || !showsPoints(komunitasInfo?.rewardDisplay)) && 'hidden')}>
          <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="mb-2 flex items-center justify-between gap-2 text-[13px]">
              <span className="font-medium text-ink-2">Tingkat Pencapaian</span>
              <span className="font-bold text-ink">
                {tier.next ? (
                  <>
                    Menuju <span className="text-primary">{tier.next.name}</span>
                  </>
                ) : (
                  'Level tertinggi tercapai'
                )}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-primary-50">
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, tier.progress))}%` }} />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-medium text-ink-2">
              <span>
                {tier.tier.name} ({formatNumber(tier.tier.minPoints)} poin)
              </span>
              <span>{tier.next ? `${formatNumber(tier.next.minPoints)} poin` : `${formatNumber(lifetimePoints)} poin`}</span>
            </div>
          </div>
        </div>

        <div className="px-5 pt-6">
          <div className="mb-3 flex items-baseline justify-between">
            <h3 className="font-display text-base font-bold text-ink">Setoran Terakhir</h3>
            <Link href="/app/riwayat" className="-my-2 inline-flex min-h-11 items-center px-1 text-xs font-semibold text-primary">
              Lihat semua
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            {monthlyOwn.slice(0, 5).map((tx) => {
              const FacilityIcon = FACILITY_ICONS[tx.wasteType];
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => setSelectedTxId(tx.id)}
                  className="flex items-center gap-3 rounded-lg border border-border bg-card p-3.5 text-left transition-colors active:bg-surface"
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-sm ${FACILITY_COLOR_CLASS[tx.wasteType] ?? 'bg-primary-50 text-primary'}`}
                  >
                    {FacilityIcon ? <FacilityIcon className="h-5 w-5" /> : <Recycle className="h-4.5 w-4.5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-ink-2">{typeLabel(tx)}</div>
                    {/* B03: tanggal timbang dan status, sama dengan Riwayat; setoran di komunitas lain ditandai. */}
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                      <span>Timbang {formatDate(depositDate(tx))}</span>
                      <Badge variant={STATUS_VARIANT[tx.status] ?? 'muted'} className="py-0">
                        {TRANSACTION_STATUS_LABEL[tx.status] ?? tx.status}
                      </Badge>
                    </div>
                    {tx.komunitasId !== membership?.komunitasId ? (
                      <div className="mt-0.5 truncate text-[11px] font-semibold text-primary">Disetor di {tx.komunitasName}</div>
                    ) : null}
                  </div>
                  <div className="text-right font-display font-bold">
                    <div className="text-[15px] text-ink">{formatKg(tx.totalWeightKg)} kg</div>
                  </div>
                </button>
              );
            })}
            {myTx && monthlyOwn.length === 0 ? <p className="py-4 text-center text-sm text-muted">Belum ada setoran.</p> : null}
          </div>
        </div>

        <Dialog open={!!selectedTxId} onOpenChange={(open) => !open && setSelectedTxId(null)}>
          <DialogContent>
            {selectedTxDetail.isLoading ? (
              <p className="py-6 text-center text-sm text-muted">Memuat detail...</p>
            ) : selectedTxDetail.data ? (
              <>
                <DialogHeader>
                  <DialogTitle>{typeLabel(selectedTxDetail.data)}</DialogTitle>
                  <DialogDescription className="flex items-center gap-1.5">
                    <span>{formatDateTime(selectedTxDetail.data.createdAt)}</span>
                    <Badge variant={STATUS_VARIANT[selectedTxDetail.data.status] ?? 'muted'} className="py-0">
                      {TRANSACTION_STATUS_LABEL[selectedTxDetail.data.status] ?? selectedTxDetail.data.status}
                    </Badge>
                  </DialogDescription>
                </DialogHeader>

                <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
                  {selectedTxDetail.data.lines.map((line) => (
                    <div key={line.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-ink">{line.material}</div>
                        <div className="text-xs text-muted">
                          {formatQty(line.qty, line.uom)} {line.uom} × Rp {formatRupiah(Number(line.unitPrice))}
                        </div>
                      </div>
                      <div className="shrink-0 font-semibold text-ink">Rp {formatRupiah(Number(line.subtotal))}</div>
                    </div>
                  ))}
                  {selectedTxDetail.data.lines.length === 0 ? (
                    <p className="p-3 text-center text-xs text-muted">Tidak ada rincian item.</p>
                  ) : null}
                </div>

                <div className="mt-3 flex items-center justify-between rounded-lg bg-primary-50 p-3.5">
                  <div className="text-xs font-semibold text-primary">
                    Total {formatKg(selectedTxDetail.data.totalWeightKg)} kg
                  </div>
                  <div className="text-base font-extrabold text-primary">
                    Rp {formatRupiah(Number(selectedTxDetail.data.totalValue))}
                  </div>
                </div>

                <div className="mt-3 flex flex-col gap-1.5 text-xs text-muted">
                  <div className="flex justify-between">
                    <span>{selectedTxDetail.data.selfReported ? 'Sumber' : 'Dicatat oleh'}</span>
                    <span className="font-semibold text-ink-2">
                      {selectedTxDetail.data.selfReported ? 'Lapor mandiri' : recorderLabel(selectedTxDetail.data)}
                    </span>
                  </div>
                  {selectedTxDetail.data.status === 'VERIFIED' ? (
                    <div className="flex justify-between">
                      <span>Diverifikasi oleh</span>
                      <span className="font-semibold text-ink-2">{selectedTxDetail.data.verifiedByName ?? 'Tidak tercatat'}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between">
                    <span>Mode imbalan</span>
                    <span className="font-semibold text-ink-2">
                      {REWARD_DISPLAY_LABEL[selectedTxDetail.data.depositRewardDisplay ?? selectedTxDetail.data.rewardDisplay] ??
                        (selectedTxDetail.data.depositRewardDisplay ?? selectedTxDetail.data.rewardDisplay)}
                    </span>
                  </div>
                  {selectedTxDetail.data.notes ? (
                    <div className="mt-1 rounded-sm bg-surface p-2.5 text-ink-2">{selectedTxDetail.data.notes}</div>
                  ) : null}
                </div>

                {canEditOwnReport(selectedTxDetail.data) ? (
                  <div className="mt-4 flex gap-2 border-t border-border pt-3">
                    <Button
                      variant="outline"
                      className="flex-1"
                      disabled={cancelMutation.isPending}
                      onClick={async () => {
                        const { confirmed } = await confirm({
                          title: 'Batalkan laporan setoran ini?',
                          description: 'Laporan yang dibatalkan tidak dapat dikembalikan.',
                          destructive: true,
                          confirmLabel: 'Batalkan Laporan'
                        });
                        if (confirmed) cancelMutation.mutate(selectedTxDetail.data!.id);
                      }}
                    >
                      Batalkan
                    </Button>
                    {/* Keputusan tim No. 33 & 58: edit laporan hanya saat lapor mandiri aktif di komunitas ini. */}
                    {komunitasInfo?.selfReportEnabled ? (
                      <Button className="flex-1" onClick={() => router.push(`/app/setor/lapor-mandiri?edit=${selectedTxDetail.data!.id}`)}>
                        Edit Laporan
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </>
            ) : (
              <p className="py-6 text-center text-sm text-muted">Gagal memuat detail setoran.</p>
            )}
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  if (isPengurus) {
    const komunitasInitials = initialsOf(membership?.komunitasName);
    const activeFacilities = VISIBLE_WASTE_TYPES.filter(
      (wt) => !komunitasInfo?.facilities || komunitasInfo.facilities.includes(wt.wasteType)
    );

    return (
      <div className="pb-6">
        <div className="px-5 pt-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-muted">Selamat datang,</div>
              <div className="font-display text-xl font-bold text-ink">{name}</div>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <NotificationBellLink />
              <Link
                href="/app/akun"
                aria-label="Akun saya"
                className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary font-display text-sm font-bold text-white"
              >
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
                ) : (
                  initials
                )}
              </Link>
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-primary-600">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              {KOMUNITAS_ROLE_LABEL.PENGURUS}
            </div>
            {memberships.length >= 2 ? <RoleSwitcherChip compact /> : null}
          </div>
        </div>
        <SuspendedBanner suspendedAt={komunitasInfo?.suspendedAt} />

        {showOnboarding ? (
          <section aria-label="Langkah awal komunitas" className="mx-5 mt-4 rounded-xl border border-primary/20 bg-primary-50 p-4">
            <h2 className="font-display text-sm font-bold text-ink">Langkah awal komunitas</h2>
            <p className="mt-0.5 text-[11px] text-muted">
              {onboardingSteps.filter((s) => s.done).length} dari {onboardingSteps.length} selesai
            </p>
            <ul className="mt-3 flex flex-col gap-2">
              {onboardingSteps.map((step) => (
                <li key={step.href}>
                  {step.done ? (
                    <div className="flex items-center gap-2.5 text-[13px] text-muted line-through">
                      <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>{step.label}</span>
                      <span className="sr-only">(selesai)</span>
                    </div>
                  ) : (
                    <Link href={step.href} className="flex min-h-11 items-center gap-2.5 py-1.5 text-[13px] font-semibold text-ink">
                      <span className="h-4 w-4 shrink-0 rounded-full border-2 border-primary" aria-hidden="true" />
                      <span className="flex-1">{step.label}</span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {pendingVerificationCount > 0 ? (
          <Link
            href="/app/riwayat?status=SUBMITTED"
            className="mx-5 mt-4 flex items-center gap-3 rounded-xl border border-gold bg-gold-soft p-3.5 shadow-sm transition-colors active:bg-surface"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gold text-ink">
              <Clock className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display text-sm font-bold text-ink">{pendingVerificationCount} setoran menunggu verifikasi</div>
              <div className="text-[11px] text-muted">Belum dihitung sampai Anda verifikasi atau tolak</div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
          </Link>
        ) : null}
        {ownPendingCount > 0 ? (
          <p className="mx-5 mt-2 rounded-lg bg-surface p-3 text-[11px] text-muted">
            {ownPendingCount} setoran atas nama Anda sedang menunggu verifikasi oleh {KOMUNITAS_ROLE_LABEL.PETUGAS}.
          </p>
        ) : null}

        {/* UP03: Setoran Bank Sampah hanya untuk komunitas yang menampilkan rupiah (syarat sama dengan Pendataan). */}
        {showsRupiah(komunitasInfo?.rewardDisplay) ? <BankSampahLink className="mx-5 mt-4" /> : null}

        <div className="relative mx-5 mt-4 overflow-hidden rounded-xl bg-brand-gradient p-5 text-white shadow-md">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center gap-3">
            {/* UG15: lambang komunitas membuka dialog Lambang Komunitas (satu-satunya jalan ke /app/level-komunitas). */}
            <button
              type="button"
              onClick={() => setCommunityBadgeOpen(true)}
              aria-label={`Lambang komunitas: ${communityTier.name}`}
              title="Lihat lambang komunitas"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white/15 font-display text-base font-bold transition-colors hover:bg-white/25"
            >
              {komunitasInitials}
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <div className="truncate font-display text-lg font-bold leading-tight">{membership?.komunitasName}</div>
                {komunitasInfo?.verificationStatus === VerificationStatus.APPROVED ? (
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gold text-ink">
                    <Check className="h-2.5 w-2.5" strokeWidth={3} />
                  </span>
                ) : null}
              </div>
              {komunitasInfo?.suspendedAt ? (
                <span className="mt-1 inline-block rounded-full bg-danger px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                  Ditangguhkan
                </span>
              ) : komunitasInfo?.verificationStatus === VerificationStatus.APPROVED ? (
                <span className="mt-1 inline-block rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink">
                  Terverifikasi
                </span>
              ) : null}
              <div className="mt-1 flex items-center gap-1.5 text-[13px] opacity-90">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{komunitasInfo?.address ? `Pusat · ${komunitasInfo.address}` : 'Pusat Komunitas'}</span>
              </div>
            </div>
          </div>
          {activeFacilities.length > 0 ? (
            <div className="relative mt-4">
              <div className="flex items-center gap-2">
                {activeFacilities.slice(0, 4).map((wt) => {
                  const FacilityIcon = FACILITY_ICONS[wt.wasteType];
                  const selected = heroFacilitySlug === wt.slug;
                  return (
                    <button
                      key={wt.slug}
                      type="button"
                      aria-label={wt.name}
                      aria-pressed={selected}
                      onClick={() => setHeroFacilitySlug(selected ? null : wt.slug)}
                      // UR05: chip jenis sampah 44px (dulu 36px).
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors ${selected ? 'bg-white/35' : 'bg-white/15'}`}
                    >
                      {FacilityIcon ? <FacilityIcon className="h-[18px] w-[18px]" /> : <Recycle className="h-4 w-4" />}
                    </button>
                  );
                })}
                {activeFacilities.length > 4 ? (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-[11px] font-bold">
                    +{activeFacilities.length - 4}
                  </div>
                ) : null}
              </div>
              {activeFacilities.some((wt) => wt.slug === heroFacilitySlug) ? (
                <div className="mt-2 text-[12px] font-semibold">{activeFacilities.find((wt) => wt.slug === heroFacilitySlug)?.name}</div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2.5 px-5 pt-5">
          <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm">
            <div className="font-display text-xl font-extrabold leading-none text-ink">{anggotaMembershipCount}</div>
            <div className="mt-1.5 text-[11px] font-semibold text-muted">Anggota</div>
          </div>
          <Link href="/app/riwayat" className="rounded-xl border border-border bg-card p-3.5 shadow-sm transition-colors active:bg-surface">
            <div className="font-display text-xl font-extrabold leading-none text-ink">
              {formatKg(totalWeight)}
              <span className="text-[11px] font-medium text-muted"> kg</span>
            </div>
            {/* UG22: kartu ini membuka Riwayat setoran; labelnya menyebut tujuan itu. */}
            <div className="mt-1.5 text-[11px] font-semibold text-muted">Sampah olah · Lihat setoran</div>
          </Link>
        </div>

        <div className="px-5 pt-6">
          <h3 className="mb-3 font-display text-base font-bold text-ink">Kelola</h3>
          <div className="grid grid-cols-4 gap-2.5">
            <ForYouTile href="/app/kelola/pengaturan" icon={Building2} label="Kelola Pusat" colorClass="bg-primary-50 text-primary" />
            <ForYouTile href="/app/anggota" icon={Users} label={`Anggota (${anggotaMembershipCount})`} colorClass="bg-gold-soft text-gold-deep" />
            <ForYouTile
              href="/app/anggota?tab=pencatat"
              icon={FileText}
              label={`${KOMUNITAS_ROLE_LABEL.PETUGAS} (${petugasMembershipCount})`}
              colorClass="bg-plastic-soft text-plastic"
            />
            <ForYouTile href="/app/daftar-harga" icon={Coins} label="Harga & Poin" colorClass="bg-logam-soft text-logam" />
            <ForYouTile href="/app/rekap" icon={ClipboardCheck} label="Rekap Sesi" colorClass="bg-organic-soft text-organic" />
          </div>
        </div>

        {membership?.komunitasId ? <PengurusRewardRedemptions komunitasId={membership.komunitasId} className="px-5 pt-6" /> : null}

        <div className="px-5 pt-6">
          <h3 className="mb-3 font-display text-base font-bold text-ink">Untuk Anda</h3>
          <div className="grid grid-cols-4 gap-2.5">
            <ForYouTile href="/app/linkage" icon={Compass} label="Jelajah" colorClass="bg-organic-soft text-organic" />
            <ForYouTile href="/app/pengetahuan" icon={BookOpen} label="Panduan" colorClass="bg-metal-soft text-metal" />
            <ForYouTile href="/app/peringkat" icon={Trophy} label="Peringkat" colorClass="bg-primary-50 text-primary" />
            <ForYouTile href="/app/pasar/kelola" icon={Store} label="Pasar" colorClass="bg-gold-soft text-gold-deep" badge={marketSummary?.pendingToProcess} />
          </div>
        </div>

        <div className="px-5 pt-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-ink">Feed Komunitas</h3>
            <Link href="/app/feed" className="-my-2 inline-flex min-h-11 items-center px-1 text-xs font-semibold text-primary">
              Lihat semua &rarr;
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            {(feed?.items ?? []).map((post) => (
              <div key={post.id} className="overflow-hidden rounded-xl border border-border bg-card p-3.5 shadow-sm">
                <Link href={`/app/feed/${post.id}`} className="block">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-gradient text-[10px] font-bold text-white">
                      {initialsOf(post.author.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink">{post.author.name}</p>
                      <p className="truncate text-[10px] text-muted">{formatDateTime(post.createdAt)}</p>
                    </div>
                  </div>
                  <p className="mt-2 line-clamp-3 text-sm text-ink-2">{post.content}</p>
                  {post.mediaUrls.length > 0 ? (
                    <div className="mt-2 grid grid-cols-2 gap-1.5">
                      {post.mediaUrls.slice(0, 4).map((url) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={url} src={url} alt="" className="aspect-square w-full rounded-sm object-cover" />
                      ))}
                    </div>
                  ) : null}
                </Link>
                <div className="mt-2 flex items-center gap-4 text-xs text-muted">
                  <button
                    type="button"
                    onClick={() => likeMutation.mutate(post.id)}
                    disabled={likeMutation.isPending}
                    aria-label={`Suka (${post.likeCount})`}
                    aria-pressed={post.isLiked}
                    className={cn('-ml-2 flex min-h-11 min-w-11 items-center gap-1 px-2 hover:text-danger', post.isLiked && 'text-danger')}
                  >
                    <Heart className={cn('h-4 w-4', post.isLiked && 'fill-danger')} /> {post.likeCount}
                  </button>
                  <Link href={`/app/feed/${post.id}`} aria-label={`Komentar (${post.commentCount})`} className="flex min-h-11 min-w-11 items-center gap-1 px-2">
                    <MessageCircle className="h-4 w-4" /> {post.commentCount}
                  </Link>
                </div>
              </div>
            ))}
            {feed && feed.items.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted">Belum ada postingan. Jadilah yang pertama!</p>
            ) : null}
          </div>
        </div>

        <CommunityBadgeDialog
          open={communityBadgeOpen}
          onOpenChange={setCommunityBadgeOpen}
          tier={communityTier}
          points={communityPoints}
          nextTier={nextCommunityTier}
          remaining={remainingToNextTier}
          progress={communityProgress}
        />
      </div>
    );
  }

  return (
    <div className="pb-6">
      <div className="px-5 pt-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs text-muted">{greeting},</div>
            <div className="font-display text-xl font-bold text-ink">{name}</div>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <NotificationBellLink />
            <Link
              href="/app/akun"
              aria-label="Akun saya"
              className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gold-deep font-display text-sm font-bold text-white"
            >
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
              ) : (
                initials
              )}
            </Link>
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-gold-deep">
            <span className="h-1.5 w-1.5 rounded-full bg-gold-deep" />
            {KOMUNITAS_ROLE_LABEL.PETUGAS}
          </div>
          {/* UG15: jalan ke dialog Lambang Komunitas (dan /app/level-komunitas) bagi Petugas. */}
          <button
            type="button"
            onClick={() => setCommunityBadgeOpen(true)}
            className="inline-flex min-h-11 items-center gap-1 rounded-full bg-primary-50 px-3 text-[11px] font-bold uppercase tracking-wide text-primary-600"
          >
            Lambang {communityTier.name}
            <ChevronRight className="h-3 w-3" />
          </button>
          {memberships.length >= 2 ? <RoleSwitcherChip compact /> : null}
        </div>
      </div>

      <div className="px-5 pt-5">
        {pendingVerificationCount > 0 ? (
          <Link
            href="/app/riwayat?status=SUBMITTED"
            className="flex items-center gap-3 rounded-xl border border-gold bg-gold-soft p-3.5 shadow-sm transition-colors active:bg-surface"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gold text-ink">
              <Clock className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display text-sm font-bold text-ink">{pendingVerificationCount} setoran menunggu verifikasi</div>
              <div className="text-[11px] text-muted">Belum dihitung sampai petugas verifikasi atau tolak</div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
          </Link>
        ) : null}
        {showsRupiah(komunitasInfo?.rewardDisplay) ? <BankSampahLink className={pendingVerificationCount > 0 ? 'mt-3' : undefined} /> : null}
      </div>

      <div className="px-5 pt-6">
        <div className="mb-3 flex items-baseline justify-between">
          <h3 className="font-display text-base font-bold text-ink">Ringkasan Hari Ini</h3>
          <span className="text-[11px] font-semibold text-muted">
            {new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' })}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm">
            <div className="mb-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-primary-50 text-primary">
              <Scale className="h-4 w-4" />
            </div>
            <div className="font-display text-xl font-extrabold leading-none text-ink">
              {formatKg(sampahMasuk)}
              <span className="text-[11px] font-medium text-muted"> kg</span>
            </div>
            <div className="mt-1.5 text-[11px] font-semibold text-muted">Sampah masuk</div>
          </div>
          {/* "Diolah" is planned for a later version. */}
          <div className="rounded-xl border border-border bg-surface p-3.5 opacity-60">
            <div className="mb-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-border text-muted">
              <Recycle className="h-4 w-4" />
            </div>
            <div className="font-display text-xl font-extrabold leading-none text-muted">&mdash;</div>
            <div className="mt-1.5 text-[11px] font-semibold text-muted">Diolah</div>
            <div className="mt-1 inline-block rounded-full bg-border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-muted">
              Versi selanjutnya
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm">
            <div className="mb-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-gold-soft text-gold-deep">
              <Users className="h-4 w-4" />
            </div>
            <div className="font-display text-xl font-extrabold leading-none text-ink">{anggotaSetor}</div>
            <div className="mt-1.5 text-[11px] font-semibold text-muted">Anggota setor</div>
          </div>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted">
          <Clock className="h-3 w-3 shrink-0" />
          {pendingToday > 0
            ? `${pendingToday} setoran hari ini menunggu verifikasi dan belum dihitung.`
            : 'Hanya setoran terverifikasi yang dihitung. Reset tiap pergantian hari.'}
        </p>
      </div>

      <div className="px-5 pt-6">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-ink">Fasilitas Aktif</h3>
          {isPengurus ? (
            <Link href="/app/kelola/pengaturan" className="text-xs font-semibold text-primary">
              Atur &rsaquo;
            </Link>
          ) : null}
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {VISIBLE_WASTE_TYPES.filter((wt) => !komunitasInfo?.facilities || komunitasInfo.facilities.includes(wt.wasteType)).map((wt) => {
            const FacilityIcon = FACILITY_ICONS[wt.wasteType];
            return (
              <div key={wt.slug} className="rounded-xl border border-border bg-card p-3.5 text-center">
                <div
                  className={`mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-lg ${wt.colorClass}`}
                >
                  {FacilityIcon ? <FacilityIcon className="h-[26px] w-[26px]" /> : <Recycle className="h-[22px] w-[22px]" />}
                </div>
                <div className={`text-[11px] font-semibold leading-tight text-ink`}>
                  {wt.name.replace(/^(Pengumpulan|Mesin|Produksi)\s+/, '')}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Dialog open={!!selectedTxId} onOpenChange={(open) => !open && setSelectedTxId(null)}>
        <DialogContent>
          {selectedTxDetail.isLoading ? (
            <p className="py-6 text-center text-sm text-muted">Memuat detail...</p>
          ) : selectedTxDetail.data ? (
            <>
              <DialogHeader>
                <DialogTitle>{typeLabel(selectedTxDetail.data)}</DialogTitle>
                <DialogDescription className="flex items-center gap-1.5">
                  <span>{formatDateTime(selectedTxDetail.data.createdAt)}</span>
                  <Badge variant={STATUS_VARIANT[selectedTxDetail.data.status] ?? 'muted'} className="py-0">
                    {TRANSACTION_STATUS_LABEL[selectedTxDetail.data.status] ?? selectedTxDetail.data.status}
                  </Badge>
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
                {selectedTxDetail.data.lines.map((line) => (
                  <div key={line.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-ink">{line.material}</div>
                      <div className="text-xs text-muted">
                        {formatQty(line.qty, line.uom)} {line.uom} × Rp {formatRupiah(Number(line.unitPrice))}
                      </div>
                    </div>
                    <div className="shrink-0 font-semibold text-ink">Rp {formatRupiah(Number(line.subtotal))}</div>
                  </div>
                ))}
                {selectedTxDetail.data.lines.length === 0 ? (
                  <p className="p-3 text-center text-xs text-muted">Tidak ada rincian item.</p>
                ) : null}
              </div>

              <div className="mt-3 flex items-center justify-between rounded-lg bg-primary-50 p-3.5">
                <div className="text-xs font-semibold text-primary">Total {formatKg(selectedTxDetail.data.totalWeightKg)} kg</div>
                <div className="text-base font-extrabold text-primary">
                  Rp {formatRupiah(Number(selectedTxDetail.data.totalValue))}
                </div>
              </div>

              <div className="mt-3 flex flex-col gap-1.5 text-xs text-muted">
                <div className="flex justify-between">
                  <span>{selectedTxDetail.data.selfReported ? 'Sumber' : 'Dicatat oleh'}</span>
                  <span className="font-semibold text-ink-2">
                    {selectedTxDetail.data.selfReported ? 'Lapor mandiri' : recorderLabel(selectedTxDetail.data)}
                  </span>
                </div>
                {selectedTxDetail.data.status === 'VERIFIED' ? (
                  <div className="flex justify-between">
                    <span>Diverifikasi oleh</span>
                    <span className="font-semibold text-ink-2">{selectedTxDetail.data.verifiedByName ?? 'Tidak tercatat'}</span>
                  </div>
                ) : null}
                {selectedTxDetail.data.anggotaName ? (
                  <div className="flex justify-between">
                    <span>Anggota</span>
                    <span className="font-semibold text-ink-2">{selectedTxDetail.data.anggotaName}</span>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <span>Mode imbalan</span>
                  <span className="font-semibold text-ink-2">
                    {REWARD_DISPLAY_LABEL[selectedTxDetail.data.depositRewardDisplay ?? selectedTxDetail.data.rewardDisplay] ??
                      (selectedTxDetail.data.depositRewardDisplay ?? selectedTxDetail.data.rewardDisplay)}
                  </span>
                </div>
                {selectedTxDetail.data.notes ? (
                  <div className="mt-1 rounded-sm bg-surface p-2.5 text-ink-2">{selectedTxDetail.data.notes}</div>
                ) : null}
              </div>

              {selectedTxDetail.data.status === 'SUBMITTED' ? (
                <p className="mt-4 border-t border-border pt-3 text-center text-xs text-muted">Menunggu verifikasi petugas komunitas.</p>
              ) : null}
            </>
          ) : (
            <p className="py-6 text-center text-sm text-muted">Gagal memuat detail setoran.</p>
          )}
        </DialogContent>
      </Dialog>

      <CommunityBadgeDialog
        open={communityBadgeOpen}
        onOpenChange={setCommunityBadgeOpen}
        tier={communityTier}
        points={communityPoints}
        nextTier={nextCommunityTier}
        remaining={remainingToNextTier}
        progress={communityProgress}
      />

      <div className="px-5 pt-6">
        <h3 className="mb-3 font-display text-base font-bold text-ink">Untuk Anda</h3>
        <div className="grid grid-cols-4 gap-2.5">
          <ForYouTile href="/app/daftar-harga" icon={Coins} label="Harga & Poin" colorClass="bg-logam-soft text-logam" />
          <ForYouTile href="/app/rekap" icon={ClipboardCheck} label="Rekap Sesi" colorClass="bg-organic-soft text-organic" />
          <ForYouTile href="/app/pengetahuan" icon={BookOpen} label="Panduan & FAQ" colorClass="bg-primary-50 text-primary" />
          <ForYouTile href="/app/linkage" icon={Compass} label="Jelajah Komunitas" colorClass="bg-metal-soft text-metal" />
          <ForYouTile href="/app/peringkat" icon={Trophy} label="Papan Peringkat" colorClass="bg-gold-soft text-gold-deep" />
        </div>
      </div>

      <div className="px-5 pt-6">
        <div className="mb-3 flex items-baseline justify-between">
          <h3 className="font-display text-base font-bold text-ink">Aktivitas Hari Ini</h3>
          <Link href="/app/riwayat" className="-my-2 inline-flex min-h-11 items-center px-1 text-xs font-semibold text-primary">
            Lihat semua
          </Link>
        </div>
        <div className="flex flex-col gap-2">
          {todaysTx.slice(0, 5).map((tx) => (
            <button
              key={tx.id}
              type="button"
              onClick={() => setSelectedTxId(tx.id)}
              className="flex items-center gap-3 rounded-xl border border-border bg-card p-3.5 text-left transition-colors active:bg-surface"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-primary-50 text-primary">
                <Recycle className="h-[18px] w-[18px]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold text-ink-2">
                  {typeLabel(tx)} {tx.anggotaName ? `dari ${tx.anggotaName}` : ''}
                  {organikSubKategori(tx) ? <span className="font-normal text-muted"> · {organikSubKategori(tx)}</span> : null}
                </div>
                {/* RGS07: status terlihat, karena ringkasan di atas hanya menghitung setoran terverifikasi. */}
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                  <span>{formatDateTime(tx.createdAt)}</span>
                  <Badge variant={STATUS_VARIANT[tx.status] ?? 'muted'} className="py-0">
                    {TRANSACTION_STATUS_LABEL[tx.status] ?? tx.status}
                  </Badge>
                </div>
              </div>
              <div className="text-right font-display font-bold">
                <div className="text-[15px] text-ink">{formatKg(tx.totalWeightKg)}</div>
                <div className="text-[10px] text-muted">kg</div>
              </div>
            </button>
          ))}
          {recentTx && todaysTx.length === 0 ? <p className="py-4 text-center text-sm text-muted">Belum ada aktivitas hari ini.</p> : null}
        </div>
      </div>

      <div className="px-5 pt-6">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-ink">Feed Komunitas</h3>
          <Link href="/app/feed" className="-my-2 inline-flex min-h-11 items-center px-1 text-xs font-semibold text-primary">
            Lihat semua &rarr;
          </Link>
        </div>
        <div className="flex flex-col gap-2">
          {(feed?.items ?? []).map((post) => (
            <div key={post.id} className="overflow-hidden rounded-xl border border-border bg-card p-3.5 shadow-sm">
              <Link href={`/app/feed/${post.id}`} className="block">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-gradient text-[10px] font-bold text-white">
                    {initialsOf(post.author.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink">{post.author.name}</p>
                    <p className="truncate text-[10px] text-muted">{formatDateTime(post.createdAt)}</p>
                  </div>
                </div>
                <p className="mt-2 line-clamp-3 text-sm text-ink-2">{post.content}</p>
                {post.mediaUrls.length > 0 ? (
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    {post.mediaUrls.slice(0, 4).map((url) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={url} src={url} alt="" className="aspect-square w-full rounded-sm object-cover" />
                    ))}
                  </div>
                ) : null}
              </Link>
              <div className="mt-2 flex items-center gap-4 text-xs text-muted">
                <button
                  type="button"
                  onClick={() => likeMutation.mutate(post.id)}
                  disabled={likeMutation.isPending}
                  aria-label={`Suka (${post.likeCount})`}
                  aria-pressed={post.isLiked}
                  className={cn('-ml-2 flex min-h-11 min-w-11 items-center gap-1 px-2 hover:text-danger', post.isLiked && 'text-danger')}
                >
                  <Heart className={cn('h-4 w-4', post.isLiked && 'fill-danger')} /> {post.likeCount}
                </button>
                <Link href={`/app/feed/${post.id}`} aria-label={`Komentar (${post.commentCount})`} className="flex min-h-11 min-w-11 items-center gap-1 px-2">
                  <MessageCircle className="h-4 w-4" /> {post.commentCount}
                </Link>
              </div>
            </div>
          ))}
          {feed && feed.items.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted">Belum ada postingan. Jadilah yang pertama!</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** UX06: komunitas yang disuspend admin terlihat oleh stafnya. Alasan hanya untuk admin global (B06), jadi staf diarahkan ke admin. */
function SuspendedBanner({ suspendedAt }: { suspendedAt?: string | null }) {
  if (!suspendedAt) return null;
  return (
    <div role="status" className="mx-5 mt-4 rounded-xl border border-danger bg-danger-soft p-3.5 text-[13px] text-ink">
      <div className="font-display text-sm font-bold">Komunitas ditangguhkan sejak {formatDate(suspendedAt)}</div>
      <p className="mt-0.5 text-muted">
        Pencatatan setoran, verifikasi, dan Pasar dihentikan sementara, serta komunitas tidak dihitung di peringkat dan laporan kota.
        Penarikan tabungan warga tetap berjalan. Hubungi admin untuk penjelasan.
      </p>
    </div>
  );
}

function NoKomunitasHome({
  name,
  greeting,
  initials,
  avatarUrl
}: {
  name: string;
  greeting: string;
  initials: string;
  avatarUrl?: string | null;
}) {
  const { update, status: sessionStatus } = useSession();
  const api = useApi();
  const [refreshing, setRefreshing] = useState(false);
  // A15: permintaan bergabung yang masih menunggu tampil di Home (kunci sama dengan halaman Gabung Komunitas).
  const { data: joinRequests } = useQuery({
    queryKey: ['my-join-requests'],
    queryFn: () => api<KomunitasJoinRequestSummary[]>('/komunitas/join-requests/mine'),
    enabled: sessionStatus === 'authenticated'
  });
  const pendingRequests = (joinRequests ?? []).filter((r) => r.status === 'PENDING');

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const next = await update({ refresh: true });
      if (!next?.user?.memberships?.length) {
        toast('Belum ada perubahan status. Coba lagi setelah Pengurus menyetujui.');
      }
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="pb-6">
      <div className="relative overflow-hidden bg-brand-gradient px-5 pb-16 pt-6 text-white">
        <div className="pointer-events-none absolute -left-10 bottom-8 h-40 w-40 rounded-full bg-white/5" />
        <div className="relative z-10 mb-4 flex items-center">
          <Link
            href="/app/akun"
            aria-label="Akun saya"
            className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/40 bg-white/20 font-display text-sm font-bold"
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
            ) : (
              initials
            )}
          </Link>
          <div className="ml-3">
            <div className="text-xs opacity-80">{greeting},</div>
            <div className="font-display text-[15px] font-bold">{name}</div>
          </div>
          {/* UI07 + No. 88: akun tanpa keanggotaan aktif tetap bisa membaca notifikasi beserta lencana belum dibaca. */}
          <NotificationBellLink variant="dark" className="ml-auto" />
        </div>
        <h1 className="relative z-10 font-display text-xl font-bold leading-snug">
          Anda belum tergabung
          <br />
          di komunitas manapun
        </h1>
        <p className="relative z-10 mt-1.5 text-[13px] opacity-90">
          Cari komunitas di sekitar Anda dan ajukan bergabung untuk mulai mencatat setoran sampah.
        </p>
      </div>

      {pendingRequests.length > 0 ? (
        <div className="px-5 pt-6">
          <h3 className="mb-2 font-display text-sm font-bold text-ink">Permintaan bergabung Anda</h3>
          <div className="flex flex-col gap-2">
            {pendingRequests.map((r) => (
              <Link
                key={r.id}
                href="/app/gabung-komunitas"
                className="flex items-center gap-3 rounded-xl border border-gold bg-gold-soft p-3.5 transition-colors active:bg-surface"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gold text-ink">
                  <Clock className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-sm font-bold text-ink">{r.komunitas.name}</div>
                  <div className="text-[11px] text-muted">Menunggu persetujuan Pengurus · diajukan {formatDate(r.requestedAt)}</div>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      <div className="px-5 pt-6">
        <Link
          href="/app/gabung-komunitas"
          className="flex items-center gap-3 rounded-lg bg-brand-gradient p-4 shadow-md transition-transform active:scale-[0.98]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/20 text-white">
            <Users className="h-5 w-5" />
          </div>
          <span className="font-display text-[13px] font-bold leading-tight text-white">Cari &amp; Gabung Komunitas</span>
        </Link>
        <p className="mt-3 text-center text-[11px] text-muted">
          Sudah diterima Pengurus komunitas?{' '}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1 font-bold text-primary disabled:opacity-60"
          >
            <RefreshCw className={cn('h-3 w-3', refreshing && 'animate-spin')} />
            Perbarui status
          </button>
        </p>
      </div>

      <div className="px-5 pt-6">
        <div className="grid grid-cols-2 gap-2.5">
          {/* A18: kartu Panduan membuka filter Panduan, bukan semua jenis. */}
          <ForYouTile href="/app/pengetahuan?jenis=PANDUAN" icon={BookOpen} label="Panduan Pemilahan Sampah" colorClass="bg-primary-50 text-primary" />
          <ForYouTile href="/app/pengetahuan?jenis=FAQ" icon={HelpCircle} label="FAQ" colorClass="bg-gold-soft text-gold-deep" />
          <ForYouTile href="/app/peringkat" icon={Trophy} label="Papan Peringkat" colorClass="bg-metal-soft text-metal" />
        </div>
      </div>
    </div>
  );
}

function ForYouTile({ href, icon: Icon, label, colorClass, badge }: { href: string; icon: typeof Bell; label: string; colorClass: string; badge?: number }) {
  return (
    // UR07: padding samping kecil + pemenggalan kata agar label panjang tidak meluap dari kotak di 360px.
    <Link href={href} className="relative min-w-0 rounded-xl border border-border bg-card px-1.5 py-3.5 text-center transition-colors active:bg-surface">
      {badge && badge > 0 ? (
        <span role="status" aria-label={`${badge} menunggu`} className="absolute right-1.5 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-extrabold text-ink">
          {badge}
        </span>
      ) : null}
      <div className={`mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-lg ${colorClass}`}>
        <Icon className="h-[22px] w-[22px]" />
      </div>
      <div className="hyphens-auto break-words text-[11px] font-semibold leading-tight text-ink-2">{label}</div>
    </Link>
  );
}

/**
 * Beranda: peran aktif ANGGOTA dan akun tanpa komunitas memakai tampilan Anggota 1.0 (frame 18699, 22474);
 * PETUGAS dan PENGURUS memakai Beranda staf 1.0 (frame 32965, 76996); AppHomePageLama tinggal untuk kasus tanpa peran yang dikenal.
 */
export default function AppHomePage() {
  const { membership, memberships } = useActiveMembership();
  const { status } = useSession();
  if (membership?.role === 'ANGGOTA') return <BerandaAnggota1 />;
  if (membership?.role === 'PETUGAS') return <BerandaPetugas1 />;
  if (membership?.role === 'PENGURUS') return <BerandaPengurus1 />;
  if (!membership && memberships.length === 0 && status === 'authenticated') return <BerandaTanpaKomunitas1 />;
  if (status === 'loading') return <BerandaMemuat1 />;
  return <AppHomePageLama />;
}
