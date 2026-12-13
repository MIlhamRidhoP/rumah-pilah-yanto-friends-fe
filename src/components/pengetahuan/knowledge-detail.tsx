'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';
import { useKnowledgeArticle, type KnowledgeMode } from '@/hooks/use-knowledge';
import { ApiError } from '@/lib/api-client';
import { BlockRenderer } from './block-renderer';
import { KNOWLEDGE_KIND_LABEL } from './labels';

/** Detail satu konten: judul, jenis, tanggal, tag, isi blok, dan jenis sampah terkait (hanya nama dan kode, tanpa harga). */
export function KnowledgeDetail({ mode, slug }: { mode: KnowledgeMode; slug: string }) {
  const { data: article, isLoading, isError, error, refetch } = useKnowledgeArticle(mode, slug);
  const notFound = isError && error instanceof ApiError && error.status === 404;
  // A29: judul tab mengikuti konten (halaman ini komponen klien, jadi tidak lewat generateMetadata).
  const title = article?.title;
  useEffect(() => {
    if (!title) return;
    const previous = document.title;
    document.title = `${title} · RumahPilah`;
    return () => {
      document.title = previous;
    };
  }, [title]);

  if (isLoading) return <p className="py-6 text-center text-sm text-ink-2">Memuat...</p>;
  if (notFound) return <p className="py-8 text-center text-sm text-ink-2">Konten tidak ditemukan atau belum tersedia untuk Anda.</p>;
  if (isError || !article) {
    return (
      <div className="flex flex-col items-center gap-2 py-8 text-center">
        <p className="text-sm text-ink-2">Konten belum bisa dimuat.</p>
        <Button size="sm" variant="outline" onClick={() => refetch()}>
          Coba Lagi
        </Button>
      </div>
    );
  }

  return (
    <article className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-600">
          {KNOWLEDGE_KIND_LABEL[article.kind]}
        </span>
        {mode === 'app' && (article as { visibility?: string }).visibility === 'KHUSUS_ANGGOTA' ? (
          <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-bold tracking-wide text-gold-deep">
            Khusus anggota
          </span>
        ) : null}
        {article.publishedAt ? <span className="text-xs text-ink-2">{formatDate(article.publishedAt)}</span> : null}
      </div>
      <h1 className="font-display text-lg font-extrabold text-ink">{article.title}</h1>
      {article.summary ? <p className="text-sm leading-relaxed text-ink-2">{article.summary}</p> : null}
      <BlockRenderer content={article.content} />
      {article.wasteTypes.length > 0 ? (
        <section aria-label="Jenis sampah terkait" className="mt-2 flex flex-col gap-1.5">
          <h2 className="text-xs font-bold uppercase tracking-wide text-ink-2">Jenis sampah terkait</h2>
          <div className="flex flex-wrap gap-2">
            {article.wasteTypes.map((w) => (
              <Link
                key={w.code}
                href={`${mode === 'app' ? '/app/pengetahuan' : '/pengetahuan'}?kode=${encodeURIComponent(w.code)}`}
                className="inline-flex min-h-11 items-center gap-1 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-ink transition-colors hover:border-primary hover:text-primary"
              >
                {w.name} <span className="text-ink-2">({w.code})</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      {article.tags.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {article.tags.map((tag) => (
            <span key={tag} className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink-2">
              {tag}
            </span>
          ))}
        </div>
      ) : null}
    </article>
  );
}
