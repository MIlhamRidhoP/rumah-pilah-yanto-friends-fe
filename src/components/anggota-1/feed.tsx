'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, CircleAlert, Heart, ImagePlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { KeadaanKosong1, Tombol1 } from '@/components/pwa-1/elemen';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { pastikanFoto, pesanGalatUnggah, ACCEPT_FOTO } from '@/lib/foto';
import { invalidateDomains } from '@/lib/query-keys';
import { cn, initialsOf } from '@/lib/utils';
import { formatDate } from '@/lib/format';
import { Avatar1, BarisTipe1, MenuPost1, MetaPenulis1, PitaPost1, waktuFeed1, type PeranPenulis1 } from './komunitas';
import { AppBarDetail1, useLihatSaja1 } from './umum';

/*
 * Feed detail (21455, 147967, Memuat 22477, Gagal 22478) dan Feed compose (21456, Memuat 22479, Gagal 22480) Anggota 1.0.
 * Data: GET/POST /community-feed/posts, GET /community-feed/posts/:id, POST .../comments, POST .../like, POST /media/upload.
 * Disematkan tampil bila isPinned (hanya penanda). BE tahap 2: pil tipe (postType), chip peran (authorRole), komentar disembunyikan (isHidden/hiddenText), menu titik tiga hanya untuk penulis (hapus).
 * Selisih sengaja: tombol Suka dan Tambah foto dipertahankan walau tidak ada di frame (fitur lama, endpoint BE ada).
 */

const GALAT_KIRIM_UMUM = 'Post belum bisa dikirim. Coba lagi.';

/** Feed detail / Memuat (node 23186): kartu kerangka radius 20, padding 18, jarak 14; avatar 44, bar 14/radius 7, foto 100/radius 16. */
function KerangkaPost1() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3.5 rounded-r1-20 border border-krem-200 bg-kartu p-[18px] shadow-r1-kartu">
      <span className="sr-only">Memuat postingan</span>
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 shrink-0 rounded-full bg-krem-200 motion-safe:animate-pulse" />
        <div className="flex flex-col gap-2">
          <div className="h-3.5 w-[130px] rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
          <div className="h-3 w-20 rounded-[6px] bg-krem-200 motion-safe:animate-pulse" />
        </div>
      </div>
      <div className="h-3.5 w-full rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-3.5 w-[220px] max-w-full rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-[100px] w-full rounded-r1-16 bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-3.5 w-[120px] rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
    </div>
  );
}

/** Feed detail / Gagal (node 23141 dan 23167): kartu bahaya/50 radius 20, judul 18, isi 16, tombol Coba Lagi outline tinggi 56 (daun/600). */
function GagalPost1({ onCobaLagi }: { onCobaLagi: () => void }) {
  return (
    <div className="flex flex-col gap-3.5">
      <div role="alert" className="flex flex-col items-center gap-2.5 rounded-r1-20 border border-bahaya-300 bg-bahaya-50 p-6 text-center">
        <span aria-hidden="true" className="flex h-[72px] w-[72px] items-center justify-center rounded-full border-4 border-bahaya-300 bg-bahaya-100">
          <CircleAlert className="h-6 w-6 text-bahaya-600" />
        </span>
        <h2 className="text-lg font-bold leading-[22px] text-bahaya-600">Postingan belum bisa dimuat</h2>
        <p className="max-w-[280px] text-base leading-[19px] text-tinta-500">Periksa koneksi internet, lalu coba lagi.</p>
      </div>
      <Tombol1 varian="garis" className="h-14 border-[1.5px] border-daun-600 text-base text-daun-600" onClick={onCobaLagi}>
        Coba Lagi
      </Tombol1>
    </div>
  );
}

interface KomentarFeed {
  id: string;
  parentId: string | null;
  author?: { id: string; name: string };
  content?: string;
  isDeleted?: boolean;
  isHidden?: boolean;
  hiddenText?: string;
  createdAt: string;
  replies?: KomentarFeed[];
}

/** Komentar disembunyikan (komentar disembunyikan 145833): krem/200, garis 1, radius 14, padding 14, ikon 24 + teks 16, jarak 10. */
function KomentarTersembunyi1({ teks }: { teks: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-[14px] border border-garis-kolom bg-krem-200 p-3.5">
      <CircleAlert className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />
      <p className="text-base text-tinta-900">{teks}</p>
    </div>
  );
}

function ItemKomentar1({ c }: { c: KomentarFeed }) {
  if (c.isHidden) return <KomentarTersembunyi1 teks={c.hiddenText ?? 'Komentar ini disembunyikan oleh pengelola.'} />;
  if (c.isDeleted || !c.author) return null;
  return (
    <div className="flex items-start gap-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-daun-100 text-sm font-bold text-hutan-700" aria-hidden="true">
        {initialsOf(c.author.name)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-base font-bold leading-5 text-tinta-900">
          {c.author.name} · {waktuFeed1(c.createdAt)}
        </p>
        <p className="whitespace-pre-wrap break-words text-base leading-5 text-tinta-900">{c.content}</p>
      </div>
    </div>
  );
}

interface DetailPost {
  id: string;
  author: { id: string; name: string; avatarUrl?: string | null };
  content: string;
  mediaUrls: string[];
  likeCount: number;
  isLiked: boolean;
  isPinned?: boolean;
  editedAt?: string | null;
  createdAt: string;
  postType?: 'PENGUMUMAN' | 'KABAR_WARGA';
  authorRole?: PeranPenulis1 | null;
  comments: KomentarFeed[];
}

/** Tanggal di detail post (frame 145770: "18 Nov 2026"; 147967: "2 jam lalu"): relatif dalam sehari, selebihnya tanggal. */
/** Feed detail: tanggal post tetap (frame 145770/147967: "18 Nov 2026"); komentar memakai waktu relatif ("1 jam lalu"). */
const formatTanggalPost = formatDate;

export function FeedDetail1({ postId }: { postId: string }) {
  const router = useRouter();
  const api = useApi();
  const queryClient = useQueryClient();
  const { status } = useSession();
  const lihatSaja = useLihatSaja1();
  const { membership: keanggotaan, bacaSaja } = useActiveMembership();
  const [teks, setTeks] = React.useState('');

  const q = useQuery({
    queryKey: ['feed-post', postId],
    queryFn: () => api<DetailPost>(`/community-feed/posts/${postId}`),
    enabled: status === 'authenticated'
  });
  const komentar = useMutation({
    mutationFn: (content: string) => api(`/community-feed/posts/${postId}/comments`, { method: 'POST', body: { content } }),
    onSuccess: () => {
      setTeks('');
      void queryClient.invalidateQueries({ queryKey: ['feed-post', postId] });
      void invalidateDomains(queryClient, 'feed');
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Komentar belum terkirim. Coba lagi.')
  });
  const suka = useMutation({
    mutationFn: () => api(`/community-feed/posts/${postId}/like`, { method: 'POST' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['feed-post', postId] })
  });

  // Petugas membuka Feed dari menu Lainnya (lihat saja): kembali ke daftar Feed itu, bukan tab Komunitas Anggota.
  // Pengurus (Feed Pengurus 1.0) kembali ke daftar Feed Pengurus di /app/feed, sama seperti Petugas.
  const kembali = () => router.push(lihatSaja || keanggotaan?.role === 'PENGURUS' ? '/app/feed' : '/app/komunitas?tab=feed');
  const bungkus = (isi: React.ReactNode) => (
    <div>
      <AppBarDetail1 judul="Postingan" onKembali={kembali} />
      <div className="px-5 pb-8 pt-1">{isi}</div>
    </div>
  );
  if (q.isLoading) return bungkus(<KerangkaPost1 />);
  if (q.error instanceof ApiError && q.error.status === 404) {
    return bungkus(<KeadaanKosong1 judul="Postingan sudah dihapus" keterangan="Postingan ini tidak tersedia lagi." aksi={<Tombol1 onClick={kembali}>Lihat Feed</Tombol1>} />);
  }
  if (q.isError || !q.data) {
    return bungkus(<GagalPost1 onCobaLagi={() => void q.refetch()} />);
  }
  const post = q.data;
  const daftar = post.comments.filter((c) => c.isHidden || !c.isDeleted);
  return (
    <div>
      <AppBarDetail1 judul="Postingan" onKembali={kembali} />
      <div className="flex flex-col gap-3.5 px-5 pb-6 pt-1">
        <article className="relative flex flex-col gap-3 overflow-hidden rounded-r1-20 bg-kartu px-4 pb-4 pt-[22px] shadow-r1-kartu">
          <PitaPost1 />
          <div className="flex items-center gap-3">
            <Avatar1 nama={post.author.name} url={post.author.avatarUrl} />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="truncate text-base font-bold leading-5 text-tinta-900">{post.author.name}</p>
              <MetaPenulis1 peran={post.authorRole} waktu={formatTanggalPost(post.createdAt)} diedit={!!post.editedAt} />
            </div>
            <MenuPost1 post={post} setelahHapus={kembali} />
          </div>
          <BarisTipe1 tipe={post.postType} disematkan={post.isPinned} />
          <p className="whitespace-pre-wrap break-words text-base leading-6 text-tinta-900">{post.content}</p>
          {post.mediaUrls.map((u) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={u} src={u} alt="" className="w-full rounded-r1-20 object-cover" />
          ))}
          <button
            type="button"
            onClick={() => suka.mutate()}
            disabled={suka.isPending || bacaSaja}
            aria-pressed={post.isLiked}
            aria-label={`Suka (${post.likeCount})`}
            className={cn('inline-flex min-h-11 items-center gap-1.5 self-start rounded-full pr-3 text-base font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', post.isLiked ? 'text-bahaya-600' : 'text-tinta-500')}
          >
            <Heart className={cn('h-5 w-5', post.isLiked && 'fill-bahaya-600')} aria-hidden="true" />
            {post.likeCount}
          </button>
        </article>
        <section className="flex flex-col gap-3.5 rounded-r1-20 border border-krem-200 bg-kartu p-[19px]">
          {daftar.length === 0 ? (
            <p className="text-base text-tinta-500">Belum ada komentar. Jadilah yang pertama.</p>
          ) : (
            <ul className="flex flex-col gap-3.5">
              {daftar.map((c) => (
                <li key={c.id} className="flex flex-col gap-3.5">
                  <ItemKomentar1 c={c} />
                  {(c.replies ?? []).length > 0 ? (
                    <ul className="flex flex-col gap-3.5 pl-[46px]">
                      {(c.replies ?? []).map((r) => (
                        <li key={r.id}>
                          <ItemKomentar1 c={r} />
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {bacaSaja ? <p className="rounded-r1-20 bg-krem-200 px-4 py-3 text-center text-[13px] font-bold text-tinta-700">Komentar dan suka tidak tersedia: akun Anda dinonaktifkan Pengurus.</p> : null}
          <form
            hidden={bacaSaja}
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!bacaSaja && teks.trim()) komentar.mutate(teks.trim());
            }}
          >
            <label htmlFor="komentar-feed" className="sr-only">
              Tulis komentar
            </label>
            <input id="komentar-feed" value={teks} onChange={(e) => setTeks(e.target.value)} maxLength={1000} placeholder="Tulis komentar" className="h-14 min-w-0 flex-1 rounded-[28px] border border-krem-200 bg-krem-50 px-[17px] text-base text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700" />
            <button
              type="submit"
              aria-label="Kirim komentar"
              disabled={komentar.isPending || !teks.trim()}
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-hutan-700 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2 disabled:bg-nonaktif-bg disabled:text-tinta-500"
            >
              <ChevronRight className="h-6 w-6" aria-hidden="true" />
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

export function FeedCompose1() {
  const router = useRouter();
  const api = useApi();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const { data: session } = useSession();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [isi, setIsi] = React.useState('');
  const [foto, setFoto] = React.useState<{ url: string; preview: string }[]>([]);
  const [unggah, setUnggah] = React.useState(false);
  const [galat, setGalat] = React.useState<string | null>(null);

  async function pilihFoto(files: FileList) {
    setUnggah(true);
    try {
      const hasil = await Promise.all(
        Array.from(files).map(async (file) => {
          pastikanFoto(file);
          const fd = new FormData();
          fd.append('file', file);
          fd.append('folder', 'feed');
          // BE: entityId wajib = id komunitas aktif pengguna atau id pengguna sendiri.
          const entityId = membership?.komunitasId ?? session?.user?.id;
          if (entityId) fd.append('entityId', entityId);
          const { url } = await api<{ url: string }>('/media/upload', { method: 'POST', body: fd });
          return { url, preview: URL.createObjectURL(file) };
        })
      );
      setFoto((p) => [...p, ...hasil]);
    } catch (err) {
      toast.error(pesanGalatUnggah(err, 'Foto belum terunggah. Coba lagi.'));
    } finally {
      setUnggah(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  const kirim = useMutation({
    mutationFn: () =>
      api('/community-feed/posts', {
        method: 'POST',
        body: { komunitasId: membership?.komunitasId, content: isi.trim(), mediaUrls: foto.length ? foto.map((f) => f.url) : undefined }
      }),
    onSuccess: () => {
      toast.success('Post berhasil dibagikan');
      void invalidateDomains(queryClient, 'feed');
      router.push('/app/komunitas?tab=feed');
    },
    onError: (e) => setGalat(e instanceof ApiError ? e.message : GALAT_KIRIM_UMUM)
  });

  const bisa = isi.trim().length >= 3 && !unggah && !kirim.isPending;
  return (
    <div>
      <AppBarDetail1 judul="Buat Post" onKembali={() => router.push('/app/komunitas?tab=feed')} />
      <div className="flex flex-col gap-3.5 px-5 pb-6 pt-1">
        {membership?.komunitasName ? <p className="text-base text-tinta-500">{membership.komunitasName}</p> : null}
        {galat ? (
          <div role="alert" className="rounded-r1-20 bg-bahaya-100 p-3.5 text-base font-bold leading-[19px] text-bahaya-600">
            Post belum bisa dikirim. Coba lagi.
            {galat !== GALAT_KIRIM_UMUM ? <span className="mt-0.5 block text-sm font-normal">{galat}</span> : null}
          </div>
        ) : null}
        <label htmlFor="isi-post" className="sr-only">
          Isi post
        </label>
        <textarea
          id="isi-post"
          value={isi}
          onChange={(e) => setIsi(e.target.value)}
          maxLength={5000}
          placeholder="Tulis isi post..."
          aria-invalid={galat ? true : undefined}
          className={cn(
            'h-[198px] w-full resize-none rounded-r1-20 bg-kartu p-[18px] text-base leading-6 text-tinta-900 shadow-r1-kartu placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
            galat ? 'border-[1.5px] border-bahaya-600' : 'border border-krem-200'
          )}
        />
        {isi.length > 0 && isi.trim().length < 3 ? <p className="text-sm text-bahaya-600">Tulis minimal 3 karakter.</p> : null}
        {/* BE: isi post maksimal 5000 karakter. */}
        <p className="text-right text-xs text-tinta-500" aria-live="polite">{isi.length}/5000</p>
        {foto.length > 0 ? (
          <div className="grid grid-cols-3 gap-2">
            {foto.map((f, i) => (
              <div key={f.url} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.preview} alt="" className="aspect-square w-full rounded-r1-16 object-cover" />
                <button
                  type="button"
                  aria-label="Hapus foto"
                  onClick={() => setFoto((p) => p.filter((_, j) => j !== i))}
                  className="absolute -right-2 -top-2 flex h-11 w-11 items-center justify-center rounded-full bg-kartu text-tinta-900 shadow-r1-kartu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        ) : null}
        <input ref={fileRef} type="file" accept={ACCEPT_FOTO} multiple hidden onChange={(e) => e.target.files && void pilihFoto(e.target.files)} />
        <Tombol1 className="h-14 text-base" disabled={!bisa} onClick={() => (setGalat(null), kirim.mutate())}>
          {kirim.isPending ? 'Mengirim...' : galat ? 'Kirim Ulang' : 'Kirim'}
        </Tombol1>
        <Tombol1 varian="garis" disabled={unggah} onClick={() => fileRef.current?.click()}>
          <ImagePlus className="h-5 w-5" aria-hidden="true" />
          {unggah ? 'Mengunggah...' : 'Tambah foto'}
        </Tombol1>
      </div>
    </div>
  );
}
