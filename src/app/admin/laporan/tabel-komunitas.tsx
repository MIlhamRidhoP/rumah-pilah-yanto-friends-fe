'use client';

import * as React from 'react';
import { Download } from 'lucide-react';
import type { ReportByKomunitas, ReportByKomunitasItem } from '@green-community/types';
import { cn } from '@/lib/utils';
import { formatNumber, formatRupiah } from '@/lib/format';
import { Lencana, SelUtama, TabelInteraktif, Tombol, useStateTabelUrl, type KolomInteraktif } from '@/components/admin-1';
import { Batang, GalatKartu, KepalaKartu, Kerangka, KosongKartu } from '../dashboard/bagian';
import { kg1, pesanGalat } from './data';

interface Kueri {
  isPending: boolean;
  isError: boolean;
  data?: ReportByKomunitas;
  error: unknown;
  refetch: () => unknown;
}

const tglPendek = (iso: string) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso));

function ChipVs({ d }: { d: ReportByKomunitasItem['delta']['beratKg'] }) {
  if (d.percent === null) return <Lencana varian="sukses">Baru</Lencana>;
  if (d.percent === 0) return <Lencana varian="nonaktif">0%</Lencana>;
  const nilai = `${d.percent > 0 ? '+' : '−'}${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(Math.abs(d.percent))}%`;
  return <Lencana varian={d.percent > 0 ? 'sukses' : 'bahaya'}>{nilai}</Lencana>;
}

/**
 * Tabel Perbandingan komunitas (frame 151900/259168; C4 GET /reports/by-komunitas). Cari, urut, halaman, dan Atur kolom dikerjakan di FE
 * atas seluruh daftar (BE mengirim semua komunitas dalam cakupan). "vs periode lalu" = delta berat dari BE terhadap rentang sama panjang.
 */
export function TabelKomunitas({ q, filterRingkas, onEkspor }: { q: Kueri; filterRingkas?: string; onEkspor: () => void }) {
  const state = useStateTabelUrl({ awalan: 'k', ukuranHalaman: 8, urutBawaan: { kolom: 'berat', arah: 'desc' } });
  const semua = React.useMemo(() => q.data?.items ?? [], [q.data]);

  const nilai = (b: ReportByKomunitasItem, kolom: string): number | string => {
    switch (kolom) {
      case 'nama':
        return b.name.toLowerCase();
      case 'berat':
        return b.beratKg;
      case 'setoran':
        return b.setoran;
      case 'anggota':
        return b.anggotaBersetor;
      case 'poin':
        return b.poin;
      case 'rp':
        return b.rpBelumDiselesaikan;
      default:
        return b.delta.beratKg.percent ?? Number.POSITIVE_INFINITY;
    }
  };

  const tersaring = React.useMemo(() => {
    const kata = state.cari.trim().toLowerCase();
    const hasil = kata ? semua.filter((b) => `${b.name} ${b.kecamatan}`.toLowerCase().includes(kata)) : [...semua];
    const u = state.urut ?? { kolom: 'berat', arah: 'desc' as const };
    hasil.sort((a, b) => {
      const x = nilai(a, u.kolom);
      const y = nilai(b, u.kolom);
      const c = typeof x === 'string' && typeof y === 'string' ? x.localeCompare(y, 'id') : (x as number) - (y as number);
      return u.arah === 'asc' ? c : -c;
    });
    return hasil;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semua, state.cari, state.urut]);

  const baris = tersaring.slice((state.halaman - 1) * state.ukuranHalaman, state.halaman * state.ukuranHalaman);
  const maks = Math.max(1, ...semua.map((b) => b.beratKg));

  const kolom: KolomInteraktif<ReportByKomunitasItem>[] = [
    { id: 'nama', label: 'Komunitas', lebar: 'flex-[1.4]', sortable: true, render: (b) => <SelUtama judul={b.name} keterangan={b.kecamatan} /> },
    {
      id: 'berat',
      label: 'Berat sampah',
      lebar: 'flex-[1.6]',
      sortable: true,
      render: (b) => (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-tinta-900">{kg1(b.beratKg)}</span>
          <div className="h-2 rounded-full bg-krem-200" role="img" aria-label={`${b.name}: ${kg1(b.beratKg)}`}>
            <div className="h-2 rounded-full bg-hutan-700" style={{ width: `${(b.beratKg / maks) * 100}%` }} />
          </div>
        </div>
      )
    },
    { id: 'setoran', label: 'Setoran', lebar: 'w-[80px] shrink-0', sortable: true, render: (b) => <span className="text-sm text-tinta-900">{formatNumber(b.setoran)}</span> },
    { id: 'anggota', label: 'Anggota', lebar: 'w-[80px] shrink-0', sortable: true, render: (b) => <span className="text-sm text-tinta-900">{formatNumber(b.anggotaBersetor)}</span> },
    { id: 'poin', label: 'Poin diberikan', lebar: 'w-[120px] shrink-0', sortable: true, render: (b) => <span className="text-sm text-tinta-900">{b.poin > 0 ? `${formatNumber(b.poin)} poin` : '–'}</span> },
    { id: 'rp', label: 'Rupiah belum selesai', lebar: 'w-[140px] shrink-0', sortable: true, render: (b) => <span className="text-sm text-tinta-900">{b.rpBelumDiselesaikan > 0 ? `Rp ${formatRupiah(b.rpBelumDiselesaikan)}` : '–'}</span> },
    {
      id: 'vs',
      label: q.data ? `vs ${tglPendek(q.data.previous.dateFrom)}` : 'vs lalu',
      lebar: 'w-[90px] shrink-0',
      sortable: true,
      render: (b) => <ChipVs d={b.delta.beratKg} />
    }
  ];

  return (
    <section aria-labelledby="judul-banding" className="flex flex-col gap-4 rounded-r1-20 bg-kartu p-5">
      <KepalaKartu
        id="judul-banding"
        judul="Perbandingan komunitas"
        keterangan={q.data ? `Diurutkan menurut ${state.urut ? 'kolom pilihan' : 'berat'}, ${tglPendek(q.data.dateFrom)}–${tglPendek(q.data.dateTo)}. Perbandingan memakai ${tglPendek(q.data.previous.dateFrom)}–${tglPendek(q.data.previous.dateTo)}.${filterRingkas ? ` ${filterRingkas}` : ''}` : undefined}
      />
      {q.isPending ? (
        <Kerangka label="Memuat perbandingan komunitas">
          <Batang className="h-[200px] w-full" />
        </Kerangka>
      ) : q.isError ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Perbandingan komunitas tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : semua.length === 0 ? (
        <KosongKartu>Belum ada komunitas dengan aktivitas pada periode ini.</KosongKartu>
      ) : (
        <TabelInteraktif
          className={cn('-mx-1')}
          idTabel="laporan-perbandingan-komunitas"
          labelTabel="Perbandingan komunitas"
          kolom={kolom}
          baris={baris}
          kunci={(b) => b.komunitasId}
          state={state}
          total={tersaring.length}
          satuan="komunitas"
          kosong={{ judul: 'Tidak ada komunitas', keterangan: 'Belum ada komunitas pada periode ini.' }}
          cari={{ label: 'Cari komunitas' }}
          aksiBar={
            <Tombol varian="sekunder" onClick={onEkspor}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Ekspor
            </Tombol>
          }
        />
      )}
    </section>
  );
}
