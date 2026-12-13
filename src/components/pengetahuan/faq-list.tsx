'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BlockRenderer } from './block-renderer';
import { Highlight } from './highlight';
import type { PublicKnowledgeListItem } from '@green-community/types';

/** FAQ sebagai DATA (jenis FAQ): pertanyaan = judul, jawaban = blok (server menyertakan `content` pada daftar FAQ). */
export function FaqList({ items, words, showMemberBadge = false }: { items: PublicKnowledgeListItem[]; words: string[]; showMemberBadge?: boolean }) {
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  return (
    <div className="rounded-xl border border-border bg-card px-4">
      {items.map((item) => {
        const open = openSlug === item.slug;
        const isMemberOnly = showMemberBadge && (item as { visibility?: string }).visibility === 'KHUSUS_ANGGOTA';
        return (
          <div key={item.slug} className="border-b border-border last:border-b-0">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenSlug(open ? null : item.slug)}
              className="flex w-full items-center gap-3 py-3.5 text-left"
            >
              <span className="flex flex-1 flex-wrap items-center gap-1.5 text-[13px] font-semibold text-ink-2">
                <Highlight text={item.title} words={words} />
                {isMemberOnly ? (
                  <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-bold tracking-wide text-gold-deep">
                    Khusus anggota
                  </span>
                ) : null}
              </span>
              <ChevronDown className={cn('h-4 w-4 shrink-0 text-ink-2 transition-transform', open ? 'rotate-180' : '')} aria-hidden="true" />
            </button>
            {open && item.content ? (
              <div className="pb-3.5">
                <BlockRenderer content={item.content} />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
