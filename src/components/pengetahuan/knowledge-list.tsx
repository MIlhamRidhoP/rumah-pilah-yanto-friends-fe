'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { formatDate } from '@/lib/format';
import { useKnowledgeList, type KnowledgeMode } from '@/hooks/use-knowledge';
import { FaqList } from './faq-list';
import { Highlight, queryWords } from './highlight';
import { KNOWLEDGE_KINDS, KNOWLEDGE_KIND_LABEL } from './labels';
import type { KnowledgeKind, PublicKnowledgeListItem } from '@green-community/types';

const PAGE_STEP = 20;
const PAGE_MAX = 50;

/** Ringkasan bila ada; bila tidak, potongan paragraf pertama dari server (`excerpt`). */
function excerpt(item: PublicKnowledgeListItem): string {
  return item.summary || item.excerpt;
}

/** Daftar Pengetahuan: pencarian (dengan sorotan kata), filter jenis, FAQ sebagai akordeon. Dipakai halaman app dan halaman publik. */
export function KnowledgeList({
  mode,
  basePath,
  initialKind,
  kode,
  faqExtra
}: {
  mode: KnowledgeMode;
  basePath: string;
  initialKind?: KnowledgeKind;
  /** Hanya konten yang terkait kode katalog ini (tautan Cara memilah). */
  kode?: string;
  /** Isi tambahan di bawah daftar FAQ (mis. penjelasan badge, hanya di dalam aplikasi). */
  faqExtra?: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // A29: kata cari dan jenis disimpan di URL (?q=, ?jenis=) supaya bisa dibagikan dan pulih saat kembali dari detail.
  const [input, setInput] = useState(() => searchParams.get('q') ?? '');
  const [q, setQ] = useState(() => (searchParams.get('q') ?? '').trim());
  const [kind, setKind] = useState<KnowledgeKind | undefined>(initialKind);
  const [pageSize, setPageSize] = useState(PAGE_STEP);
  // RGA04: filter kode juga disimpan di state, supaya penulisan URL tidak membaca `?kode=` lama sebelum penghapusannya selesai.
  const [activeKode, setActiveKode] = useState(kode);
  useEffect(() => setActiveKode(kode), [kode]);

  // Tunda kueri 300 ms agar tidak memanggil API di setiap ketukan; kembali ke halaman pertama saat kueri berubah.
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(input.trim());
      setPageSize(PAGE_STEP);
    }, 300);
    return () => clearTimeout(t);
  }, [input]);

  useEffect(() => {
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

  /** UA13: filter kode katalog (dari "Cara memilah") terlihat dan bisa dihapus. */
  function clearKode() {
    setActiveKode(undefined);
  }

  const isFaq = kind === 'FAQ';
  const { data, isLoading, isError, isFetching, refetch } = useKnowledgeList(mode, { q, kind, kode: activeKode, pageSize: isFaq ? PAGE_MAX : pageSize });
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const words = queryWords(q);
  // A19: BE mengabaikan kata kurang dari 2 huruf (aturan PR3-FIX), jadi hasil kosong di sini bukan "tidak ada hasil".
  const tooShort = q.length > 0 && words.length === 0;
  const kodeName = activeKode ? items.flatMap((i) => i.wasteTypes).find((w) => w.code === activeKode)?.name : undefined;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden="true" />
        <Input
          type="search"
          aria-label="Cari pengetahuan"
          placeholder="Cari judul, isi, atau tag"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="pl-10"
          maxLength={200}
        />
      </div>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter jenis">
        {([undefined, ...KNOWLEDGE_KINDS] as (KnowledgeKind | undefined)[]).map((k) => (
          <button
            key={k ?? 'semua'}
            type="button"
            aria-pressed={kind === k}
            onClick={() => {
              setKind(k);
              setPageSize(PAGE_STEP);
            }}
            className={cn('inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-xs font-semibold', kind === k ? 'bg-primary text-white' : 'bg-surface text-ink-2')}
          >
            {k ? KNOWLEDGE_KIND_LABEL[k] : 'Semua'}
          </button>
        ))}
      </div>

      {activeKode ? (
        <div role="status" className="flex items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary-50 px-3 py-2">
          <p className="text-xs text-ink-2">
            Hanya konten terkait <span className="font-semibold text-ink">{kodeName ? `${kodeName} (${activeKode})` : activeKode}</span>
          </p>
          <button
            type="button"
            onClick={clearKode}
            className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-card px-3 text-xs font-semibold text-primary"
          >
            <X className="h-3 w-3" aria-hidden="true" /> Hapus filter
          </button>
        </div>
      ) : null}

      {isLoading ? <p className="py-6 text-center text-sm text-ink-2">Memuat...</p> : null}
      {isError ? (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <p className="text-sm text-ink-2">Pengetahuan belum bisa dimuat.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Coba Lagi
          </Button>
        </div>
      ) : null}
      {!isLoading && !isError && items.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink-2">{tooShort ? 'Ketik minimal 2 huruf untuk mencari.' : q ? `Tidak ada hasil untuk "${q}".` : isFaq ? 'Belum ada FAQ.' : 'Belum ada konten.'}</p>
      ) : null}

      {!isError && items.length > 0 && isFaq ? <FaqList items={items} words={words} showMemberBadge={mode === 'app'} /> : null}
      {isFaq && !isLoading ? faqExtra : null}

      {!isError && items.length > 0 && !isFaq ? (
        <div className="flex flex-col gap-2.5" aria-busy={isFetching}>
          {q ? (
            <p role="status" className="text-xs text-ink-2">
              {total} hasil
            </p>
          ) : null}
          {items.map((item) => (
            <Link
              key={item.slug}
              href={`${basePath}/${item.slug}`}
              className="flex flex-col gap-1.5 rounded-xl border border-border bg-card p-3.5 shadow-sm active:bg-surface"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-600">
                  {KNOWLEDGE_KIND_LABEL[item.kind]}
                </span>
                {mode === 'app' && (item as { visibility?: string }).visibility === 'KHUSUS_ANGGOTA' ? (
                  <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-bold tracking-wide text-gold-deep">
                    Khusus anggota
                  </span>
                ) : null}
                {item.publishedAt ? <span className="text-[11px] text-ink-2">{formatDate(item.publishedAt)}</span> : null}
              </div>
              <h3 className="font-display text-sm font-bold text-ink">
                <Highlight text={item.title} words={words} />
              </h3>
              <p className="line-clamp-2 text-xs leading-relaxed text-ink-2">
                <Highlight text={excerpt(item)} words={words} />
              </p>
              {item.tags.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {item.tags.slice(0, 3).map((tag) => (
                    <span key={tag} className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink-2">
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}
            </Link>
          ))}
          {total > items.length && pageSize < PAGE_MAX ? (
            <Button variant="outline" className="w-full" onClick={() => setPageSize((n) => Math.min(PAGE_MAX, n + PAGE_STEP))}>
              Muat lebih banyak
            </Button>
          ) : null}
          {total > items.length && pageSize >= PAGE_MAX ? (
            <p className="text-center text-[11px] text-ink-2">
              Menampilkan {items.length} dari {total}. Persempit pencarian untuk hasil lain.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
