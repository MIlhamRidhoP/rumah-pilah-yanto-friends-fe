'use client';

import * as React from 'react';
import { formatNumber, formatRupiah } from '@/lib/format';
import { Batang, GalatKartu, KartuPutih, KepalaKartu, Kerangka, KosongKartu, TautanKartu } from '../dashboard/bagian';
import { kg1, pesanGalat, type LaporanOlahan, type LaporanPenjualan } from './data';

interface Kueri<T> {
  isPending: boolean;
  isError: boolean;
  data?: T;
  error: unknown;
  refetch: () => unknown;
}

function Baris({ nama, nilai, bagian }: { nama: string; nilai: string; bagian: number }) {
  return (
    <li className="flex min-h-11 items-center gap-3">
      <span className="w-32 shrink-0 truncate text-sm font-semibold text-tinta-900">{nama}</span>
      <div className="h-2 min-w-0 flex-1 rounded-full bg-krem-50" aria-hidden="true">
        <div className="h-2 rounded-full bg-hutan-700" style={{ width: `${Math.max(2, bagian * 100)}%` }} />
      </div>
      <span className="w-28 shrink-0 text-right text-sm font-semibold text-tinta-900">{nilai}</span>
    </li>
  );
}

/** Kartu Penjualan (C5 GET /reports/sales): total penjualan, kg, nilai, dan kg per jenis teratas. Periode sama dengan laporan. */
export function KartuPenjualan({ q, labelPeriode }: { q: Kueri<LaporanPenjualan>; labelPeriode: string }) {
  const d = q.data;
  const maks = Math.max(1, ...(d?.perJenis ?? []).map((j) => j.kg));
  return (
    <KartuPutih aria-labelledby="judul-penjualan" className="min-w-[300px] flex-1">
      <KepalaKartu id="judul-penjualan" judul="Penjualan" keterangan={`Penjualan sampah terpilah ${labelPeriode}, tidak termasuk yang dibatalkan.`} aksi={<TautanKartu href="/admin/penjualan">Buka Penjualan</TautanKartu>} />
      {q.isPending ? (
        <Kerangka label="Memuat penjualan">
          <Batang className="h-[140px] w-full" />
        </Kerangka>
      ) : q.isError || !d ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Penjualan tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : d.total.penjualan === 0 ? (
        <KosongKartu>Belum ada penjualan pada periode ini.</KosongKartu>
      ) : (
        <>
          <p className="flex flex-wrap items-baseline gap-2">
            <span className="text-[28px] font-bold leading-[34px] text-hutan-900">Rp {formatRupiah(d.total.nilai)}</span>
            <span className="text-sm text-tinta-700">
              dari {formatNumber(d.total.penjualan)} penjualan, {kg1(d.total.kg)}
            </span>
          </p>
          <ul className="flex flex-col">
            {d.perJenis.slice(0, 5).map((j) => (
              <Baris key={j.sku} nama={j.name} nilai={kg1(j.kg)} bagian={j.kg / maks} />
            ))}
          </ul>
        </>
      )}
    </KartuPutih>
  );
}

/** Kartu Olahan (C5 GET /reports/processing): total catatan dan kg olahan, kg per jenis olahan teratas. */
export function KartuOlahan({ q, labelPeriode }: { q: Kueri<LaporanOlahan>; labelPeriode: string }) {
  const d = q.data;
  const maks = Math.max(1, ...(d?.perJenis ?? []).map((j) => j.kg));
  return (
    <KartuPutih aria-labelledby="judul-olahan" className="min-w-[300px] flex-1">
      <KepalaKartu id="judul-olahan" judul="Olahan" keterangan={`Hasil olahan komunitas ${labelPeriode} menurut tanggal produksi.`} aksi={<TautanKartu href="/admin/pengolahan">Buka Pengolahan</TautanKartu>} />
      {q.isPending ? (
        <Kerangka label="Memuat olahan">
          <Batang className="h-[140px] w-full" />
        </Kerangka>
      ) : q.isError || !d ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Olahan tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : d.total.catatan === 0 ? (
        <KosongKartu>Belum ada catatan olahan pada periode ini.</KosongKartu>
      ) : (
        <>
          <p className="flex flex-wrap items-baseline gap-2">
            <span className="text-[28px] font-bold leading-[34px] text-hutan-900">{kg1(d.total.kg)}</span>
            <span className="text-sm text-tinta-700">dari {formatNumber(d.total.catatan)} catatan</span>
          </p>
          <ul className="flex flex-col">
            {d.perJenis.slice(0, 5).map((j) => (
              <Baris key={j.name} nama={j.name} nilai={kg1(j.kg)} bagian={j.kg / maks} />
            ))}
          </ul>
        </>
      )}
    </KartuPutih>
  );
}
