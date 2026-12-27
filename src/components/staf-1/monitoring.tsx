'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronRight, ClipboardCheck, ShieldAlert, Wallet } from 'lucide-react';
import type { MonitoringData } from '@green-community/types';
import { AppBarDetail1, Banner1, KeadaanGagal1, KeadaanKosong1, Lencana1, SheetBawah1, TabSub1, Tombol1 } from '@/components/pwa-1';
import { AngkaNaik1 } from '@/components/pwa-1/angka-naik';
import { GrafikBatang1 } from '@/components/pwa-1/grafik-batang';
import { idBarisJenis1, StripKomposisi1, useSorotJenis1 } from '@/components/pwa-1/strip-komposisi';
import { TarikSegarkan1 } from '@/components/pwa-1/tarik-segarkan';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { formatNumber, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { tanggalLokal1 } from './umum';

/*
 * Monitoring Pengurus 1.0 (section 19: Ringkasan 115308, Pilih rentang 119790, Tabungan beredar 118521, Komposisi 118427, Setoran per sesi 118352).
 * Data: GET komunitas/:id/monitoring?from&to (tabunganBeredar, perBulan, komposisi, total; maks 366 hari), GET komunitas/:id/weigh-sessions (grafik per sesi)
 * dan GET komunitas/:id/anomalies (jumlah belum ditinjau). Hanya PENGURUS (BE menolak peran lain); Petugas dan Anggota melihat layar akses ditolak.
 * BE 5889a26 melengkapi: diperbaruiPada, pembanding (minggu penuh, bulan lalu), menunggu (setoran, pencairan, sesi belum dicek, anomali), perBulan[].saldoAkhir dan poinDibagikan;
 * semuanya kini dipakai (frame 115308, varian 119605 Poin saja dan 119695 Rupiah saja, Kosong 118758, Memuat 118732, Gagal sebagian 118802, Tabungan beredar 118521).
 * Tabungan beredar punya tab 3/6/12 bulan sendiri (bawaan 6; query monitoring terpisah, tidak memengaruhi tab rentang atas). Yang belum ada: perbandingan Hari ini/7 hari (pembanding BE tetap minggu dan bulan).
 * Grafik batang memakai komponen bersama pwa-1/grafik-batang (div, tanpa pustaka grafik); angka lengkap tersedia untuk pembaca layar dan di tabel.
 */

interface SesiMonitoring {
  items: { date: string; transactionCount: number; totalWeightKg: number; totalValue: number; pendingCount?: number }[];
  summary: { sessionCount: number; transactionCount: number; totalWeightKg: number; totalValue: number; points?: number; pendingCount?: number };
}
/** Setoran terverifikasi: `transactionCount` BE ikut menghitung yang menunggu, sedangkan berat, nilai, dan poin tidak. */
const setoranSah = (s: { transactionCount: number; pendingCount?: number }) => s.transactionCount - (s.pendingCount ?? 0);
type Rentang = 'hari' | '7' | 'bulan' | 'rentang';
const PILIHAN_RENTANG: { id: Rentang; label: string }[] = [
  { id: 'hari', label: 'Hari ini' },
  { id: '7', label: '7 hari' },
  { id: 'bulan', label: 'Bulan ini' },
  { id: 'rentang', label: 'Rentang' }
];
type Preset = 'bulan' | '3' | '6' | '12' | 'sendiri';
const PILIHAN_PRESET: { id: Preset; label: string }[] = [
  { id: 'bulan', label: 'Bulan ini' },
  { id: '3', label: '3 bulan terakhir' },
  { id: '6', label: '6 bulan terakhir' },
  { id: '12', label: '12 bulan terakhir' },
  { id: 'sendiri', label: 'Pilih tanggal sendiri' }
];

type BulanTabungan = '3' | '6' | '12';
const PILIHAN_TABUNGAN: { id: BulanTabungan; label: string }[] = [
  { id: '3', label: '3 bulan' },
  { id: '6', label: '6 bulan' },
  { id: '12', label: '12 bulan' }
];

const NAMA_BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const geser = (hari: number) => {
  const d = new Date();
  d.setDate(d.getDate() - hari);
  return tanggalLokal1(d);
};
const awalBulanMundur = (n: number) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - n);
  return tanggalLokal1(d);
};
const tglPendek = (kunci: string) => {
  const [, m, d] = kunci.split('-');
  return `${Number(d)} ${NAMA_BULAN[Number(m) - 1]}`;
};
const tglHari = (kunci: string) => new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${kunci}T00:00:00Z`)).replace(',', ',');
const tglHariPenuh = (kunci: string) => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${kunci}T00:00:00Z`));
const labelBulan = (kunci: string) => `${NAMA_BULAN[Number(kunci.slice(5, 7)) - 1]} ${kunci.slice(0, 4)}`;
const persen = (n: number) => `${new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n)}%`;
const WARNA_JENIS = ['bg-limau-400', 'bg-tanah-500', 'bg-grafik-kertas-daun', 'bg-langit-700', 'bg-kuning-500', 'bg-hutan-100'];

function KartuAngka1({ label, nilai, sub, href }: { label: string; nilai: string; sub?: string; href?: string }) {
  const isi = (
    <>
      <p className="text-sm text-tinta-500">{label}</p>
      <p className="text-lg font-bold leading-[22px] text-hutan-700">{nilai}</p>
      {sub ? <p className="text-sm text-tinta-500">{sub}</p> : null}
    </>
  );
  const kelas = 'flex h-full min-w-0 flex-col gap-0.5 rounded-r1-16 border border-pasir-200 bg-kartu px-2.5 py-3';
  // Kartu tautan pintas: chevron kecil di pojok kanan atas dan efek tekan scale 0.98 (mati bila kurangi gerak).
  return href ? (
    <Link
      href={href}
      className={cn(kelas, 'relative min-h-11 pr-7 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 motion-safe:transition-transform motion-safe:active:scale-[0.98]')}
    >
      <ChevronRight aria-hidden="true" className="absolute right-2 top-3 h-4 w-4 text-tinta-500" />
      {isi}
    </Link>
  ) : (
    <div className={kelas}>{isi}</div>
  );
}

function BarisTindakan1({ href, ikon, judul, sub }: { href: string; ikon: React.ReactNode; judul: string; sub: string }) {
  return (
    <div className="flex items-center gap-3 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-limau-100 text-hutan-700">
        {ikon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold leading-5 text-tinta-900">{judul}</span>
        <span className="block text-sm text-tinta-500">{sub}</span>
      </span>
      <Link href={href} className="inline-flex h-12 shrink-0 items-center justify-center rounded-full border border-pasir-200 bg-kartu px-7 text-[15px] font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
        Buka
      </Link>
    </div>
  );
}

function SheetRentang1({ buka, onTutup, awal, onTerapkan }: { buka: boolean; onTutup: () => void; awal: { preset: Preset; dari: string; sampai: string }; onTerapkan: (p: { preset: Preset; dari: string; sampai: string }) => void }) {
  const [p, setP] = useState(awal);
  useEffect(() => {
    if (buka) setP(awal);
  }, [buka, awal]);
  const batas = awalBulanMundur(12);
  const galat =
    p.preset !== 'sendiri'
      ? null
      : !p.dari || !p.sampai
        ? 'Isi tanggal awal dan akhir.'
        : p.dari > p.sampai
          ? 'Tanggal awal tidak boleh setelah tanggal akhir.'
          : (new Date(p.sampai).getTime() - new Date(p.dari).getTime()) / 86_400_000 + 1 > 366
            ? 'Rentang maksimal 12 bulan.'
            : null;
  return (
    <SheetBawah1 buka={buka} onTutup={onTutup} judul="Pilih rentang" deskripsi="Maksimal 12 bulan. Tanggal dihitung menurut waktu Indonesia barat (WIB).">
      <div role="radiogroup" aria-label="Rentang" className="flex flex-col">
        {PILIHAN_PRESET.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={p.preset === o.id} onClick={() => setP((s) => ({ ...s, preset: o.id }))} className="flex min-h-12 items-center gap-3 text-left text-base font-semibold text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
            <span aria-hidden="true" className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2', p.preset === o.id ? 'border-daun-600' : 'border-pasir-200')}>
              {p.preset === o.id ? <span className="h-3 w-3 rounded-full bg-daun-600" /> : null}
            </span>
            {o.label}
          </button>
        ))}
      </div>
      {p.preset === 'sendiri' ? (
        <div className="flex gap-3">
          {(['dari', 'sampai'] as const).map((k) => (
            <label key={k} className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] font-bold text-tinta-900">
              {k === 'dari' ? 'Dari' : 'Sampai'}
              <input type="date" value={p[k]} min={batas} max={tanggalLokal1()} onChange={(e) => setP((s) => ({ ...s, [k]: e.target.value }))} className="h-12 rounded-r1-14 border border-pasir-200 bg-kartu px-3 text-sm text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700" />
            </label>
          ))}
        </div>
      ) : null}
      {galat ? (
        <p role="alert" className="text-sm font-semibold text-bahaya-600">
          {galat}
        </p>
      ) : null}
      <div className="flex gap-3 pt-1">
        <Tombol1 varian="garis" className="flex-1 px-4" onClick={onTutup}>
          Batal
        </Tombol1>
        <Tombol1 className="flex-1 px-4" disabled={!!galat} onClick={() => onTerapkan(p)}>
          Terapkan
        </Tombol1>
      </div>
    </SheetBawah1>
  );
}

/** Layar akses ditolak untuk selain Pengurus. */
export function TanpaHakPengurus1({ judul, keterangan }: { judul: string; keterangan: string }) {
  const router = useRouter();
  return (
    <div>
      <AppBarDetail1 judul={judul} onKembali={() => router.push('/app/lainnya')} />
      <div className="px-4">
        <KeadaanKosong1
          judul="Halaman ini khusus Pengurus"
          keterangan={keterangan}
          aksi={
            <Tombol1 varian="garis" className="w-auto" onClick={() => router.push('/app')}>
              Kembali ke Home
            </Tombol1>
          }
        />
      </div>
    </div>
  );
}

const NAMA_BULAN_PENUH = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const bulanPenuh = (kunci: string) => NAMA_BULAN_PENUH[Number(kunci.slice(5, 7)) - 1];
const kg2 = (n: number) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const namaHari = (kunci: string) => new Intl.DateTimeFormat('id-ID', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${kunci}T00:00:00Z`));
/** "8–14 Nov" atau "30 Nov–6 Des"; satu hari saja: "15 Nov". */
const rentangTanggal = (a: string, b: string) => {
  if (a === b) return tglPendek(a);
  if (a.slice(0, 7) === b.slice(0, 7)) return `${Number(a.slice(8, 10))}–${tglPendek(b)}`;
  return `${tglPendek(a)}–${tglPendek(b)}`;
};
const kunciWib = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
/** "hari ini pukul 15.30" (frame 115308); hari lain: "17 Nov pukul 15.30". Waktu WIB. */
function teksDiperbarui(iso: string): string {
  const d = new Date(iso);
  const jam = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta' }).format(d).replace(':', '.');
  const kunci = kunciWib(d);
  return `${kunci === kunciWib(new Date()) ? 'hari ini' : tglPendek(kunci)} pukul ${jam}`;
}
/** Kalimat "Dibanding minggu penuh sebelumnya" (frame 115308): minggu berjalan yang belum penuh tidak disebut turun. */
function kalimatMinggu(lalu: MonitoringData['pembanding']['mingguLalu'], jalan: MonitoringData['pembanding']['mingguBerjalan']): string {
  const awal = `Minggu ${rentangTanggal(lalu.mulai, lalu.akhir)}: ${kg2(lalu.kg)} kg. Minggu berjalan ${rentangTanggal(jalan.mulai, jalan.sampai)}: ${kg2(jalan.kg)} kg`;
  if (jalan.hariBerjalan < 7) return `${awal}, baru sampai ${namaHari(jalan.sampai)}${jalan.kg < lalu.kg ? ', jadi belum bisa disebut turun' : ''}.`;
  if (jalan.kg < lalu.kg) return `${awal}, turun ${kg2(lalu.kg - jalan.kg)} kg.`;
  if (jalan.kg > lalu.kg) return `${awal}, naik ${kg2(jalan.kg - lalu.kg)} kg.`;
  return `${awal}, sama.`;
}

/** Keadaan Memuat (frame 118732): kerangka per kartu, bukan pemutar. */
function KerangkaMonitoring1() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">Memuat monitoring</span>
      <div className="h-[198px] rounded-r1-24 bg-krem-200 motion-safe:animate-pulse" />
      <div className="grid grid-cols-2 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[86px] rounded-r1-16 bg-krem-200 motion-safe:animate-pulse" />
        ))}
      </div>
      <div className="h-20 rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-20 rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />
    </div>
  );
}

/** Tabungan beredar (frame 118521): saldo seluruh anggota, saldo akhir bulan (saldoAkhir BE), setoran dan penarikan per bulan, tautan pencairan. */
function TabunganBeredar1({ komunitasId }: { komunitasId: string | undefined }) {
  const api = useApi();
  const [bulanTab, setBulanTab] = useState<BulanTabungan>('6');
  // Query sendiri (kunci berawalan 'monitoring' agar ikut dimuat ulang): awal bulan N-1 bulan lalu sampai hari ini; tab rentang atas tidak ikut berubah.
  const dari = awalBulanMundur(Number(bulanTab) - 1);
  const sampai = tanggalLokal1();
  const q = useQuery({
    queryKey: ['monitoring', 'tabungan', komunitasId, dari, sampai],
    queryFn: () => api<MonitoringData>(`/komunitas/${komunitasId}/monitoring`, { query: { from: dari, to: sampai } }),
    enabled: !!komunitasId,
    placeholderData: keepPreviousData
  });
  const r = q.data;
  const tabTabungan = <TabSub1 label="Rentang saldo akhir bulan" nilai={bulanTab} pilihan={PILIHAN_TABUNGAN} besar onUbah={setBulanTab} />;
  if (!r) {
    return (
      <>
        {tabTabungan}
        {q.isError ? (
          <KeadaanGagal1 judul="Tabungan beredar belum bisa dimuat" keterangan="Periksa sambungan internet Anda, lalu coba lagi." onCobaLagi={() => void q.refetch()} />
        ) : (
          <div role="status" aria-busy="true" className="flex flex-col gap-3">
            <span className="sr-only">Memuat tabungan beredar</span>
            <div className="h-[140px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />
            <div className="h-[212px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />
          </div>
        )}
      </>
    );
  }
  const { tabunganBeredar: t, perBulan, menunggu } = r;
  const acuan = [...perBulan].reverse().find((b) => b.penuh && b.saldoAkhir !== null);
  const selisih = acuan && acuan.saldoAkhir !== null ? t.jumlah - acuan.saldoAkhir : null;
  const bulanSaldo = perBulan.filter((b) => b.saldoAkhir !== null);
  const pertama = bulanSaldo[0]?.bulan;
  const terakhir = bulanSaldo[bulanSaldo.length - 1]?.bulan;
  const keteranganBulan = pertama && terakhir ? (pertama.slice(0, 4) === terakhir.slice(0, 4) ? `${bulanPenuh(pertama)} sampai ${bulanPenuh(terakhir)} ${terakhir.slice(0, 4)}` : `${labelBulan(pertama)} sampai ${labelBulan(terakhir)}`) : '';
  return (
    <>
      {tabTabungan}
      <section aria-label="Saldo tabungan seluruh anggota" className="flex flex-col gap-1 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
        <p className="text-sm text-tinta-900">Saldo tabungan seluruh anggota</p>
        <p className="text-[32px] font-bold leading-[39px] text-hutan-700">Rp {formatRupiah(t.jumlah)}</p>
        {selisih !== null && acuan ? (
          <p className="text-sm text-tinta-900">
            {selisih === 0 ? 'Sama dengan' : selisih > 0 ? `Naik Rp ${formatRupiah(selisih)} dari` : `Turun Rp ${formatRupiah(Math.abs(selisih))} dari`} akhir {bulanPenuh(acuan.bulan)}
          </p>
        ) : null}
        <p className="text-sm text-tinta-500">
          Per {tglPendek(kunciWib(new Date(r.diperbaruiPada)))} {kunciWib(new Date(r.diperbaruiPada)).slice(0, 4)} · {formatNumber(t.anggotaBersaldo)} anggota bersaldo dari {formatNumber(t.anggotaAktif)} aktif
        </p>
      </section>
      {bulanSaldo.length > 0 ? (
        <section aria-label="Saldo akhir bulan" className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
          <h2 className="text-lg font-bold leading-[22px] text-tinta-900">Saldo akhir bulan</h2>
          <p className="text-sm text-tinta-500">Dalam juta rupiah, {keteranganBulan}.</p>
          <GrafikBatang1
            ariaLabel="Saldo akhir per bulan"
            satuan="juta rupiah"
            tinggi={120}
            sorot={bulanSaldo.length - 1}
            tampilkanNilaiSorot
            formatNilai={(n) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(n)}
            interaktif
            data={bulanSaldo.map((b) => ({ label: NAMA_BULAN[Number(b.bulan.slice(5, 7)) - 1], nilai: (b.saldoAkhir ?? 0) / 1_000_000, labelSr: labelBulan(b.bulan), detail: [`Rp ${formatRupiah(b.saldoAkhir ?? 0)}`] }))}
          />
        </section>
      ) : null}
      {perBulan.length > 0 ? (
        <section aria-label="Setoran dan penarikan per bulan" className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
          <h2 className="text-lg font-bold leading-[22px] text-tinta-900">Setoran dan penarikan per bulan</h2>
          <div role="table" aria-label="Setoran dan penarikan per bulan" className="grid grid-cols-[1fr_auto_auto] gap-x-4 text-sm">
            <div role="row" className="contents text-tinta-500">
              <span role="columnheader" className="py-1">Bulan</span>
              <span role="columnheader" className="py-1 text-right tabular-nums">Setoran</span>
              <span role="columnheader" className="py-1 text-right tabular-nums">Penarikan</span>
            </div>
            {[...perBulan].reverse().map((b) => (
              <div key={b.bulan} role="row" className="contents">
                <span role="cell" className="border-t border-pasir-200 py-2 font-semibold text-tinta-900">{b.penuh ? bulanPenuh(b.bulan) : `${NAMA_BULAN[Number(b.bulan.slice(5, 7)) - 1]} ${Number(b.mulai.slice(8, 10))}–${Number(b.akhir.slice(8, 10))}`}</span>
                <span role="cell" className="border-t border-pasir-200 py-2 text-right tabular-nums text-tinta-900">Rp {formatRupiah(b.setoran.nilai)}</span>
                <span role="cell" className="border-t border-pasir-200 py-2 text-right tabular-nums text-tinta-900">Rp {formatRupiah(b.penarikan.nilai)}</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      {menunggu.pencairan.jumlah > 0 ? (
        <Link href="/app/antrean?jenis=pencairan" className="flex items-center gap-3 rounded-r1-16 bg-kartu p-4 shadow-r1-kartu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
          <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-daun-100 text-tinta-900">
            <Wallet className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-bold leading-5 text-tinta-900">{formatNumber(menunggu.pencairan.jumlah)} pengajuan pencairan menunggu</span>
            <span className="block text-sm text-tinta-500">
              Total Rp {formatRupiah(menunggu.pencairan.nilai)}
              {menunggu.pencairan.tertuaHari !== null ? (menunggu.pencairan.tertuaHari === 0 ? ", tertua masuk hari ini" : `, tertua ${formatNumber(menunggu.pencairan.tertuaHari)} hari`) : ''}
            </span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-tinta-500" aria-hidden="true" />
        </Link>
      ) : null}
    </>
  );
}

/** Monitoring Pengurus (rute /app/kelola/monitoring). */
export function MonitoringStaf1() {
  const api = useApi();
  const router = useRouter();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const pengurus = membership?.role === 'PENGURUS';
  const kurangiGerak = useReducedMotion();
  const queryClient = useQueryClient();
  const sorotJenis = useSorotJenis1();
  const detail = useKomunitasDetail(komunitasId);
  const mode = detail.data?.rewardDisplay ?? '';
  const adaRupiah = mode !== 'POINTS';
  const adaPoin = mode !== 'RUPIAH';
  const [rentang, setRentang] = useState<Rentang>('bulan');
  const [preset, setPreset] = useState<{ preset: Preset; dari: string; sampai: string }>({ preset: 'bulan', dari: '', sampai: '' });
  const [sheet, setSheet] = useState(false);

  const { from, to, judulPeriode, labelPeriode } = useMemo(() => {
    const hariIni = tanggalLokal1();
    if (rentang === 'hari') return { from: hariIni, to: hariIni, judulPeriode: 'HARI INI', labelPeriode: tglPendek(hariIni) };
    if (rentang === '7') return { from: geser(6), to: hariIni, judulPeriode: '7 HARI TERAKHIR', labelPeriode: `${tglPendek(geser(6))} sampai ${tglPendek(hariIni)}` };
    const mulaiBulan = `${hariIni.slice(0, 7)}-01`;
    if (rentang === 'bulan') return { from: mulaiBulan, to: hariIni, judulPeriode: 'BULAN INI', labelPeriode: `${tglPendek(mulaiBulan)} sampai ${tglPendek(hariIni)} ${hariIni.slice(0, 4)}` };
    const p = preset;
    const f = p.preset === 'sendiri' ? p.dari : p.preset === 'bulan' ? mulaiBulan : awalBulanMundur(Number(p.preset) - 1);
    const t = p.preset === 'sendiri' ? p.sampai : hariIni;
    return { from: f, to: t, judulPeriode: 'RENTANG TERPILIH', labelPeriode: `${tglPendek(f)} ${f.slice(0, 4)} sampai ${tglPendek(t)} ${t.slice(0, 4)}` };
  }, [rentang, preset]);

  // Angka "menunggu", pembanding, dan jumlah anomali kini datang dari satu respons monitoring (BE 5889a26).
  const ringkasan = useQuery({
    queryKey: ['monitoring', komunitasId, from, to],
    queryFn: () => api<MonitoringData>(`/komunitas/${komunitasId}/monitoring`, { query: { from, to } }),
    enabled: !!komunitasId && pengurus
  });
  const sesi = useQuery({
    queryKey: ['monitoring-sesi', komunitasId, from, to],
    queryFn: () => api<SesiMonitoring>(`/komunitas/${komunitasId}/weigh-sessions`, { query: { from, to } }),
    enabled: !!komunitasId && pengurus
  });

  if (membership && !pengurus) return <TanpaHakPengurus1 judul="Monitoring" keterangan="Monitoring hanya bisa dibuka oleh Pengurus komunitas. Hubungi Pengurus bila Anda perlu akses." />;

  const r = ringkasan.data;
  const urutSesi = [...(sesi.data?.items ?? [])].sort((a, b) => (a.date < b.date ? -1 : 1));
  const komposisi = r?.komposisi ?? [];
  const adaData = !!r && (r.total.setoranKg > 0 || r.total.setoranNilai > 0 || r.total.penarikanNilai > 0);
  const m = r?.menunggu;
  // Poin setoran terverifikasi pada rentang (sama dengan Rekap); bila BE lama tanpa summary.points, jatuh ke jumlah poinDibagikan per bulan.
  const poinPeriode = sesi.data?.summary.points ?? (r ? r.perBulan.reduce((n, b) => n + b.poinDibagikan, 0) : 0);
  const kosong = !!r && !adaData && (m?.setoran.jumlah ?? 0) === 0;
  const sesiGagal = !!m && m.sesiBelumDicek === null;
  const labelPoin = `pts ${judulPeriode.toLowerCase()}`;

  // Kartu 4 angka (frame 115308 dan varian 119605 Poin saja, 119695 Rupiah saja; Kosong 118758).
  const kartuAngka = r && m ? (
    <div className="grid auto-rows-fr grid-cols-2 gap-3" aria-label="Angka menunggu">
      {kosong ? <KartuAngka1 label="Setoran" nilai="0" sub="0,00 kg" /> : null}
      <KartuAngka1
        label="Setoran menunggu"
        nilai={formatNumber(m.setoran.jumlah)}
        sub={m.setoran.jumlah === 0 ? 'tidak ada antrean' : `${kg2(m.setoran.kg)} kg · ${adaRupiah ? `Rp ${formatRupiah(m.setoran.nilai)}` : `${formatNumber(m.setoran.poin)} pts`}`}
        href="/app/antrean"
      />
      {adaRupiah ? (
        <KartuAngka1 label="Pencairan menunggu" nilai={formatNumber(m.pencairan.jumlah)} sub={m.pencairan.jumlah === 0 && kosong ? 'tidak ada pengajuan' : `Rp ${formatRupiah(m.pencairan.nilai)}`} href="/app/antrean?jenis=pencairan" />
      ) : (
        <KartuAngka1 label="Poin dibagikan" nilai={formatNumber(poinPeriode)} sub={labelPoin} />
      )}
      {!kosong && !sesiGagal && m.sesiBelumDicek ? (
        <KartuAngka1 label="Sesi belum dicek" nilai={formatNumber(m.sesiBelumDicek.jumlah)} sub={m.sesiBelumDicek.terlama ? `terlama ${tglHari(m.sesiBelumDicek.terlama)}` : 'semua sudah dicek'} href="/app/rekap" />
      ) : null}
      <KartuAngka1
        label="Anomali belum ditinjau"
        nilai={formatNumber(m.anomali.belumDitinjau)}
        sub={m.anomali.tinggi > 0 ? `${formatNumber(m.anomali.tinggi)} tingkat tinggi` : 'semua tampak wajar'}
        href="/app/kelola/anomali"
      />
    </div>
  ) : null;

  return (
    <div>
      <TarikSegarkan1 onSegarkan={() => Promise.all([queryClient.invalidateQueries({ queryKey: ['monitoring'] }), queryClient.invalidateQueries({ queryKey: ['monitoring-sesi'] })])} />
      <AppBarDetail1 judul="Monitoring" onKembali={() => router.push('/app/lainnya')} />
      <div className="flex flex-col gap-4 px-4 pb-8">
        <TabSub1 label="Rentang waktu" nilai={rentang} pilihan={PILIHAN_RENTANG} besar onUbah={(id) => (id === 'rentang' ? setSheet(true) : setRentang(id))} />
        {rentang === 'rentang' ? (
          <button type="button" onClick={() => setSheet(true)} className="self-start text-sm font-bold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
            Ubah rentang
          </button>
        ) : null}

        {ringkasan.isLoading || (!membership && !r) ? (
          <KerangkaMonitoring1 />
        ) : ringkasan.isError && !r ? (
          <KeadaanGagal1 judul="Monitoring belum bisa dimuat" keterangan="Periksa sambungan internet Anda, lalu coba lagi." onCobaLagi={() => void ringkasan.refetch()} />
        ) : r && kosong ? (
          <>
            {kartuAngka}
            <KeadaanKosong1
              judul="Belum ada setoran pada periode ini"
              keterangan="Setoran pertama yang Anda catat akan muncul di sini. Angka dan grafik terisi otomatis."
              aksi={
                <Link href="/app/pendataan" className="inline-flex h-[52px] w-full items-center justify-center rounded-full bg-daun-600 px-6 text-[15px] font-bold text-white hover:bg-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2">
                  Catat setoran
                </Link>
              }
            />
          </>
        ) : r ? (
          <>
            <motion.section
              aria-label="Total berat"
              className="flex flex-col gap-1.5 rounded-r1-24 bg-gradient-to-br from-hutan-900 to-hutan-700 p-5 text-krem-50"
              initial={kurangiGerak ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
            >
              <p className="text-sm font-semibold text-hutan-100">TOTAL BERAT, {judulPeriode}</p>
              <p className="text-[40px] font-bold leading-[48px]">
                <AngkaNaik1 kunci="monitoring-kg" nilai={r.total.setoranKg} format="kg" />
              </p>
              {adaRupiah || adaPoin ? (
                <p className="text-lg font-bold">
                  {adaRupiah ? <AngkaNaik1 kunci="monitoring-rp" nilai={r.total.setoranNilai} format="rupiah" /> : null}
                  {adaRupiah && adaPoin ? ' · ' : null}
                  {adaPoin ? <AngkaNaik1 kunci="monitoring-pts" nilai={poinPeriode} format="pts" /> : null}
                </p>
              ) : null}
              <p className="text-sm text-hutan-100">
                {sesi.data ? `${formatNumber(sesi.data.summary.sessionCount)} sesi · ${formatNumber(setoranSah(sesi.data.summary))} setoran · ` : ''}
                {labelPeriode}
              </p>
              {(sesi.data?.summary.pendingCount ?? 0) > 0 ? <p className="text-sm text-hutan-100">{formatNumber(sesi.data?.summary.pendingCount ?? 0)} setoran lain masih menunggu verifikasi dan belum dihitung.</p> : null}
              {komposisi.length > 0 ? (
                <>
                  <StripKomposisi1
                    ariaLabel="Komposisi berat per jenis"
                    aktif={sorotJenis.aktif}
                    onPilih={sorotJenis.pilih}
                    jumlahLegenda={4}
                    kelasLegenda="mt-1 gap-y-0"
                    jenis={komposisi.map((k, i) => ({
                      indeks: i,
                      warna: WARNA_JENIS[i % WARNA_JENIS.length],
                      lebar: Math.max(1, k.porsiBerat),
                      teks: `${k.sku ? `${k.sku} ` : ''}${k.nama} ${persen(k.porsiBerat)}`
                    }))}
                  />
                </>
              ) : null}
              {/* Angka hero hanya setoran terverifikasi; yang menunggu dipisah (sama dengan Rekap). */}
              {m && m.setoran.jumlah > 0 ? <p className="text-sm font-semibold">Menunggu verifikasi (belum termasuk): {[`${formatNumber(m.setoran.jumlah)} setoran`, `${kg2(m.setoran.kg)} kg`, adaRupiah ? `Rp ${formatRupiah(m.setoran.nilai)}` : null].filter(Boolean).join(' · ')}</p> : null}
            </motion.section>

            {kartuAngka}

            {sesiGagal ? (
              <div role="alert" className="flex flex-col gap-1 rounded-r1-20 border border-bahaya-300 bg-bahaya-50 p-4">
                <p className="text-base font-bold leading-5 text-bahaya-600">Sesi belum dicek</p>
                <p className="text-sm text-tinta-700">Angka ini gagal dimuat. Angka lain di atas tetap benar.</p>
                <Tombol1 varian="garis" className="mt-2 w-auto self-start" onClick={() => void ringkasan.refetch()}>
                  Coba lagi
                </Tombol1>
              </div>
            ) : null}

            <section aria-label="Dibanding periode sebelumnya" className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
              <h2 className="text-lg font-bold leading-[22px] text-tinta-900">Dibanding periode sebelumnya</h2>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-tinta-900">Dibanding minggu penuh sebelumnya</p>
                <p className="text-sm text-tinta-500">{kalimatMinggu(r.pembanding.mingguLalu, r.pembanding.mingguBerjalan)}</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <p className="text-sm font-semibold text-tinta-900">Dibanding bulan lalu</p>
                {r.pembanding.bulanLalu ? (
                  <p className="text-sm text-tinta-500">
                    {labelBulan(r.pembanding.bulanLalu.bulan)}: {kg2(r.pembanding.bulanLalu.kg)} kg{adaRupiah ? ` · Rp ${formatRupiah(r.pembanding.bulanLalu.nilai)}` : ''}. {labelBulan(r.pembanding.bulanIni.bulan)} sampai {tglPendek(r.pembanding.bulanIni.sampai)}: {kg2(r.pembanding.bulanIni.kg)} kg
                    {adaRupiah ? ` · Rp ${formatRupiah(r.pembanding.bulanIni.nilai)}` : ''}.
                  </p>
                ) : (
                  <Lencana1 className="self-start">Belum tersedia</Lencana1>
                )}
              </div>
            </section>

            <Link href="/app/rekap" className="inline-flex h-11 items-center self-start px-3 text-sm font-bold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
              Lihat Rekap
            </Link>

            <h2 className="text-lg font-bold leading-[22px] text-tinta-900">Perlu tindakan</h2>
            <div className="flex flex-col gap-3">
              <BarisTindakan1
                href="/app/antrean"
                ikon={<ClipboardCheck className="h-6 w-6" aria-hidden="true" />}
                judul="Verifikasi setoran"
                sub={m && m.setoran.jumlah > 0 ? `${formatNumber(m.setoran.jumlah)} menunggu di Antrean` : 'Tidak ada yang menunggu di Antrean'}
              />
              {adaRupiah ? (
                <BarisTindakan1
                  href="/app/antrean?jenis=pencairan"
                  ikon={<Wallet className="h-6 w-6" aria-hidden="true" />}
                  judul="Proses pencairan"
                  sub={m && m.pencairan.jumlah > 0 ? `${formatNumber(m.pencairan.jumlah)} pengajuan${m.pencairan.tertuaHari !== null ? (m.pencairan.tertuaHari === 0 ? ", tertua masuk hari ini" : `, tertua ${formatNumber(m.pencairan.tertuaHari)} hari`) : ''}` : 'Tidak ada pengajuan'}
                />
              ) : null}
              <BarisTindakan1
                href="/app/kelola/anomali"
                ikon={<ShieldAlert className="h-6 w-6" aria-hidden="true" />}
                judul="Tinjau anomali"
                sub={m ? (m.anomali.tinggi > 0 ? `Mulai dari ${formatNumber(m.anomali.tinggi)} tingkat tinggi` : m.anomali.belumDitinjau > 0 ? `${formatNumber(m.anomali.belumDitinjau)} belum ditinjau` : 'Tidak ada yang belum ditinjau') : 'Lihat daftar anomali'}
              />
            </div>
            <p className="text-sm text-tinta-500">Diperbarui {teksDiperbarui(r.diperbaruiPada)}</p>

            {urutSesi.length > 0 ? (
              <>
                <section aria-label="Total setoran per sesi" className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
                  <h2 className="text-lg font-bold leading-[22px] text-tinta-900">Total setoran per sesi</h2>
                  <p className="text-sm text-tinta-500">Berat dalam kg, {labelPeriode}. Sesi terakhir paling kanan.</p>
                  <GrafikBatang1
                    ariaLabel="Total berat per sesi"
                    satuan="kg"
                    tinggi={120}
                    sorot={Math.min(urutSesi.length, 8) - 1}
                    tampilkanNilaiSorot
                    formatNilai={kg2}
                    interaktif
                    data={urutSesi.slice(-8).map((s, i, arr) => ({
                      // Hanya tanggal; bulan ikut di batang pertama dan saat bulan berganti (hindari label dua baris).
                      label: i === 0 || s.date.slice(5, 7) !== arr[i - 1].date.slice(5, 7) ? tglPendek(s.date) : String(Number(s.date.slice(8, 10))),
                      nilai: s.totalWeightKg,
                      labelSr: tglHariPenuh(s.date),
                      // Tooltip ketuk: jumlah setoran dan nilai; "Lihat sesi" ke rute detail sesi Rekap (/app/rekap/[date]).
                      detail: [`${formatNumber(setoranSah(s))} setoran`, ...(adaRupiah ? [`Rp ${formatRupiah(s.totalValue)}`] : [])],
                      href: `/app/rekap/${s.date}`
                    }))}
                  />
                </section>
                <section aria-label="Rincian per sesi" className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
                  <h2 className="text-lg font-bold leading-[22px] text-tinta-900">Rincian per sesi</h2>
                  <ul className="flex flex-col gap-3">
                    {[...urutSesi].reverse().map((s) => (
                      <li key={s.date} className="grid grid-cols-[1fr_auto] items-start gap-3">
                        <div>
                          <p className="text-[15px] font-semibold text-tinta-900">{tglHariPenuh(s.date)}</p>
                          <p className="text-sm text-tinta-500">{formatNumber(setoranSah(s))} setoran</p>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="text-[15px] font-bold text-tinta-900">{kg2(s.totalWeightKg)} kg</p>
                          {adaRupiah ? <p className="text-sm text-tinta-500">Rp {formatRupiah(s.totalValue)}</p> : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="grid grid-cols-[1fr_auto] items-start gap-3 border-t border-pasir-200 pt-3">
                    <div>
                      <p className="text-[15px] font-bold text-tinta-900">Total {formatNumber(sesi.data?.summary.sessionCount ?? urutSesi.length)} sesi</p>
                      <p className="text-sm text-tinta-500">{formatNumber(sesi.data ? setoranSah(sesi.data.summary) : 0)} setoran</p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="text-[15px] font-bold text-tinta-900">{kg2(sesi.data?.summary.totalWeightKg ?? 0)} kg</p>
                      {adaRupiah ? <p className="text-sm text-tinta-500">Rp {formatRupiah(sesi.data?.summary.totalValue ?? 0)}</p> : null}
                    </div>
                  </div>
                </section>
              </>
            ) : sesi.isError ? (
              <Banner1 varian="galat">Grafik per sesi belum bisa dimuat. Bagian lain tetap tampil.</Banner1>
            ) : null}

            {komposisi.length > 0 ? (
              <>
                <section aria-label={`Rincian per jenis, ${labelPeriode}`} className="flex flex-col gap-4 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
                  <h2 className="text-lg font-bold leading-[22px] text-tinta-900">Rincian per jenis, {labelPeriode}</h2>
                  {komposisi.map((k, i) => (
                    <div key={k.catalogItemId ?? k.nama} id={idBarisJenis1(i)} className={cn('flex flex-col gap-1.5', sorotJenis.kelasKedip(i))}>
                      <div className="grid grid-cols-[1fr_auto] items-center gap-3">
                        <span className="flex min-w-0 items-center gap-2">
                          <span aria-hidden="true" className={cn('h-2.5 w-2.5 shrink-0 rounded-full', WARNA_JENIS[i % WARNA_JENIS.length])} />
                          {k.sku ? <span className="shrink-0 rounded-full bg-krem-200 px-2 py-0.5 text-xs font-bold text-tinta-900">{k.sku}</span> : null}
                          <span className="truncate text-[15px] font-semibold text-tinta-900">{k.nama}</span>
                        </span>
                        <span className="text-right text-[15px] font-bold tabular-nums text-tinta-900">{kg2(k.kg)} kg</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-krem-200">
                        <div className="h-full rounded-full bg-daun-600" style={{ width: `${Math.min(100, k.porsiBerat)}%` }} />
                      </div>
                      <div className="grid grid-cols-[1fr_auto] gap-3 text-sm tabular-nums text-tinta-500">
                        {adaRupiah ? <span>Rp {formatRupiah(k.nilai)}</span> : <span />}
                        <span className="text-right">{persen(k.porsiBerat)} berat</span>
                      </div>
                    </div>
                  ))}
                  <div className="grid grid-cols-[1fr_auto] items-center gap-3 border-t border-pasir-200 pt-3">
                    <span className="text-[15px] font-bold text-tinta-900">Total</span>
                    <span className="text-right text-[15px] tabular-nums font-bold text-tinta-900">
                      {kg2(r.total.setoranKg)} kg
                      {adaRupiah ? <span className="block text-sm font-normal text-tinta-500">Rp {formatRupiah(r.total.setoranNilai)}</span> : null}
                    </span>
                  </div>
                </section>
                <p className="text-sm text-tinta-500">Persentase menurut berat, bukan nilai. Hanya setoran terverifikasi yang dihitung.</p>
              </>
            ) : null}

            {adaRupiah ? <TabunganBeredar1 komunitasId={komunitasId} /> : null}
            <p className="text-sm text-tinta-500">Angka hanya setoran terverifikasi. Rentang dihitung menurut WIB.</p>
          </>
        ) : null}
      </div>
      <SheetRentang1
        buka={sheet}
        onTutup={() => setSheet(false)}
        awal={preset}
        onTerapkan={(p) => {
          setPreset(p);
          setRentang('rentang');
          setSheet(false);
        }}
      />
    </div>
  );
}
