'use client';

import * as React from 'react';
import Link from 'next/link';
import { Home, Recycle, Users, Wallet, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatNumber, formatRupiah } from '@/lib/format';
import { Batang, GalatKartu, Kerangka } from './bagian';
import { pesanGalat, persenBertanda, useKpi, useRupiahBelumSelesai, type MetrikKpi } from './data';

/** Garis tren kecil dari deret enam bulan GET /dashboard/kpis. Dekoratif; angkanya dibacakan di teks kartu. */
function Sparkline({ data, gelap }: { data: number[]; gelap: boolean }) {
  if (data.length < 2) return <div className="h-[18px]" aria-hidden="true" />;
  const maks = Math.max(...data);
  const min = Math.min(...data);
  const rentang = maks - min || 1;
  const w = 198;
  const h = 18;
  const titik = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - 2 - ((v - min) / rentang) * (h - 4)}`).join(' ');
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <polyline points={titik} fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={gelap ? 'stroke-limau-400' : 'stroke-daun-600'} />
    </svg>
  );
}

function Delta({ nilai, gelap }: { nilai: number; gelap: boolean }) {
  const turun = nilai < 0;
  return (
    <span
      className={cn(
        'inline-flex h-[22px] items-center rounded-[11px] px-2 text-xs font-bold',
        turun ? 'bg-bahaya-100 text-bahaya-600' : gelap ? 'bg-limau-400 text-limau-900' : 'bg-daun-100 text-hutan-900'
      )}
    >
      {persenBertanda(nilai)}
    </span>
  );
}

interface PropsKpi {
  gelap?: boolean;
  ikon: LucideIcon;
  label: string;
  angka: string;
  satuan?: string;
  metrik?: MetrikKpi;
  pembanding: string;
  /** Kartu menjadi tautan ke daftar atau laporan yang sesuai. */
  href?: string;
}

/** Kartu KPI (node 149701 gelap, 149635 terang): 240 lebar minimum, radius 20, padding 20, gap 12. */
function Kpi({ gelap = false, ikon: Ikon, label, angka, satuan, metrik, pembanding, href }: PropsKpi) {
  return (
    <li className={cn('relative flex min-h-[236px] min-w-[220px] flex-1 flex-col gap-3 rounded-r1-20 p-5', gelap ? 'bg-hutan-900' : 'bg-kartu')}>
      <div className="flex items-center gap-[10px]">
        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-r1-12', gelap ? 'bg-hutan-700' : 'bg-daun-100')} aria-hidden="true">
          <Ikon className={cn('h-6 w-6', gelap ? 'text-white' : 'text-hutan-900')} strokeWidth={2} />
        </span>
        <span className={cn('text-sm font-semibold leading-[17px]', gelap ? 'text-hutan-100' : 'text-tinta-700')}>{label}</span>
      </div>
      <p className="flex items-baseline gap-2">
        <span className={cn('text-[34px] font-bold leading-[42px]', gelap ? 'text-white' : 'text-tinta-900')}>{angka}</span>
        {satuan ? <span className={cn('text-sm font-medium', gelap ? 'text-hutan-100' : 'text-tinta-700')}>{satuan}</span> : null}
      </p>
      {metrik ? <Sparkline data={metrik.trend} gelap={gelap} /> : <div className="h-[18px]" aria-hidden="true" />}
      <div className="flex flex-wrap items-center gap-2">
        {metrik ? <Delta nilai={metrik.deltaPercent} gelap={gelap} /> : null}
        <span className={cn('min-w-0 flex-1 text-xs leading-[15px]', gelap ? 'text-hutan-100' : 'text-tinta-500')}>{pembanding}</span>
      </div>
      {href ? (
        <Link
          href={href}
          aria-label={`${label}: buka rincian`}
          className="absolute inset-0 rounded-r1-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
        />
      ) : null}
    </li>
  );
}

function berat(kg: number): { angka: string; satuan: string } {
  if (kg >= 1000) return { angka: formatNumber(Math.round(kg / 100) / 10), satuan: 'ton' };
  return { angka: formatNumber(Math.round(kg * 10) / 10), satuan: 'kg' };
}

/**
 * Baris KPI (node 149634). Empat kartu dari data nyata: GET /dashboard/kpis (sampah, anggota, komunitas; delta dan tren enam bulan dari BE)
 * dan GET /reports/summary (rupiah belum diselesaikan bulan ini). Kartu "Poin diberikan" (node 149679) disembunyikan: BUTUH KEPUTUSAN.
 * Periode mengikuti pemilih di header (dateFrom/dateTo ke /dashboard/kpis dan /reports/summary); kosong = bulan berjalan. Tiap kartu menaut ke daftarnya.
 */
export function BarisKpi() {
  const kpi = useKpi();
  const rp = useRupiahBelumSelesai();

  if (kpi.isPending) {
    return (
      <Kerangka label="Memuat ringkasan angka" className="">
        <div className="flex flex-wrap gap-6">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex h-[236px] min-w-[220px] flex-1 flex-col gap-3 rounded-r1-20 bg-kartu p-5">
              <Batang className="h-10 w-40" />
              <Batang className="h-9 w-24" />
              <Batang className="h-[18px] w-full" />
              <Batang className="h-4 w-40" />
            </div>
          ))}
        </div>
      </Kerangka>
    );
  }
  if (kpi.isError) {
    return <GalatKartu pesan={pesanGalat(kpi.error, 'Ringkasan angka tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void kpi.refetch()} />;
  }

  const d = kpi.data;
  const b = berat(d.totalWasteWeightKgThisMonth.value);
  return (
    <ul aria-label="Ringkasan angka" className="flex flex-wrap gap-6">
      <Kpi
        gelap
        ikon={Recycle}
        href="/admin/laporan"
        label="Sampah terkelola"
        angka={b.angka}
        satuan={b.satuan}
        metrik={d.totalWasteWeightKgThisMonth}
        pembanding={`bulan ini, ${formatNumber(d.totalTransactionsThisMonth)} setoran. Dibanding bulan lalu penuh`}
      />
      <Kpi href="/admin/pengguna" ikon={Users} label="Anggota aktif" angka={formatNumber(d.totalAnggota.value)} satuan="anggota" metrik={d.totalAnggota} pembanding={`vs bulan lalu. ${formatNumber(d.totalPetugas)} Petugas aktif`} />
      <Kpi
        href="/admin/komunitas"
        ikon={Home}
        label="Komunitas aktif"
        angka={formatNumber(d.totalKomunitas.value)}
        satuan="komunitas"
        metrik={d.totalKomunitas}
        pembanding={`vs bulan lalu. ${formatNumber(d.totalKomunitasPendingVerification)} menunggu verifikasi`}
      />
      <Kpi
        href="/admin/transaksi"
        ikon={Wallet}
        label="Rupiah belum selesai"
        angka={rp.data ? `Rp ${formatRupiah(rp.data.totalCashPending)}` : rp.isError ? 'Gagal dimuat' : 'Memuat'}
        pembanding={rp.isError ? pesanGalat(rp.error, 'Coba muat ulang halaman.') : 'setoran terverifikasi bulan ini yang belum diselesaikan'}
      />
    </ul>
  );
}
