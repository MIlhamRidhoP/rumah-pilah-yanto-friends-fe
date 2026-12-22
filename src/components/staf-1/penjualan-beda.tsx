'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ChevronLeft } from 'lucide-react';
import { Tombol1 } from '@/components/pwa-1';
import { AksiBawah1 } from '@/components/pwa-1/koreksi';
import { IsiDialog } from '@/components/ui/isi-dialog';

/*
 * Beda dengan Setoran Bank (Pengurus 1.0 frame 115669, tautan 116580): layar penjelasan baca-saja yang membandingkan Setoran Bank Sampah
 * dan Penjualan. Hanya membandingkan apa yang dicatat; tidak menyebut efek ke saldo anggota. Dibuka dari Langkah 1 Catat penjualan.
 */

/** Tautan / Beda dengan Setoran Bank (node 116580): tinggi 44, teks hutan/700 14/700 bergaris bawah. */
export function TautanBedaSetoranBank1({ onBuka }: { onBuka: () => void }) {
  return (
    <button
      type="button"
      onClick={onBuka}
      className="flex min-h-11 w-full items-center text-left text-sm font-bold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      Apa bedanya dengan Setoran Bank Sampah?
    </button>
  );
}

function KartuBeda1({ judul, arti, baris }: { judul: string; arti: string; baris: { label: string; nilai: string }[] }) {
  return (
    <section className="flex flex-col gap-2 rounded-r1-20 border-[1.5px] border-krem-200 bg-kartu p-4">
      <h2 className="text-base font-bold leading-[19px] text-tinta-900">{judul}</h2>
      <p className="text-sm leading-[17px] text-tinta-500">{arti}</p>
      <span aria-hidden="true" className="h-px w-full bg-krem-200" />
      {baris.map((b) => (
        <div key={b.label} className="flex items-start justify-between gap-3 text-sm leading-[17px]">
          <span className="text-tinta-500">{b.label}</span>
          <span className="text-right font-bold text-tinta-900">{b.nilai}</span>
        </div>
      ))}
    </section>
  );
}

/** Layar penuh (AppBar / Detail "Penjualan dan Setoran Bank", dua kartu, bilah Tutup). */
export function KartuBedaSetoranBank1({ buka, onTutup }: { buka: boolean; onTutup: () => void }) {
  return (
    <DialogPrimitive.Root open={buka} onOpenChange={(o) => (!o ? onTutup() : undefined)}>
      <DialogPrimitive.Portal>
        <IsiDialog className="fixed inset-0 z-[70] mx-auto flex max-w-md flex-col overflow-y-auto bg-krem-50 pb-[calc(6rem+env(safe-area-inset-bottom))] font-r1 text-tinta-900 focus-visible:outline-none">
          <header className="flex h-[76px] shrink-0 items-center gap-3 bg-krem-50 pb-3 pl-3 pr-5 pt-4">
            <button
              type="button"
              onClick={onTutup}
              aria-label="Kembali"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-krem-200 bg-kartu text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
            >
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </button>
            <DialogPrimitive.Title className="min-w-0 flex-1 truncate text-xl font-bold leading-6 text-tinta-900">Penjualan dan Setoran Bank</DialogPrimitive.Title>
          </header>
          <DialogPrimitive.Description className="sr-only">Perbandingan apa yang dicatat oleh Setoran Bank Sampah dan oleh Penjualan.</DialogPrimitive.Description>
          <div className="flex flex-col gap-3 px-4">
            <KartuBeda1
              judul="Setoran Bank Sampah"
              arti="Membagikan uang yang diterima dari bank sampah ke setoran anggota."
              baris={[
                { label: 'Dicatat per', nilai: 'Setoran anggota' },
                { label: 'Uang', nilai: 'Diterima dari bank sampah' }
              ]}
            />
            <KartuBeda1
              judul="Penjualan"
              arti="Mencatat stok yang dijual ke pembeli: bank sampah induk atau pengepul."
              baris={[
                { label: 'Dicatat per', nilai: 'Jenis dan pembeli' },
                { label: 'Barang', nilai: 'Stok yang dijual' }
              ]}
            />
          </div>
          <AksiBawah1>
            <Tombol1 className="h-12" onClick={onTutup}>
              Tutup
            </Tombol1>
          </AksiBawah1>
        </IsiDialog>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
