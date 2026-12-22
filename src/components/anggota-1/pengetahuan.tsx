'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { BookOpen, ChevronDown, MessageCircle, Receipt, Rss, Search } from 'lucide-react';
import type { KnowledgeKind, PublicKnowledgeListItem } from '@green-community/types';
import { ApiError } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useKnowledgeArticle, useKnowledgeList } from '@/hooks/use-knowledge';
import { Highlight, queryWords } from '@/components/pengetahuan/highlight';
import { BlockRenderer } from '@/components/pengetahuan/block-renderer';
import { KNOWLEDGE_KINDS, KNOWLEDGE_KIND_LABEL } from '@/components/pengetahuan/labels';
import { IlustrasiDaun1, KeadaanGagal1, KeadaanKosong1, Tombol1 } from '@/components/pwa-1/elemen';
import { ChipKategori1 } from './pasar';

/*
 * Anggota 1.0 / Pengetahuan: Daftar 21458, Kosong 21459, Memuat 21953, Gagal 21954; Detail 21955, 145684, 145598, Memuat 22483, Gagal 22484;
 * FAQ 21960. "Diubah", lencana lingkup/kode di kartu, dan menu titik tiga tidak ada di API: BUTUH BE.
 * Baris meta "Oleh <penulis> · <tanggal>": kartu daftar 144583 (16/400 tinta/900), detail 145759 (16/400 tinta/500). FAQ 21960 tanpa baris penulis.
 */

/** Field tambahan respons anggota (BE): nama penulis (null bila tidak ada/dihapus) dan penanda konten pusat. Tanpa email atau id penulis. */
type DenganPenulis = { authorName?: string | null; isPusat?: boolean };

/** "Oleh Ratna Kusuma · 12 Nov 2026". Penulis kosong: konten pusat memakai "Admin Pusat" (frame 144656); selain itu hanya tanggal. */
function barisMeta(info: DenganPenulis, publishedAt: string | null): string | null {
  const nama = info.authorName ?? (info.isPusat ? 'Admin Pusat' : null);
  const tanggal = publishedAt ? formatDate(publishedAt) : null;
  if (nama && tanggal) return `Oleh ${nama} · ${tanggal}`;
  if (nama) return `Oleh ${nama}`;
  return tanggal;
}

const PAGE_STEP = 20;
const PAGE_MAX = 50;

const META_JENIS: Record<KnowledgeKind, { ikon: typeof BookOpen; lingkar: string; teks: string; latar: string; label: string }> = {
  PANDUAN: { ikon: BookOpen, lingkar: 'bg-daun-600', teks: 'text-hutan-700', latar: 'from-daun-100 to-limau-100', label: 'Panduan' },
  SOP: { ikon: Receipt, lingkar: 'bg-langit-700', teks: 'text-langit-700', latar: 'from-langit-100 to-krem-200', label: 'SOP' },
  ARTIKEL: { ikon: Rss, lingkar: 'bg-kuning-900', teks: 'text-kuning-900', latar: 'from-kuning-100 to-limau-100', label: 'Artikel' },
  FAQ: { ikon: MessageCircle, lingkar: 'lingkar-faq bg-tinta-500', teks: 'text-tinta-900', latar: 'from-krem-200 to-pasir-200', label: 'FAQ' }
};

/** Kepala kartu konten (node 144571): tinggi 84, gradasi jenis, lingkar 56 dan nama jenis. */
function KepalaJenis1({ jenis, besar }: { jenis: KnowledgeKind; besar?: boolean }) {
  const m = META_JENIS[jenis];
  const Ikon = m.ikon;
  return (
    <span className={cn('flex h-[84px] items-center gap-3 bg-gradient-to-b px-4', m.latar)}>
      <span aria-hidden="true" className={cn('flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-white', m.lingkar)}>
        <Ikon className="h-7 w-7" />
      </span>
      <span className={cn('font-bold', m.teks, besar ? 'text-lg' : 'text-base')}>{m.label}</span>
    </span>
  );
}

function KartuKonten1({ item, words, basePath }: { item: PublicKnowledgeListItem; words: string[]; basePath: string }) {
  const meta = barisMeta(item as PublicKnowledgeListItem & DenganPenulis, item.publishedAt);
  return (
    <Link href={`${basePath}/${item.slug}`} className="flex flex-col overflow-hidden rounded-r1-20 border border-pasir-200 bg-kartu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
      <KepalaJenis1 jenis={item.kind} />
      <span className="flex flex-col gap-1.5 px-4 pb-3.5 pt-3">
        <span className="text-lg font-bold leading-[22px] text-tinta-900">
          <Highlight text={item.title} words={words} />
        </span>
        {meta ? <span className="text-base text-tinta-900">{meta}</span> : null}
      </span>
    </Link>
  );
}

/** Kerangka kartu (Memuat 21953): kepala hijau muda dengan lingkar putih, dua bilah krem/200. */
function KartuMemuat1() {
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-r1-20 border border-pasir-200 bg-kartu">
      <div className="flex h-[84px] items-center bg-daun-100 px-4">
        <span className="h-14 w-14 rounded-full bg-kartu" />
      </div>
      <div className="flex flex-col gap-2.5 px-4 py-4">
        <span className="h-3.5 w-[240px] max-w-full rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
        <span className="h-3.5 w-full rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
      </div>
    </div>
  );
}

function KotakCari1({ nilai, onUbah }: { nilai: string; onUbah: (v: string) => void }) {
  return (
    <div className="flex h-12 items-center gap-2.5 rounded-r1-24 border-[1.5px] border-krem-200 bg-kartu px-4 focus-within:ring-2 focus-within:ring-hutan-700">
      <Search className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />
      <input
        type="search"
        aria-label="Cari pengetahuan"
        placeholder="Cari judul, isi, atau tag"
        value={nilai}
        maxLength={200}
        onChange={(e) => onUbah(e.target.value)}
        className="h-full min-w-0 flex-1 bg-transparent text-base text-tinta-900 outline-none placeholder:text-tinta-500"
      />
    </div>
  );
}

/** Pengetahuan / Daftar (frame 21458, Kosong 21459, Memuat 21953, Gagal 21954). Kata cari, jenis, dan kode disimpan di URL (?q=, ?jenis=, ?kode=). */
/** `aksiAtas`: tombol tambahan di bawah subjudul (Pengurus: Kelola Konten Komunitas). */
export function PengetahuanDaftarAnggota1({ initialKind, kode, aksiAtas }: { initialKind?: KnowledgeKind; kode?: string; aksiAtas?: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [input, setInput] = React.useState(() => searchParams.get('q') ?? '');
  const [q, setQ] = React.useState(() => (searchParams.get('q') ?? '').trim());
  const [kind, setKind] = React.useState<KnowledgeKind | undefined>(initialKind);
  const [pageSize, setPageSize] = React.useState(PAGE_STEP);
  const [activeKode, setActiveKode] = React.useState(kode);
  React.useEffect(() => setActiveKode(kode), [kode]);

  React.useEffect(() => {
    const t = setTimeout(() => {
      setQ(input.trim());
      setPageSize(PAGE_STEP);
    }, 300);
    return () => clearTimeout(t);
  }, [input]);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (q) params.set('q', q);
    else params.delete('q');
    if (kind) params.set('jenis', kind);
    else params.delete('jenis');
    if (activeKode) params.set('kode', activeKode);
    else params.delete('kode');
    const next = params.toString();
    if (next !== window.location.search.replace(/^\?/, '')) router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
  }, [q, kind, activeKode, pathname, router]);

  const { data, isLoading, isError, isFetching, refetch } = useKnowledgeList('app', { q, kind, kode: activeKode, pageSize });
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const words = queryWords(q);
  // A19: BE mengabaikan kata kurang dari 2 huruf, jadi hasil kosong di sini bukan "tidak ada hasil".
  const terlaluPendek = q.length > 0 && words.length === 0;

  return (
    <div className="flex flex-col gap-3.5 px-5 pb-8 pt-1">
      <p className="text-base text-tinta-500">Panduan, SOP, dan artikel</p>
      {aksiAtas}
      <KotakCari1 nilai={input} onUbah={setInput} />
      <div role="group" aria-label="Filter jenis" className="flex flex-wrap gap-2">
        {([undefined, ...KNOWLEDGE_KINDS] as (KnowledgeKind | undefined)[]).map((k) => (
          <ChipKategori1
            key={k ?? 'semua'}
            aktif={kind === k}
            className="px-4"
            onClick={() => {
              setKind(k);
              setPageSize(PAGE_STEP);
            }}
          >
            {k ? KNOWLEDGE_KIND_LABEL[k] : 'Semua'}
          </ChipKategori1>
        ))}
      </div>

      {activeKode ? (
        <div role="status" className="flex items-center justify-between gap-2 rounded-r1-20 bg-daun-100 px-4 py-2">
          <p className="text-base text-tinta-900">
            Hanya konten terkait <span className="font-bold">{activeKode}</span>
          </p>
          <button type="button" onClick={() => setActiveKode(undefined)} className="inline-flex min-h-11 items-center rounded-full px-3 text-base font-bold text-hutan-700">
            Hapus filter
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <div role="status" aria-busy="true" className="flex flex-col gap-3.5">
          <span className="sr-only">Memuat pengetahuan</span>
          <KartuMemuat1 />
          <KartuMemuat1 />
          <KartuMemuat1 />
        </div>
      ) : null}

      {isError ? <KeadaanGagal1 besar judul="Pengetahuan belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void refetch()} /> : null}

      {!isLoading && !isError && items.length === 0 ? (
        terlaluPendek ? (
          <p role="status" className="py-6 text-center text-base text-tinta-500">
            Ketik minimal 2 huruf untuk mencari.
          </p>
        ) : q || activeKode ? (
          <KeadaanKosong1
            besar
            ikon={<IlustrasiDaun1 />}
            judul="Tidak ada hasil"
            keterangan={q ? `Tidak ada hasil untuk "${q}". Coba kata lain, atau hapus pencarian.` : 'Belum ada konten untuk filter ini.'}
            aksi={
              <Tombol1
                varian="garis"
                onClick={() => {
                  setInput('');
                  setQ('');
                  setActiveKode(undefined);
                }}
              >
                Hapus pencarian
              </Tombol1>
            }
          />
        ) : (
          <KeadaanKosong1 besar ikon={<IlustrasiDaun1 />} judul="Bahan bacaan sedang disemai" keterangan="Panduan, SOP, dan artikel pilah sampah akan muncul di sini." />
        )
      ) : null}

      {!isError && items.length > 0 ? (
        <div className="flex flex-col gap-3.5" aria-busy={isFetching}>
          {q ? (
            <p role="status" className="text-base text-tinta-500">
              {total} hasil
            </p>
          ) : null}
          {items.map((item) => (
            <KartuKonten1 key={item.slug} item={item} words={words} basePath="/app/pengetahuan" />
          ))}
          {total > items.length && pageSize < PAGE_MAX ? (
            <Tombol1 varian="garis" onClick={() => setPageSize((n) => Math.min(PAGE_MAX, n + PAGE_STEP))}>
              Muat lebih banyak
            </Tombol1>
          ) : null}
          {total > items.length && pageSize >= PAGE_MAX ? (
            <p className="text-center text-sm text-tinta-500">
              Menampilkan {items.length} dari {total}. Persempit pencarian untuk hasil lain.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** FAQ / Normal (frame 21960): akordeon pertanyaan umum; yang terbuka bergaris daun/600 1,5. */
export function FaqAnggota1() {
  const { data, isLoading, isError, refetch } = useKnowledgeList('app', { kind: 'FAQ', pageSize: PAGE_MAX });
  const items = data?.items ?? [];
  // undefined = belum disentuh pengguna: item pertama terbuka bawaan (frame 21960).
  const [buka, setBuka] = React.useState<string | null | undefined>(undefined);
  const aktif = buka === undefined ? (items[0]?.slug ?? null) : buka;
  return (
    <div className="flex flex-col gap-3.5 px-5 pb-8 pt-1">
      <p className="text-base text-tinta-500">Pertanyaan umum</p>
      {isLoading ? (
        <div role="status" aria-busy="true" className="flex flex-col gap-3.5">
          <span className="sr-only">Memuat FAQ</span>
          <div className="h-[82px] rounded-r1-24 border border-pasir-200 bg-kartu" />
          <div className="h-[82px] rounded-r1-24 border border-pasir-200 bg-kartu" />
        </div>
      ) : null}
      {isError ? <KeadaanGagal1 besar judul="FAQ belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void refetch()} /> : null}
      {!isLoading && !isError && items.length === 0 ? <KeadaanKosong1 besar ikon={<IlustrasiDaun1 />} judul="Belum ada FAQ" keterangan="Pertanyaan umum akan muncul di sini." /> : null}
      {items.map((item) => {
        const terbuka = aktif === item.slug;
        return (
          <div key={item.slug} className={cn('flex flex-col gap-2.5 rounded-r1-24 bg-kartu p-[18px]', terbuka ? 'border-[1.5px] border-daun-600' : 'border border-pasir-200')}>
            <button
              type="button"
              aria-expanded={terbuka}
              onClick={() => setBuka(terbuka ? null : item.slug)}
              className="flex min-h-11 w-full items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
            >
              <span className="flex-1 text-lg font-bold leading-[22px] text-tinta-900">{item.title}</span>
              <ChevronDown className={cn('h-6 w-6 shrink-0 text-tinta-900 transition-transform', terbuka && 'rotate-180')} aria-hidden="true" />
            </button>
            {terbuka && item.content ? (
              <>
                <div className="h-px bg-krem-200" />
                <div className="[&_p]:text-tinta-500">
                  <BlockRenderer r1 content={item.content} />
                </div>
              </>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/** Pengetahuan detail (frame 21955, 145684, 145598; Memuat 22483, Gagal 22484). */
export function PengetahuanDetailAnggota1({ slug }: { slug: string }) {
  const { data: article, isLoading, isError, error, refetch } = useKnowledgeArticle('app', slug);
  const tidakDitemukan = isError && error instanceof ApiError && error.status === 404;
  const judul = article?.title;
  React.useEffect(() => {
    if (!judul) return;
    const sebelumnya = document.title;
    document.title = `${judul} · RumahPilah`;
    return () => {
      document.title = sebelumnya;
    };
  }, [judul]);

  const kelas = 'flex flex-col gap-4 px-5 pb-8 pt-1';

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className="flex flex-col gap-3 px-5 pb-8 pt-3">
        <span className="sr-only">Memuat artikel</span>
        <span className="h-5 w-20 rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
        <span className="h-7 w-[85%] rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
        <span className="h-7 w-[60%] rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
        <span className="h-3.5 w-full rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
        <span className="h-3.5 w-[95%] rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
        <span className="h-3.5 w-[70%] rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
      </div>
    );
  }
  if (tidakDitemukan) {
    return (
      <div className={kelas}>
        <KeadaanKosong1
          besar
          ikon={<IlustrasiDaun1 />}
          judul="Artikel tidak ditemukan"
          keterangan="Alamat artikel ini mungkin salah, atau artikelnya belum tersedia untuk Anda."
          aksi={
            <Link href="/app/pengetahuan" className="inline-flex h-14 w-full items-center justify-center rounded-full bg-daun-600 px-7 text-lg font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2">
              Kembali ke Pengetahuan
            </Link>
          }
        />
      </div>
    );
  }
  if (isError || !article) {
    return (
      <div className={kelas}>
        <KeadaanGagal1 besar judul="Pengetahuan belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void refetch()} />
      </div>
    );
  }
  const meta = barisMeta(article as typeof article & DenganPenulis, article.publishedAt);
  return (
    <article className={kelas}>
      <div className="overflow-hidden rounded-r1-20 border border-pasir-200">
        <KepalaJenis1 jenis={article.kind} besar />
      </div>
      <div className="flex flex-col gap-3.5 px-1 pt-2">
        <h1 className="text-[28px] font-bold leading-[34px] text-tinta-900">{article.title}</h1>
        {meta ? <p className="text-base text-tinta-500">{meta}</p> : null}
        <div className="h-px bg-krem-200" />
        {article.summary ? <p className="text-lg text-tinta-500">{article.summary}</p> : null}
        <BlockRenderer r1 content={article.content} />
        {article.wasteTypes.length > 0 ? (
          <section aria-label="Jenis sampah terkait" className="flex flex-col gap-2">
            <h2 className="text-base font-bold text-tinta-500">Jenis sampah terkait</h2>
            <div className="flex flex-wrap gap-2">
              {article.wasteTypes.map((w) => (
                <Link
                  key={w.code}
                  href={`/app/pengetahuan?kode=${encodeURIComponent(w.code)}`}
                  className="inline-flex h-12 items-center rounded-full border-[1.5px] border-krem-200 bg-kartu px-4 text-base font-bold text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                >
                  {w.name}
                </Link>
              ))}
            </div>
          </section>
        ) : null}
        {article.tags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {article.tags.map((tag) => (
              <span key={tag} className="rounded-full bg-krem-200 px-3 py-1 text-sm font-bold text-tinta-700">
                {tag}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}

