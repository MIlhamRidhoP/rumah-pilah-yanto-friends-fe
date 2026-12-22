'use client';

import { useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { BookOpen } from 'lucide-react';
import { PengetahuanDetailAnggota1 } from '@/components/anggota-1/pengetahuan';
import { ChipKategori1 } from '@/components/anggota-1/pasar';
import { kelasDialog } from '@/components/anggota-1/umum';
import { KeadaanGagal1, Tombol1 } from '@/components/pwa-1/elemen';
import { useKnowledgeList } from '@/hooks/use-knowledge';
import { cn } from '@/lib/utils';
import { IsiDialog } from '@/components/ui/isi-dialog';

/**
 * PDF Ilham 7.3 kiri (F4): Dialog "Cara memilah" yang dibuka langsung di atas form Catat Setoran
 * tanpa meninggalkan halaman, sehingga isian setoran yang sedang dicatat tidak hilang.
 * Kulit 1.0: dialog kartu (kelasDialog), chip, Tombol1, dan isi artikel dari PengetahuanDetailAnggota1.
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

  function tutup() {
    setSelectedSlug(null);
    onClose();
  }

  return (
    <DialogPrimitive.Root open={!!code} onOpenChange={(open) => (!open ? tutup() : undefined)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-lapisan" />
        <IsiDialog className={cn(kelasDialog, 'max-h-[85vh]')}>
          <DialogPrimitive.Title className="flex items-center gap-2 text-xl font-bold leading-6">
            <BookOpen className="h-5 w-5 text-daun-600" aria-hidden="true" />
            Cara memilah {code ? `· ${code}` : ''}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-sm text-tinta-700">
            {itemName ? `Panduan pemilahan untuk ${itemName}. Isian setoran tetap tersimpan saat dialog ini ditutup.` : 'Panduan pemilahan untuk kode ini.'}
          </DialogPrimitive.Description>

          {query.isLoading ? <p role="status" className="py-6 text-center text-base text-tinta-500">Memuat panduan...</p> : null}
          {query.isError ? <KeadaanGagal1 judul="Panduan belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void query.refetch()} /> : null}
          {!query.isLoading && !query.isError && items.length === 0 ? (
            <p className="py-6 text-center text-base text-tinta-500">Belum ada panduan tayang untuk kode {code}.</p>
          ) : null}

          {items.length > 1 ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih panduan">
              {items.map((item) => (
                <ChipKategori1 key={item.slug} aktif={activeSlug === item.slug} className="h-11 px-4" onClick={() => setSelectedSlug(item.slug)}>
                  {item.title}
                </ChipKategori1>
              ))}
            </div>
          ) : null}

          {activeSlug ? (
            <div className="-mx-5">
              <PengetahuanDetailAnggota1 slug={activeSlug} />
            </div>
          ) : null}

          <Tombol1 varian="garis" onClick={tutup}>
            Tutup
          </Tombol1>
        </IsiDialog>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
