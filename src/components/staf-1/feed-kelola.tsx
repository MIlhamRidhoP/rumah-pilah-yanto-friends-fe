'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, CircleAlert, ImagePlus, Plus, ShieldCheck, X } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar1, BarisTipe1, MetaPenulis1, PitaPost1, waktuFeed1, type PostFeed1 } from '@/components/anggota-1/komunitas';
import { Banner1, Chip1, KeadaanGagal1, KeadaanKosong1, Lencana1, MemuatBaris1, TabSub1, Tombol1 } from '@/components/pwa-1/elemen';
import { AksiBawah1, AppBarDetail1 } from '@/components/pwa-1/koreksi';
import { DialogKonfirmasi1, SheetBawah1 } from '@/components/pwa-1/sheet';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { pastikanFoto, pesanGalatUnggah, ACCEPT_FOTO } from '@/lib/foto';
import { invalidateDomains } from '@/lib/query-keys';
import { cn, initialsOf } from '@/lib/utils';
import type { PaginatedData } from '@green-community/types';

/*
 * Feed Pengurus 1.0 (Pengurus 1.0 section 24, id 119898): Daftar post 120354, dengan sematan 120892, Sematkan konfirmasi 120831,
 * Menu post anggota lain 120770, Menu post milik sendiri 120648, Hapus post 120709, Tulis pengumuman 121179, Ubah post 121420, Pratinjau 121378,
 * Moderasi Feed 122274 / Disembunyikan 126763, Sembunyikan komentar alasan 122437, Kosong 120526, Gagal 120587, Memuat 120465.
 * Endpoint BE (community-feed.controller.ts): GET posts, POST posts, PATCH/DELETE posts/:id, POST/DELETE posts/:id/pin,
 * GET hidden?komunitasId, POST posts/:id/hide {reason}, POST posts/:id/unhide, POST comments/:id/hide {reason}, POST comments/:id/unhide.
 * Keputusan pemilik 12 Des 2026 butir 6: sematan maks 1 (yang baru menggantikan), sembunyikan dengan alasan wajib; hapus permanen dan antrean laporan
 * tetap Admin (tombol Hapus pada frame Moderasi sengaja tidak dipasang); laporan komentar ditunda.
 */

/** Alasan baku (frame 122437); "Lainnya" memakai teks bebas. BE: alasan 5 sampai 300 karakter. */
const ALASAN_BAKU = ['Spam atau promosi', 'Ujaran kebencian atau kata kasar', 'Informasi menyesatkan', 'Konten tidak relevan dengan komunitas', 'Melanggar privasi orang lain', 'Melanggar pedoman komunitas'] as const;
const LAINNYA = 'Lainnya';

function pesan(e: unknown, bawaan: string): string {
  if (e instanceof ApiError && e.message) return e.message;
  return bawaan;
}

/** Pesan khusus untuk 403/404 titik sambung sembunyikan/tampilkan; selain itu pesan BE. */
/** Baris menu post (Sheet / Menu post 122163): judul tebal dan keterangan satu baris, target 56 px. */
function BarisAksi1({ judul, sub, bahaya, onClick }: { judul: string; sub?: string; bahaya?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cn('flex min-h-14 w-full flex-col items-start justify-center rounded-r1-16 border-[1.5px] bg-kartu px-4 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', bahaya ? 'border-bahaya-600' : 'border-pasir-200')}>
      <span className={cn('text-base font-bold', bahaya ? 'text-bahaya-600' : 'text-tinta-900')}>{judul}</span>
      {sub ? <span className="text-sm text-tinta-500">{sub}</span> : null}
    </button>
  );
}

function pesanModerasi(e: unknown, bawaan: string): string {
  if (e instanceof ApiError && e.status === 404) return e.message || 'Konten ini sudah tidak ada atau sudah tidak tersedia.';
  if (e instanceof ApiError && e.status === 403) return e.message || 'Anda tidak berwenang melakukan ini di komunitas ini.';
  return pesan(e, bawaan);
}

function useKomunitasPengurus() {
  const { membership } = useActiveMembership();
  return membership?.role === 'PENGURUS' ? membership : null;
}

interface RingkasanHidden {
  posts: { id: string; excerpt: string; author: { id: string; name: string }; reason: string | null; hiddenAt: string; canUnhide: boolean }[];
  comments: { id: string; postId: string; excerpt: string; author: { id: string; name: string }; reason: string | null; hiddenAt: string; canUnhide: boolean }[];
}

function useHidden(komunitasId: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: ['feed-hidden', komunitasId],
    queryFn: () => api<RingkasanHidden>('/community-feed/hidden', { query: { komunitasId } }),
    enabled: !!komunitasId,
    retry: 1
  });
}

function TanpaHak({ judul, onKembali }: { judul: string; onKembali: () => void }) {
  return (
    <div>
      <AppBarDetail1 judul={judul} onKembali={onKembali} />
      <div className="px-5">
        <KeadaanKosong1 judul="Layar ini untuk Pengurus" keterangan="Hanya Pengurus yang bisa mengelola Feed komunitas." />
      </div>
    </div>
  );
}

/** Sheet alasan baku (122437): pilih satu alasan atau Lainnya (teks bebas, minimal 5 karakter). */
function SheetAlasan1({ buka, onTutup, judul, deskripsi, labelAksi, sibuk, galat, onKirim }: { buka: boolean; onTutup: () => void; judul: string; deskripsi: string; labelAksi: string; sibuk?: boolean; galat?: string | null; onKirim: (alasan: string) => void }) {
  // Audit M8: tidak ada alasan yang terpilih lebih dulu; Pengurus harus memilih sendiri dan tombol nonaktif sampai dipilih.
  const [pilih, setPilih] = React.useState<string>('');
  const [rinci, setRinci] = React.useState('');
  React.useEffect(() => {
    if (buka) {
      setPilih('');
      setRinci('');
    }
  }, [buka]);
  const alasan = pilih === LAINNYA ? rinci.trim() : pilih;
  const sah = alasan.length >= 5;
  return (
    <SheetBawah1 buka={buka} onTutup={onTutup} judul={judul} deskripsi={deskripsi}>
      <div role="radiogroup" aria-label="Alasan" className="flex flex-col gap-2">
        {[...ALASAN_BAKU, LAINNYA].map((a) => (
          <button
            key={a}
            type="button"
            role="radio"
            aria-checked={pilih === a}
            onClick={() => setPilih(a)}
            className={cn('flex min-h-12 items-center rounded-r1-16 px-4 py-2 text-left text-base font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', pilih === a ? 'bg-hutan-900 text-white' : 'border-[1.5px] border-krem-200 bg-kartu text-tinta-900')}
          >
            {a}
          </button>
        ))}
      </div>
      {pilih === LAINNYA ? (
        <>
          <label htmlFor="alasan-lainnya" className="text-[13px] font-bold text-tinta-900">
            Jelaskan alasan (wajib, minimal 5 karakter)
          </label>
          <textarea
            id="alasan-lainnya"
            value={rinci}
            maxLength={300}
            rows={3}
            onChange={(e) => setRinci(e.target.value)}
            className="w-full resize-none rounded-r1-16 border border-pasir-200 bg-krem-50 p-3 text-[15px] text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          />
        </>
      ) : null}
      {galat ? (
        <p role="alert" className="text-sm font-bold text-bahaya-600">
          {galat}
        </p>
      ) : null}
      <div className="flex gap-3">
        <Tombol1 varian="garis" className="flex-1 px-4" onClick={onTutup}>
          Batal
        </Tombol1>
        <Tombol1 className="h-12 flex-1 px-4" disabled={!sah || sibuk} onClick={() => onKirim(alasan)}>
          {sibuk ? 'Menyimpan...' : labelAksi}
        </Tombol1>
      </div>
    </SheetBawah1>
  );
}

function TombolTitikTiga({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="flex h-11 w-11 shrink-0 flex-col items-center justify-center gap-1 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
      <span aria-hidden="true" className="h-[5px] w-[5px] rounded-full bg-tinta-500" />
      <span aria-hidden="true" className="h-[5px] w-[5px] rounded-full bg-tinta-500" />
      <span aria-hidden="true" className="h-[5px] w-[5px] rounded-full bg-tinta-500" />
    </button>
  );
}

type Filter = 'semua' | 'saya' | 'sematan';
type AksiPost = { tipe: 'menu' | 'sematkan' | 'lepas' | 'sembunyikan' | 'hapus'; post: PostFeed1 };

function KartuPostPengurus1({ post, onMenu }: { post: PostFeed1; onMenu: () => void }) {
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
        <TombolTitikTiga label={`Menu post ${post.author.name}`} onClick={onMenu} />
      </div>
      <BarisTipe1 tipe={post.postType} disematkan={post.isPinned} />
      <Link href={`/app/feed/${post.id}`} className="rounded-r1-16 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
        <p className="line-clamp-4 whitespace-pre-wrap break-words text-base leading-6 text-tinta-900">{post.content}</p>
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

/** Feed komunitas Pengurus (120354, 120892). */
export function FeedPengurus1() {
  const router = useRouter();
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: sesi } = useSession();
  const pengurus = useKomunitasPengurus();
  const [filter, setFilter] = React.useState<Filter>('semua');
  const [aksi, setAksi] = React.useState<AksiPost | null>(null);
  const [galat, setGalat] = React.useState<string | null>(null);
  const saya = sesi?.user?.id;

  const q = useQuery({
    queryKey: ['feed-posts', pengurus?.komunitasId],
    queryFn: () => api<PaginatedData<PostFeed1>>('/community-feed/posts', { query: { komunitasId: pengurus?.komunitasId, pageSize: 50 } }),
    enabled: !!pengurus
  });
  const hidden = useHidden(pengurus?.komunitasId);
  const jumlahHidden = (hidden.data?.posts.length ?? 0) + (hidden.data?.comments.length ?? 0);
  const segarkan = () => {
    void invalidateDomains(queryClient, 'feed');
    void queryClient.invalidateQueries({ queryKey: ['feed-posts'] });
    void queryClient.invalidateQueries({ queryKey: ['feed-hidden'] });
  };
  const tutup = () => setAksi(null);

  // Sematan (POST/DELETE posts/:id/pin): sematan baru otomatis melepas yang lama (BE mengembalikan unpinnedPostIds).
  const sematkan = useMutation({
    mutationFn: ({ id, pasang }: { id: string; pasang: boolean }) => api<{ unpinnedPostIds?: string[] }>(`/community-feed/posts/${id}/pin`, { method: pasang ? 'POST' : 'DELETE' }),
    onSuccess: (hasil, v) => {
      segarkan();
      toast.success(v.pasang ? ((hasil?.unpinnedPostIds?.length ?? 0) > 0 ? 'Post disematkan. Sematan lama dilepas.' : 'Post disematkan') : 'Sematan dilepas');
      tutup();
    },
    onError: (e) => (tutup(), setGalat(pesanModerasi(e, 'Sematan belum bisa diubah. Coba lagi.')))
  });
  // POST /community-feed/posts/:id/hide {reason 5..300}; 404 = post sudah tidak ada, 403 = bukan Pengurus komunitas ini.
  const sembunyikan = useMutation({
    mutationFn: ({ id, alasan }: { id: string; alasan: string }) => api(`/community-feed/posts/${id}/hide`, { method: 'POST', body: { reason: alasan } }),
    onSuccess: () => {
      segarkan();
      toast.success('Post disembunyikan dari Feed');
      tutup();
    },
    onError: (e) => (tutup(), setGalat(pesanModerasi(e, 'Post belum bisa disembunyikan. Coba lagi.')))
  });
  const hapus = useMutation({
    mutationFn: (id: string) => api(`/community-feed/posts/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      segarkan();
      toast.success('Postingan dihapus');
      tutup();
    },
    onError: (e) => (tutup(), setGalat(pesanModerasi(e, 'Postingan belum bisa dihapus. Coba lagi.')))
  });

  if (!pengurus) return <TanpaHak judul="Feed komunitas" onKembali={() => router.push('/app/lainnya')} />;
  const semua = q.data?.items ?? [];
  const milik = semua.filter((p) => p.author.id === saya);
  const tersemat = semua.filter((p) => p.isPinned);
  const daftar = filter === 'saya' ? milik : filter === 'sematan' ? tersemat : semua;
  const post = aksi?.post;
  const milikSendiri = !!post && post.author.id === saya;
  const adaSematanLain = tersemat.some((p) => p.id !== post?.id);

  return (
    <div className="pb-28">
      <AppBarDetail1 judul="Feed komunitas" onKembali={() => router.push('/app/lainnya')} />
      <div className="flex flex-col gap-3.5 px-4">
        <div className="flex items-center justify-between gap-3">
          {/* Frame 120354: "Tampilkan" (filter Disematkan) di kiri, dua segmen Semua dan Milik saya di bawahnya. */}
          <Chip1 aktif={filter === 'sematan'} onClick={() => setFilter(filter === 'sematan' ? 'semua' : 'sematan')} aria-label={`Tampilkan hanya post disematkan, ${tersemat.length} post`}>
            Tampilkan
          </Chip1>
          <Link
            href="/app/feed/moderasi"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-pasir-200 bg-kartu px-4 text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          >
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            Moderasi
            {jumlahHidden > 0 ? <span className="rounded-full bg-daun-100 px-2 text-sm text-hutan-900">{jumlahHidden}</span> : null}
          </Link>
        </div>
        <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Filter feed">
          <Chip1 aktif={filter === 'semua'} onClick={() => setFilter('semua')}>
            Semua {semua.length}
          </Chip1>
          <Chip1 aktif={filter === 'saya'} onClick={() => setFilter('saya')}>
            Milik saya {milik.length}
          </Chip1>
        </div>
        {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}
        {q.isLoading ? (
          <MemuatBaris1 jumlah={3} tinggi={200} label="Memuat feed" />
        ) : q.isError && !q.data ? (
          <KeadaanGagal1 judul="Feed belum bisa dimuat" keterangan="Periksa koneksi, lalu coba lagi." onCobaLagi={() => void q.refetch()} />
        ) : daftar.length === 0 ? (
          <KeadaanKosong1 judul={filter === 'semua' ? 'Belum ada post' : filter === 'saya' ? 'Belum ada post milik Anda' : 'Belum ada post disematkan'} keterangan={filter === 'semua' ? 'Tulis pengumuman pertama untuk anggota komunitas Anda.' : 'Pilih filter Semua untuk melihat seluruh post.'} />
        ) : (
          daftar.map((p) => <KartuPostPengurus1 key={p.id} post={p} onMenu={() => (setGalat(null), setAksi({ tipe: 'menu', post: p }))} />)
        )}
      </div>
      <AksiBawah1>
        <Tombol1 onClick={() => router.push('/app/feed/compose')}>
          <Plus className="h-5 w-5" aria-hidden="true" />
          Tulis pengumuman
        </Tombol1>
      </AksiBawah1>

      <SheetBawah1 buka={aksi?.tipe === 'menu'} onTutup={tutup} judul={milikSendiri ? 'Post Anda' : post ? `Post ${post.author.name}` : 'Post'}>
        {post ? (
          <div className="flex flex-col gap-2.5">
            {milikSendiri ? (
              <>
                <BarisAksi1 judul="Ubah post" sub="Ganti tulisan atau foto" onClick={() => router.push(`/app/feed/${post.id}/ubah`)} />
                {/* BE: hanya Pengumuman yang bisa disematkan; Kabar warga tidak ditawarkan (melepas sematan lama tetap boleh). */}
                {post.isPinned || post.postType !== 'KABAR_WARGA' ? (
                  <BarisAksi1 judul={post.isPinned ? 'Lepas sematan' : 'Sematkan di atas Feed'} sub={post.isPinned ? undefined : 'Tampil paling atas di Feed, maks 1 post'} onClick={() => setAksi({ tipe: post.isPinned ? 'lepas' : 'sematkan', post })} />
                ) : null}
                <BarisAksi1 bahaya judul="Hapus post" sub="Post tidak tampil lagi di Feed" onClick={() => setAksi({ tipe: 'hapus', post })} />
              </>
            ) : (
              <>
                <BarisAksi1 judul={`Moderasi komentar${post.commentCount > 0 ? ` (${post.commentCount})` : ''}`} sub="Sembunyikan komentar yang melanggar" onClick={() => router.push(`/app/feed/moderasi?post=${post.id}`)} />
                {post.isPinned || post.postType !== 'KABAR_WARGA' ? (
                  <BarisAksi1 judul={post.isPinned ? 'Lepas sematan' : 'Sematkan di atas Feed'} sub={post.isPinned ? undefined : 'Tampil paling atas di Feed, maks 1 post'} onClick={() => setAksi({ tipe: post.isPinned ? 'lepas' : 'sematkan', post })} />
                ) : null}
                <BarisAksi1 bahaya judul="Sembunyikan dari Feed" sub="Post tidak tampil untuk warga, alasan wajib" onClick={() => setAksi({ tipe: 'sembunyikan', post })} />
              </>
            )}
            <Tombol1 varian="teks" onClick={tutup}>
              Tutup
            </Tombol1>
          </div>
        ) : null}
      </SheetBawah1>

      <DialogKonfirmasi1
        buka={aksi?.tipe === 'sematkan'}
        onTutup={tutup}
        judul="Sematkan post ini?"
        isi={adaSematanLain ? 'Sematan tampil di bagian atas Feed warga. Hanya satu post yang bisa disematkan, jadi sematan yang sekarang akan diganti dengan post ini.' : 'Sematan tampil di bagian atas Feed warga.'}
        labelYa="Ya, sematkan"
        labelBatal="Batal"
        sejajar
        sibuk={sematkan.isPending}
        onYa={() => post && sematkan.mutate({ id: post.id, pasang: true })}
      />
      <DialogKonfirmasi1
        buka={aksi?.tipe === 'lepas'}
        onTutup={tutup}
        judul="Lepas sematan?"
        isi="Post kembali ke urutan waktu biasa di Feed warga."
        labelYa="Ya, lepas"
        labelBatal="Batal"
        sejajar
        sibuk={sematkan.isPending}
        onYa={() => post && sematkan.mutate({ id: post.id, pasang: false })}
      />
      <DialogKonfirmasi1
        buka={aksi?.tipe === 'hapus'}
        onTutup={tutup}
        judul="Hapus post ini?"
        isi="Post tidak tampil lagi di Feed."
        labelYa="Ya, hapus"
        labelBatal="Batal"
        sejajar
        aksiBahaya
        sibuk={hapus.isPending}
        onYa={() => post && hapus.mutate(post.id)}
      />
      <SheetAlasan1
        buka={aksi?.tipe === 'sembunyikan'}
        onTutup={tutup}
        judul="Sembunyikan post ini?"
        deskripsi="Pilih alasan. Penulis menerima pemberitahuan beserta alasannya. Post bisa ditampilkan lagi dari Moderasi."
        labelAksi="Sembunyikan"
        sibuk={sembunyikan.isPending}
        onKirim={(alasan) => post && sembunyikan.mutate({ id: post.id, alasan })}
      />
    </div>
  );
}

interface KomentarModerasi {
  id: string;
  parentId?: string | null;
  author?: { id: string; name: string };
  content?: string;
  isDeleted?: boolean;
  isHidden?: boolean;
  createdAt: string;
  replies?: KomentarModerasi[];
}
interface DetailPostModerasi {
  id: string;
  author: { id: string; name: string };
  comments: KomentarModerasi[];
}

function semuaKomentar(d: DetailPostModerasi): (KomentarModerasi & { post: DetailPostModerasi })[] {
  const hasil: (KomentarModerasi & { post: DetailPostModerasi })[] = [];
  const telusuri = (c: KomentarModerasi) => {
    hasil.push({ ...c, post: d });
    (c.replies ?? []).forEach(telusuri);
  };
  d.comments.forEach(telusuri);
  return hasil;
}

/** Moderasi Feed (122274 Terbaru, 126763 Disembunyikan). Tanpa tombol Hapus: hapus permanen hanya Admin. */
export function ModerasiFeed1() {
  const router = useRouter();
  const params = useSearchParams();
  const api = useApi();
  const queryClient = useQueryClient();
  const pengurus = useKomunitasPengurus();
  const untukPost = params.get('post');
  const [tab, setTab] = React.useState<'terbaru' | 'disembunyikan'>('terbaru');
  const [sembunyi, setSembunyi] = React.useState<{ id: string; nama: string } | null>(null);
  const [galat, setGalat] = React.useState<string | null>(null);

  const feed = useQuery({
    queryKey: ['feed-posts', pengurus?.komunitasId],
    queryFn: () => api<PaginatedData<PostFeed1>>('/community-feed/posts', { query: { komunitasId: pengurus?.komunitasId, pageSize: 50 } }),
    enabled: !!pengurus
  });
  // Komentar terbaru: detail post yang punya komentar (satu post bila dibuka dari menu post, selain itu 6 post terbaru). BUTUH BE: endpoint "komentar terbaru" agar tidak N permintaan.
  const sumber = (feed.data?.items ?? []).filter((p) => (untukPost ? p.id === untukPost : p.commentCount > 0)).slice(0, untukPost ? 1 : 6);
  const detail = useQueries({
    queries: sumber.map((p) => ({ queryKey: ['feed-post', p.id], queryFn: () => api<DetailPostModerasi>(`/community-feed/posts/${p.id}`), enabled: !!pengurus }))
  });
  const hidden = useHidden(pengurus?.komunitasId);
  const segarkan = () => {
    void queryClient.invalidateQueries({ queryKey: ['feed-hidden'] });
    void queryClient.invalidateQueries({ queryKey: ['feed-post'] });
    void invalidateDomains(queryClient, 'feed');
  };
  // POST /community-feed/comments/:id/hide {reason 5..300} dan /unhide; 404/403 ditampilkan sebagai pesan.
  const sembunyikan = useMutation({
    mutationFn: ({ id, alasan }: { id: string; alasan: string }) => api(`/community-feed/comments/${id}/hide`, { method: 'POST', body: { reason: alasan } }),
    onSuccess: () => {
      segarkan();
      toast.success('Komentar disembunyikan');
      setSembunyi(null);
    },
    onError: (e) => (setSembunyi(null), setGalat(pesanModerasi(e, 'Komentar belum bisa disembunyikan. Coba lagi.')))
  });
  const tampilkanKomentar = useMutation({
    mutationFn: (id: string) => api(`/community-feed/comments/${id}/unhide`, { method: 'POST' }),
    onSuccess: () => (segarkan(), toast.success('Komentar ditampilkan lagi')),
    onError: (e) => setGalat(pesanModerasi(e, 'Komentar belum bisa ditampilkan lagi. Coba lagi.'))
  });
  const tampilkanPost = useMutation({
    mutationFn: (id: string) => api(`/community-feed/posts/${id}/unhide`, { method: 'POST' }),
    onSuccess: () => (segarkan(), toast.success('Post ditampilkan lagi')),
    onError: (e) => setGalat(pesanModerasi(e, 'Post belum bisa ditampilkan lagi. Coba lagi.'))
  });

  const kembali = () => router.push('/app/feed');
  if (!pengurus) return <TanpaHak judul="Moderasi Feed" onKembali={kembali} />;
  const komentarBaru = detail
    .flatMap((d) => (d.data ? semuaKomentar(d.data) : []))
    .filter((c) => !c.isDeleted && c.author)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const muatKomentar = feed.isLoading || detail.some((d) => d.isLoading);
  const jumlahHidden = (hidden.data?.posts.length ?? 0) + (hidden.data?.comments.length ?? 0);

  return (
    <div className="pb-10">
      <AppBarDetail1 judul="Moderasi Feed" onKembali={kembali} />
      <div className="flex flex-col gap-3.5 px-4">
        <TabSub1 label="Bagian Moderasi" nilai={tab} pilihan={[{ id: 'terbaru', label: 'Terbaru' }, { id: 'disembunyikan', label: jumlahHidden > 0 ? `Disembunyikan ${jumlahHidden}` : 'Disembunyikan' }]} onUbah={setTab} />
        {tab === 'terbaru' ? <h2 className="text-[17px] font-bold text-tinta-900">Komentar terbaru</h2> : null}
        <p className="text-sm text-tinta-500">Komentar yang disembunyikan bisa ditampilkan lagi. Hapus permanen hanya dilakukan Admin.</p>
        {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}
        {tab === 'terbaru' ? (
          muatKomentar ? (
            <MemuatBaris1 jumlah={3} tinggi={140} label="Memuat komentar" />
          ) : feed.isError && !feed.data ? (
            <KeadaanGagal1 judul="Komentar belum bisa dimuat" keterangan="Periksa koneksi, lalu coba lagi." onCobaLagi={() => void feed.refetch()} />
          ) : komentarBaru.length === 0 ? (
            <KeadaanKosong1 judul="Belum ada komentar" keterangan="Komentar terbaru di Feed komunitas Anda tampil di sini." />
          ) : (
            komentarBaru.map((c) => (
              <article key={c.id} className="flex flex-col gap-2.5 rounded-r1-16 border border-pasir-200 bg-kartu p-3.5">
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-daun-100 text-sm font-bold text-hutan-700">
                    {initialsOf(c.author?.name ?? '?')}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-base font-bold text-tinta-900">{c.author?.name}</p>
                    <p className="text-sm text-tinta-500">
                      Pada post {c.post.author.name} · {waktuFeed1(c.createdAt)}
                    </p>
                  </div>
                </div>
                {c.isHidden ? (
                  <p className="flex items-center gap-2 rounded-r1-12 bg-krem-200 p-3 text-sm text-tinta-900">
                    <CircleAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
                    Komentar ini sudah disembunyikan.
                  </p>
                ) : (
                  <>
                    <p className="whitespace-pre-wrap break-words text-base text-tinta-900">{c.content}</p>
                    <Tombol1 varian="bahaya" onClick={() => (setGalat(null), setSembunyi({ id: c.id, nama: c.author?.name ?? 'penulis' }))}>
                      Sembunyikan
                    </Tombol1>
                  </>
                )}
              </article>
            ))
          )
        ) : hidden.isLoading ? (
          <MemuatBaris1 jumlah={2} tinggi={140} label="Memuat konten tersembunyi" />
        ) : hidden.isError ? (
          <KeadaanGagal1 judul="Daftar belum bisa dimuat" keterangan="Periksa koneksi, lalu coba lagi." onCobaLagi={() => void hidden.refetch()} />
        ) : jumlahHidden === 0 ? (
          <KeadaanKosong1 judul="Tidak ada yang disembunyikan" keterangan="Post dan komentar yang Anda sembunyikan tampil di sini." />
        ) : (
          <>
            {hidden.data?.posts.map((p) => (
              <article key={p.id} className="flex flex-col gap-2.5 rounded-r1-16 border border-pasir-200 bg-kartu p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-base font-bold text-tinta-900">{p.author.name}</p>
                  <Lencana1>Post</Lencana1>
                </div>
                <p className="whitespace-pre-wrap break-words text-base text-tinta-900">{p.excerpt}</p>
                <p className="rounded-r1-12 bg-krem-200 px-3 py-2 text-sm text-tinta-900">Disembunyikan · {p.reason ?? 'Tanpa alasan'}</p>
                {p.canUnhide ? (
                  <Tombol1 varian="garis" disabled={tampilkanPost.isPending} onClick={() => (setGalat(null), tampilkanPost.mutate(p.id))}>
                    Tampilkan lagi
                  </Tombol1>
                ) : (
                  <p className="text-sm text-tinta-500">Disembunyikan oleh Admin. Hanya Admin yang bisa menampilkannya lagi.</p>
                )}
              </article>
            ))}
            {hidden.data?.comments.map((c) => (
              <article key={c.id} className="flex flex-col gap-2.5 rounded-r1-16 border border-pasir-200 bg-kartu p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-base font-bold text-tinta-900">{c.author.name}</p>
                  <Lencana1>Komentar</Lencana1>
                </div>
                <p className="whitespace-pre-wrap break-words text-base text-tinta-900">{c.excerpt}</p>
                <p className="rounded-r1-12 bg-krem-200 px-3 py-2 text-sm text-tinta-900">Disembunyikan · {c.reason ?? 'Tanpa alasan'}</p>
                {c.canUnhide ? (
                  <Tombol1 varian="garis" disabled={tampilkanKomentar.isPending} onClick={() => (setGalat(null), tampilkanKomentar.mutate(c.id))}>
                    Tampilkan lagi
                  </Tombol1>
                ) : (
                  <p className="text-sm text-tinta-500">Disembunyikan oleh Admin. Hanya Admin yang bisa menampilkannya lagi.</p>
                )}
              </article>
            ))}
          </>
        )}
      </div>
      <SheetAlasan1
        buka={!!sembunyi}
        onTutup={() => setSembunyi(null)}
        judul="Sembunyikan komentar ini?"
        deskripsi="Pilih alasan. Penulis menerima pemberitahuan “Komentar Anda disembunyikan” beserta alasannya."
        labelAksi="Sembunyikan"
        sibuk={sembunyikan.isPending}
        onKirim={(alasan) => sembunyi && sembunyikan.mutate({ id: sembunyi.id, alasan })}
      />
    </div>
  );
}

interface DetailUbah {
  id: string;
  author: { id: string };
  content: string;
  mediaUrls: string[];
}

/** Tulis pengumuman (121179) dan Ubah post (121420, PATCH posts/:id). Pratinjau untuk warga (121378) memakai kartu yang sama dengan Feed warga. */
export function TulisPengumuman1({ postId }: { postId?: string }) {
  const router = useRouter();
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: sesi } = useSession();
  const pengurus = useKomunitasPengurus();
  const berkas = React.useRef<HTMLInputElement>(null);
  const [isi, setIsi] = React.useState<string | null>(null);
  const [foto, setFoto] = React.useState<{ url: string; pratinjau: string }[] | null>(null);
  const [mengunggah, setMengunggah] = React.useState(false);
  const [galatFoto, setGalatFoto] = React.useState<string | null>(null);
  const [galat, setGalat] = React.useState<string | null>(null);
  const [pratinjau, setPratinjau] = React.useState(false);
  const ubah = !!postId;

  const lama = useQuery({
    queryKey: ['feed-post', postId, 'ubah'],
    queryFn: () => api<DetailUbah>(`/community-feed/posts/${postId}`),
    enabled: ubah && !!pengurus,
    gcTime: 0
  });
  const vIsi = isi ?? lama.data?.content ?? '';
  const vFoto = foto ?? (lama.data?.mediaUrls ?? []).map((u) => ({ url: u, pratinjau: u }));
  const kembali = () => router.push('/app/feed');

  async function pilihFoto(files: FileList) {
    setMengunggah(true);
    setGalatFoto(null);
    try {
      const baru = await Promise.all(
        Array.from(files).map(async (file) => {
          pastikanFoto(file);
          const fd = new FormData();
          fd.append('file', file);
          fd.append('folder', 'feed');
          // BE: entityId wajib = id komunitas aktif pengguna atau id pengguna sendiri.
          const entityId = pengurus?.komunitasId ?? sesi?.user?.id;
          if (entityId) fd.append('entityId', entityId);
          const { url } = await api<{ url: string }>('/media/upload', { method: 'POST', body: fd });
          return { url, pratinjau: URL.createObjectURL(file) };
        })
      );
      setFoto([...vFoto, ...baru]);
    } catch (e) {
      setGalatFoto(pesanGalatUnggah(e, 'Foto belum terunggah. Coba lagi.'));
    } finally {
      setMengunggah(false);
      if (berkas.current) berkas.current.value = '';
    }
  }

  const kirim = useMutation({
    mutationFn: () =>
      ubah
        ? api(`/community-feed/posts/${postId}`, { method: 'PATCH', body: { content: vIsi.trim(), mediaUrls: vFoto.map((f) => f.url) } })
        : api('/community-feed/posts', { method: 'POST', body: { komunitasId: pengurus?.komunitasId, content: vIsi.trim(), mediaUrls: vFoto.length ? vFoto.map((f) => f.url) : undefined, postType: 'PENGUMUMAN' } }),
    onSuccess: () => {
      toast.success(ubah ? 'Post diperbarui' : 'Pengumuman terbit');
      void invalidateDomains(queryClient, 'feed');
      void queryClient.invalidateQueries({ queryKey: ['feed-posts'] });
      void queryClient.invalidateQueries({ queryKey: ['feed-post'] });
      kembali();
    },
    onError: (e) => setGalat(pesan(e, 'Post belum bisa dikirim. Coba lagi.'))
  });

  if (!pengurus) return <TanpaHak judul={ubah ? 'Ubah post' : 'Tulis pengumuman'} onKembali={() => router.push('/app/lainnya')} />;
  const pendek = vIsi.length > 0 && vIsi.trim().length < 3;
  const bisa = vIsi.trim().length >= 3 && !mengunggah && !kirim.isPending && (!ubah || !!lama.data);
  const nama = sesi?.user?.name ?? 'Pengurus';

  return (
    <div className="pb-32">
      <AppBarDetail1 judul={pratinjau ? 'Pratinjau untuk warga' : ubah ? 'Ubah post' : 'Tulis pengumuman'} onKembali={pratinjau ? () => setPratinjau(false) : kembali} />
      <div className="flex flex-col gap-3.5 px-4">
        {ubah && lama.isLoading ? <MemuatBaris1 jumlah={2} tinggi={120} label="Memuat post" /> : null}
        {ubah && lama.isError ? (
          lama.error instanceof ApiError && lama.error.status === 404 ? (
            <KeadaanKosong1 judul="Post tidak ditemukan" keterangan="Post ini sudah dihapus atau disembunyikan." />
          ) : (
            <KeadaanGagal1 judul="Post belum bisa dimuat" keterangan="Periksa koneksi, lalu coba lagi." onCobaLagi={() => void lama.refetch()} />
          )
        ) : null}
        {!ubah || lama.data ? (
          pratinjau ? (
            <article className="relative flex flex-col gap-3 overflow-hidden rounded-r1-20 bg-kartu px-4 pb-4 pt-[22px] shadow-r1-kartu">
              <PitaPost1 />
              <div className="flex items-center gap-3">
                <Avatar1 nama={nama} url={null} />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className="truncate text-base font-bold leading-5 text-tinta-900">{nama}</p>
                  <MetaPenulis1 peran="PENGURUS" waktu="Sekarang" />
                </div>
              </div>
              <BarisTipe1 tipe="PENGUMUMAN" />
              <p className="whitespace-pre-wrap break-words text-base leading-6 text-tinta-900">{vIsi}</p>
              {vFoto[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={vFoto[0].pratinjau} alt="" className="h-32 w-full rounded-r1-20 object-cover" />
              ) : null}
            </article>
          ) : (
            <>
              {galat ? (
                <Banner1 varian="galat" judul="Post belum bisa dikirim">
                  {galat}
                </Banner1>
              ) : null}
              <p className="text-base text-tinta-500">Untuk anggota {pengurus.komunitasName}</p>
              <label htmlFor="isi-pengumuman" className="sr-only">
                Isi pengumuman
              </label>
              <textarea
                id="isi-pengumuman"
                value={vIsi}
                onChange={(e) => setIsi(e.target.value)}
                maxLength={5000}
                aria-invalid={pendek || undefined}
                placeholder="Tulis pengumuman untuk anggota..."
                className={cn('h-[198px] w-full resize-none rounded-r1-20 bg-kartu p-[18px] text-base leading-6 text-tinta-900 shadow-r1-kartu placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', pendek ? 'border-[1.5px] border-bahaya-600' : 'border border-krem-200')}
              />
              <p className={cn('text-sm', pendek ? 'font-bold text-bahaya-600' : 'text-tinta-500')}>{pendek ? 'Tulis minimal 3 karakter.' : 'Tulisan tampil di Feed untuk semua anggota komunitas Anda. Isi minimal 3 karakter.'}</p>
              <p className="text-sm font-bold text-tinta-900">Foto (boleh lebih dari satu)</p>
              {galatFoto ? (
                <p role="alert" className="text-sm font-bold text-bahaya-600">
                  {galatFoto}
                </p>
              ) : null}
              <div className="grid grid-cols-3 gap-2">
                {vFoto.map((f, i) => (
                  <div key={f.url} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={f.pratinjau} alt="" className="aspect-square w-full rounded-r1-16 object-cover" />
                    <button type="button" aria-label="Hapus foto" onClick={() => setFoto(vFoto.filter((_, j) => j !== i))} className="absolute -right-2 -top-2 flex h-11 w-11 items-center justify-center rounded-full bg-kartu text-tinta-900 shadow-r1-kartu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                      <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
                <button type="button" disabled={mengunggah} onClick={() => berkas.current?.click()} className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-r1-16 border border-dashed border-garis-kolom bg-kartu text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                  <ImagePlus className="h-6 w-6" aria-hidden="true" />
                  {mengunggah ? 'Mengunggah...' : 'Tambah foto'}
                </button>
              </div>
              <input ref={berkas} type="file" accept={ACCEPT_FOTO} multiple hidden onChange={(e) => e.target.files && void pilihFoto(e.target.files)} />
            </>
          )
        ) : null}
      </div>
      {!ubah || lama.data ? (
        <AksiBawah1>
          <Tombol1 varian="garis" className="flex-1 px-4" disabled={vIsi.trim().length < 3} onClick={() => setPratinjau((p) => !p)}>
            {pratinjau ? 'Sunting' : 'Pratinjau'}
          </Tombol1>
          <Tombol1 className="h-12 flex-1 px-4" disabled={!bisa} onClick={() => (setGalat(null), kirim.mutate())}>
            {kirim.isPending ? 'Menerbitkan...' : ubah ? 'Simpan' : galat ? 'Kirim ulang' : 'Terbitkan'}
          </Tombol1>
        </AksiBawah1>
      ) : null}
    </div>
  );
}
