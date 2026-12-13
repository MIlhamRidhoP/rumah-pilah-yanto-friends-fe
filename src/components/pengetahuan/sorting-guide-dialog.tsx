'use client';

import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useKnowledgeList } from '@/hooks/use-knowledge';
import { cn } from '@/lib/utils';
import { KnowledgeDetail } from './knowledge-detail';

/**
 * PDF Ilham 7.3 kiri (F4): Dialog "Cara memilah" yang dibuka langsung di atas form Catat Setoran
 * tanpa meninggalkan halaman, sehingga isian setoran yang sedang dicatat tidak hilang.
 */
export function SortingGuideDialog({
  code,
  itemName,
  onClose
}: {
  code: string | null;
  itemName?: string;
  onClose: () => void;
}) {
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const query = useKnowledgeList('app', { kind: 'PANDUAN', kode: code ?? undefined, pageSize: 10 });
  const items = code ? (query.data?.items ?? []) : [];
  const activeSlug = items.some((i) => i.slug === selectedSlug) ? selectedSlug : (items[0]?.slug ?? null);

  return (
    <Dialog
      open={!!code}
      onOpenChange={(open) => {
        if (!open) {
          setSelectedSlug(null);
          onClose();
        }
      }}
    >
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
            Cara memilah {code ? `· ${code}` : ''}
          </DialogTitle>
          <DialogDescription>
            {itemName ? `Panduan pemilahan untuk ${itemName}. Isian setoran tetap tersimpan saat dialog ini ditutup.` : 'Panduan pemilahan untuk kode ini.'}
          </DialogDescription>
        </DialogHeader>

        {query.isLoading ? <p className="py-6 text-center text-sm text-ink-2">Memuat panduan...</p> : null}
        {query.isError ? (
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <p className="text-sm text-ink-2">Panduan belum bisa dimuat.</p>
            <Button size="sm" variant="outline" className="h-11" onClick={() => query.refetch()}>
              Coba Lagi
            </Button>
          </div>
        ) : null}
        {!query.isLoading && !query.isError && items.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-2">Belum ada panduan tayang untuk kode {code}.</p>
        ) : null}

        {items.length > 1 ? (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilih panduan">
            {items.map((item) => (
              <button
                key={item.slug}
                type="button"
                aria-pressed={activeSlug === item.slug}
                onClick={() => setSelectedSlug(item.slug)}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-full px-3.5 text-xs font-semibold',
                  activeSlug === item.slug ? 'bg-primary text-white' : 'bg-surface text-ink-2'
                )}
              >
                {item.title}
              </button>
            ))}
          </div>
        ) : null}

        {activeSlug ? <KnowledgeDetail mode="app" slug={activeSlug} /> : null}
      </DialogContent>
    </Dialog>
  );
}
