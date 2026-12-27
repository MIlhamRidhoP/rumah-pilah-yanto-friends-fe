'use client';

import Link from 'next/link';
import { Gift, Receipt, ShieldAlert, Users, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatNumber } from '@/lib/format';
import { Lencana } from '@/components/admin-1';
import { useAntrean, useTotalAntrean, type AntreanTindakan, type KelompokAntrean } from '@/components/admin-shell-1/antrean';
import { Batang, GalatKartu, Kerangka, KartuPutih, KepalaKartu, TautanKartu } from './bagian';
import { pesanGalat } from './data';

interface Jenis {
  kunci: keyof AntreanTindakan;
  label: string;
  ikon: LucideIcon;
  lingkar: string;
  href: string;
  tombol: string;
  /** Aturan pemicu (node 150146..150149) hanya bila BE memang memakainya. */
  aturan?: string;
}

// Kartu "Anomali" (node 149575) kini ada terpisah: KartuAnomali di kartu-baru.tsx (GET /admin/action-queue/items).
const JENIS: Jenis[] = [
  { kunci: 'setoranMenunggu', label: 'Setoran menunggu', ikon: Receipt, lingkar: 'bg-kuning-100', href: '/admin/transaksi', tombol: 'Tinjau', aturan: 'Lebih dari 48 jam = perlu perhatian' },
  { kunci: 'pendaftaranKomunitas', label: 'Pendaftaran komunitas', ikon: Users, lingkar: 'bg-kuning-100', href: '/admin/komunitas', tombol: 'Tinjau' },
  { kunci: 'penukaranHadiah', label: 'Penukaran hadiah', ikon: Gift, lingkar: 'bg-kuning-100', href: '/admin/hadiah', tombol: 'Tinjau', aturan: 'Digital dan partner hanya diproses Admin' },
  { kunci: 'moderasiFeed', label: 'Moderasi Feed', ikon: ShieldAlert, lingkar: 'bg-krem-200', href: '/admin/moderasi', tombol: 'Buka' }
];

const umurHari = (iso: string, sekarang: number) => Math.max(0, Math.floor((sekarang - new Date(iso).getTime()) / 86_400_000));

function keterangan(k: KelompokAntrean, sekarang: number): string {
  if (k.count === 0) return 'Tidak ada yang menunggu';
  const terlama = k.oldestAt ? `Terlama ${umurHari(k.oldestAt, sekarang) < 1 ? 'kurang dari 1 hari' : `${umurHari(k.oldestAt, sekarang)} hari`}` : '';
  return k.countOlderThan48h > 0 ? `${formatNumber(k.countOlderThan48h)} lebih dari 48 jam. ${terlama}` : terlama;
}

function Kartu({ j, k, sekarang }: { j: Jenis; k: KelompokAntrean; sekarang: number }) {
  const Ikon = j.ikon;
  // Sama dengan tingkat di halaman Antrean (BE items()): laporan moderasi lama = Mendesak, jenis lain yang lama = Perhatian.
  const lama = k.countOlderThan48h > 0;
  const mendesak = lama && j.kunci === 'moderasiFeed';
  return (
    <li className="flex min-w-[170px] flex-1 flex-col gap-2 rounded-r1-16 bg-krem-50 p-4">
      <div className="flex items-center gap-2">
        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]', j.lingkar)} aria-hidden="true">
          <Ikon className="h-5 w-5 text-hutan-900" strokeWidth={2} />
        </span>
        <span className="text-[13px] font-semibold leading-4 text-tinta-900">{j.label}</span>
      </div>
      <div className="min-h-[22px]">
        {mendesak ? <Lencana varian="bahaya">{formatNumber(k.countOlderThan48h)} mendesak</Lencana> : lama ? <Lencana varian="peringatan">{formatNumber(k.countOlderThan48h)} perlu perhatian</Lencana> : k.count > 0 ? <Lencana varian="peringatan">Menunggu</Lencana> : null}
      </div>
      <p className="text-[34px] font-bold leading-[42px] text-hutan-900">{formatNumber(k.count)}</p>
      <p className="min-h-8 text-[13px] leading-4 text-tinta-700">{keterangan(k, sekarang)}</p>
      <p className="min-h-8 text-xs font-medium leading-4 text-tinta-700">{j.aturan ?? ''}</p>
      <Link
        href={j.href}
        aria-label={`${j.tombol} ${j.label.toLowerCase()}, ${formatNumber(k.count)} butir`}
        className="inline-flex h-11 items-center justify-center rounded-r1-12 border border-hutan-700 bg-kartu px-4 text-sm font-semibold text-hutan-700 hover:bg-krem-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
      >
        {k.count > 0 && j.tombol === 'Tinjau' ? `${j.tombol} ${formatNumber(k.count)}` : j.tombol}
      </Link>
    </li>
  );
}

/** Kartu "Perlu tindakan Admin" (node 149553). Data: GET /admin/action-queue lewat useAntrean (dipakai bersama sidebar). */
export function KartuAntrean() {
  const q = useAntrean();
  const total = useTotalAntrean();
  const sekarang = q.dataUpdatedAt || Date.now();
  return (
    <KartuPutih aria-labelledby="judul-antrean">
      <KepalaKartu
        id="judul-antrean"
        judul="Perlu tindakan Admin"
        tengah={total.data !== undefined ? <Lencana varian={total.data > 0 ? 'peringatan' : 'sukses'}>{formatNumber(total.data)} butir menunggu</Lencana> : undefined}
        aksi={<TautanKartu href="/admin/antrean">Lihat semua antrean</TautanKartu>}
      />
      {q.isPending ? (
        <Kerangka label="Memuat antrean tindakan">
          <div className="flex gap-3">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex h-[250px] flex-1 flex-col gap-3 rounded-r1-16 bg-krem-50 p-4">
                <Batang className="h-9 w-32" />
                <Batang className="h-8 w-16" />
                <Batang className="h-3 w-full" />
              </div>
            ))}
          </div>
        </Kerangka>
      ) : q.isError ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Antrean tindakan tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : (
        <ul className="flex flex-wrap gap-3" aria-label="Antrean per jenis">
          {JENIS.map((j) => (
            <Kartu key={j.kunci} j={j} k={q.data[j.kunci]} sekarang={sekarang} />
          ))}
        </ul>
      )}
    </KartuPutih>
  );
}
