'use client';

import * as React from 'react';
import { ArrowRight, ChevronLeft, Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

/*
 * Komponen layar Koreksi dan Hapus PWA 1.0 (Petugas 1.0 section 33223 dan Pengurus 1.0 section 82303).
 * Ukuran dari node: AppBar / Detail 76 (padding 16/20/12/12, gap 12, tombol kembali 44), kartu setoran (radius 16, padding 16, gap 4),
 * Input angka / Kg (radius 20, padding 16, kontrol 64 dengan tombol 56), kartu perubahan hutan/100 (radius 16, padding 16, gap 10),
 * Aksi bawah (putih, padding 12/16/20/16, bayangan atas).
 */

/** AppBar / Detail (node 33361): tombol kembali 44 putih bergaris krem/200, judul 20/700. `ikon` menggantikan tombol kembali (layar Berhasil). */
export function AppBarDetail1({
  judul,
  onKembali,
  ikon,
  tanpaKembali
}: {
  judul: string;
  onKembali?: () => void;
  ikon?: React.ReactNode;
  tanpaKembali?: boolean;
}) {
  return (
    <header className="flex h-[76px] items-center gap-3 bg-krem-50 pb-3 pl-3 pr-5 pt-4">
      {tanpaKembali
        ? null
        : (ikon ?? (
            <button
              type="button"
              onClick={onKembali}
              aria-label="Kembali"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[22px] border border-krem-200 bg-kartu text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
            >
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </button>
          ))}
      <h1 className="min-w-0 truncate text-xl font-bold leading-6 text-tinta-900">{judul}</h1>
    </header>
  );
}

/** Aksi bawah / Satu tombol dan Dua tombol (node 33400, 83268): bilah putih tetap di dasar layar dengan bayangan atas. */
export function AksiBawah1({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-md gap-2.5 bg-kartu px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-r1-bilah">
      {children}
    </div>
  );
}

/** Kartu setoran yang dikoreksi (node 33639, 83241): putih, garis pasir/200, keterangan 14/400 tinta/500, nama 16/700. */
export function KartuSetoranKoreksi1({
  nama,
  jenis,
  ringkas,
  perubahan,
  keterangan = 'Setoran yang dikoreksi',
  kode
}: {
  nama: string;
  jenis: string;
  ringkas: string;
  /** Pengurus 1.0 (node 83233): chip kode jenis (mis. "P-17") di kiri nama jenis. */
  kode?: string;
  perubahan?: string;
  keterangan?: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
      {keterangan ? <p className="text-sm text-tinta-500">{keterangan}</p> : null}
      <p className="text-base font-bold leading-5 text-tinta-900">{nama}</p>
      {kode ? (
        <p className="flex items-center gap-2 text-sm text-tinta-900">
          <span className="shrink-0 rounded-lg bg-krem-200 px-2.5 py-1 text-sm font-bold leading-[17px]">{kode}</span>
          {jenis}
        </p>
      ) : (
        <p className="text-sm text-tinta-900">{jenis}</p>
      )}
      <p className="text-sm text-tinta-900">{perubahan ?? ringkas}</p>
    </div>
  );
}

/** Input angka / Kg (node 33368): label 14/700, kurangi dan tambah 56 (radius 28), kotak nilai 64 krem/50 bergaris krem/200, nilai 32/700, satuan 18/600. */
export function InputBerat1({
  label,
  satuan,
  nilai,
  langkah,
  bantuan,
  galat,
  onUbah
}: {
  label: string;
  satuan: string;
  /** null = kosong (belum diisi). */
  nilai: number | null;
  langkah: number;
  bantuan: string;
  /** Pesan galat (kotak nilai bergaris bahaya, pesan menggantikan bantuan). */
  galat?: string | null;
  onUbah: (n: number | null) => void;
}) {
  const desimal = satuan.toLowerCase() === 'kg' ? 2 : 0;
  const format = (n: number | null) =>
    n === null ? '' : n.toLocaleString('id-ID', { minimumFractionDigits: desimal, maximumFractionDigits: desimal });
  const idInput = React.useId();
  const [draf, setDraf] = React.useState<string | null>(null);
  const tampil = draf ?? format(nilai);
  const pangkas = (n: number) => Math.max(0, Math.round(n * 100) / 100);
  return (
    <div className="flex flex-col gap-2.5 rounded-r1-20 bg-kartu p-4">
      <label className="text-sm font-bold text-tinta-900" htmlFor={idInput}>
        {label}
      </label>
      <div className="flex h-16 items-center gap-2.5">
        <button
          type="button"
          aria-label={`Kurangi ${langkah.toLocaleString('id-ID')} ${satuan}`}
          onClick={() => {
            setDraf(null);
            onUbah(pangkas((nilai ?? 0) - langkah));
          }}
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[28px] border-2 border-daun-600 bg-kartu text-daun-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
        >
          <Minus className="h-6 w-6" strokeWidth={2.5} aria-hidden="true" />
        </button>
        <div
          className={cn(
            'flex h-16 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[18px] border-[1.5px] focus-within:ring-2 focus-within:ring-hutan-700',
            galat ? 'border-bahaya-600 bg-bahaya-50' : 'border-krem-200 bg-krem-50'
          )}
        >
          <input
            id={idInput}
            aria-invalid={galat ? true : undefined}
            aria-describedby={`${idInput}-bantuan`}
            inputMode={desimal > 0 ? 'decimal' : 'numeric'}
            value={tampil}
            placeholder="0"
            onFocus={(e) => e.target.select()}
            onChange={(e) => {
              let mentah: string;
              if (desimal > 0) {
                const bersih = e.target.value.replace(/\./g, ',').replace(/[^\d,]/g, '');
                const idx = bersih.indexOf(',');
                mentah = idx === -1 ? bersih : `${bersih.slice(0, idx + 1)}${bersih.slice(idx + 1).replace(/,/g, '')}`;
              } else {
                mentah = e.target.value.replace(/[^\d]/g, '');
              }
              setDraf(mentah);
              if (mentah === '') return onUbah(null);
              const n = Number(mentah.replace(',', '.'));
              if (Number.isFinite(n)) onUbah(n);
            }}
            onBlur={() => setDraf(null)}
            className="w-[88px] min-w-0 bg-transparent text-center text-[32px] font-bold leading-[39px] text-tinta-900 focus:outline-none"
          />
          <span className="text-lg font-semibold text-tinta-500">{satuan}</span>
        </div>
        <button
          type="button"
          aria-label={`Tambah ${langkah.toLocaleString('id-ID')} ${satuan}`}
          onClick={() => {
            setDraf(null);
            onUbah(pangkas((nilai ?? 0) + langkah));
          }}
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[28px] bg-daun-600 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
        >
          <Plus className="h-6 w-6" strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>
      <p id={`${idInput}-bantuan`} role={galat ? 'alert' : undefined} className={cn('text-sm', galat ? 'font-bold text-bahaya-600' : 'text-tinta-500')}>
        {galat ?? bantuan}
      </p>
    </div>
  );
}

export interface BarisPerubahan {
  label: string;
  /** Nilai sebelum; tanpa panah bila `sesudah` kosong. */
  sebelum?: string;
  sesudah?: string;
  /** Teks tunggal (mis. selisih). */
  nilai?: string;
  /** Merah (saldo jadi minus). */
  bahaya?: boolean;
  /** Garis pemisah di atas baris. */
  pemisah?: boolean;
}

/** Kartu perubahan (node 33643): hutan/100, judul 12/500, baris label 14/400 dan nilai 16/700 hutan/700 (merah bila saldo minus). */
export function KartuPerubahan1({ judul, baris }: { judul: string; baris: BarisPerubahan[] }) {
  return (
    <section aria-label={judul} className="flex flex-col gap-2.5 rounded-r1-16 bg-hutan-100 p-4">
      <h2 className="text-xs font-medium text-tinta-500">{judul}</h2>
      {baris.map((b) => (
        <div
          key={b.label}
          className={cn('flex items-center justify-between gap-2', b.pemisah && 'mt-0.5 border-t border-pasir-200 pt-2.5')}
        >
          <span className="text-sm text-tinta-900">{b.label}</span>
          <span
            className={cn(
              'flex flex-wrap items-center justify-end gap-x-1 text-base font-bold',
              b.bahaya ? 'text-bahaya-600' : 'text-hutan-700'
            )}
          >
            {b.sesudah !== undefined ? (
              <>
                {b.sebelum}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">menjadi</span>
                {b.sesudah}
              </>
            ) : (
              b.nilai
            )}
          </span>
        </div>
      ))}
    </section>
  );
}

/** Kartu putih dengan judul tebal dan isi teks (Cara memperbaiki, Setoran terkunci bila, Alasan koreksi). */
export function KartuTeks1({ judul, children, className }: { judul: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('flex flex-col gap-1.5 rounded-r1-16 bg-kartu p-4', className)}>
      <h2 className="text-sm font-bold text-hutan-900">{judul}</h2>
      <div className="text-sm text-tinta-900">{children}</div>
    </section>
  );
}

/** Kolom alasan (node 33651, 83602): label 14/700, kotak putih radius 14 (galat: bahaya/50 bergaris bahaya/600) dan pesan galat di bawahnya. */
export function BidangAlasan1({
  id,
  label,
  nilai,
  onUbah,
  placeholder,
  maksimum,
  galat,
  pesanGalat
}: {
  id: string;
  label: string;
  nilai: string;
  onUbah: (v: string) => void;
  placeholder: string;
  maksimum: number;
  galat: boolean;
  pesanGalat: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-bold text-tinta-900">
        {label}
      </label>
      <textarea
        id={id}
        value={nilai}
        maxLength={maksimum}
        rows={3}
        placeholder={placeholder}
        aria-invalid={galat || undefined}
        aria-describedby={galat ? `${id}-galat` : undefined}
        onChange={(e) => onUbah(e.target.value)}
        className={cn(
          'min-h-[88px] w-full resize-none rounded-[14px] border p-3.5 text-sm text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
          galat ? 'border-bahaya-600 bg-bahaya-50' : 'border-pasir-200 bg-kartu'
        )}
      />
      {galat ? (
        <p id={`${id}-galat`} role="alert" className="text-sm font-bold text-bahaya-600">
          {pesanGalat}
        </p>
      ) : null}
    </div>
  );
}
