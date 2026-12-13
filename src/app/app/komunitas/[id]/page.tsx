'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { BadgeCheck, ExternalLink, Heart, MapPin, MessageCircle, Phone, Recycle, ShieldCheck, Users2 } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { CommunityBadge, CommunityMedal, COMMUNITY_TIERS, communityTierForPoints } from '@/components/badges/community-badges';
import { FACILITY_ICONS } from '@/components/icons/waste-facility-icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { IsiDialogGabung1 } from '@/components/anggota-1/isi-dialog-gabung';
import { ProfilKomunitasAnggota1 } from '@/components/anggota-1/profil-komunitas';
import { DialogKonfirmasi1 } from '@/components/pwa-1/sheet';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { avatarColor, cn, initialsOf } from '@/lib/utils';
import { formatDate, formatDateTime, formatNumber } from '@/lib/format';
import { KOMUNITAS_ROLE_LABEL, WASTE_FACILITY_LABEL } from '@/lib/labels';
import { useUrlTab } from '@/hooks/use-url-tab';
import { WASTE_TYPES } from '@/lib/waste-types';
import type {
  KomunitasAchievements,
  KomunitasDetail,
  KomunitasJoinRequestSummary,
  PaginatedData
} from '@green-community/types';

const ROLE_BADGE_VARIANT: Record<PublicMember['roles'][number], 'gold' | 'plastic' | 'default'> = {
  PENGURUS: 'gold',
  PETUGAS: 'plastic',
  ANGGOTA: 'default'
};

interface PublicMember {
  id: string;
  name: string;
  avatarUrl: string | null;
  roles: ('PENGURUS' | 'PETUGAS' | 'ANGGOTA')[];
}

/** Indonesian mobile numbers: normalise a leading 0 to the 62 country code for wa.me. */
function waLink(phone: string): string {
  const digits = phone.replace(/\D/g, '').replace(/^0/, '62');
  return `https://wa.me/${digits}`;
}

interface FeedPost {
  id: string;
  komunitasId: string | null;
  author: { id: string; name: string; avatarUrl: string | null };
  content: string;
  mediaUrls: string[];
  likeCount: number;
  commentCount: number;
  isLiked: boolean;
  createdAt: string;
}

function KomunitasProfilePublicLama() {
  const params = useParams<{ id: string }>();
  const api = useApi();
  const { data: session, status: sessionStatus } = useSession();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useUrlTab(['profil', 'anggota', 'feed', 'pencapaian'] as const, 'profil');
  const enabled = !!params.id && sessionStatus === 'authenticated';

  const {
    data: komunitas,
    isLoading,
    isError,
    refetch
  } = useQuery({
    queryKey: ['komunitas-public', params.id],
    queryFn: () => api<KomunitasDetail>(`/komunitas/${params.id}`),
    enabled
  });

  // B24 & keputusan tim No. 21: feed dan daftar nama anggota komunitas hanya untuk anggota aktif (atau admin global).
  const isActiveMember = (session?.user?.memberships ?? []).some((m) => m.komunitasId === params.id);
  const canSeeMembers = isActiveMember || !!session?.user?.globalRole;
  const membersQuery = useQuery({
    queryKey: ['komunitas-public-members', params.id],
    queryFn: () => api<PublicMember[]>(`/komunitas/${params.id}/members/public`),
    enabled: enabled && canSeeMembers
  });

  const feedQuery = useQuery({
    queryKey: ['feed-posts', params.id],
    queryFn: () => api<PaginatedData<FeedPost>>('/community-feed/posts', { query: { komunitasId: params.id, pageSize: 30 } }),
    enabled: enabled && isActiveMember
  });

  const achievementsQuery = useQuery({
    queryKey: ['komunitas-achievements', params.id],
    queryFn: () => api<KomunitasAchievements>(`/komunitas/${params.id}/achievements`),
    enabled
  });

  const likeMutation = useMutation({
    mutationFn: (postId: string) => api(`/community-feed/posts/${postId}/like`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['feed-posts', params.id] })
  });

  const myRequestsQuery = useQuery({
    queryKey: ['my-join-requests'],
    queryFn: () => api<KomunitasJoinRequestSummary[]>('/komunitas/join-requests/mine'),
    enabled
  });

  const requestJoinMutation = useMutation({
    mutationFn: (rtRw: string) => api(`/komunitas/${params.id}/join-requests`, { method: 'POST', body: rtRw ? { rtRw } : {} }),
    onSuccess: () => {
      toast.success('Permintaan bergabung terkirim, menunggu persetujuan Pengurus');
      queryClient.invalidateQueries({ queryKey: ['my-join-requests'] });
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Gagal mengajukan bergabung')
  });

  const withdrawJoinMutation = useMutation({
    mutationFn: () => api(`/komunitas/${params.id}/join-requests/mine`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Permintaan bergabung dibatalkan');
      queryClient.invalidateQueries({ queryKey: ['my-join-requests'] });
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Gagal membatalkan permintaan')
  });

  const confirm = useConfirm();
  const myRequest = (myRequestsQuery.data ?? []).find((r) => r.komunitas.id === params.id);

  // Dialog pengajuan memakai DialogKonfirmasi1 + IsiDialogGabung1 (sama dengan gabung-komunitas) karena butuh isian RT/RW opsional.
  const [dialogGabung, setDialogGabung] = useState(false);
  const [rtRw, setRtRw] = useState('');

  // UA29: anggota yang sudah tergabung di komunitas lain diberi tahu dampaknya (keanggotaan kedua dengan buku terpisah).
  const otherKomunitas = (session?.user?.memberships ?? []).filter((m) => m.komunitasId !== params.id).map((m) => m.komunitasName);
  const uniqueOther = Array.from(new Set(otherKomunitas));

  function handleRequestJoin() {
    setDialogGabung(true);
  }

  if (isError) {
    return (
      <div>
        <AppBar title="Profil Komunitas" />
        <div className="flex flex-col items-center gap-3 p-8 text-center">
          <p className="text-sm text-muted">Gagal memuat profil komunitas.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Coba Lagi
          </Button>
        </div>
      </div>
    );
  }

  if (isLoading || !komunitas) {
    return (
      <div>
        <AppBar title="Profil Komunitas" />
        <p className="p-6 text-center text-sm text-muted">Memuat profil komunitas...</p>
      </div>
    );
  }

  // totalPointsAllTime is the fair, value-based metric (not all kg are worth the same);
  // falls back to weight until the API ships the aggregate.
  const communityPoints = achievementsQuery.data?.totalPointsAllTime ?? 0;
  const communityTier = communityTierForPoints(communityPoints);
  const nextCommunityTierIdx = COMMUNITY_TIERS.findIndex((t) => t.id === communityTier.id) + 1;
  const nextCommunityTier = COMMUNITY_TIERS[nextCommunityTierIdx] ?? null;
  const remainingToNextTier = nextCommunityTier ? nextCommunityTier.minPoints - communityPoints : 0;
  const communityProgress = nextCommunityTier
    ? ((communityPoints - communityTier.minPoints) / (nextCommunityTier.minPoints - communityTier.minPoints)) * 100
    : 100;

  return (
    <div>
      <AppBar title={komunitas.name} subtitle={komunitas.address} />

      <div className="flex flex-col gap-4 p-4">
        <Card className="overflow-hidden border-none bg-brand-gradient text-white shadow-lg">
          <CardContent className="relative flex flex-col items-center gap-3 p-5 text-center">
            <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
            <div className="pointer-events-none absolute -left-10 bottom-0 h-28 w-28 rounded-full bg-white/5" />
            <div className="relative z-10 flex items-center justify-center gap-2">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-xl font-bold text-white backdrop-blur-sm">
                {komunitas.name.slice(0, 1).toUpperCase()}
              </div>
              <CommunityMedal tier={communityTier} scale={0.34} />
            </div>
            <div className="relative z-10">
              <div className="flex items-center justify-center gap-1.5 font-display text-base font-bold">
                {komunitas.name}
                {komunitas.verificationStatus === 'APPROVED' ? (
                  <BadgeCheck className="h-4 w-4" fill="#FFD56A" stroke="#0F1F14" strokeWidth={2.5} />
                ) : null}
              </div>
              <div className="mt-1 text-xs opacity-80">
                {komunitas.verificationStatus === 'APPROVED' ? 'Terverifikasi' : 'Menunggu Verifikasi'} ·{' '}
                {communityTier.name}
              </div>
            </div>
            {!isActiveMember ? (
              <div className="relative z-10 flex flex-col items-end gap-1.5">
                {myRequest && myRequest.status !== 'REJECTED' ? (
                  <>
                    <Badge variant={myRequest.status === 'PENDING' ? 'gold' : 'default'}>
                      {myRequest.status === 'PENDING' ? 'Menunggu persetujuan' : 'Permintaan diterima'}
                    </Badge>
                    {myRequest.status === 'PENDING' ? (
                      <button
                        type="button"
                        disabled={withdrawJoinMutation.isPending}
                        onClick={async () => {
                          const { confirmed } = await confirm({
                            title: 'Batalkan permintaan bergabung?',
                            description: `Permintaan Anda ke ${komunitas?.name ?? 'komunitas ini'} akan ditarik. Anda bisa mengajukan lagi nanti.`,
                            destructive: true,
                            confirmLabel: 'Batalkan Permintaan'
                          });
                          if (confirmed) withdrawJoinMutation.mutate();
                        }}
                        className="text-[11px] font-semibold text-white/80 underline underline-offset-2 disabled:opacity-40"
                      >
                        Batalkan permintaan
                      </button>
                    ) : null}
                  </>
                ) : komunitas.verificationStatus !== 'APPROVED' ? (
                  // UA02: komunitas yang belum disetujui admin belum menerima anggota (BE juga menolak).
                  <span className="text-[11px] font-semibold text-white/80">Belum bisa menerima anggota sampai terverifikasi</span>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-white/30 bg-white/15 text-white hover:bg-white/25"
                    disabled={requestJoinMutation.isPending}
                    onClick={handleRequestJoin}
                  >
                    Ajukan Bergabung
                  </Button>
                )}
              </div>
            ) : null}
            <div className="relative z-10 flex w-full divide-x divide-white/15 rounded-lg border border-white/15 bg-white/10 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => setActiveTab('anggota')}
                className="flex flex-1 flex-col items-center gap-1 py-3 transition-colors active:bg-white/10"
              >
                <Users2 className="h-4 w-4 text-gold" />
                <div className="font-display text-sm font-extrabold">{komunitas.memberCount}</div>
                <div className="text-[10px] opacity-80">Anggota</div>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('pencapaian')}
                className="flex flex-1 flex-col items-center gap-1 py-3 transition-colors active:bg-white/10"
              >
                <Recycle className="h-4 w-4 text-gold" />
                <div className="font-display text-sm font-extrabold">{formatNumber(achievementsQuery.data?.totalWeightKgAllTime ?? 0)}</div>
                <div className="text-[10px] opacity-80">Kg Terkumpul</div>
              </button>
            </div>
          </CardContent>
        </Card>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
          {/* UR13: empat kolom sama lebar yang boleh menyempit (dulu 351px tetap, halaman menggulir ke samping di bawah 352px). */}
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger className="min-w-0 truncate px-2" value="profil">
              Profil
            </TabsTrigger>
            <TabsTrigger className="min-w-0 truncate px-2" value="anggota">
              Anggota
            </TabsTrigger>
            <TabsTrigger className="min-w-0 truncate px-2" value="feed">
              Feed
            </TabsTrigger>
            <TabsTrigger className="min-w-0 truncate px-2" value="pencapaian">
              Pencapaian
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profil">
            <div className="flex flex-col gap-4">
              {komunitas.contactMember || komunitas.contactPhone ? (
                <Card>
                  <CardContent className="p-4">
                    <h3 className="mb-3 text-sm font-bold text-ink">Narahubung</h3>
                    <div className="flex items-center gap-3">
                      {komunitas.contactMember?.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={komunitas.contactMember.avatarUrl}
                          alt=""
                          className="h-11 w-11 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${avatarColor(
                            komunitas.contactMember?.userId ?? komunitas.id
                          )}`}
                        >
                          {initialsOf(komunitas.contactMember?.name ?? komunitas.contactName)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold text-ink">
                          {komunitas.contactMember?.name ?? komunitas.contactName ?? 'Narahubung komunitas'}
                        </div>
                        {komunitas.contactMember ? (
                          <Badge
                            variant={ROLE_BADGE_VARIANT[komunitas.contactMember.role as PublicMember['roles'][number]]}
                            className="mt-0.5 px-2 py-0.5 text-[10px]"
                          >
                            {KOMUNITAS_ROLE_LABEL[komunitas.contactMember.role] ?? komunitas.contactMember.role}
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                    {komunitas.contactPhone ? (
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-sm text-ink-2">
                          <Phone className="h-4 w-4 text-muted" />
                          {komunitas.contactPhone}
                        </span>
                        <a
                          href={waLink(komunitas.contactPhone)}
                          target="_blank"
                          rel="noreferrer"
                          className="flex min-h-11 items-center gap-1 rounded-sm bg-primary px-3.5 text-xs font-semibold text-white"
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                        </a>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ) : null}

              {komunitas.description ? (
                <Card>
                  <CardContent className="p-4">
                    <h3 className="mb-2 text-sm font-bold text-ink">Deskripsi</h3>
                    <p className="text-sm text-ink-2">{komunitas.description}</p>
                  </CardContent>
                </Card>
              ) : null}

              {komunitas.lat != null && komunitas.lng != null ? (
                <Card>
                  <CardContent className="p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-ink">Lokasi Peta</h3>
                      <a
                        href={`https://maps.google.com/?q=${komunitas.lat},${komunitas.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="-my-2 flex min-h-11 items-center gap-1 px-1 text-xs font-semibold text-primary"
                      >
                        Buka di Peta <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                    <div className="mb-3 flex items-start gap-2.5">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
                      <div>
                        <div className="text-sm font-semibold text-ink">{komunitas.name}</div>
                        <div className="text-xs text-muted">{komunitas.address}</div>
                      </div>
                    </div>
                    <div className="overflow-hidden rounded-lg border border-border">
                      <iframe
                        title="Lokasi komunitas"
                        className="h-48 w-full"
                        loading="lazy"
                        src={`https://www.openstreetmap.org/export/embed.html?bbox=${komunitas.lng - 0.01}%2C${komunitas.lat - 0.008}%2C${komunitas.lng + 0.01}%2C${komunitas.lat + 0.008}&layer=mapnik&marker=${komunitas.lat}%2C${komunitas.lng}`}
                      />
                    </div>
                  </CardContent>
                </Card>
              ) : null}
            </div>
          </TabsContent>

          <TabsContent value="anggota">
            <div className="flex flex-col gap-2">
              {!canSeeMembers ? (
                <Card>
                  <CardContent className="flex flex-col items-center gap-2 p-6 text-center">
                    <Users2 className="h-6 w-6 text-primary" />
                    <div className="font-display text-lg font-extrabold text-ink">{komunitas.memberCount} anggota</div>
                    <p className="text-xs text-muted">
                      Daftar nama anggota hanya dapat dilihat setelah Anda bergabung dengan komunitas ini.
                    </p>
                  </CardContent>
                </Card>
              ) : null}
              {canSeeMembers && membersQuery.isLoading ? <p className="text-sm text-muted">Memuat anggota...</p> : null}
              {canSeeMembers
                ? membersQuery.data?.map((m) => (
                <div key={m.id} className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
                  {m.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.avatarUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
                  ) : (
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${avatarColor(m.id)}`}
                    >
                      {initialsOf(m.name)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-ink">{m.name}</div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {m.roles.map((role) => (
                        <Badge key={role} variant={ROLE_BADGE_VARIANT[role]} className="px-2 py-0.5 text-[10px]">
                          {KOMUNITAS_ROLE_LABEL[role]}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              ))
                : null}
              {canSeeMembers && membersQuery.isSuccess && membersQuery.data.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">Belum ada anggota.</p>
              ) : null}
            </div>
          </TabsContent>

          <TabsContent value="feed">
            <div className="flex flex-col gap-3">
              {!isActiveMember ? (
                <p className="py-8 text-center text-sm text-muted">Feed hanya bisa dilihat oleh anggota komunitas ini.</p>
              ) : null}
              {feedQuery.isLoading ? <p className="text-sm text-muted">Memuat feed...</p> : null}
              {!feedQuery.isLoading && feedQuery.data?.items.length === 0 ? (
                <p className="text-sm text-muted">Komunitas ini belum punya postingan.</p>
              ) : null}
              {feedQuery.data?.items.map((post) => (
                <Card key={post.id}>
                  <CardContent className="flex flex-col gap-2 pt-5">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-gradient text-xs font-bold text-white">
                        {initialsOf(post.author.name)}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-ink">{post.author.name}</p>
                        <p className="text-[11px] text-muted">{formatDateTime(post.createdAt)}</p>
                      </div>
                    </div>
                    <Link href={`/app/feed/${post.id}`}>
                      <p className="line-clamp-4 text-sm text-ink-2">{post.content}</p>
                    </Link>
                    {post.mediaUrls.length > 0 ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        {post.mediaUrls.map((url) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={url} src={url} alt="" className="aspect-square w-full rounded-sm object-cover" />
                        ))}
                      </div>
                    ) : null}
                    <div className="flex items-center gap-4 pt-1 text-xs text-muted">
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
                      <Link
                        href={`/app/feed/${post.id}`}
                        aria-label={`Komentar (${post.commentCount})`}
                        className="flex min-h-11 min-w-11 items-center gap-1 px-2"
                      >
                        <MessageCircle className="h-4 w-4" /> {post.commentCount}
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="pencapaian">
            <div className="flex flex-col gap-4">
              <div>
                <h3 className="mb-3 text-sm font-bold text-ink">Lambang Komunitas</h3>
                <div className="w-full">
                  <CommunityBadge tier={communityTier} />
                  {nextCommunityTier ? (
                    <div className="mt-4 rounded-lg border border-border bg-card p-3.5">
                      <div className="mb-2 flex justify-between text-[11px]">
                        <span className="text-muted">Menuju {nextCommunityTier.name}</span>
                        <span className="font-semibold text-primary">{formatNumber(remainingToNextTier)} poin lagi</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-primary to-primary/60"
                          style={{ width: `${Math.min(100, Math.max(0, communityProgress))}%` }}
                        />
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Card>
                  <CardContent className="flex flex-col items-center gap-1 p-4 text-center">
                    <Recycle className="h-5 w-5 text-primary" />
                    <div className="text-lg font-extrabold text-ink">
                      {formatNumber(achievementsQuery.data?.totalWeightKgAllTime ?? 0)} kg
                    </div>
                    <div className="text-[11px] text-muted">Total sampah terkumpul</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="flex flex-col items-center gap-1 p-4 text-center">
                    <ShieldCheck className="h-5 w-5 text-primary" />
                    <div className="text-lg font-extrabold text-ink">{formatNumber(achievementsQuery.data?.totalTransactions ?? 0)}</div>
                    <div className="text-[11px] text-muted">Total setoran</div>
                  </CardContent>
                </Card>
              </div>

              <div>
                <h3 className="mb-2 text-sm font-bold text-ink">Log Aktivitas Terbaru</h3>
                <div className="flex flex-col gap-2">
                  {(achievementsQuery.data?.activityLog ?? []).map((entry) => {
                    const wt = WASTE_TYPES.find((w) => w.wasteType === entry.wasteType);
                    const FacilityIcon = FACILITY_ICONS[entry.wasteType];
                    return (
                      <div key={entry.id} className="flex items-center gap-3 rounded-lg border border-border bg-card p-3.5">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-sm ${wt?.colorClass ?? 'bg-primary-50 text-primary'}`}
                        >
                          {FacilityIcon ? <FacilityIcon className="h-5 w-5" /> : <Recycle className="h-[18px] w-[18px]" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-bold text-ink">{WASTE_FACILITY_LABEL[entry.wasteType] ?? entry.wasteType}</div>
                          <div className="text-[11px] text-muted">{formatDate(entry.createdAt)}</div>
                        </div>
                        <div className="text-sm font-extrabold text-ink">{formatNumber(entry.totalWeightKg)} kg</div>
                      </div>
                    );
                  })}
                  {achievementsQuery.isSuccess && (achievementsQuery.data?.activityLog.length ?? 0) === 0 ? (
                    <p className="py-6 text-center text-sm text-muted">Belum ada aktivitas tercatat.</p>
                  ) : null}
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <DialogKonfirmasi1
        buka={dialogGabung}
        onTutup={() => {
          setDialogGabung(false);
          setRtRw('');
        }}
        judul={`Ajukan bergabung ke ${komunitas.name}?`}
        isi={
          <IsiDialogGabung1
            pesan={
              uniqueOther.length > 0
                ? `Permintaan Anda dikirim ke Pengurus komunitas untuk disetujui. Anda sudah tergabung di ${uniqueOther.join(', ')}; bila diterima, Anda punya keanggotaan tambahan dengan setoran, poin, dan tabungan yang dicatat terpisah per komunitas. Pindah antar-keanggotaan lewat pemilih peran di Akun.`
                : 'Permintaan Anda dikirim ke Pengurus komunitas untuk disetujui.'
            }
            rtRw={rtRw}
            onUbah={setRtRw}
          />
        }
        labelYa="Ajukan bergabung"
        sibuk={requestJoinMutation.isPending}
        onYa={() => {
          setDialogGabung(false);
          requestJoinMutation.mutate(rtRw.trim());
          setRtRw('');
        }}
      />
    </div>
  );
}

/** Anggota (dan pengunjung tanpa peran staf) memakai tampilan 1.0 baca-saja; Petugas/Pengurus tetap tampilan lama. */
export default function KomunitasProfilePublicPage() {
  const { membership } = useActiveMembership();
  // Petugas (dibuka dari Peringkat, lihat saja) memakai Profil Komunitas Anggota 1.0 di shell staf 1.0; Pengurus tetap tampilan lama.
  const lama = membership?.role === 'PENGURUS';
  return lama ? <KomunitasProfilePublicLama /> : <ProfilKomunitasAnggota1 />;
}
