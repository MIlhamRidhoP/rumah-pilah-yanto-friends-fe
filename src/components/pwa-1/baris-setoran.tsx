import * as React from 'react';
import { Check, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Lencana1, type VarianLencana1 } from './elemen';

export interface BarisSetoran1Props {
  nama: string;
  /** Baris kecil di bawah nama (tanggal, berat, poin). */
  sub: string;
  /** Teks nilai di kanan (mis. "Rp 27.500"); null bila komunitas tidak menampilkan rupiah. */
  nilai: string | null;
  lencana: { label: string; varian: VarianLencana1 };
  /** Jenis sampah dan beratnya, mis. "Kertas campur · 6 kg". */
  jenis?: string;
  /**
   * Pengurus 1.0 (frame 82584, set 82391): baris jenis berupa chip kode (mis. "P-17") diikuti teks ("PET 5,5 kg"), menggantikan `jenis`.
   * Tata letak ukuran desain Pengurus: padding 12/16, jarak antarbaris 2, baris status turun 6 px.
   */
  kodeJenis?: { kode: string; teks: string };
  /** Pakai ukuran desain Pengurus walau baris tanpa `kodeJenis` (setoran beberapa jenis: tanpa baris jenis). */
  gayaPengurus?: boolean;
  /** Catatan di bawah lencana (mis. "hanya bisa diproses peran lain"). */
  catatan?: string;
  /** Baris yang tidak bisa Anda proses (desain "Milik Petugas"/"Terkunci"): latar krem. */
  terkunci?: boolean;
  /** Avatar inisial bulat di kiri (Beranda Petugas 1.0, Setoran terakhir); kelas = latar dan warna teks. */
  avatar?: { inisial: string; kelas: string };
  onKlik: () => void;
  ariaLabel: string;
  /** Mode Pilih banyak: kotak centang di kiri; `nonaktif` bila setoran tidak bisa Anda proses. Klik baris mengubah centang, bukan membuka rincian. */
  pilih?: {
    terpilih: boolean;
    nonaktif: boolean;
    /**
     * Petugas 1.0 (frame 34020/36183): bila diisi, kotak centang menjadi tombol terpisah (area ketuk 44px) yang memanggil `onUbah`,
     * sedangkan ketukan seluruh baris tetap memanggil `onKlik` (membuka rincian). Tanpa ini perilaku lama (klik baris = centang).
     */
    onUbah?: () => void;
    /** Label tombol kotak centang (wajib bila `onUbah` diisi). */
    ariaLabelPilih?: string;
  };
}

/**
 * Baris / Setoran Antrean (set 82391; keadaan Normal dan Terkunci): kartu putih radius 16, bayangan r1-kartu, nama 16/700, sub 14, nilai 16/700 kanan.
 * Kotak centang hanya tampil di mode Pilih banyak (Pengurus 1.0 frame 84386; verifikasi massal lewat POST /waste-transactions/bulk-status).
 */
export function BarisSetoran1({ nama, sub, nilai, lencana, jenis, kodeJenis, gayaPengurus: gayaPeng, catatan, terkunci, avatar, onKlik, ariaLabel, pilih }: BarisSetoran1Props) {
  const gayaPengurus = !!gayaPeng || !!kodeJenis;
  const isi = (
    <>
      {avatar ? (
        <span aria-hidden="true" className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold', avatar.kelas)}>
          {avatar.inisial}
        </span>
      ) : null}
      <span className={cn('flex min-w-0 flex-1 flex-col', gayaPengurus ? 'gap-0.5' : 'gap-1')}>
        <span className="truncate text-base font-bold leading-5 text-tinta-900">{nama}</span>
        <span className="text-sm leading-[17px] text-tinta-500">{sub}</span>
        {kodeJenis ? (
          <span className="flex items-center gap-2">
            <span className="shrink-0 rounded-lg bg-krem-200 px-2.5 py-1 text-sm font-bold leading-[17px] text-tinta-900">{kodeJenis.kode}</span>
            <span className="min-w-0 truncate text-sm text-tinta-500">{kodeJenis.teks}</span>
          </span>
        ) : jenis ? (
          <span className="truncate text-sm text-tinta-500">{jenis}</span>
        ) : null}
        <span className={gayaPengurus ? 'pt-1.5' : 'pt-0.5'}>
          <Lencana1 varian={lencana.varian}>{lencana.label}</Lencana1>
        </span>
        {catatan ? (
          <span className="flex items-start gap-1.5 text-sm font-bold leading-[17px] text-kuning-900">
            <Info className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
            {catatan}
          </span>
        ) : null}
      </span>
      {nilai ? <span className="shrink-0 text-base font-bold leading-5 text-tinta-900">{nilai}</span> : null}
    </>
  );

  // Petugas 1.0 (frame 34020, "Baris pilih"): kotak centang terpisah dari ketukan baris (baris = rincian, kotak = pilih).
  // Susunan: kotak kiri; tengah nama 15/700 + sub 12; kanan nilai 15/700 dan teks status kecil (bukan lencana) di bawahnya.
  if (pilih?.onUbah) {
    const warnaStatus =
      lencana.varian === 'terverifikasi'
        ? 'text-hutan-700'
        : lencana.varian === 'ditolak'
          ? 'text-bahaya-600'
          : lencana.varian === 'netral'
            ? 'text-tinta-500'
            : // Teks status kuning memakai kuning-900 (#8A5B00): kuning-700 di atas putih hanya 2,94:1 (keputusan pemilik 10 Des).
              'text-kuning-900';
    return (
      <div
        className={cn(
          'flex min-h-[68px] w-full items-center rounded-r1-16 shadow-r1-kartu',
          pilih.terpilih ? 'bg-daun-100 ring-2 ring-hutan-700' : terkunci ? 'bg-krem-50' : 'bg-kartu'
        )}
      >
        <button
          type="button"
          role="checkbox"
          aria-checked={pilih.terpilih}
          aria-disabled={pilih.nonaktif || undefined}
          aria-label={pilih.ariaLabelPilih}
          onClick={() => {
            if (pilih.nonaktif) return;
            pilih.onUbah?.();
          }}
          className="ml-0 flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
        >
          <span
            aria-hidden="true"
            className={cn(
              'flex h-[26px] w-[26px] items-center justify-center rounded-[7px] border-2',
              pilih.nonaktif
                ? 'border-pasir-200 bg-krem-200 opacity-60'
                : pilih.terpilih
                  ? 'border-hutan-700 bg-hutan-700 text-white'
                  : 'border-tinta-500 bg-kartu'
            )}
          >
            {pilih.terpilih ? <Check className="h-4 w-4" strokeWidth={3} /> : null}
          </span>
        </button>
        <button
          type="button"
          onClick={onKlik}
          aria-label={ariaLabel}
          className="flex min-h-[68px] min-w-0 flex-1 items-center gap-1 rounded-r1-16 py-2 pl-1 pr-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-[15px] font-bold leading-[18px] text-tinta-900">{nama}</span>
            <span className="text-xs leading-[15px] text-tinta-500">{sub}</span>
            {catatan ? (
              <span className="flex items-start gap-1.5 pt-0.5 text-xs font-bold leading-[15px] text-kuning-900">
                <Info className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {catatan}
              </span>
            ) : null}
          </span>
          <span className="flex shrink-0 flex-col items-end gap-0.5 text-right">
            {nilai ? <span className="text-[15px] font-bold leading-[18px] text-tinta-900">{nilai}</span> : null}
            <span className={cn('text-xs font-bold leading-[15px]', warnaStatus)}>{lencana.label}</span>
          </span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        if (pilih?.nonaktif) return;
        onKlik();
      }}
      aria-label={ariaLabel}
      role={pilih ? 'checkbox' : undefined}
      aria-checked={pilih ? pilih.terpilih : undefined}
      aria-disabled={pilih?.nonaktif || undefined}
      className={cn(
        'flex min-h-[68px] w-full items-start gap-3 rounded-r1-16 text-left shadow-r1-kartu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
        gayaPengurus ? 'px-4 py-3' : 'p-4',
        terkunci ? 'bg-krem-50' : 'bg-kartu',
        pilih?.terpilih && 'ring-2 ring-daun-600'
      )}
    >
      {pilih ? (
        <span
          aria-hidden="true"
          className={cn(
            'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2',
            pilih.nonaktif ? 'border-pasir-200 bg-krem-200' : pilih.terpilih ? 'border-daun-600 bg-daun-600 text-white' : 'border-tinta-500 bg-kartu'
          )}
        >
          {pilih.terpilih ? <Check className="h-4 w-4" strokeWidth={3} /> : null}
        </span>
      ) : null}
      {isi}
    </button>
  );
}
