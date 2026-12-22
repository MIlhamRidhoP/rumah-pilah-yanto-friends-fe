'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { BadgeCheck, Heart, MapPin, MessageCircle, Phone, Recycle, ShieldCheck, Star, Users2 } from 'lucide-react';
import { CommunityBadge, CommunityMedal, COMMUNITY_TIERS, communityTierForPoints } from '@/components/badges/community-badges';
import { FACILITY_ICONS } from '@/components/icons/waste-facility-icons';
import { KeadaanGagal1, KeadaanKosong1, MemuatBaris1, Tombol1 } from '@/components/pwa-1/elemen';
import { DialogKonfirmasi1 } from '@/components/pwa-1/sheet';
import { useApi } from '@/hooks/use-api';
import { useUrlTab } from '@/hooks/use-url-tab';
import { permintaanBerlaku } from '@/lib/access-change';
import { ApiError } from '@/lib/api-client';
import { formatDate, formatNumber } from '@/lib/format';
import { KOMUNITAS_ROLE_LABEL, WASTE_FACILITY_LABEL } from '@/lib/labels';
import { cn, initialsOf } from '@/lib/utils';
import { WASTE_TYPES } from '@/lib/waste-types';
import type { KomunitasAchievements, KomunitasDetail, KomunitasJoinRequestSummary, PaginatedData } from '@green-community/types';
import { Avatar1, waktuFeed1 } from './komunitas';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { IsiDialogGabung1 } from './isi-dialog-gabung';
import { AppBarDetail1, DialogBahaya1, Kartu1 } from './umum';

/*
 * Profil Komunitas (versi baca-saja untuk Anggota) di /app/komunitas/[id]. TANPA FRAME khusus di desain; disusun dari token dan komponen 1.0:
 * hero seperti kartu profil Akun (23538), kartu putih radius 24 bergaris krem/200 (Kartu1), kartu Jelajah (22476), tombol Tombol1.
 * Data dan mutasi sama dengan halaman lama: GET /komunitas/:id, /members/public, /achievements, GET /community-feed/posts, GET /community-feed/ratings,
 * POST /komunitas/:id/join-requests, DELETE /komunitas/:id/join-requests/mine, POST /community-feed/posts/:id/like.
 */

type TabProfil = 'profil' | 'anggota' | 'feed' | 'pencapaian';
const TAB: readonly TabProfil[] = ['profil', 'anggota', 'feed', 'pencapaian'] as const;
const LABEL_TAB: Record<TabProfil, string> = { profil: 'Profil', anggota: 'Anggota', feed: 'Feed', pencapaian: 'Pencapaian' };

type PeranAnggota = 'PENGURUS' | 'PETUGAS' | 'ANGGOTA';
interface AnggotaPublik {
  id: string;
  name: string;
  avatarUrl: string | null;
  roles: PeranAnggota[];
}
interface PostProfil {
  id: string;
  author: { id: string; name: string; avatarUrl: string | null };
  content: string;
  mediaUrls: string[];
  likeCount: number;
  commentCount: number;
  isLiked: boolean;
  createdAt: string;
}
interface DaftarRating {
  items: { id: string; score: number; comment: string | null; author: { id: string; name: string; avatarUrl?: string | null } }[];
  total: number;
  averageScore: number;
}

/** Nomor seluler Indonesia: awalan 0 diganti 62 untuk wa.me. */
function waLink(phone: string): string {
  const digits = phone.replace(/\D/g, '').replace(/^0/, '62');
  return `https://wa.me/${digits}`;
}

const kelasTautanTombol = 'inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-daun-600 px-6 text-[15px] font-bold text-white hover:bg-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2';
const kelasTautanGaris = 'inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-pasir-200 bg-kartu px-6 text-[15px] font-bold text-hutan-700 hover:bg-krem-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2';

function Pil1({ children, nada = 'daun' }: { children: React.ReactNode; nada?: 'daun' | 'kuning' | 'krem' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-3 py-[5px] text-sm font-bold leading-[17px]',
        nada === 'daun' && 'bg-daun-100 text-hutan-700',
        nada === 'kuning' && 'bg-kuning-500 text-tinta-900',
        nada === 'krem' && 'bg-krem-200 text-tinta-700'
      )}
    >
      {children}
    </span>
  );
}

function Bintang1({ nilai }: { nilai: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${nilai} dari 5 bintang`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} aria-hidden="true" className={cn('h-4 w-4', n <= Math.round(nilai) ? 'fill-kuning-500 text-kuning-500' : 'text-pasir-200')} />
      ))}
    </span>
  );
}

export function ProfilKomunitasAnggota1() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const api = useApi();
  const { data: session, status: statusSesi } = useSession();
  const queryClient = useQueryClient();
  // Akun nonaktif (mode baca-saja): suka dan ajukan/batalkan bergabung dimatikan (BE menolak 403 MEMBERSHIP_INACTIVE).
  const { bacaSaja } = useActiveMembership();
  const [tab, setTab] = useUrlTab(TAB, 'profil');
  const [dialogGabung, setDialogGabung] = React.useState(false);
  const [rtRw, setRtRw] = React.useState('');
  const [dialogBatal, setDialogBatal] = React.useState(false);
  const aktif = !!params.id && statusSesi === 'authenticated';

  const q = useQuery({ queryKey: ['komunitas-public', params.id], queryFn: () => api<KomunitasDetail>(`/komunitas/${params.id}`), enabled: aktif });

  // B24 dan keputusan tim No. 21: feed dan daftar nama anggota hanya untuk anggota aktif (atau admin global).
  const anggotaAktif = (session?.user?.memberships ?? []).some((m) => m.komunitasId === params.id);
  const bisaLihatAnggota = anggotaAktif || !!session?.user?.globalRole;
  const anggotaQ = useQuery({
    queryKey: ['komunitas-public-members', params.id],
    queryFn: () => api<AnggotaPublik[]>(`/komunitas/${params.id}/members/public`),
    enabled: aktif && bisaLihatAnggota
  });
  const feedQ = useQuery({
    queryKey: ['feed-posts', params.id],
    queryFn: () => api<PaginatedData<PostProfil>>('/community-feed/posts', { query: { komunitasId: params.id, pageSize: 30 } }),
    enabled: aktif && anggotaAktif
  });
  const capaianQ = useQuery({
    queryKey: ['komunitas-achievements', params.id],
    queryFn: () => api<KomunitasAchievements>(`/komunitas/${params.id}/achievements`),
    enabled: aktif
  });
  const ratingQ = useQuery({
    queryKey: ['komunitas-public-ratings', params.id],
    queryFn: () => api<DaftarRating>('/community-feed/ratings', { query: { komunitasId: params.id, pageSize: 3 } }),
    enabled: aktif
  });
  const permintaanQ = useQuery({
    queryKey: ['my-join-requests'],
    queryFn: () => api<KomunitasJoinRequestSummary[]>('/komunitas/join-requests/mine'),
    enabled: aktif
  });

  const suka = useMutation({
    mutationFn: (postId: string) => api(`/community-feed/posts/${postId}/like`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['feed-posts', params.id] })
  });
  const ajukan = useMutation({
    mutationFn: (rtRw: string) => api(`/komunitas/${params.id}/join-requests`, { method: 'POST', body: rtRw ? { rtRw } : {} }),
    onSuccess: () => {
      toast.success('Permintaan bergabung terkirim, menunggu persetujuan Pengurus');
      queryClient.invalidateQueries({ queryKey: ['my-join-requests'] });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Gagal mengajukan bergabung')
  });
  const tarik = useMutation({
    mutationFn: () => api(`/komunitas/${params.id}/join-requests/mine`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Permintaan bergabung dibatalkan');
      queryClient.invalidateQueries({ queryKey: ['my-join-requests'] });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Gagal membatalkan permintaan')
  });

  const komunitas = q.data;
  const permintaanSaya = permintaanBerlaku(permintaanQ.data ?? [], session?.user).find((r) => r.komunitas.id === params.id);
  const komunitasLain = Array.from(new Set((session?.user?.memberships ?? []).filter((m) => m.komunitasId !== params.id).map((m) => m.komunitasName)));

  if (q.isError) {
    return (
      <div>
        <AppBarDetail1 judul="Profil Komunitas" onKembali={() => router.back()} />
        <div className="px-5 pt-1">
          <KeadaanGagal1 judul="Profil komunitas belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void q.refetch()} />
        </div>
      </div>
    );
  }
  if (q.isLoading || !komunitas) {
    return (
      <div>
        <AppBarDetail1 judul="Profil Komunitas" onKembali={() => router.back()} />
        <div className="px-5 pt-1">
          <MemuatBaris1 jumlah={3} tinggi={150} label="Memuat profil komunitas" />
        </div>
      </div>
    );
  }

  const poin = capaianQ.data?.totalPointsAllTime ?? 0;
  const tingkat = communityTierForPoints(poin);
  const idxBerikut = COMMUNITY_TIERS.findIndex((t) => t.id === tingkat.id) + 1;
  const tingkatBerikut = COMMUNITY_TIERS[idxBerikut] ?? null;
  const sisaPoin = tingkatBerikut ? tingkatBerikut.minPoints - poin : 0;
  const kemajuan = tingkatBerikut ? ((poin - tingkat.minPoints) / (tingkatBerikut.minPoints - tingkat.minPoints)) * 100 : 100;
  const terverifikasi = komunitas.verificationStatus === 'APPROVED';
  const lokasi = [komunitas.kelurahan, komunitas.kecamatan].filter(Boolean).join(', ');
  const tujuan = komunitas.lat != null && komunitas.lng != null ? `${komunitas.lat},${komunitas.lng}` : encodeURIComponent(`${komunitas.name} ${komunitas.address}`);
  const fasilitas = (komunitas.facilities ?? []).filter((f) => WASTE_FACILITY_LABEL[f]);

  return (
    <div>
      <AppBarDetail1 judul="Profil Komunitas" onKembali={() => router.back()} />
      <div className="flex flex-col gap-3.5 px-5 pb-8 pt-1">
        {/* Hero (mengikuti kartu profil Akun 23538): hutan/900, radius 32, avatar 80 limau/400 */}
        <div className="relative flex flex-col items-center gap-2 overflow-hidden rounded-r1-32 bg-hutan-900 px-6 py-6 text-center text-white">
          <div className="flex items-center gap-2">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-limau-400 text-[34px] font-bold text-hutan-900">
              {komunitas.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={komunitas.photoUrl} alt={komunitas.name} className="h-full w-full object-cover" />
              ) : (
                initialsOf(komunitas.name)
              )}
            </div>
            <CommunityMedal tier={tingkat} scale={0.34} />
          </div>
          <h2 className="flex items-center justify-center gap-1.5 text-[22px] font-bold leading-[27px]">
            {komunitas.name}
            {terverifikasi ? <BadgeCheck className="h-5 w-5 shrink-0 text-limau-400" aria-label="Terverifikasi" /> : null}
          </h2>
          {lokasi ? <p className="text-[13px] text-daun-100">{lokasi}</p> : null}
          <span className="inline-flex h-7 items-center rounded-full bg-kuning-500 px-3 text-[13px] font-bold text-tinta-900">
            {terverifikasi ? 'Terverifikasi' : 'Menunggu verifikasi'} · {tingkat.name}
          </span>
          <div className="mt-1 grid w-full grid-cols-3 gap-2">
            {[
              { ikon: <Users2 className="h-5 w-5" aria-hidden="true" />, nilai: formatNumber(komunitas.memberCount), label: 'Anggota' },
              { ikon: <Star className="h-5 w-5" aria-hidden="true" />, nilai: formatNumber(poin), label: 'Total poin' },
              { ikon: <Recycle className="h-5 w-5" aria-hidden="true" />, nilai: `${formatNumber(capaianQ.data?.totalWeightKgAllTime ?? 0)} kg`, label: 'Terkumpul' }
            ].map((s) => (
              <div key={s.label} className="flex flex-col items-center gap-0.5 rounded-r1-16 bg-white/10 px-1 py-2.5 text-limau-400">
                {s.ikon}
                <span className="text-base font-bold leading-5 text-white">{s.nilai}</span>
                <span className="text-xs text-daun-100">{s.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Keanggotaan: Ajukan bergabung / Permintaan terkirim / Anda anggota */}
        <div className="flex flex-col items-center gap-2">
          {anggotaAktif ? (
            <Pil1>Anda anggota</Pil1>
          ) : permintaanSaya && permintaanSaya.status !== 'REJECTED' ? (
            <>
              <Pil1 nada={permintaanSaya.status === 'PENDING' ? 'kuning' : 'daun'}>{permintaanSaya.status === 'PENDING' ? 'Permintaan terkirim' : 'Permintaan diterima'}</Pil1>
              {permintaanSaya.status === 'PENDING' ? (
                <button
                  type="button"
                  disabled={tarik.isPending || bacaSaja}
                  onClick={() => setDialogBatal(true)}
                  className="inline-flex min-h-11 items-center px-3 text-sm font-bold text-bahaya-600 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:opacity-60"
                >
                  Batalkan permintaan
                </button>
              ) : null}
            </>
          ) : !terverifikasi ? (
            // UA02: komunitas yang belum disetujui admin belum menerima anggota (BE juga menolak).
            <p className="text-center text-sm text-tinta-500">Belum bisa menerima anggota sampai terverifikasi.</p>
          ) : bacaSaja ? (
            <p className="text-center text-sm text-tinta-500">Pengajuan bergabung tidak tersedia: akun Anda dinonaktifkan Pengurus.</p>
          ) : (
            <Tombol1 disabled={ajukan.isPending} onClick={() => setDialogGabung(true)}>
              {ajukan.isPending ? 'Mengirim...' : 'Ajukan bergabung'}
            </Tombol1>
          )}
        </div>

        <div role="tablist" aria-label="Bagian profil" className="flex gap-1.5">
          {TAB.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn(
                'h-12 flex-auto whitespace-nowrap rounded-full px-3 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2',
                tab === t ? 'bg-hutan-900 text-white' : 'border border-krem-200 bg-kartu text-tinta-900'
              )}
            >
              {LABEL_TAB[t]}
            </button>
          ))}
        </div>

        {tab === 'profil' ? (
          <>
            {komunitas.description ? (
              <Kartu1 className="flex flex-col gap-2 border-krem-200 p-[18px]">
                <h3 className="text-[17px] font-bold leading-[21px] text-tinta-900">Tentang komunitas</h3>
                <p className="whitespace-pre-line break-words text-base leading-6 text-tinta-700">{komunitas.description}</p>
              </Kartu1>
            ) : null}

            <Kartu1 className="flex flex-col gap-3 border-krem-200 p-[18px]">
              <h3 className="text-[17px] font-bold leading-[21px] text-tinta-900">Alamat</h3>
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-6 w-6 shrink-0 text-hutan-700" aria-hidden="true" />
                <p className="min-w-0 break-words text-base leading-6 text-tinta-900">{komunitas.address}</p>
              </div>
              {komunitas.lat != null && komunitas.lng != null ? (
                <div className="overflow-hidden rounded-r1-16 border border-krem-200">
                  <iframe
                    title="Lokasi komunitas"
                    className="h-48 w-full"
                    loading="lazy"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${komunitas.lng - 0.01}%2C${komunitas.lat - 0.008}%2C${komunitas.lng + 0.01}%2C${komunitas.lat + 0.008}&layer=mapnik&marker=${komunitas.lat}%2C${komunitas.lng}`}
                  />
                </div>
              ) : null}
              <a href={`https://www.google.com/maps/dir/?api=1&destination=${tujuan}`} target="_blank" rel="noreferrer" className={kelasTautanGaris}>
                Petunjuk arah
              </a>
            </Kartu1>

            {komunitas.contactMember || komunitas.contactName || komunitas.contactPhone ? (
              <Kartu1 className="flex flex-col gap-3 border-krem-200 p-[18px]">
                <h3 className="text-[17px] font-bold leading-[21px] text-tinta-900">Narahubung</h3>
                <div className="flex items-center gap-3">
                  <Avatar1 nama={komunitas.contactMember?.name ?? komunitas.contactName ?? komunitas.name} url={komunitas.contactMember?.avatarUrl} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="truncate text-base font-bold leading-5 text-tinta-900">{komunitas.contactMember?.name ?? komunitas.contactName ?? 'Narahubung komunitas'}</p>
                    {komunitas.contactMember ? (
                      <span className="self-start">
                        <Pil1>{KOMUNITAS_ROLE_LABEL[komunitas.contactMember.role] ?? komunitas.contactMember.role}</Pil1>
                      </span>
                    ) : null}
                  </div>
                </div>
                {komunitas.contactPhone ? (
                  <>
                    <p className="flex items-center gap-2 text-base text-tinta-700">
                      <Phone className="h-5 w-5 text-tinta-500" aria-hidden="true" />
                      {komunitas.contactPhone}
                    </p>
                    <a href={waLink(komunitas.contactPhone)} target="_blank" rel="noreferrer" className={kelasTautanTombol}>
                      <MessageCircle className="h-5 w-5" aria-hidden="true" /> Hubungi WA
                    </a>
                  </>
                ) : null}
              </Kartu1>
            ) : null}

            {fasilitas.length > 0 ? (
              <Kartu1 className="flex flex-col gap-3 border-krem-200 p-[18px]">
                <h3 className="text-[17px] font-bold leading-[21px] text-tinta-900">Fasilitas</h3>
                <ul className="flex flex-wrap gap-2">
                  {fasilitas.map((f) => {
                    const Ikon = FACILITY_ICONS[f];
                    return (
                      <li key={f} className="inline-flex items-center gap-1.5 rounded-full bg-daun-100 px-3 py-[5px] text-sm font-bold leading-[17px] text-hutan-700">
                        {Ikon ? <Ikon className="h-4 w-4" aria-hidden="true" /> : null}
                        {WASTE_FACILITY_LABEL[f]}
                      </li>
                    );
                  })}
                </ul>
              </Kartu1>
            ) : null}

            <Kartu1 className="flex flex-col gap-3 border-krem-200 p-[18px]">
              <h3 className="text-[17px] font-bold leading-[21px] text-tinta-900">Penilaian</h3>
              {ratingQ.isLoading ? (
                <p className="text-sm text-tinta-500">Memuat penilaian...</p>
              ) : ratingQ.isError ? (
                <p className="text-sm text-tinta-500">Penilaian belum bisa dimuat.</p>
              ) : (ratingQ.data?.total ?? 0) === 0 ? (
                <p className="text-sm text-tinta-500">Belum ada penilaian.</p>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <span className="text-[22px] font-bold leading-[27px] text-tinta-900">{(ratingQ.data?.averageScore ?? 0).toFixed(1).replace('.', ',')}</span>
                    <Bintang1 nilai={ratingQ.data?.averageScore ?? 0} />
                    <span className="text-sm text-tinta-500">({ratingQ.data?.total} penilaian)</span>
                  </div>
                  <ul className="flex flex-col">
                    {ratingQ.data?.items.map((r) => (
                      <li key={r.id} className="flex flex-col gap-1 border-t border-krem-200 py-3 first:border-t-0 first:pt-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-bold text-tinta-900">{r.author.name}</span>
                          <Bintang1 nilai={r.score} />
                        </div>
                        {r.comment ? <p className="break-words text-sm text-tinta-700">{r.comment}</p> : null}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Kartu1>
          </>
        ) : null}

        {tab === 'anggota' ? (
          !bisaLihatAnggota ? (
            <Kartu1 className="flex flex-col items-center gap-2 border-krem-200 text-center">
              <Users2 className="h-6 w-6 text-hutan-700" aria-hidden="true" />
              <p className="text-xl font-bold text-tinta-900">{komunitas.memberCount} anggota</p>
              <p className="text-sm text-tinta-500">Daftar nama anggota hanya dapat dilihat setelah Anda bergabung dengan komunitas ini.</p>
            </Kartu1>
          ) : anggotaQ.isLoading ? (
            <MemuatBaris1 jumlah={4} tinggi={64} label="Memuat anggota" />
          ) : anggotaQ.isError ? (
            <KeadaanGagal1 judul="Anggota belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void anggotaQ.refetch()} />
          ) : (anggotaQ.data?.length ?? 0) === 0 ? (
            <KeadaanKosong1 judul="Belum ada anggota" keterangan="Anggota komunitas akan tampil di sini." />
          ) : (
            <ul className="flex flex-col gap-2.5">
              {anggotaQ.data?.map((m) => (
                <li key={m.id} className="flex items-center gap-3 rounded-r1-20 border border-krem-200 bg-kartu p-3">
                  <Avatar1 nama={m.name} url={m.avatarUrl} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="truncate text-base font-bold leading-5 text-tinta-900">{m.name}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {m.roles.map((r) => (
                        <Pil1 key={r}>{KOMUNITAS_ROLE_LABEL[r]}</Pil1>
                      ))}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )
        ) : null}

        {tab === 'feed' ? (
          !anggotaAktif ? (
            <KeadaanKosong1 judul="Feed khusus anggota" keterangan="Feed hanya bisa dilihat oleh anggota komunitas ini." />
          ) : feedQ.isLoading ? (
            <MemuatBaris1 jumlah={3} tinggi={140} label="Memuat feed" />
          ) : feedQ.isError ? (
            <KeadaanGagal1 judul="Feed belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void feedQ.refetch()} />
          ) : (feedQ.data?.items.length ?? 0) === 0 ? (
            <KeadaanKosong1 judul="Belum ada postingan" keterangan="Komunitas ini belum punya postingan." />
          ) : (
            <div className="flex flex-col gap-3">
              {feedQ.data?.items.map((p) => (
                <article key={p.id} className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
                  <div className="flex items-center gap-3">
                    <Avatar1 nama={p.author.name} url={p.author.avatarUrl} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-bold leading-5 text-tinta-900">{p.author.name}</p>
                      <p className="text-sm text-tinta-500">{waktuFeed1(p.createdAt)}</p>
                    </div>
                  </div>
                  <Link href={`/app/feed/${p.id}`} className="rounded-r1-16 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                    <p className="line-clamp-4 whitespace-pre-wrap break-words text-base leading-6 text-tinta-900">{p.content}</p>
                  </Link>
                  {p.mediaUrls[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.mediaUrls[0]} alt="" className="h-32 w-full rounded-r1-20 object-cover" />
                  ) : null}
                  <div className="flex items-center gap-2 border-t border-krem-200 pt-2">
                    <button
                      type="button"
                      onClick={() => suka.mutate(p.id)}
                      disabled={suka.isPending || bacaSaja}
                      aria-label={`Suka (${p.likeCount})`}
                      aria-pressed={p.isLiked}
                      className={cn('flex min-h-11 min-w-11 items-center gap-1.5 rounded-full px-3 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', p.isLiked ? 'text-bahaya-600' : 'text-tinta-500')}
                    >
                      <Heart className={cn('h-5 w-5', p.isLiked && 'fill-bahaya-600')} aria-hidden="true" /> {p.likeCount}
                    </button>
                    <Link href={`/app/feed/${p.id}`} aria-label={`Komentar (${p.commentCount})`} className="flex min-h-11 min-w-11 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                      <MessageCircle className="h-5 w-5" aria-hidden="true" /> {p.commentCount}
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : null}

        {tab === 'pencapaian' ? (
          <div className="flex flex-col gap-3.5">
            <Kartu1 className="flex flex-col gap-3 border-krem-200 p-[18px]">
              <h3 className="text-[17px] font-bold leading-[21px] text-tinta-900">Lambang komunitas</h3>
              <CommunityBadge tier={tingkat} />
              {tingkatBerikut ? (
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="text-tinta-500">Menuju {tingkatBerikut.name}</span>
                    <span className="font-bold text-hutan-700">{formatNumber(sisaPoin)} poin lagi</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-krem-200" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(100, Math.max(0, kemajuan)))} aria-label="Kemajuan menuju lambang berikut">
                    <div className="h-full rounded-full bg-daun-600" style={{ width: `${Math.min(100, Math.max(0, kemajuan))}%` }} />
                  </div>
                </div>
              ) : null}
            </Kartu1>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col items-center gap-1 rounded-r1-20 border border-krem-200 bg-kartu p-4 text-center">
                <Recycle className="h-6 w-6 text-hutan-700" aria-hidden="true" />
                <p className="text-lg font-bold text-tinta-900">{formatNumber(capaianQ.data?.totalWeightKgAllTime ?? 0)} kg</p>
                <p className="text-sm text-tinta-500">Total sampah terkumpul</p>
              </div>
              <div className="flex flex-col items-center gap-1 rounded-r1-20 border border-krem-200 bg-kartu p-4 text-center">
                <ShieldCheck className="h-6 w-6 text-hutan-700" aria-hidden="true" />
                <p className="text-lg font-bold text-tinta-900">{formatNumber(capaianQ.data?.totalTransactions ?? 0)}</p>
                <p className="text-sm text-tinta-500">Total setoran</p>
              </div>
            </div>
            <h3 className="text-base font-bold leading-[19px] text-tinta-900">Log aktivitas terbaru</h3>
            {capaianQ.isError ? (
              <KeadaanGagal1 judul="Pencapaian belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void capaianQ.refetch()} />
            ) : capaianQ.isSuccess && (capaianQ.data.activityLog ?? []).length === 0 ? (
              <KeadaanKosong1 judul="Belum ada aktivitas" keterangan="Aktivitas setoran komunitas akan tampil di sini." />
            ) : (
              <ul className="flex flex-col gap-2.5">
                {(capaianQ.data?.activityLog ?? []).map((e) => {
                  const wt = WASTE_TYPES.find((w) => w.wasteType === e.wasteType);
                  const Ikon = FACILITY_ICONS[e.wasteType];
                  return (
                    <li key={e.id} className="flex items-center gap-3 rounded-r1-20 border border-krem-200 bg-kartu p-3">
                      <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-r1-16', wt?.colorClass ?? 'bg-daun-100 text-hutan-700')}>
                        {Ikon ? <Ikon className="h-5 w-5" aria-hidden="true" /> : <Recycle className="h-5 w-5" aria-hidden="true" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-base font-bold leading-5 text-tinta-900">{WASTE_FACILITY_LABEL[e.wasteType] ?? e.wasteType}</p>
                        <p className="text-sm text-tinta-500">{formatDate(e.createdAt)}</p>
                      </div>
                      <p className="text-base font-bold text-tinta-900">{formatNumber(e.totalWeightKg)} kg</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : null}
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
              komunitasLain.length > 0
                ? `Permintaan Anda dikirim ke Pengurus komunitas untuk disetujui. Anda sudah tergabung di ${komunitasLain.join(', ')}; bila diterima, Anda punya keanggotaan tambahan dengan setoran, poin, dan tabungan yang dicatat terpisah per komunitas. Pindah antar-keanggotaan lewat pemilih peran di Akun.`
                : 'Permintaan Anda dikirim ke Pengurus komunitas untuk disetujui.'
            }
            rtRw={rtRw}
            onUbah={setRtRw}
          />
        }
        labelYa="Ajukan bergabung"
        sibuk={ajukan.isPending}
        onYa={() => {
          setDialogGabung(false);
          ajukan.mutate(rtRw.trim());
          setRtRw('');
        }}
      />
      <DialogBahaya1
        buka={dialogBatal}
        onTutup={() => setDialogBatal(false)}
        judul="Batalkan permintaan bergabung?"
        isi={`Permintaan Anda ke ${komunitas.name} akan ditarik. Anda bisa mengajukan lagi nanti.`}
        labelYa="Batalkan permintaan"
        labelBatal="Kembali"
        sibuk={tarik.isPending}
        onYa={() => {
          setDialogBatal(false);
          tarik.mutate();
        }}
      />
    </div>
  );
}
