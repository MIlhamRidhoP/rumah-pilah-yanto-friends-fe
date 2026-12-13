'use client';

import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { formatNumber } from '@/lib/format';
import { Tombol } from '@/components/admin-1';
import { Batang, GalatKartu, KartuPutih, KepalaKartu, Kerangka, KosongKartu, TautanKartu } from '../dashboard/bagian';
import type { LeaderboardPeriod } from '@green-community/types';
import { labelPeriodePeringkat, pesanGalat, teksPengecualian, usePeringkatAnggota, usePeringkatKomunitas, type UrutPeringkat } from './data';

/** Lencana peringkat (node 155354): "Ke-1" limau/400 untuk juara, krem/50 untuk lainnya; tinggi 24, radius 12. */
export function LencanaPeringkat({ rank }: { rank: number }) {
  return (
    <span className={cn('inline-flex h-6 items-center whitespace-nowrap rounded-r1-12 px-[10px] text-xs font-semibold', rank === 1 ? 'bg-limau-400 text-limau-900' : 'bg-krem-50 text-hutan-900')}>
      Ke-{rank}
    </span>
  );
}

/** Segmen pilihan tunggal (radiogroup): periode dan urut Berat/Poin di Poin dan peringkat (frame 155354). Target 44 px. */
export function SegmenPilihan<T extends string>({ label, nilai, opsi, onUbah }: { label: string; nilai: T; opsi: { value: T; label: string }[]; onUbah: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex w-fit max-w-full gap-1 rounded-[14px] bg-krem-50 p-1">
      {opsi.map((o) => {
        const aktif = o.value === nilai;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={aktif}
            onClick={() => onUbah(o.value)}
            className={cn(
              'flex h-11 items-center justify-center rounded-[10px] px-[14px] text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
              aktif ? 'bg-hutan-900 font-semibold text-white' : 'font-normal text-tinta-700 hover:bg-krem-200'
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const kepala = 'h-10 px-3 text-xs font-semibold uppercase text-tinta-700';
const kg = (n: number) => `${formatNumber(Math.round(n * 10) / 10)} kg`;

const JUMLAH_KOMUNITAS = 10;
const JUMLAH_TOP_ANGGOTA = 5;

/** Kartu Peringkat komunitas: GET /leaderboard/komunitas. Urutan dari BE: berat setoran terverifikasi, poin, nama (bukan "Urut: poin", yang tidak ada di BE). */
export function KartuPeringkatKomunitas({ urut = 'berat' }: { urut?: UrutPeringkat }) {
  const [halaman, setHalaman] = React.useState(1);
  const q = usePeringkatKomunitas(halaman, JUMLAH_KOMUNITAS, urut);
  const items = q.data?.items ?? [];
  const total = q.data?.total ?? 0;
  const dari = items.length > 0 ? (halaman - 1) * JUMLAH_KOMUNITAS + 1 : 0;
  const sampai = (halaman - 1) * JUMLAH_KOMUNITAS + items.length;
  return (
    <KartuPutih aria-labelledby="judul-peringkat-komunitas" className="min-w-[420px] flex-[3]">
      <KepalaKartu id="judul-peringkat-komunitas" judul="Peringkat komunitas" keterangan={urut === 'poin' ? 'Sepanjang waktu. Urutan: poin, lalu berat, lalu nama.' : 'Sepanjang waktu. Urutan: berat setoran terverifikasi, lalu poin, lalu nama.'} />
      {q.isPending ? (
        <Kerangka label="Memuat peringkat komunitas">
          <Batang className="h-[220px] w-full" />
        </Kerangka>
      ) : q.isError ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Peringkat komunitas tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : items.length === 0 ? (
        <KosongKartu>Belum ada komunitas yang masuk peringkat.</KosongKartu>
      ) : (
        <>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-krem-50">
                <th scope="col" className={cn(kepala, 'rounded-l-[10px]')}>
                  Peringkat
                </th>
                <th scope="col" className={kepala}>
                  Komunitas
                </th>
                <th scope="col" className={cn(kepala, 'text-right')}>
                  Anggota
                </th>
                <th scope="col" className={cn(kepala, 'text-right')}>
                  Berat
                </th>
                <th scope="col" className={cn(kepala, 'rounded-r-[10px] text-right')}>
                  Poin
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((e) => (
                <tr key={e.komunitasId} className="h-[54px] border-b border-krem-200 last:border-b-0">
                  <td className="px-3">
                    <LencanaPeringkat rank={e.rank} />
                  </td>
                  <th scope="row" className="px-3 font-semibold text-tinta-900">
                    <Link href={`/admin/komunitas/${e.komunitasId}`} className="inline-flex min-h-11 items-center rounded-r1-12 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                      {e.name}
                    </Link>
                  </th>
                  <td className="px-3 text-right text-tinta-900">{formatNumber(e.memberCount)}</td>
                  <td className="px-3 text-right text-tinta-900">{kg(e.totalWeightKg)}</td>
                  <td className="px-3 text-right font-bold text-tinta-900">{formatNumber(e.totalPoints)} poin</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex flex-wrap items-center justify-between gap-2 px-3">
            <p className="text-xs text-tinta-700" aria-live="polite">
              {dari}–{sampai} dari {formatNumber(total)} komunitas
            </p>
            <div className="flex items-center gap-2">
              <Tombol varian="sekunder" disabled={halaman <= 1} onClick={() => setHalaman((h) => Math.max(1, h - 1))}>
                Sebelumnya
              </Tombol>
              <Tombol varian="sekunder" disabled={sampai >= total} onClick={() => setHalaman((h) => h + 1)}>
                Berikutnya
              </Tombol>
            </div>
          </div>
        </>
      )}
    </KartuPutih>
  );
}

/** Kartu Top Anggota: GET /leaderboard/anggota?scope=global (urut berat, bukan poin). Daftar lengkap di /admin/peringkat. */
export function KartuTopAnggota({ period = 'all_time', urut = 'berat' }: { period?: LeaderboardPeriod; urut?: UrutPeringkat }) {
  const q = usePeringkatAnggota(1, JUMLAH_TOP_ANGGOTA, { period, urut });
  const pengecualian = teksPengecualian(q.data?.dikecualikan);
  const items = q.data?.items ?? [];
  return (
    <KartuPutih aria-labelledby="judul-top-anggota" className="min-w-[320px] flex-[2]">
      <KepalaKartu id="judul-top-anggota" judul="Top Anggota" keterangan={`${labelPeriodePeringkat(period)}, menurut ${urut === 'poin' ? 'poin yang diperoleh' : 'berat setoran terverifikasi'}.`} aksi={<TautanKartu href={`/admin/peringkat?periode=${period}${urut === 'poin' ? '&urutan=poin' : ''}`}>Lihat semua</TautanKartu>} />
      {q.isPending ? (
        <Kerangka label="Memuat top anggota">
          <Batang className="h-[220px] w-full" />
        </Kerangka>
      ) : q.isError ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Top anggota tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : items.length === 0 ? (
        <KosongKartu>Belum ada anggota yang masuk peringkat.</KosongKartu>
      ) : (
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="bg-krem-50">
              <th scope="col" className={cn(kepala, 'rounded-l-[10px]')}>
                Peringkat
              </th>
              <th scope="col" className={kepala}>
                Anggota
              </th>
              <th scope="col" className={cn(kepala, 'rounded-r-[10px] text-right')}>
                Poin
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((e) => (
              <tr key={e.membershipId} className="h-[54px] border-b border-krem-200 last:border-b-0">
                <td className="px-3">
                  <LencanaPeringkat rank={e.rank} />
                </td>
                <th scope="row" className="min-w-0 px-3 font-normal">
                  <span className="block truncate font-semibold text-tinta-900">{e.name}</span>
                  <span className="block truncate text-xs text-tinta-700">{e.komunitasName}</span>
                </th>
                <td className="px-3 text-right font-bold text-tinta-900">{formatNumber(e.lifetimePoints)} poin</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {urut === 'poin' && pengecualian ? (
        <p role="note" className="rounded-r1-12 bg-kuning-100 p-3 text-xs text-kuning-900">
          {pengecualian}
        </p>
      ) : null}
    </KartuPutih>
  );
}
