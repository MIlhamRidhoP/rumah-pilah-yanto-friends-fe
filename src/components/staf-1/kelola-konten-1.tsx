'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { ApiError } from '@/lib/api-client';
import { AppBarDetail1 } from '@/components/pwa-1/koreksi';
import { Banner1, KeadaanKosong1, Tombol1 } from '@/components/pwa-1/elemen';

/*
 * Bagian bersama layar kelola Hadiah dan Event Pengurus 1.0 (section 22 Hadiah 119896, section 23 Event 119897):
 * penanda langkah "Event / Langkah n dari 3" (120344, 120449, 120457), kolom isian berlabel, lencana lingkup, dan layar Tanpa hak.
 */

/**
 * Pembuat hadiah/event. Respons BE (fabd859): `dibuatOleh` berisi 'ADMIN' | 'PENGURUS' | null pada hadiah dan event.
 * Tipe hadiah/event belum ada di packages/types, jadi tipe ini dipakai bersama oleh layar kelola.
 */
export type DibuatOleh1 = 'ADMIN' | 'PENGURUS' | null;

export function pesanGalat1(e: unknown, bawaan: string): string {
  return e instanceof ApiError && e.message ? e.message : bawaan;
}

/**
 * Siapa pembuatnya untuk label "Dibuat oleh". Bila `dibuatOleh` null (BE tidak tahu pembuatnya), diturunkan dari lingkup:
 * global = Admin, komunitas = Pengurus (sama dengan layar Anggota 1.0).
 */
export function pembuatKelola1(item: { scope: 'GLOBAL' | 'KOMUNITAS'; dibuatOleh?: DibuatOleh1 }): 'Admin' | 'Pengurus' {
  const dari = item.dibuatOleh ?? (item.scope === 'GLOBAL' ? 'ADMIN' : 'PENGURUS');
  return dari === 'ADMIN' ? 'Admin' : 'Pengurus';
}

/**
 * Pengurus boleh mengubah/menonaktifkan/membatalkan hanya item komunitasnya yang BUKAN buatan Admin (keputusan pemilik 12 Des 2026, butir 1 dan 3).
 * Global dan "Dibuat oleh Admin" hanya lihat. BE tetap menegakkan lingkup; ini hanya menyembunyikan tombol.
 */
export function bolehKelola1(item: { scope: 'GLOBAL' | 'KOMUNITAS'; komunitasId: string | null; dibuatOleh?: DibuatOleh1 }, komunitasIdSaya: string | undefined): boolean {
  return item.scope === 'KOMUNITAS' && !!komunitasIdSaya && item.komunitasId === komunitasIdSaya && item.dibuatOleh !== 'ADMIN';
}

/** Event / Langkah n dari 3: baris judul kecil dan tiga batang (aktif daun/600, sisanya krem/200). */
export function Langkah1({ n, judul }: { n: 1 | 2 | 3; judul: string }) {
  return (
    <div className="flex flex-col gap-1.5" role="group" aria-label={`Langkah ${n} dari 3, ${judul}`}>
      <p className="flex items-baseline gap-2 text-sm text-tinta-500">
        <span className="font-bold text-hutan-700">Langkah {n} dari 3</span>
        <span>{judul}</span>
      </p>
      <div aria-hidden="true" className="flex gap-1.5">
        {[1, 2, 3].map((i) => (
          <span key={i} className={cn('h-1 flex-1 rounded-full', i <= n ? 'bg-daun-600' : 'bg-krem-200')} />
        ))}
      </div>
    </div>
  );
}

/** Kolom berlabel: label 13/700, "(boleh dikosongkan)" tinta/500, petunjuk 12, galat bahaya/600 setelah ditekan (pola K4). */
export function Kolom1({ id, label, opsional, petunjuk, galat, children }: { id: string; label: string; opsional?: boolean; petunjuk?: string; galat?: string | null; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-bold text-tinta-900">
        {label}
        {opsional ? <span className="font-normal text-tinta-500"> (boleh dikosongkan)</span> : null}
      </label>
      {children}
      {galat ? (
        <p id={`${id}-galat`} role="alert" className="text-sm font-bold text-bahaya-600">
          {galat}
        </p>
      ) : petunjuk ? (
        <p id={`${id}-petunjuk`} className="text-xs text-tinta-500">
          {petunjuk}
        </p>
      ) : null}
    </div>
  );
}

/** Kelas kolom teks panjang (kolom Deskripsi, Keterangan penyerahan). */
export const kelasAreaTeks1 =
  'w-full resize-none rounded-r1-16 border border-pasir-200 bg-kartu p-3 text-[15px] text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700';

/** Kolom isian putih (Kolom / Isian 23558 varian kartu): tinggi 48, radius 16. */
export const kelasIsianPutih1 =
  'h-12 w-full rounded-r1-16 border border-pasir-200 bg-kartu px-4 text-[15px] text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:bg-krem-200 disabled:text-tinta-500';

export const kelasIsianGalat1 = 'border-bahaya-600 bg-bahaya-50';

/** Baris "Lingkup: [Komunitas] {nama} (tetap)" pada langkah 1 (hanya Pengurus komunitas itu; Global hanya di Admin web). */
export function BarisLingkupTetap1({ komunitas }: { komunitas?: string }) {
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-tinta-500">
      <span className="inline-flex items-center rounded-full bg-daun-100 px-2.5 py-1 text-sm font-bold text-hutan-700">Komunitas</span>
      {komunitas ? <span>{komunitas} (tetap)</span> : null}
    </p>
  );
}

/** Layar Tanpa hak: Petugas dan Anggota hanya melihat. */
export function TanpaHakKelola1({ judul, keterangan, onKembali }: { judul: string; keterangan: string; onKembali: () => void }) {
  return (
    <div>
      <AppBarDetail1 judul={judul} onKembali={onKembali} />
      <div className="flex flex-col gap-3 px-4">
        <KeadaanKosong1 judul="Layar ini untuk Pengurus" keterangan={keterangan} aksi={<Tombol1 varian="garis" onClick={onKembali}>Kembali</Tombol1>} />
      </div>
    </div>
  );
}

/** Banner info baris pendek (Banner / Info). */
export function BannerInfo1({ children }: { children: React.ReactNode }) {
  return <Banner1 varian="info">{children}</Banner1>;
}
