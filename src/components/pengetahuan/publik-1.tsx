'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ChevronDown, CloudOff, Search, SearchX } from 'lucide-react';
import type { KnowledgeKind, PublicKnowledgeListItem } from '@green-community/types';
import { ApiError } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useKnowledgeArticle, useKnowledgeList } from '@/hooks/use-knowledge';
import { Chip1, Lencana1 } from '@/components/pwa-1';
import { TombolOutlineAksi1 } from '@/components/auth-1/auth-1';
import { BlockRenderer } from './block-renderer';
import { Highlight, queryWords } from './highlight';
import { KNOWLEDGE_KINDS, KNOWLEDGE_KIND_LABEL } from './labels';

/*
 * Auth 1.0 / Pengetahuan publik (section 70226): Daftar 73630, FAQ 76185, Detail artikel 73830, Detail memuat 73913, Detail gagal 73957,
 * Tidak ditemukan 73995, Memuat 73682, Kosong 73743, Gagal 73790. Hanya tampilan publik (tanpa login); halaman di dalam /app tidak berubah.
 * Bagian "Artikel terkait" pada frame FAQ belum ada (BUTUH KEPUTUSAN: sumber data artikel terkait).
 */

const PAGE_STEP = 20;
const PAGE_MAX = 50;

function ringkas(item: PublicKnowledgeListItem): string {
  return item.summary || item.excerpt;
}

function Kerangka1() {
  return (
    <div aria-hidden="true" className="flex items-center gap-3 rounded-r1-20 border border-krem-200 bg-kartu p-4">
      <span className="h-14 w-14 shrink-0 animate-pulse rounded-r1-12 bg-pasir-200 motion-reduce:animate-none" />
      <span className="flex flex-1 flex-col gap-2">
        <span className="h-4 w-3/4 animate-pulse rounded bg-pasir-200 motion-reduce:animate-none" />
        <span className="h-4 w-1/2 animate-pulse rounded bg-pasir-200 motion-reduce:animate-none" />
      </span>
    </div>
  );
}

function KeadaanKosong1({ ikon, judul, isi, aksi }: { ikon: React.ReactNode; judul: string; isi: string; aksi?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-center pt-4" aria-hidden="true">
        <span className="flex h-[130px] w-[130px] items-center justify-center rounded-full bg-krem-200 text-tanah-700">{ikon}</span>
      </div>
      <h2 className="text-center text-[22px] font-bold leading-tight text-tinta-900">{judul}</h2>
      <p className="text-center text-base text-tinta-500">{isi}</p>
      {aksi}
    </div>
  );
}

function KartuAjakan1({ eyebrow, judul, isi, children }: { eyebrow?: string; judul: string; isi: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 rounded-r1-24 bg-hutan-900 p-5">
      {eyebrow ? <p className="text-sm font-bold text-kuning-300">{eyebrow}</p> : null}
      <h2 className="text-[22px] font-bold leading-tight text-white">{judul}</h2>
      <p className="text-[15px] text-hutan-100">{isi}</p>
      {children}
    </div>
  );
}

export function TombolLimau1({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-11 items-center justify-center self-start rounded-full bg-limau-400 px-7 text-[15px] font-bold text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-hutan-900"
    >
      {children}
    </Link>
  );
}

function KartuArtikel1({ item, words, lebar, basePath }: { item: PublicKnowledgeListItem; words: string[]; lebar?: boolean; basePath: string }) {
  return (
    <Link
      href={`${basePath}/${item.slug}`}
      className={cn(
        'flex flex-col items-start gap-2 rounded-r1-20 border border-krem-200 bg-kartu p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
        lebar && 'col-span-2'
      )}
    >
      <Lencana1 varian="terverifikasi">{KNOWLEDGE_KIND_LABEL[item.kind]}</Lencana1>
      <h3 className="text-base font-bold text-tinta-900">
        <Highlight text={item.title} words={words} />
      </h3>
      <p className="line-clamp-3 text-sm text-tinta-500">
        <Highlight text={ringkas(item)} words={words} />
      </p>
      {item.publishedAt ? <p className="mt-auto text-sm text-tinta-500">{formatDate(item.publishedAt)}</p> : null}
    </Link>
  );
}

function AkordeonFaq1({ items, words }: { items: PublicKnowledgeListItem[]; words: string[] }) {
  const [buka, setBuka] = React.useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2.5">
      {items.map((item) => {
        const terbuka = buka === item.slug;
        return (
          <div key={item.slug} className="rounded-r1-20 border border-krem-200 bg-kartu px-4">
            <button
              type="button"
              aria-expanded={terbuka}
              onClick={() => setBuka(terbuka ? null : item.slug)}
              className="flex min-h-14 w-full items-center gap-3 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
            >
              <span className="flex-1 text-base font-bold text-tinta-900">
                <Highlight text={item.title} words={words} />
              </span>
              <ChevronDown className={cn('h-5 w-5 shrink-0 text-tinta-500 transition-transform', terbuka && 'rotate-180')} aria-hidden="true" />
            </button>
            {terbuka && item.content ? (
              <div className="pb-4">
                <BlockRenderer content={item.content} r1 />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/** Halaman daftar Pengetahuan publik. Kata cari, jenis, dan kode katalog disimpan di URL (?q=, ?jenis=, ?kode=). */
export function PengetahuanPublikDaftar1({ initialKind, kode, dalamApp }: { initialKind?: KnowledgeKind; kode?: string; dalamApp?: boolean }) {
  // dalamApp: dipakai Anggota 1.0 di /app/pengetahuan (data lewat sesi login; AppBar disediakan halaman).
  const mode = dalamApp ? 'app' : 'public';
  const basePath = dalamApp ? '/app/pengetahuan' : '/pengetahuan';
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

  const isFaq = kind === 'FAQ';
  const { data, isLoading, isError, isFetching, refetch } = useKnowledgeList(mode, { q, kind, kode: activeKode, pageSize: isFaq ? PAGE_MAX : pageSize });
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const words = queryWords(q);
  // A19: BE mengabaikan kata kurang dari 2 huruf, jadi hasil kosong di sini bukan "tidak ada hasil".
  const terlaluPendek = q.length > 0 && words.length === 0;

  function hapusPencarian() {
    setInput('');
    setQ('');
    setActiveKode(undefined);
  }

  return (
    <div className={cn('flex flex-col gap-4 px-4 pb-8', dalamApp ? 'pt-2' : 'pt-6')}>
      {dalamApp ? null : (
        <div className="flex flex-col gap-2">
          <h1 className="text-[30px] font-bold leading-tight text-tinta-900">Pengetahuan</h1>
          <p className="text-base text-tinta-500">Panduan memilah sampah, SOP, dan pertanyaan umum yang terbuka untuk semua orang.</p>
        </div>
      )}
      <div className="flex h-14 items-center gap-3 rounded-[18px] border border-garis-kolom bg-kartu px-4 focus-within:ring-2 focus-within:ring-hutan-700 focus-within:ring-offset-2">
        <Search className="h-5 w-5 shrink-0 text-tinta-500" aria-hidden="true" />
        <input
          type="search"
          aria-label="Cari pengetahuan"
          placeholder="Cari judul, isi, atau tag"
          value={input}
          maxLength={200}
          onChange={(e) => setInput(e.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-base text-tinta-900 outline-none placeholder:text-tinta-500"
        />
      </div>
      <div role="group" aria-label="Filter jenis" className="flex flex-wrap gap-2">
        {([undefined, ...KNOWLEDGE_KINDS] as (KnowledgeKind | undefined)[]).map((k) => (
          <Chip1
            key={k ?? 'semua'}
            aktif={kind === k}
            onClick={() => {
              setKind(k);
              setPageSize(PAGE_STEP);
            }}
          >
            {k ? KNOWLEDGE_KIND_LABEL[k] : 'Semua'}
          </Chip1>
        ))}
      </div>

      {activeKode ? (
        <div role="status" className="flex items-center justify-between gap-2 rounded-r1-20 bg-daun-100 px-4 py-2">
          <p className="text-sm text-tinta-900">
            Hanya konten terkait <span className="font-bold">{activeKode}</span>
          </p>
          <button type="button" onClick={() => setActiveKode(undefined)} className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-hutan-700">
            Hapus filter
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <div role="status" className="flex flex-col gap-3">
          <p className="text-base text-tinta-500">Memuat pengetahuan...</p>
          <Kerangka1 />
          <Kerangka1 />
        </div>
      ) : null}

      {isError ? (
        <KeadaanKosong1
          ikon={<CloudOff className="h-14 w-14" strokeWidth={1.5} />}
          judul="Pengetahuan belum bisa dimuat"
          isi="Periksa sambungan internet Anda, lalu coba lagi."
          aksi={<TombolOutlineAksi1 onClick={() => void refetch()}>Coba lagi</TombolOutlineAksi1>}
        />
      ) : null}

      {!isLoading && !isError && items.length === 0 ? (
        terlaluPendek ? (
          <p role="status" className="py-6 text-center text-base text-tinta-500">
            Ketik minimal 2 huruf untuk mencari.
          </p>
        ) : (
          <KeadaanKosong1
            ikon={<SearchX className="h-14 w-14" strokeWidth={1.5} />}
            judul={q || activeKode ? 'Tidak ada hasil' : 'Belum ada konten'}
            isi={q ? `Tidak ada hasil untuk "${q}". Coba kata lain, atau hapus pencarian.` : activeKode ? 'Belum ada konten untuk filter ini.' : isFaq ? 'Belum ada FAQ.' : 'Konten akan muncul di sini setelah ditayangkan.'}
            aksi={q || activeKode ? <TombolOutlineAksi1 onClick={hapusPencarian}>Hapus pencarian</TombolOutlineAksi1> : undefined}
          />
        )
      ) : null}

      {!isError && items.length > 0 && isFaq ? (
        <>
          <h2 className="text-lg font-bold text-tinta-900">Pertanyaan umum</h2>
          <AkordeonFaq1 items={items} words={words} />
          {dalamApp ? null : <KartuAjakan1 eyebrow="BANTUAN" judul="Belum menemukan jawabannya?" isi="Tanyakan ke admin komunitas Anda setelah Anda masuk." />}
        </>
      ) : null}

      {!isError && items.length > 0 && !isFaq ? (
        <div className="flex flex-col gap-4" aria-busy={isFetching}>
          {q ? (
            <p role="status" className="text-sm text-tinta-500">
              {total} hasil
            </p>
          ) : null}
          <Link
            href={`${basePath}/${items[0].slug}`}
            className="flex flex-col gap-2.5 rounded-r1-24 bg-hutan-900 p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
          >
            <p className="text-sm font-bold uppercase text-kuning-300">
              {KNOWLEDGE_KIND_LABEL[items[0].kind]}
              {items[0].publishedAt ? ` · ${formatDate(items[0].publishedAt)}` : ''}
            </p>
            <h2 className="text-[22px] font-bold leading-tight text-white">
              <Highlight text={items[0].title} words={words} />
            </h2>
            <p className="line-clamp-3 text-[15px] text-hutan-100">
              <Highlight text={ringkas(items[0])} words={words} />
            </p>
          </Link>
          {items.length > 1 ? (
            <div className="grid grid-cols-2 gap-3">
              {items.slice(1).map((item, i, sisa) => (
                <KartuArtikel1 key={item.slug} basePath={basePath} item={item} words={words} lebar={sisa.length % 2 === 1 && i === sisa.length - 1} />
              ))}
            </div>
          ) : null}
          {total > items.length && pageSize < PAGE_MAX ? <TombolOutlineAksi1 onClick={() => setPageSize((n) => Math.min(PAGE_MAX, n + PAGE_STEP))}>Muat lebih banyak</TombolOutlineAksi1> : null}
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

function TautanKembali1({ href = '/pengetahuan' }: { href?: string }) {
  return (
    <Link
      href={href}
      className="flex min-h-11 items-center rounded-lg px-2 text-base font-semibold text-hutan-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      Semua pengetahuan
    </Link>
  );
}

/** Detail satu artikel publik: memuat, tidak ditemukan (404), gagal, dan isi. */
export function PengetahuanPublikDetail1({ slug, dalamApp }: { slug: string; dalamApp?: boolean }) {
  const basePath = dalamApp ? '/app/pengetahuan' : '/pengetahuan';
  const { data: article, isLoading, isError, error, refetch } = useKnowledgeArticle(dalamApp ? 'app' : 'public', slug);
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

  const kelasHalaman = 'flex flex-col gap-4 px-4 pb-8 pt-3';

  if (isLoading) {
    return (
      <div className={kelasHalaman}>
        {dalamApp ? null : <TautanKembali1 />}
        <div role="status" className="flex flex-col gap-3">
          <p className="text-base text-tinta-500">Memuat artikel...</p>
          <Kerangka1 />
          <Kerangka1 />
        </div>
      </div>
    );
  }

  if (tidakDitemukan) {
    return (
      <div className={kelasHalaman}>
        {dalamApp ? null : <TautanKembali1 />}
        <KeadaanKosong1
          ikon={<span className="text-[64px] font-bold leading-none">?</span>}
          judul="Artikel tidak ditemukan"
          isi="Alamat artikel ini mungkin salah, atau artikelnya belum tersedia untuk Anda."
          aksi={
            <Link href={basePath} className="inline-flex h-14 w-full items-center justify-center rounded-full bg-daun-600 px-7 text-[15px] font-bold text-white hover:bg-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2">
              Kembali ke Pengetahuan
            </Link>
          }
        />
      </div>
    );
  }

  if (isError || !article) {
    return (
      <div className={kelasHalaman}>
        {dalamApp ? null : <TautanKembali1 />}
        <KeadaanKosong1
          ikon={<CloudOff className="h-14 w-14" strokeWidth={1.5} />}
          judul="Artikel belum bisa dimuat"
          isi="Periksa sambungan internet Anda, lalu coba lagi."
          aksi={<TombolOutlineAksi1 onClick={() => void refetch()}>Coba lagi</TombolOutlineAksi1>}
        />
      </div>
    );
  }

  return (
    <article className={kelasHalaman}>
      {dalamApp ? null : <TautanKembali1 />}
      <div className="flex items-center gap-2.5">
        <Lencana1 varian="terverifikasi">{KNOWLEDGE_KIND_LABEL[article.kind]}</Lencana1>
        {article.publishedAt ? <span className="text-sm text-tinta-500">{formatDate(article.publishedAt)}</span> : null}
      </div>
      <h1 className="text-[30px] font-bold leading-tight text-tinta-900">{article.title}</h1>
      {article.summary ? <p className="text-lg text-tinta-500">{article.summary}</p> : null}
      <BlockRenderer content={article.content} r1 />
      {article.wasteTypes.length > 0 ? (
        <section aria-label="Jenis sampah terkait" className="flex flex-col gap-2">
          <h2 className="text-sm font-bold text-tinta-500">Jenis sampah terkait</h2>
          <div className="flex flex-wrap gap-2">
            {article.wasteTypes.map((w) => (
              <Link
                key={w.code}
                href={`${basePath}?kode=${encodeURIComponent(w.code)}`}
                className="inline-flex h-11 items-center rounded-full border border-krem-200 bg-kartu px-[18px] text-sm font-bold text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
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
            <span key={tag} className="rounded-full bg-krem-200 px-3 py-1 text-sm font-semibold text-tinta-700">
              {tag}
            </span>
          ))}
        </div>
      ) : null}
      {dalamApp ? null : (
        <KartuAjakan1 judul="Masuk untuk fitur lengkap" isi="Catat setoran, lihat saldo, dan baca konten khusus anggota komunitas Anda.">
          <TombolLimau1 href="/login">Masuk</TombolLimau1>
        </KartuAjakan1>
      )}
    </article>
  );
}
