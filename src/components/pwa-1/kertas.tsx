'use client';

import * as React from 'react';
import { Check, CircleAlert, Search, TriangleAlert, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { LencanaKode1 } from './catat';

/*
 * Komponen alur "Input dari kertas" PWA 1.0 (Petugas 1.0 section 2, frame 33229 sampai 41450). Ukuran dari node:
 * Kemajuan / Nasabah (teks 15/700, jalur 10 radius 5, keterangan 13), kartu nasabah (radius 24, padding 16, lingkar nomor 52 hutan/100),
 * field cari (tinggi 52, radius 18, garis 1,5 krem/200), baris daftar (radius 16, padding 12/16/12/12, penanda 6x44, badge 25),
 * chip jenis (tinggi 44, radius 22, padding 0/16, gap 8), kartu nilai baris (hutan/100, radius 24, padding 16, gap 6).
 */

/** Kemajuan / Nasabah (node 32738). */
export function KemajuanNasabah1({ terisi, total, keterangan = 'Draf tersimpan otomatis' }: { terisi: number; total: number; keterangan?: string }) {
  const persen = total > 0 ? Math.min(100, Math.round((terisi / total) * 100)) : 0;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <p className="text-[15px] font-bold text-tinta-900">
          {terisi.toLocaleString('id-ID')} dari {total.toLocaleString('id-ID')} nasabah
        </p>
        <p className="text-sm font-semibold text-tinta-500">{persen}%</p>
      </div>
      <div
        role="progressbar"
        aria-label="Kemajuan nasabah yang sudah diisi"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={terisi}
        className="h-2.5 overflow-hidden rounded-[5px] bg-krem-200"
      >
        <div className="h-full rounded-[5px] bg-daun-600" style={{ width: `${persen}%` }} />
      </div>
      {keterangan ? <p className="text-[13px] text-tinta-500">{keterangan}</p> : null}
    </div>
  );
}

/** Field cari daftar nasabah (node 35004): tinggi 52, putih, radius 18, garis 1,5 krem/200, isi 16. */
export function BidangCariKertas1({ id, nilai, onUbah, placeholder, label }: { id: string; nilai: string; onUbah: (v: string) => void; placeholder: string; label: string }) {
  return (
    <div className="flex h-[52px] items-center gap-2.5 rounded-r1-18 border-[1.5px] border-krem-200 bg-kartu px-4 focus-within:ring-2 focus-within:ring-hutan-700">
      <Search className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" />
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        type="search"
        value={nilai}
        autoComplete="off"
        onChange={(e) => onUbah(e.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-base text-tinta-900 placeholder:text-tinta-500 focus:outline-none"
      />
      {nilai ? (
        <button
          type="button"
          onClick={() => onUbah('')}
          aria-label="Hapus isian"
          className="-mr-3 flex h-11 w-11 shrink-0 items-center justify-center text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

/** Baris daftar nasabah (node 35017, Terpilih 35044): penanda status 6x44, nama 15/700, subteks 13, nilai 15/700 dan badge 12/700. */
export function BarisNasabahKertas1({
  nomor,
  nama,
  subteks,
  nilai,
  terisi,
  berikutnya,
  onPilih
}: {
  nomor: number;
  nama: string;
  subteks: string;
  nilai: string | null;
  terisi: boolean;
  berikutnya?: boolean;
  onPilih: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPilih}
      className={cn(
        'flex min-h-[71px] w-full items-center gap-3 rounded-r1-16 py-3 pl-3 pr-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
        berikutnya ? 'min-h-[75px] border-2 border-daun-600 bg-daun-100' : 'bg-kartu'
      )}
    >
      <span aria-hidden="true" className={cn('h-11 w-1.5 shrink-0 rounded-[3px]', terisi || berikutnya ? 'bg-daun-600' : 'bg-kuning-500')} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[15px] font-bold leading-[18px] text-tinta-900">
          {nomor} · {nama}
        </span>
        <span className="truncate text-[13px] text-tinta-500">{subteks}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-[15px] font-bold leading-[18px] text-tinta-900">{nilai ?? '—'}</span>
        <span className={cn('inline-flex h-[25px] items-center rounded-full px-3 text-xs font-bold', terisi ? 'bg-daun-100 text-hutan-700' : 'bg-kuning-100 text-kuning-900')}>
          {terisi ? 'Sudah diisi' : 'Belum diisi'}
        </span>
      </span>
    </button>
  );
}

/** Kerangka Memuat daftar nasabah (frame 35486): kartu putih radius 16 dengan dua batang krem/200. */
export function MemuatNasabah1({ jumlah = 4 }: { jumlah?: number }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-2">
      <span className="sr-only">Memuat daftar nasabah</span>
      {Array.from({ length: jumlah }, (_, i) => (
        <div key={i} className="flex h-[71px] flex-col justify-center gap-2.5 rounded-r1-16 bg-kartu px-4">
          <div className="h-2.5 w-[200px] rounded-md bg-krem-200 motion-safe:animate-pulse" />
          <div className="h-2.5 w-[120px] rounded-md bg-krem-200 motion-safe:animate-pulse" />
        </div>
      ))}
    </div>
  );
}

/** Kartu nasabah isi timbangan (node 37726): lingkar nomor 52 hutan/100, nama 20/700 hutan/900, kode 14/400 tinta/500. */
export function KartuNasabahKertas1({ nomor, nama, keterangan }: { nomor: number; nama: string; keterangan: string }) {
  return (
    <div className="flex items-center gap-3 rounded-r1-24 border border-pasir-200 bg-kartu p-4">
      <span aria-hidden="true" className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-hutan-100 text-[22px] font-bold text-hutan-700">
        {nomor}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-xl font-bold leading-6 text-hutan-900">{nama}</p>
        <p className="truncate text-sm text-tinta-500">{keterangan}</p>
      </div>
    </div>
  );
}

/** Chip jenis (node 37890, 37892, 37896): tinggi 44, radius 22, padding 0/16; aktif hutan/700, biasa putih bergaris pasir/200, nonaktif krem/200. */
export function ChipJenis1({ kode, nama, aktif, nonaktif, terisi, keterangan, onPilih }: { kode: string; nama: string; aktif?: boolean; nonaktif?: boolean; terisi?: boolean; keterangan?: string; onPilih: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={aktif}
      aria-disabled={nonaktif || undefined}
      onClick={() => {
        if (!nonaktif) onPilih();
      }}
      className={cn(
        'inline-flex h-11 items-center gap-2 rounded-r1-22 px-4 text-[15px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2',
        nonaktif ? 'cursor-not-allowed bg-krem-200 text-tinta-500' : aktif ? 'bg-hutan-700 text-white' : 'border border-pasir-200 bg-kartu text-tinta-900'
      )}
    >
      <LencanaKode1 kode={kode} className={cn('px-2 py-0.5', aktif && 'bg-kartu')} />
      <span>{nama}</span>
      {keterangan ? <span className="font-medium">· {keterangan}</span> : null}
      {terisi && !nonaktif ? <Check className="h-4 w-4" aria-label="sudah diisi" /> : null}
    </button>
  );
}

/** Kartu nilai baris (node 37918): hutan/100, radius 24, padding 16, gap 6; galat: "Belum dihitung" (node 39247). */
export function KartuHitung1({ rupiah, poin, galat }: { rupiah?: string | null; poin?: string | null; galat?: { judul: string; catatan: string | null } | null }) {
  if (galat) {
    return (
      <section aria-label="Belum dihitung" className="flex flex-col gap-1.5 rounded-r1-24 bg-hutan-100 p-4">
        <p className="text-sm font-medium text-hutan-700">Belum dihitung</p>
        <p className="text-xl font-bold leading-6 text-hutan-900">{galat.judul}</p>
        {galat.catatan ? <p className="text-sm text-hutan-900">{galat.catatan}</p> : null}
      </section>
    );
  }
  return (
    <section aria-label="Dihitung otomatis" className="flex flex-col gap-1.5 rounded-r1-24 bg-hutan-100 p-4">
      <p className="text-sm font-medium text-hutan-700">Dihitung otomatis</p>
      {rupiah ? <p className="text-xl font-bold leading-6 text-hutan-900">{rupiah}</p> : null}
      {poin ? <p className={cn('text-hutan-900', rupiah ? 'text-[15px] font-medium' : 'text-xl font-bold leading-6')}>{poin}</p> : null}
    </section>
  );
}

/** Peringatan non-blok (Banner / Berat tidak lazim, node 32618): kuning/100, radius 16, ikon peringatan, teks 14/600 kuning/900. */
export function PeringatanKertas1({ children, aksi }: { children: React.ReactNode; aksi?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5">
      <div role="status" className="flex items-start gap-2.5 rounded-r1-16 bg-kuning-100 p-3.5 text-kuning-900">
        <TriangleAlert className="mt-px h-6 w-6 shrink-0" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-sm font-semibold leading-[17px]">{children}</p>
      </div>
      {aksi}
    </div>
  );
}

/** Ikon besar layar Hasil kirim: lingkar 96; sukses daun/100, perhatian kuning/100. */
export function IkonHasilKertas1({ varian }: { varian: 'sukses' | 'perhatian' | 'sukses-perhatian' }) {
  const Ikon = varian === 'perhatian' ? CircleAlert : Check;
  return (
    <span
      aria-hidden="true"
      className={cn('flex h-24 w-24 items-center justify-center rounded-full', varian === 'sukses' ? 'bg-daun-100 text-hutan-900' : 'bg-kuning-100 text-kuning-900')}
    >
      <Ikon className="h-8 w-8" strokeWidth={2.5} />
    </span>
  );
}
