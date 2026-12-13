'use client';

import * as React from 'react';
import Link from 'next/link';
import { CalendarDays, Check, ChevronRight, TriangleAlert } from 'lucide-react';
import { KeadaanGagal1 } from '@/components/pwa-1/elemen';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { tanggalWib, useStatistikPetugas, type StatistikPetugas } from '@/hooks/use-olahan';
import { formatKg, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

/*
 * Statistik Petugas 1.0 (halaman 32388, Statistik Normal 45131, Gagal 48560, Memuat 48455). Ukuran dari node: isi padding 8/16/24/16 jarak 14;
 * tab 2 item tinggi 48 (aktif garis daun/600, huruf 15/700 hutan/700; biasa garis krem/200, 15/600 tinta/500); kartu grafik radius 24 padding 16 jarak 8
 * garis pasir/200; batang lebar 13 (tinggi maks 150, radius atas 4, hutan/700; nol = 2 pasir/200); nilai dan hari huruf 12; baris ringkasan 64 radius 16
 * padding 12 jarak 12, lingkar ikon 40. Pagar peran: layout /app/pendataan. Data: GET komunitas/:id/petugas-stats (hanya setoran yang dicatat pemanggil; tanggal WIB).
 */

type Rentang = 'tujuh' | 'bulan';

const HARI_SINGKAT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BULAN_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const TINGGI_BATANG_MAKS = 150;

function geserHari(yyyyMmDd: string, hari: number): string {
  const d = new Date(`${yyyyMmDd}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + hari);
  return d.toISOString().slice(0, 10);
}

function bagianTanggal(yyyyMmDd: string) {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  const hari = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m, d, hari };
}

function rentangLabel(from: string, to: string): string {
  const a = bagianTanggal(from);
  const b = bagianTanggal(to);
  if (a.y === b.y && a.m === b.m) return `${a.d}–${b.d} ${BULAN_SINGKAT[b.m - 1]} ${b.y}`;
  return `${a.d} ${BULAN_SINGKAT[a.m - 1]} – ${b.d} ${BULAN_SINGKAT[b.m - 1]} ${b.y}`;
}

function hitungRentang(rentang: Rentang): { from: string; to: string } {
  const to = tanggalWib();
  return { to, from: rentang === 'tujuh' ? geserHari(to, -6) : `${to.slice(0, 7)}-01` };
}

const PILIHAN: { id: Rentang; label: string }[] = [
  { id: 'tujuh', label: '7 hari terakhir' },
  { id: 'bulan', label: 'Bulan ini' }
];

/** Tab / Bar 2 tab (node 32462): dua item tinggi 48 dengan garis bawah 1 (aktif daun/600, biasa krem/200). */
function TabRentang1({ nilai, onUbah }: { nilai: Rentang; onUbah: (r: Rentang) => void }) {
  return (
    <div role="tablist" aria-label="Rentang statistik" className="flex">
      {PILIHAN.map((p) => {
        const aktif = p.id === nilai;
        return (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={aktif}
            onClick={() => onUbah(p.id)}
            className={cn(
              'h-12 flex-1 border-b px-2 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
              aktif ? 'border-daun-600 font-bold text-hutan-700' : 'border-krem-200 font-semibold text-tinta-500'
            )}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}

/** Memuat (frame 48455): kerangka kartu grafik 260 (radius 20) dan empat baris 64 (radius 16), warna pasir/200. */
function MemuatStatistik1() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3.5">
      <span className="sr-only">Memuat statistik</span>
      <div className="h-[260px] rounded-r1-20 bg-pasir-200 motion-safe:animate-pulse" />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-16 rounded-r1-16 bg-pasir-200 motion-safe:animate-pulse" />
      ))}
    </div>
  );
}

function GrafikBatang1({ data, rentang }: { data: StatistikPetugas['perDay']; rentang: Rentang }) {
  const puncak = Math.max(0, ...data.map((d) => d.kg));
  const tujuh = rentang === 'tujuh';
  const ringkas = data.map((d) => {
    const b = bagianTanggal(d.date);
    return `${HARI_SINGKAT[b.hari]} ${b.d} ${BULAN_SINGKAT[b.m - 1]} ${formatKg(d.kg)} kg`;
  });
  return (
    <div role="img" aria-label={`Berat setoran yang Anda catat per hari: ${ringkas.join(', ')}`} className={cn('flex items-end', tujuh ? 'justify-between gap-1' : 'gap-0.5')}>
      {data.map((d, i) => {
        const b = bagianTanggal(d.date);
        const tinggi = d.kg > 0 && puncak > 0 ? Math.max(2, Math.round((d.kg / puncak) * TINGGI_BATANG_MAKS)) : 2;
        // Bulan ini: sampai 31 batang, jadi nilai disembunyikan dan tanggal hanya tiap 5 hari (12 px tidak muat per hari).
        const labelHari = tujuh ? HARI_SINGKAT[b.hari] : i % 5 === 0 || i === data.length - 1 ? String(b.d) : '';
        return (
          <div key={d.date} aria-hidden="true" className={cn('flex flex-col items-center gap-1', tujuh ? 'w-[42px]' : 'min-w-0 flex-1')}>
            {tujuh ? <span className="text-xs font-bold leading-[15px] text-tinta-900">{formatKg(d.kg)}</span> : null}
            <span className={cn('rounded-t-[4px]', tujuh ? 'w-[13px]' : 'w-full max-w-[13px]', d.kg > 0 ? 'bg-hutan-700' : 'bg-pasir-200')} style={{ height: tinggi }} />
            <span className="h-[15px] whitespace-nowrap text-xs leading-[15px] text-tinta-500">{labelHari}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Baris ringkasan (node 45192, 48445, 45201, 45212): putih radius 16, padding 12, jarak 12; lingkar ikon 40, label 15/700, nilai 14, penjelasan 12. */
function BarisRingkasan1({ href, ikon, latar, label, nilai, penjelasan }: { href: string; ikon: React.ReactNode; latar: string; label: string; nilai: string; penjelasan?: string }) {
  return (
    <Link href={href} className="flex min-h-16 items-center gap-3 rounded-r1-16 bg-kartu p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
      <span aria-hidden="true" className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-hutan-900', latar)}>
        {ikon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] font-bold leading-[18px] text-tinta-900">{label}</span>
        <span className="text-sm text-tinta-500">{nilai}</span>
        {penjelasan ? <span className="text-xs text-tinta-500">{penjelasan}</span> : null}
      </span>
      <ChevronRight className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" />
    </Link>
  );
}

/** Statistik kerja Petugas (rute /app/pendataan/statistik): grafik batang per hari dan ringkasan setoran yang dicatat sendiri. */
export function StatistikPetugas1() {
  const { membership } = useActiveMembership();
  const [rentang, setRentang] = React.useState<Rentang>('tujuh');
  const { from, to } = React.useMemo(() => hitungRentang(rentang), [rentang]);
  const stat = useStatistikPetugas(from, to);

  let isi: React.ReactNode;
  if (!membership || stat.isLoading) {
    isi = <MemuatStatistik1 />;
  } else if (stat.isError || !stat.data) {
    isi = (
      <KeadaanGagal1
        judul="Statistik belum bisa dimuat"
        keterangan={`Angka ${rentang === 'tujuh' ? '7 hari terakhir' : 'bulan ini'} belum bisa diambil. Periksa koneksi, lalu coba lagi.`}
        onCobaLagi={() => void stat.refetch()}
      />
    );
  } else {
    const d = stat.data;
    isi = (
      <>
        <section aria-labelledby="stat-grafik" className="flex flex-col gap-2 rounded-r1-24 border border-pasir-200 bg-kartu p-4">
          <h2 id="stat-grafik" className="text-[17px] font-bold leading-[21px] text-tinta-900">
            Setoran per hari
          </h2>
          <p className="text-[13px] leading-4 text-tinta-500">
            Setoran yang Anda catat per hari, kg · {rentangLabel(d.from, d.to)} (total {formatKg(d.total.kg)} kg).
          </p>
          <div className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-3 w-3 rounded-[3px] bg-hutan-700" />
            <span className="text-xs text-tinta-900">Setoran dicatat</span>
          </div>
          <GrafikBatang1 data={d.perDay} rentang={rentang} />
          {d.total.count === 0 ? <p className="text-xs text-tinta-500">Belum ada setoran yang Anda catat pada rentang ini.</p> : null}
        </section>

        {d.kertas.count > 0 ? (
          <BarisRingkasan1 href="/app/rekap" ikon={<Check className="h-6 w-6" />} latar="bg-daun-100" label="Input dari kertas" nilai={`${formatNumber(d.kertas.count)} setoran · ${formatKg(d.kertas.kg)} kg`} />
        ) : null}
        <BarisRingkasan1
          href="/app/riwayat"
          ikon={<Check className="h-6 w-6" />}
          latar="bg-daun-100"
          label="Setoran dicatat"
          nilai={`${formatNumber(d.total.count)} setoran · ${formatKg(d.total.kg)} kg`}
          penjelasan={`= ${formatNumber(d.langsung.count)} catat langsung ${formatKg(d.langsung.kg)} kg + ${formatNumber(d.kertas.count)} input dari kertas ${formatKg(d.kertas.kg)} kg`}
        />
        <BarisRingkasan1 href="/app/verifikasi" ikon={<TriangleAlert className="h-6 w-6 text-kuning-900" />} latar="bg-kuning-100" label="Menunggu verifikasi" nilai={`${formatNumber(d.menunggu.count)} setoran · ${formatKg(d.menunggu.kg)} kg`} />
        <BarisRingkasan1 href="/app/rekap" ikon={<CalendarDays className="h-6 w-6 text-daun-600" />} latar="bg-langit-100" label="Sesi sudah dicek" nilai={`${formatNumber(d.sesi.dicek)} dari ${formatNumber(d.sesi.total)} sesi`} />
      </>
    );
  }

  return (
    <>
      <AppBarDetail1 judul="Statistik" />
      <div className="flex flex-col gap-3.5 px-4 pb-6 pt-2">
        <TabRentang1 nilai={rentang} onUbah={setRentang} />
        {isi}
      </div>
    </>
  );
}
