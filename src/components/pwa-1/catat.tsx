'use client';

import * as React from 'react';
import { Check, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Banner1, Lencana1, Tombol1 } from './elemen';
import { AksiBawah1 } from './koreksi';

/*
 * Komponen alur Catat PWA 1.0 (Petugas 1.0 section 33181 "Catat langsung", Pengurus 1.0 section 95708 "Catat setoran").
 * Ukuran dari node: Langkah / n dari 4 (teks 14, batang 6 dengan segmen radius 3, gap 6, jarak 8), kartu anggota (radius 16, padding 14, gap 4,
 * garis pasir/200), kartu jenis (radius 14, padding 5/12, gap 2, lebar 175, garis 2), nilai otomatis (hutan/100, radius 16, padding 16, gap 8),
 * field cari (tinggi 52, radius 12, garis 2 hutan/700), baris daftar (radius 16, padding 12/16/12/12, gap 12).
 */

/** Langkah / 1..4 dari 4 (node 33528, 34731): teks langkah hijau tebal, nama langkah tinta/500, batang empat segmen. */
export function LangkahCatat1({ no, nama }: { no: 1 | 2 | 3 | 4; nama: string }) {
  return (
    <div className="flex flex-col gap-2 px-4" role="group" aria-label={`Langkah ${no} dari 4, ${nama}`}>
      <p className="flex items-baseline gap-2 text-sm">
        <span className="font-bold text-hutan-700">Langkah {no} dari 4</span>
        <span className="text-tinta-500">{nama}</span>
      </p>
      <div className="flex gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={cn('h-1.5 flex-1 rounded-[3px]', i <= no ? 'bg-daun-600' : 'bg-krem-200')} />
        ))}
      </div>
    </div>
  );
}

/** Kartu anggota (node 37988): putih, garis pasir/200, nama 18/700 dan kode 14/500 tinta/500. */
export function KartuAnggotaCatat1({ nama, kode, lencana }: { nama: string; kode: string; lencana?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-r1-16 border border-pasir-200 bg-kartu p-[14px]">
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-lg font-bold leading-[22px] text-tinta-900">{nama}</p>
        {lencana}
      </div>
      <p className="text-sm font-medium text-tinta-500">{kode}</p>
    </div>
  );
}

/** Lencana / Kode Jenis (node 110902): krem/200, radius 8, padding 4/10. */
export function LencanaKode1({ kode, className }: { kode: string; className?: string }) {
  return <span className={cn('inline-flex w-fit shrink-0 items-center whitespace-nowrap rounded-lg bg-krem-200 px-2.5 py-1 text-sm font-bold text-tinta-900', className)}>{kode}</span>;
}

/**
 * Kartu jenis sampah (node 38002/38006/38014): dipilih hutan/700 teks putih; biasa putih bergaris pasir/200; nonaktif krem/200 tinta/500.
 * Tiga keadaan (keputusan pemilik 17 Des): dipilih = hijau tua penuh; TERISI (ada berat, tidak sedang dipilih) = latar hijau muda penuh
 * + garis hijau + centang di pojok + "Terisi x kg" tebal; belum diisi = putih.
 */
export function KartuJenis1({
  kode,
  nama,
  harga,
  poin,
  terpilih,
  nonaktif,
  terisi,
  onPilih
}: {
  kode: string;
  nama: string;
  harga: string;
  poin?: string | null;
  terpilih?: boolean;
  nonaktif?: boolean;
  /** Berat yang sudah diisi untuk jenis ini (jenis yang tidak sedang dipilih tetap terlihat terisi). */
  terisi?: string | null;
  onPilih: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={terpilih}
      aria-disabled={nonaktif || undefined}
      onClick={() => {
        if (!nonaktif) onPilih();
      }}
      className={cn(
        'relative flex min-h-[75px] flex-col items-start justify-center gap-0.5 rounded-[14px] px-3 py-[5px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2',
        nonaktif
          ? 'cursor-not-allowed bg-krem-200 text-tinta-500'
          : terpilih
            ? 'bg-hutan-700 text-white'
            : terisi
              ? 'border-2 border-daun-600 bg-daun-100 text-tinta-900'
              : 'border-2 border-pasir-200 bg-kartu text-tinta-900'
      )}
    >
      {terisi && !terpilih && !nonaktif ? (
        <span aria-hidden="true" className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-hutan-700 text-white">
          <Check className="h-3 w-3" strokeWidth={3} />
        </span>
      ) : null}
      <LencanaKode1 kode={kode} />
      <span className="text-base font-bold leading-[19px]">{nama}</span>
      <span className={cn('text-sm font-medium', !terpilih && (terisi ? 'text-tinta-900' : 'text-tinta-500'))}>{harga}</span>
      {poin ? <span className={cn('text-sm font-medium', !terpilih && (terisi ? 'text-tinta-900' : 'text-tinta-500'))}>{poin}</span> : null}
      {terisi ? <span className={cn('text-sm font-bold', terpilih ? 'text-white' : 'text-hutan-700')}>Terisi {terisi}</span> : null}
    </button>
  );
}

/** Kartu nilai otomatis (node 38642): hutan/100, rumus 14/500 hutan/900, nilai Rupiah dan Poin berdampingan. */
export function NilaiOtomatis1({ rumus, rupiah, poin, catatan }: { rumus: string; rupiah?: string | null; poin?: string | null; catatan?: string | null }) {
  return (
    <section aria-label="Nilai dihitung otomatis" className="flex flex-col gap-2 rounded-r1-16 bg-hutan-100 p-4">
      <p className="text-sm font-medium text-hutan-900">{rumus}</p>
      <div className="flex gap-3">
        {rupiah ? (
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-sm text-tinta-700">Rupiah</span>
            <span className="text-[26px] font-bold leading-8 text-hutan-900">{rupiah}</span>
          </div>
        ) : null}
        {poin ? (
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-sm text-tinta-700">Poin</span>
            <span className="text-[26px] font-bold leading-8 text-hutan-900">{poin}</span>
          </div>
        ) : null}
      </div>
      {catatan ? <p className="text-sm text-tinta-700">{catatan}</p> : null}
    </section>
  );
}

/** Field cari (node 35472): tinggi 52, putih, radius 12, garis 2 hutan/700, isi 18/500. */
export function BidangCari1({
  id,
  nilai,
  onUbah,
  placeholder,
  label,
  autoFocus,
  galat
}: {
  id: string;
  nilai: string;
  onUbah: (v: string) => void;
  placeholder: string;
  label: string;
  autoFocus?: boolean;
  galat?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex h-[52px] items-center gap-2 rounded-xl border-2 bg-kartu px-3.5 focus-within:ring-2 focus-within:ring-hutan-700',
        galat ? 'border-bahaya-600' : 'border-hutan-700'
      )}
    >
      <Search className="h-5 w-5 shrink-0 text-tinta-500" aria-hidden="true" />
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        type="search"
        value={nilai}
        autoFocus={autoFocus}
        autoCapitalize="characters"
        autoComplete="off"
        onChange={(e) => onUbah(e.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-lg font-medium text-tinta-900 placeholder:text-tinta-500 focus:outline-none"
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

/** Baris daftar anggota (node 35462): putih, radius 16, nama 15/700 dan kode 14 tinta/500; seluruh baris adalah tombol 44+. */
export function BarisAnggota1({ nama, kode, kecocokan, aksi, onPilih }: { nama: React.ReactNode; kode: string; kecocokan?: string; aksi?: React.ReactNode; onPilih: () => void }) {
  return (
    <button
      type="button"
      onClick={onPilih}
      className="flex min-h-[68px] w-full items-center gap-3 rounded-r1-16 bg-kartu py-3 pl-3 pr-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-bold leading-[18px] text-tinta-900">{nama}</span>
        <span className="mt-0.5 block truncate text-sm text-tinta-500">
          {kode}
          {kecocokan ? ` · ${kecocokan}` : ''}
        </span>
      </span>
      {aksi}
    </button>
  );
}

/** Judul isi layar (22/700) dengan teks petunjuk 16/400 tinta/500. */
export function JudulLangkah1({ judul, petunjuk }: { judul: string; petunjuk?: string }) {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-[22px] font-bold leading-[27px] text-tinta-900">{judul}</h2>
      {petunjuk ? <p className="text-base text-tinta-500">{petunjuk}</p> : null}
    </div>
  );
}

/** Field tanggal timbang (node 38652): putih, radius 12, garis 2 pasir/200 (galat: bahaya/600), tanda "Hari ini" hijau tebal. */
export function BidangTanggal1({
  id,
  nilai,
  min,
  maks,
  onUbah,
  penanda,
  galat
}: {
  id: string;
  nilai: string;
  min: string;
  maks: string;
  onUbah: (v: string) => void;
  penanda?: string | null;
  galat: boolean;
}) {
  return (
    <div
      className={cn(
        'flex h-[52px] items-center gap-2 rounded-xl border-2 bg-kartu pl-3.5 pr-3.5 focus-within:ring-2 focus-within:ring-hutan-700',
        galat ? 'border-bahaya-600' : 'border-pasir-200'
      )}
    >
      <input
        id={id}
        type="date"
        value={nilai}
        min={min}
        max={maks}
        onChange={(e) => onUbah(e.target.value)}
        aria-invalid={galat || undefined}
        className="min-w-0 flex-1 bg-transparent text-lg font-medium text-tinta-900 focus:outline-none"
      />
      {penanda ? <span className={cn('shrink-0 text-sm font-bold', galat ? 'text-bahaya-600' : 'text-hutan-700')}>{penanda}</span> : null}
    </div>
  );
}

/** Satu setoran serupa yang sudah tercatat (hasil duplicate-check): waktu, pencatat, berat, nilai. */
export interface RingkasDuplikat1 {
  id: string;
  waktu: string;
  pencatat: string;
  berat: string;
  nilai: string;
  /** Tanggal timbang setoran serupa, sudah diformat (mis. "Rabu, 18 Nov 2026"); kosong bila BE tidak mengirim. */
  tanggalTimbang?: string;
  /** Status setoran serupa (Menunggu verifikasi / Terverifikasi); kosong bila tidak ada. */
  status?: { label: string; varian: 'menunggu' | 'terverifikasi' } | null;
}

/**
 * Layar penuh "Duplikat terdeteksi" (Petugas 1.0 Catat langsung / Hasil - Duplikat terdeteksi, node 35320): judul 22/700, banner peringatan,
 * kartu "Sudah tercatat" (label kuning/900 14/700) dan kartu "Yang akan dikirim" (label daun/600) radius 16 padding 16 gap 6, lalu aksi bawah:
 * utama "Jangan kirim, sudah tercatat" dan garis "Tetap kirim sebagai setoran baru". Badan layar saja; app bar dan langkah dipasang halaman.
 */
export function LayarDuplikat1({
  pesan,
  tercatat,
  akanDikirim,
  onJanganKirim,
  onTetapKirim,
  sibuk
}: {
  pesan: string;
  tercatat: RingkasDuplikat1[];
  akanDikirim: { ringkasan: string; nilai: string; keterangan?: string };
  onJanganKirim: () => void;
  onTetapKirim: () => void;
  sibuk?: boolean;
}) {
  return (
    <>
      <div className="flex flex-col gap-3 px-4 pb-44 pt-3">
        <h2 className="text-[22px] font-bold leading-[27px] text-tinta-900">Setoran ini mirip yang sudah tercatat</h2>
        <Banner1 varian="peringatan">{pesan}</Banner1>
        {tercatat.map((d) => (
          <div key={d.id} className="flex flex-col gap-1.5 rounded-r1-16 border border-pasir-200 bg-kartu p-4">
            <p className="text-sm font-bold text-kuning-900">Sudah tercatat</p>
            <p className="text-base font-semibold text-tinta-900">{d.berat}</p>
            {d.nilai ? <p className="text-lg font-bold text-hutan-900">{d.nilai}</p> : null}
            <p className="text-sm text-tinta-500">
              Dicatat {d.pencatat}, {d.waktu}
            </p>
            {d.tanggalTimbang ? <p className="text-sm text-tinta-500">Tanggal timbang {d.tanggalTimbang}</p> : null}
            {d.status ? (
              <Lencana1 varian={d.status.varian} className="mt-1 w-fit">
                {d.status.label}
              </Lencana1>
            ) : null}
          </div>
        ))}
        <div className="flex flex-col gap-1.5 rounded-r1-16 border border-pasir-200 bg-kartu p-4">
          <p className="text-sm font-bold text-daun-600">Yang akan dikirim</p>
          <p className="text-base font-semibold text-tinta-900">{akanDikirim.ringkasan}</p>
          <p className="text-lg font-bold text-hutan-900">{akanDikirim.nilai}</p>
          {akanDikirim.keterangan ? <p className="text-sm text-tinta-500">{akanDikirim.keterangan}</p> : null}
        </div>
      </div>
      <AksiBawah1>
        <div className="flex w-full flex-col gap-2">
          <Tombol1 disabled={sibuk} onClick={onJanganKirim}>
            Jangan kirim, sudah tercatat
          </Tombol1>
          <Tombol1 varian="garis" disabled={sibuk} onClick={onTetapKirim}>
            {sibuk ? 'Mengirim...' : 'Tetap kirim sebagai setoran baru'}
          </Tombol1>
        </div>
      </AksiBawah1>
    </>
  );
}
