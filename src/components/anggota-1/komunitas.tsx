'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, ChevronRight, Clock, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { Chip1, KeadaanGagal1, KeadaanKosong1, MemuatBaris1, Tombol1 } from '@/components/pwa-1/elemen';
import { SheetBawah1 } from '@/components/pwa-1/sheet';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { invalidateDomains } from '@/lib/query-keys';
import { cn, initialsOf } from '@/lib/utils';
import { BagianNonaktif1 } from './nonaktif';
import { AppBarDetail1, DialogBahaya1 } from './umum';
import type { PaginatedData } from '@green-community/types';

/*
 * Komunitas Anggota 1.0 (Komunitas 21452/21453/21454, Feed daftar 145860, Event daftar 145401/146182).
 * Data: GET /community-feed/posts (isPinned, sematan di atas), GET /events (scope, komunitasName, seatsLeft, registeredAt, attended).
 * BE tahap 2: postType (pil tipe), authorRole (chip peran, label lewat KOMUNITAS_ROLE_LABEL), status/organizerRole/participantPreview event.
 * Menu titik tiga: Hapus (post sendiri) atau Laporkan (post orang lain, POST /community-feed/posts/:id/report).
 * Tautan Profil Komunitas/Jelajah dipindah (Jelajah di Beranda, Profil lewat Peringkat).
 */

export type PeranPenulis1 = 'PENGURUS' | 'PETUGAS' | 'ANGGOTA' | 'ADMIN';
export type StatusEvent1 = 'AKAN_DATANG' | 'BERLANGSUNG' | 'SELESAI' | 'DIBATALKAN';

export interface PostFeed1 {
  id: string;
  komunitasId: string | null;
  author: { id: string; name: string; avatarUrl: string | null };
  content: string;
  mediaUrls: string[];
  likeCount: number;
  commentCount: number;
  isLiked: boolean;
  isPinned?: boolean;
  pinnedAt?: string | null;
  editedAt?: string | null;
  createdAt: string;
  postType?: 'PENGUMUMAN' | 'KABAR_WARGA';
  authorRole?: PeranPenulis1 | null;
}

export interface EventItem1 {
  id: string;
  title: string;
  description: string;
  location: string | null;
  startsAt: string;
  endsAt: string | null;
  pointsReward: number;
  pointsAwardedAt?: string | null;
  capacity: number | null;
  participantCount: number;
  isRegistered: boolean;
  scope?: 'GLOBAL' | 'KOMUNITAS';
  komunitasId?: string | null;
  komunitasName?: string | null;
  seatsLeft?: number | null;
  attendedCount?: number;
  registeredAt?: string | null;
  attended?: boolean;
  attendedAt?: string | null;
  status?: StatusEvent1;
  cancelReason?: string | null;
  bringList?: string[];
  organizerRole?: 'ADMIN' | 'PENGURUS';
  participantPreview?: { initial: string; firstName: string }[];
}

export const HARI_PENUH1 = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const BULAN1 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
/** Selisih hari menurut tanggal kalender lokal (audit L6): event pukul 23.30 hari ini = 0, bukan "1 hari lagi". Negatif bila sudah lewat. */
export function hariKalenderMenuju(mulai: Date, sekarang: Date = new Date()): number {
  const a = new Date(mulai.getFullYear(), mulai.getMonth(), mulai.getDate()).getTime();
  const b = new Date(sekarang.getFullYear(), sekarang.getMonth(), sekarang.getDate()).getTime();
  return Math.round((a - b) / 86_400_000);
}

/** Teks relatif event yang belum mulai: "hari ini", "besok", "N hari lagi" (null bila tanggalnya sudah lewat). */
export function teksHariMenuju(mulai: Date, sekarang: Date = new Date()): string | null {
  const hari = hariKalenderMenuju(mulai, sekarang);
  if (hari < 0) return null;
  return hari === 0 ? 'hari ini' : hari === 1 ? 'besok' : `${hari} hari lagi`;
}

/** "Sabtu 07.00 - 10.00 WIB", ditambah " · hari ini / besok / N hari lagi" bila belum mulai. */
export function jamRentang1(startsAt: string, endsAt: string | null, hitungMundur: boolean) {
  const mulai = new Date(startsAt);
  const menuju = mulai.getTime() > Date.now() ? teksHariMenuju(mulai) : null;
  return `${HARI_PENUH1[mulai.getDay()]} ${jamEvent1(startsAt)}${endsAt ? ` - ${jamEvent1(endsAt)}` : ''} WIB${hitungMundur && menuju ? ` · ${menuju}` : ''}`;
}

/** Lencana lingkup (Lencana / Lingkup 145516): Komunitas daun/100 + hutan/700, Global langit/100 + langit/700. `unggulan` = limau di atas kartu gelap. */
export function LencanaLingkup1({ scope, unggulan }: { scope: 'GLOBAL' | 'KOMUNITAS'; unggulan?: boolean }) {
  const warna =
    scope === 'GLOBAL' ? 'bg-langit-100 text-langit-700' : unggulan ? 'bg-limau-400 text-limau-900' : 'bg-daun-100 text-hutan-700';
  return <span className={cn('inline-flex items-center whitespace-nowrap rounded-full text-sm font-bold', warna, unggulan ? 'h-7 px-2' : 'px-2.5 py-1')}>{scope === 'GLOBAL' ? 'Global' : 'Komunitas'}</span>;
}

/** Tab pil (tab Feed / Event 145905; Segmen waktu 147955): tinggi 48, huruf 16/700. `penuh` = dua segmen selebar baris. */
export function TabPil1<T extends string>({ label, nilai, pilihan, onUbah, penuh }: { label: string; nilai: T; pilihan: { id: T; label: string }[]; onUbah: (id: T) => void; penuh?: boolean }) {
  return (
    <div role="tablist" aria-label={label} className={cn('flex gap-2', penuh && 'w-full')}>
      {pilihan.map((p) => {
        const aktif = p.id === nilai;
        return (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={aktif}
            onClick={() => onUbah(p.id)}
            className={cn(
              'h-12 rounded-full text-base font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2',
              penuh ? 'flex-1' : 'px-[22px]',
              aktif ? (penuh ? 'bg-daun-600 text-white' : 'bg-hutan-900 text-white') : 'border border-krem-200 bg-kartu text-tinta-900'
            )}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}

export function Avatar1({ nama, url, ukuran = 44 }: { nama: string; url?: string | null; ukuran?: number }) {
  return (
    <span
      style={{ width: ukuran, height: ukuran }}
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-limau-400 text-base font-bold text-hutan-900"
      aria-hidden="true"
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        initialsOf(nama)
      )}
    </span>
  );
}

export const jamEvent1 = (iso: string) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).replace(':', '.');

/** Pita tipe di atas kartu post (pita tipe 145953): gradasi hutan/700 ke limau/400, tinggi 8. */
export const PitaPost1 = () => <span aria-hidden="true" className="absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-hutan-700 to-limau-400" />;

/** Penanda Sematan (Badge / Status 145939): daun/100, hutan/700 14/700. Hanya penanda; Anggota tidak bisa menyematkan. */
export const LencanaSematan1 = () => <span className="inline-flex items-center self-start rounded-full bg-daun-100 px-3 py-[5px] text-sm font-bold text-hutan-700">Disematkan</span>;

/** Label peran penulis: peta FE yang sudah ada (tidak diubah); ADMIN = "Admin". */
export const labelPeran1 = (r: PeranPenulis1 | null | undefined) => (r === 'ADMIN' ? 'Admin' : r ? (KOMUNITAS_ROLE_LABEL[r] ?? null) : null);

/** Waktu post: relatif dalam sehari, lalu "Kemarin", selebihnya tanggal (frame 145860: "2 jam lalu", "Hari ini"). */
export function waktuFeed1(iso: string): string {
  const t = new Date(iso).getTime();
  const menit = Math.floor((Date.now() - t) / 60_000);
  if (menit < 1) return 'Baru saja';
  if (menit < 60) return `${menit} menit lalu`;
  const mulaiHari = new Date();
  mulaiHari.setHours(0, 0, 0, 0);
  if (t >= mulaiHari.getTime()) return `${Math.floor(menit / 60)} jam lalu`;
  if (t >= mulaiHari.getTime() - 86_400_000) return 'Kemarin';
  return formatDate(iso);
}

/** Chip peran penulis (chip peran 145929): daun/100, hutan/700 14/700, tinggi 21. */
export function ChipPeran1({ peran }: { peran: PeranPenulis1 | null | undefined }) {
  const label = labelPeran1(peran);
  if (!label) return null;
  return <span className="inline-flex h-[21px] shrink-0 items-center whitespace-nowrap rounded-full bg-daun-100 px-2.5 text-sm font-bold leading-[17px] text-hutan-700">{label}</span>;
}

/** Pil tipe post (pil Pengumuman 145937): hutan/700, krem/50 14/700, tinggi 25. */
export function PilTipePost1({ tipe }: { tipe: 'PENGUMUMAN' | 'KABAR_WARGA' | undefined }) {
  if (!tipe) return null;
  return <span className="inline-flex h-[25px] items-center self-start rounded-full bg-hutan-700 px-3 text-sm font-bold leading-[17px] text-krem-50">{tipe === 'PENGUMUMAN' ? 'Pengumuman' : 'Kabar warga'}</span>;
}

/** Baris tipe (lencana tipe 145936): pil tipe lalu penanda Disematkan, jarak 8. */
export function BarisTipe1({ tipe, disematkan }: { tipe: 'PENGUMUMAN' | 'KABAR_WARGA' | undefined; disematkan?: boolean }) {
  if (!tipe && !disematkan) return null;
  return (
    <div className="flex items-center gap-2">
      <PilTipePost1 tipe={tipe} />
      {disematkan ? <LencanaSematan1 /> : null}
    </div>
  );
}

/** Baris meta penulis: chip peran lalu waktu (baris meta 145928). */
export function MetaPenulis1({ peran, waktu, diedit }: { peran: PeranPenulis1 | null | undefined; waktu: string; diedit?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2 whitespace-nowrap">
      <ChipPeran1 peran={peran} />
      <span className="min-w-0 shrink-0 whitespace-nowrap text-sm text-tinta-500">
        {waktu}
        {diedit ? ' · diedit' : ''}
      </span>
    </div>
  );
}

const ALASAN_LAPOR1 = ['Spam', 'Tidak pantas', 'Informasi salah', 'Lainnya'] as const;

/**
 * Menu titik tiga (44 px, 145932). Penulis: Hapus postingan (DELETE /community-feed/posts/:id).
 * Post orang lain: Laporkan postingan (POST /community-feed/posts/:id/report, body { reason }, min 3 karakter).
 * Tanpa frame di desain untuk sheet laporan: memakai Sheet / Bawah 1.0 dan pilihan alasan singkat.
 */
export function MenuPost1({ post, setelahHapus }: { post: { id: string; author: { id: string } }; setelahHapus?: () => void }) {
  const api = useApi();
  const { data: session } = useSession();
  const { bacaSaja } = useActiveMembership();
  const queryClient = useQueryClient();
  const [menu, setMenu] = React.useState(false);
  const [konfirmasi, setKonfirmasi] = React.useState(false);
  const [lapor, setLapor] = React.useState(false);
  const [alasan, setAlasan] = React.useState<(typeof ALASAN_LAPOR1)[number]>('Spam');
  const [rinci, setRinci] = React.useState('');
  const hapus = useMutation({
    mutationFn: () => api(`/community-feed/posts/${post.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Postingan dihapus');
      setKonfirmasi(false);
      // T8: detail post yang baru dihapus dibuang dari cache SEBELUM invalidasi, supaya tidak di-refetch (404) saat layar menutup.
      queryClient.removeQueries({ queryKey: ['feed-post', post.id] });
      void invalidateDomains(queryClient, 'feed');
      setelahHapus?.();
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Postingan belum bisa dihapus. Coba lagi.')
  });
  const reason = alasan === 'Lainnya' ? rinci.trim() : rinci.trim() ? `${alasan}: ${rinci.trim()}` : alasan;
  const kirimLapor = useMutation({
    mutationFn: () => api(`/community-feed/posts/${post.id}/report`, { method: 'POST', body: { reason } }),
    onSuccess: () => {
      toast.success('Laporan terkirim. Pengelola akan memeriksa postingan ini.');
      setLapor(false);
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Laporan belum bisa dikirim. Coba lagi.')
  });
  // Akun nonaktif: hapus dan lapor postingan adalah aksi tulis, jadi menu disembunyikan (hook di atas tetap dipanggil tiap render).
  if (!session?.user?.id || bacaSaja) return null;
  const milikSendiri = session.user.id === post.author.id;
  return (
    <>
      <button
        type="button"
        aria-label="Menu postingan"
        onClick={() => setMenu(true)}
        className="flex h-11 w-11 shrink-0 flex-col items-center justify-center gap-1 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
      >
        <span aria-hidden="true" className="h-[5px] w-[5px] rounded-full bg-tinta-500" />
        <span aria-hidden="true" className="h-[5px] w-[5px] rounded-full bg-tinta-500" />
        <span aria-hidden="true" className="h-[5px] w-[5px] rounded-full bg-tinta-500" />
      </button>
      <SheetBawah1 buka={menu} onTutup={() => setMenu(false)} judul={milikSendiri ? 'Postingan Anda' : 'Postingan'}>
        {milikSendiri ? (
          <Tombol1
            varian="bahaya"
            onClick={() => {
              setMenu(false);
              setKonfirmasi(true);
            }}
          >
            Hapus postingan
          </Tombol1>
        ) : (
          <Tombol1
            varian="garis"
            onClick={() => {
              setMenu(false);
              setAlasan('Spam');
              setRinci('');
              setLapor(true);
            }}
          >
            Laporkan postingan
          </Tombol1>
        )}
      </SheetBawah1>
      <DialogBahaya1 buka={konfirmasi} onTutup={() => setKonfirmasi(false)} judul="Hapus postingan?" isi="Postingan ini akan hilang dari feed komunitas." labelYa="Hapus" onYa={() => hapus.mutate()} sibuk={hapus.isPending} />
      <SheetBawah1 buka={lapor} onTutup={() => setLapor(false)} judul="Laporkan postingan" deskripsi="Pilih alasan. Pengelola komunitas akan memeriksanya.">
        <div role="radiogroup" aria-label="Alasan laporan" className="flex flex-col gap-2">
          {ALASAN_LAPOR1.map((a) => (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={alasan === a}
              onClick={() => setAlasan(a)}
              className={cn(
                'flex min-h-12 items-center rounded-r1-16 px-4 text-left text-base font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                alasan === a ? 'bg-hutan-900 text-white' : 'border-[1.5px] border-krem-200 bg-kartu text-tinta-900'
              )}
            >
              {a}
            </button>
          ))}
        </div>
        <label htmlFor={`lapor-${post.id}`} className="text-[13px] font-bold text-tinta-900">
          {alasan === 'Lainnya' ? 'Jelaskan alasan (wajib)' : 'Keterangan tambahan (boleh kosong)'}
        </label>
        <textarea
          id={`lapor-${post.id}`}
          value={rinci}
          maxLength={300}
          rows={3}
          onChange={(e) => setRinci(e.target.value)}
          className="w-full resize-none rounded-r1-16 border border-pasir-200 bg-krem-50 p-3 text-[15px] text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
        />
        <Tombol1 disabled={kirimLapor.isPending || reason.length < 3} onClick={() => kirimLapor.mutate()}>
          {kirimLapor.isPending ? 'Mengirim...' : 'Kirim laporan'}
        </Tombol1>
      </SheetBawah1>
    </>
  );
}

function KartuPost1({ post }: { post: PostFeed1 }) {
  const foto = post.mediaUrls[0];
  return (
    <article className="relative flex flex-col gap-3 overflow-hidden rounded-r1-20 bg-kartu px-4 pb-4 pt-[22px] shadow-r1-kartu">
      <PitaPost1 />
      <div className="flex items-center gap-3">
        <Avatar1 nama={post.author.name} url={post.author.avatarUrl} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="truncate text-base font-bold leading-5 text-tinta-900">{post.author.name}</p>
          <MetaPenulis1 peran={post.authorRole} waktu={waktuFeed1(post.createdAt)} diedit={!!post.editedAt} />
        </div>
        <MenuPost1 post={post} />
      </div>
      <BarisTipe1 tipe={post.postType} disematkan={post.isPinned} />
      <Link href={`/app/feed/${post.id}`} className="rounded-r1-16 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
        <p className="line-clamp-4 whitespace-pre-wrap text-base leading-6 text-tinta-900">{post.content}</p>
      </Link>
      {foto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={foto} alt="" className="h-32 w-full rounded-r1-20 object-cover" />
      ) : null}
      <div className="flex flex-col gap-3">
        <span className="h-px bg-krem-200" aria-hidden="true" />
        <div className="flex items-center justify-between">
          <p className="text-base font-semibold text-tinta-500">{post.commentCount} komentar</p>
          <Link href={`/app/feed/${post.id}`} className="inline-flex min-h-12 items-center gap-0.5 rounded-full pl-2 text-base font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
            Lihat post
            <ChevronRight className="h-6 w-6" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function DaftarFeed1({ lihatSaja }: { lihatSaja?: boolean }) {
  const api = useApi();
  const { membership, bacaSaja } = useActiveMembership();
  const q = useQuery({
    queryKey: ['feed-posts', membership?.komunitasId],
    queryFn: () => api<PaginatedData<PostFeed1>>('/community-feed/posts', { query: { komunitasId: membership?.komunitasId, pageSize: 30 } }),
    // T7: akun nonaktif ditolak BE (403) untuk Feed; tidak diminta.
    enabled: !!membership?.komunitasId && !bacaSaja
  });
  return (
    <>
      <h2 className="text-base font-bold leading-[19px] text-tinta-900">Feed Komunitas</h2>
      {bacaSaja ? (
        <BagianNonaktif1 />
      ) : q.isLoading ? (
        <MemuatBaris1 jumlah={3} tinggi={200} label="Memuat feed" />
      ) : q.isError ? (
        <KeadaanGagal1 judul="Feed belum bisa dimuat" keterangan="Periksa koneksi, lalu coba lagi." galat={q.error} onCobaLagi={() => void q.refetch()} />
      ) : (q.data?.items.length ?? 0) === 0 ? (
        <KeadaanKosong1 judul="Belum ada cerita hari ini" keterangan={lihatSaja ? 'Belum ada postingan di komunitas ini. Cek lagi nanti.' : 'Bagikan kabar setoran Anda dan jadilah yang pertama menyapa tetangga.'} />
      ) : (
        q.data?.items.map((p) => <KartuPost1 key={p.id} post={p} />)
      )}
    </>
  );
}

function sisaKursi(e: EventItem1): string | null {
  if (!e.capacity) return null;
  const sisa = e.seatsLeft ?? Math.max(0, e.capacity - e.participantCount);
  return sisa <= 0 ? 'Penuh' : `${sisa} kursi tersisa`;
}

/** Pembuat event dari organizerRole BE (ADMIN/PENGURUS), label lewat peta FE; cadangan dari lingkup bila BE lama. */
export const pembuat1 = (e: { organizerRole?: 'ADMIN' | 'PENGURUS'; scope?: 'GLOBAL' | 'KOMUNITAS' }) =>
  labelPeran1(e.organizerRole ?? (e.scope === 'GLOBAL' ? 'ADMIN' : 'PENGURUS')) ?? 'Pengurus';

const LABEL_STATUS1: Record<StatusEvent1, string> = { AKAN_DATANG: 'Akan datang', BERLANGSUNG: 'Berlangsung', SELESAI: 'Selesai', DIBATALKAN: 'Dibatalkan' };
const WARNA_AVATAR1 = ['bg-daun-600 text-white', 'bg-limau-400 text-limau-900', 'bg-hutan-900 text-krem-50'];

/** Avatar peserta bertumpuk (Avatar 1-3, 145344): 32, cincin kartu 2, tumpang 8; inisial 14/700. Kosong: tidak tampil. */
export function AvatarPeserta1({ daftar }: { daftar: { initial: string }[] | undefined }) {
  if (!daftar || daftar.length === 0) return null;
  return (
    <div aria-hidden="true" className="flex shrink-0 -space-x-2">
      {daftar.slice(0, 3).map((a, i) => (
        <span key={i} className={cn('flex h-8 w-8 items-center justify-center rounded-full border-2 border-kartu text-sm font-bold', WARNA_AVATAR1[i])}>
          {a.initial}
        </span>
      ))}
    </div>
  );
}

/** Status waktu event untuk kartu unggulan (Lencana status 145480). */
function statusWaktu1(e: EventItem1) {
  if (e.status) return LABEL_STATUS1[e.status];
  const mulai = new Date(e.startsAt).getTime();
  const akhir = e.endsAt ? new Date(e.endsAt).getTime() : mulai;
  const sekarang = Date.now();
  if (akhir < sekarang && mulai < sekarang) return 'Selesai';
  return mulai <= sekarang ? 'Berlangsung' : 'Akan datang';
}

/** Ilustrasi placeholder kartu unggulan (145500): 318 x 64, bukit, matahari, daun. Hiasan, tidak dibaca pembaca layar. */
function IlustrasiEvent1() {
  return (
    <div aria-hidden="true" className="relative h-16 shrink-0 overflow-hidden rounded-r1-20 bg-gradient-to-b from-daun-100 to-limau-100">
      <span className="absolute right-[10px] top-[-2px] h-14 w-14 rounded-full bg-limau-400 opacity-40" />
      <span className="absolute right-[30px] top-2 h-9 w-9 rounded-full bg-limau-400" />
      <span className="absolute inset-x-0 top-[26px] h-10 rounded-t-[60%] border-t border-limau-400 bg-gradient-to-b from-daun-600 to-hutan-700" />
      <span className="absolute inset-x-0 top-11 h-5 rounded-t-[60%] border-t border-limau-100 bg-gradient-to-b from-hutan-700 to-hutan-900" />
      <span className="absolute left-7 top-[14px] h-[26px] w-[30px] rounded-[100%_0] bg-limau-400" />
      <span className="absolute left-[84px] top-[22px] h-[22px] w-6 rounded-[100%_0] bg-limau-100" />
      <span className="absolute left-44 top-[10px] h-7 w-8 rounded-[100%_0] bg-limau-400" />
    </div>
  );
}

/** Hiasan kepala kartu event (cahaya, cincin, tab tanggal 124x72 dengan lekukan): dipakai kartu unggulan dan hero detail. Induk harus `relative overflow-hidden`. */
export function HiasanKartuEvent1({ d }: { d: Date }) {
  return (
    <>
      <span aria-hidden="true" className="absolute -right-5 -top-[100px] -z-10 h-60 w-60 rounded-full bg-daun-600/50" />
      <span aria-hidden="true" className="absolute right-0 top-[30px] -z-10 h-[200px] w-[200px] rounded-full border border-krem-50/10" />
      {/* Sudut kiri atas kartu siku dan ditutup warna latar halaman: lengkungnya dibentuk tab tanggal, tanpa sisa hijau anti-alias. */}
      <span aria-hidden="true" className="absolute left-0 top-0 z-[5] h-7 w-7 bg-krem-50" />
      <div className="absolute left-0 top-0 z-10 flex h-[72px] w-[124px] flex-col justify-center rounded-br-[20px] rounded-tl-[28px] bg-kartu pl-5">
      <span className="text-xl font-bold leading-6 text-hutan-900">
          {d.getDate()} {BULAN1[d.getMonth()]}
      </span>
      <span className="text-sm font-semibold leading-[17px] text-tinta-500">
          {HARI_PENUH1[d.getDay()]} · {d.getFullYear()}
      </span>
      </div>
      <span aria-hidden="true" className="absolute left-[124px] top-0 z-10 h-5 w-5 [background:radial-gradient(circle_at_100%_100%,transparent_19.5px,rgb(var(--r1-kartu))_20px)]" />
      <span aria-hidden="true" className="absolute left-0 top-[72px] z-10 h-5 w-5 [background:radial-gradient(circle_at_100%_100%,transparent_19.5px,rgb(var(--r1-kartu))_20px)]" />
    </>
  );
}

/** `href`: tujuan kartu; bawaan detail Anggota. Layar kelola Pengurus (Pengurus 1.0 section 23) memakai kartu yang sama dengan tujuan sendiri. */
export function KartuEvent1({ e, unggulan, href }: { e: EventItem1; unggulan?: boolean; href?: string }) {
  const d = new Date(e.startsAt);
  const sisa = sisaKursi(e);
  const scope = e.scope ?? 'KOMUNITAS';
  const status = statusWaktu1(e);
  const lalu = status === 'Selesai';
  const batal = status === 'Dibatalkan';
  if (unggulan) {
    const persen = e.capacity ? Math.min(100, Math.round(((lalu ? (e.attendedCount ?? 0) : e.participantCount) / e.capacity) * 100)) : 0;
    return (
      <Link
        href={href ?? `/app/event/${e.id}`}
        className={cn('relative isolate flex flex-col overflow-hidden rounded-r1-28 rounded-tl-none bg-gradient-to-br px-5 pb-5 pt-[88px] text-krem-50 shadow-r1-unggulan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2', lalu ? 'from-hutan-900 to-tinta-500' : 'from-hutan-900 to-hutan-700')}
      >
        <HiasanKartuEvent1 d={d} />
        <div className="absolute left-[136px] top-[22px] z-10 flex items-center gap-1.5">
          <LencanaLingkup1 scope={scope} unggulan />
          <span className={cn('inline-flex h-7 items-center rounded-full px-2 text-sm', lalu ? 'bg-krem-50 font-bold text-hutan-900' : 'border border-krem-50 font-semibold text-krem-50')}>{status}</span>
        </div>
        <h3 className="text-2xl font-bold leading-[29px]">{e.title}</h3>
        <p className="mt-3 flex items-center gap-2 text-base font-semibold leading-6">
          <Clock className="h-6 w-6 shrink-0" aria-hidden="true" />
          {jamRentang1(e.startsAt, e.endsAt, !lalu && !batal)}
          {lalu ? ' · selesai' : batal ? ' · dibatalkan' : ''}
        </p>
        {e.location ? (
          <p className="mt-2 flex items-center gap-2 text-base leading-6">
            <MapPin className="h-6 w-6 shrink-0 p-[3px]" aria-hidden="true" />
            {e.location}
          </p>
        ) : null}
        <div className="relative mt-4 flex items-center gap-4 rounded-r1-24 bg-kartu px-4 pb-2.5 pt-3">
          <AvatarPeserta1 daftar={e.participantPreview} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className={cn('text-sm font-bold leading-[17px] text-hutan-900', batal && 'truncate')}>
              {batal
                ? `Dibatalkan${e.cancelReason ? `: ${e.cancelReason}` : ''}`
                : lalu
                  ? e.capacity
                    ? `${e.attendedCount ?? 0} hadir dari ${e.capacity} peserta`
                    : `${e.attendedCount ?? 0} peserta hadir`
                  : e.capacity
                    ? `${e.participantCount} dari ${e.capacity} peserta`
                    : `${e.participantCount} peserta terdaftar`}
              {e.isRegistered && !lalu && !batal ? ' · Anda terdaftar' : ''}
            </p>
            {e.capacity ? (
              <div className="h-1.5 rounded-full bg-krem-200" role="presentation">
                <div className="h-1.5 rounded-[3px] bg-daun-600" style={{ width: `${persen}%` }} />
              </div>
            ) : null}
            <p className="mt-0.5 text-sm text-tinta-500">Dibuat oleh {pembuat1(e)}</p>
          </div>
        </div>
        <div className="mt-4">
          <IlustrasiEvent1 />
        </div>
      </Link>
    );
  }
  return (
    <Link
      href={href ?? `/app/event/${e.id}`}
      className="relative flex min-h-[184px] min-w-0 flex-col rounded-r1-20 border border-pasir-200 bg-kartu p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      <div className="flex items-start justify-between gap-1">
        <span className={cn('flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-r1-12 text-hutan-900', batal ? 'bg-bahaya-100' : lalu ? 'bg-krem-200' : 'bg-gradient-to-br from-daun-100 to-limau-100')}>
          <span className="text-base font-bold leading-5">{d.getDate()}</span>
          <span className="text-sm font-semibold leading-[17px] text-hutan-700">{BULAN1[d.getMonth()]}</span>
        </span>
        <LencanaLingkup1 scope={scope} />
      </div>
      <p className="mt-2 line-clamp-2 text-base font-bold leading-[19px] text-tinta-900">{e.title}</p>
      <p className="mt-0.5 text-sm text-tinta-500">{`${HARI_PENUH1[d.getDay()].slice(0, 3)}, ${jamEvent1(e.startsAt)} WIB`}</p>
      <p className="mt-0.5 text-sm text-tinta-500">Oleh {pembuat1(e)}</p>
      {batal ? (
        <p className="mt-auto text-sm font-semibold text-bahaya-600">Dibatalkan</p>
      ) : lalu ? (
        <p className="mt-auto text-sm font-semibold text-tinta-500">Selesai</p>
      ) : sisa ? (
        <p className={cn('mt-auto text-sm font-semibold', sisa === 'Penuh' ? 'text-bahaya-600' : 'text-daun-600')}>{sisa}</p>
      ) : null}
      {e.isRegistered && !lalu && !batal ? <span className={cn('text-sm font-bold text-hutan-700', !sisa && 'mt-auto')}>Terdaftar</span> : null}
      {lalu || batal ? null : (
        <span aria-hidden="true" className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-hutan-700 text-white">
          <ArrowUpRight className="h-3 w-3" />
        </span>
      )}
    </Link>
  );
}

function DaftarEvent1({ lihatSaja }: { lihatSaja?: boolean }) {
  const api = useApi();
  const { data: session } = useSession();
  const { membership, bacaSaja } = useActiveMembership();
  const router = useRouter();
  const [waktu, setWaktu] = React.useState<'upcoming' | 'past'>('upcoming');
  const [lingkup, setLingkup] = React.useState<'SEMUA' | 'KOMUNITAS' | 'GLOBAL'>('SEMUA');
  const q = useQuery({
    queryKey: ['events', waktu, lingkup, membership?.komunitasId],
    queryFn: () =>
      api<PaginatedData<EventItem1>>('/events', {
        query: { when: waktu, pageSize: 30, scope: lingkup === 'SEMUA' ? undefined : lingkup, komunitasId: membership?.komunitasId }
      }),
    enabled: !!session && !bacaSaja
  });
  const items = q.data?.items ?? [];
  const [utama, ...lain] = items;
  return (
    <>
      {/* Dirapikan 8 Des (permintaan pemilik, menyimpang dari 145401): satu baris lingkup ringkas, waktu jadi judul bagian
          + tombol teks, dan satu warna aktif (hutan-900) seperti tab Feed/Event. */}
      <div className="flex gap-2" role="group" aria-label="Lingkup event">
        {(
          [
            ['SEMUA', 'Semua'],
            ['KOMUNITAS', 'Komunitas'],
            ['GLOBAL', 'Global']
          ] as const
        ).map(([id, label]) => (
          <Chip1
            key={id}
            aktif={lingkup === id}
            className="border border-krem-200 px-4 data-[a=true]:border-transparent data-[a=true]:bg-hutan-900"
            data-a={lingkup === id}
            onClick={() => setLingkup(id)}
          >
            {label}
          </Chip1>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 pt-1">
        <h2 className="text-lg font-bold leading-[22px] text-tinta-900">{waktu === 'upcoming' ? 'Akan datang' : 'Riwayat event'}</h2>
        <button
          type="button"
          onClick={() => setWaktu(waktu === 'upcoming' ? 'past' : 'upcoming')}
          className="inline-flex h-11 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-bold text-hutan-700 hover:bg-krem-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
        >
          {waktu === 'upcoming' ? 'Lihat riwayat' : 'Lihat akan datang'}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {bacaSaja ? (
        <BagianNonaktif1 />
      ) : q.isLoading ? (
        <MemuatBaris1 jumlah={3} tinggi={160} label="Memuat event" />
      ) : q.isError ? (
        <KeadaanGagal1 judul="Gagal memuat daftar event" keterangan="Periksa koneksi internet, lalu coba lagi." galat={q.error} onCobaLagi={() => void q.refetch()} />
      ) : items.length === 0 ? (
        <KeadaanKosong1
          judul={waktu === 'upcoming' ? 'Belum ada kegiatan' : 'Belum ada riwayat event'}
          keterangan={waktu === 'upcoming' ? 'Workshop dan kerja bakti komunitas akan tumbuh di sini. Pantau terus ya.' : 'Event yang sudah selesai akan muncul di sini.'}
          aksi={
            waktu === 'upcoming' && !lihatSaja ? (
              <Tombol1 className="h-12" onClick={() => router.push('/app/linkage')}>
                Lihat komunitas lain
              </Tombol1>
            ) : undefined
          }
        />
      ) : (
        <>
          <KartuEvent1 e={utama} unggulan />
          {lain.length > 0 ? (
            <div className="grid grid-cols-2 gap-2">
              {lain.map((e) => (
                <KartuEvent1 key={e.id} e={e} />
              ))}
            </div>
          ) : null}
        </>
      )}
    </>
  );
}

/** Tab Komunitas Anggota: Feed / Event (frame 145860, 145401). */
export function KomunitasAnggota1() {
  const router = useRouter();
  const params = useSearchParams();
  const { membership, bacaSaja: nonaktif } = useActiveMembership();
  // Petugas hanya melihat Feed dan Event (keputusan pemilik 10 Des 2026): tanpa Buat post.
  const bacaSaja = nonaktif || membership?.role === 'PETUGAS';
  const tab: 'feed' | 'event' = params.get('tab') === 'event' ? 'event' : 'feed';
  return (
    <div>
      <header className="flex h-[76px] flex-col justify-center bg-krem-50 px-5">
        <h1 className="text-[22px] font-bold leading-[27px] text-tinta-900">Komunitas</h1>
        {membership?.komunitasName ? <p className="text-xs text-tinta-500">{membership.komunitasName}</p> : null}
      </header>
      <div className={cn('flex flex-col gap-3.5 px-4 pt-1', tab === 'feed' ? 'pb-[88px]' : 'pb-6')}>
        <TabPil1
          label="Komunitas"
          nilai={tab}
          onUbah={(id) => router.replace(`/app/komunitas?tab=${id}`, { scroll: false })}
          pilihan={[
            { id: 'feed', label: 'Feed' },
            { id: 'event', label: 'Event' }
          ]}
        />
        {tab === 'feed' ? <DaftarFeed1 lihatSaja={bacaSaja} /> : <DaftarEvent1 lihatSaja={bacaSaja} />}
      </div>
      {tab === 'feed' && !bacaSaja ? (
        <div className="fixed inset-x-0 bottom-[84px] z-20 mx-auto flex h-[76px] max-w-md items-center bg-kartu px-4">
          <Tombol1 className="h-14 text-base" onClick={() => router.push('/app/feed/compose')}>
            Buat post
          </Tombol1>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Feed untuk Petugas (menu Lainnya, "Feed (lihat saja)"): daftar post tanpa tombol Buat post dan tanpa tab Event.
 * Suka dan komentar di detail post tetap ada karena BE menerimanya untuk anggota komunitas mana pun (Petugas juga Anggota).
 */
export function FeedLihatSaja1() {
  const router = useRouter();
  const { membership } = useActiveMembership();
  return (
    <div>
      <AppBarDetail1 judul="Feed" onKembali={() => router.push('/app/lainnya')} />
      <div className="flex flex-col gap-3.5 px-4 pb-6 pt-1">
        {membership?.komunitasName ? <p className="px-1 text-sm text-tinta-500">{membership.komunitasName}</p> : null}
        <DaftarFeed1 lihatSaja />
      </div>
    </div>
  );
}

/** Event untuk Petugas (menu Lainnya, "Event (lihat saja)"): daftar event; daftar/ikut hanya di detail dan hanya bila Petugas punya keanggotaan ANGGOTA. */
export function EventLihatSaja1() {
  const router = useRouter();
  const { membership } = useActiveMembership();
  return (
    <div>
      <AppBarDetail1 judul="Event" onKembali={() => router.push('/app/lainnya')} />
      <div className="flex flex-col gap-3.5 px-4 pb-6 pt-1">
        {membership?.komunitasName ? <p className="px-1 text-sm text-tinta-500">{membership.komunitasName}</p> : null}
        <DaftarEvent1 lihatSaja />
      </div>
    </div>
  );
}
