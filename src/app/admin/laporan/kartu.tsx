'use client';

import * as React from 'react';
import { Recycle, Users, Wallet, Coins, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatNumber, formatRupiah } from '@/lib/format';
import { Batang, GalatKartu, KartuPutih, KepalaKartu, Kerangka, KosongKartu } from '../dashboard/bagian';
import { kelompokkanJenis } from '../dashboard/data';
import { GrafikKlik, type TitikGrafik } from '@/components/admin-1';
import {
  hariDalamBulan,
  kg1,
  pesanGalat,
  persen1,
  type BatangTren,
  type DeltaLaporan,
  type Granularitas,
  type PembandingRingkasan,
  type PerJenisLaporan,
  type PerKecamatan,
  type RingkasanLaporan
} from './data';

/** Bagian hasil useQuery yang dipakai kartu (galat bertipe unknown dari hook api). */
interface Kueri<T> {
  isPending: boolean;
  isError: boolean;
  data?: T;
  error: unknown;
  refetch: () => unknown;
}

/* ---------- KPI (node 152498 Gelap, 152516 Terang): 240 minimum, radius 20, padding 20, gap 10 ---------- */

/** Selisih terhadap periode lalu: "+3,8%" (naik), "−3,2%" (turun), "Baru" bila periode lalu 0. Nilai dari BE (compare=prev), bukan hitungan FE. */
function ChipDelta({ delta, gelap, banding }: { delta: DeltaLaporan; gelap: boolean; banding: string }) {
  const teks = delta.percent === null ? 'Baru' : `${delta.percent > 0 ? '+' : delta.percent < 0 ? '−' : ''}${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(Math.abs(delta.percent))}%`;
  const turun = delta.percent !== null && delta.percent < 0;
  return (
    <p className="flex items-center gap-2 text-xs leading-[15px]">
      <span className={cn('inline-flex h-6 items-center rounded-r1-12 px-2 font-bold', turun ? 'bg-bahaya-100 text-bahaya-600' : gelap ? 'bg-limau-400 text-hutan-900' : 'bg-daun-100 text-hutan-900')}>{teks}</span>
      <span className={gelap ? 'text-hutan-100' : 'text-tinta-700'}>vs {banding}</span>
    </p>
  );
}

function Kpi({ gelap = false, ikon: Ikon, label, angka, satuan, keterangan, delta, banding }: { gelap?: boolean; ikon: LucideIcon; label: string; angka: string; satuan?: string; keterangan: string; delta?: DeltaLaporan; banding?: string }) {
  return (
    <li className={cn('flex min-h-[208px] min-w-[220px] flex-1 flex-col gap-[10px] rounded-r1-20 p-5', gelap ? 'bg-hutan-900' : 'bg-kartu')}>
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
      {delta && banding ? <ChipDelta delta={delta} gelap={gelap} banding={banding} /> : null}
      <p className={cn('text-xs leading-[15px]', gelap ? 'text-hutan-100' : 'text-tinta-700')}>{keterangan}</p>
    </li>
  );
}

/** Baris KPI dari GET /reports/summary. Pembanding periode lalu memakai compare=prev (delta berat, poin; Rupiah belum ada delta di BE). "Data contoh" desain bukan data nyata dan tidak ditampilkan. */
export function BarisKpiLaporan({ q, labelPeriode, labelBanding }: { q: Kueri<RingkasanLaporan & Partial<PembandingRingkasan>>; labelPeriode: string; labelBanding?: string }) {
  if (q.isPending || !q.data) {
    if (!q.isPending && q.isError) {
      return <GalatKartu pesan={pesanGalat(q.error, 'Ringkasan laporan tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />;
    }
    return (
      <Kerangka label="Memuat ringkasan angka">
        <div className="flex flex-wrap gap-6">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex h-[208px] min-w-[220px] flex-1 flex-col gap-3 rounded-r1-20 bg-kartu p-5">
              <Batang className="h-10 w-40" />
              <Batang className="h-9 w-24" />
              <Batang className="h-4 w-40" />
            </div>
          ))}
        </div>
      </Kerangka>
    );
  }
  if (q.isError) {
    return <GalatKartu pesan={pesanGalat(q.error, 'Ringkasan laporan tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />;
  }
  const d = q.data;
  const dl = d.delta;
  const bd = dl ? labelBanding : undefined;
  return (
    <ul aria-label="Ringkasan angka" className="flex flex-wrap gap-6">
      <Kpi
        gelap
        ikon={Recycle}
        label="Sampah terkelola"
        angka={new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(d.totalWeightKg)}
        satuan="kg"
        keterangan={`${labelPeriode}, ${formatNumber(d.totalTransactions)} setoran (menunggu dan terverifikasi)`}
        delta={dl?.totalWeightKg}
        banding={bd}
      />
      <Kpi ikon={Users} label="Anggota aktif" angka={formatNumber(d.totalAnggota)} satuan="anggota" keterangan={`${formatNumber(d.totalActiveKomunitas)} komunitas aktif, jumlah saat ini`} />
      <Kpi ikon={Coins} label="Poin diberikan" angka={formatNumber(d.totalPointsAwarded)} satuan="poin" keterangan={`${labelPeriode}. Semua poin masuk (setoran, event, penyesuaian) menurut tanggal pemberian`} delta={dl?.totalPointsAwarded} banding={bd} />
      <Kpi
        ikon={Wallet}
        label="Rupiah belum selesai"
        angka={`Rp ${formatRupiah(d.totalCashPending)}`}
        keterangan={`setoran terverifikasi belum diselesaikan. Sudah dibayar Rp ${formatRupiah(d.totalCashPaid)}`}
        delta={dl?.totalCashPending}
        banding={bd}
      />
    </ul>
  );
}

/* ---------- Tren (node 152563, 238138) ---------- */

function Statistik({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 rounded-[14px] bg-krem-50 px-4 py-3">
      <span className="text-xs font-medium text-tinta-700">{label}</span>
      <span className="text-lg font-bold leading-[22px] text-tinta-900">{nilai}</span>
    </div>
  );
}

/** Kartu Tren berat sampah masuk. Data GET /reports/trend; batang menurut tanggal timbang (WIB). */
export function KartuTrenLaporan({
  q,
  batang,
  g,
  keterangan,
  kelas,
  pembanding,
  chipPembanding,
  terpilih,
  onPilih
}: {
  q: Kueri<unknown>;
  batang: BatangTren[];
  g: Granularitas;
  keterangan: string;
  kelas?: string;
  /** Nilai periode lalu sejajar dengan `batang` (garis putus abu dan tooltip tiga baris); kosong = pembanding mati. */
  pembanding?: { nilai: number | null; label?: string }[];
  /** Teks di bawah keterangan, mis. "+3,8% vs 1–18 Okt". */
  chipPembanding?: string;
  /** Kunci batang yang menyaring tabel di bawah; hanya harian dan bulanan yang bisa dipilih. */
  terpilih?: string | null;
  onPilih?: (kunci: string | null) => void;
}) {
  const titik: TitikGrafik[] = batang.map((b, i) => ({ kunci: b.kunci, label: b.panjang, singkat: b.singkat, nilai: b.nilai, pembanding: pembanding?.[i]?.nilai, labelPembanding: pembanding?.[i]?.label }));
  const total = batang.reduce((n, d) => n + d.nilai, 0);
  const maks = Math.max(0, ...batang.map((d) => d.nilai));
  const puncak = batang.find((d) => d.nilai === maks);
  const satuan = g === 'day' ? 'hari' : g === 'week' ? 'minggu' : 'bulan';
  return (
    <KartuPutih aria-labelledby="judul-tren-laporan" className={cn('min-w-0 flex-[2]', kelas)}>
      <KepalaKartu id="judul-tren-laporan" judul="Tren berat sampah masuk" keterangan={keterangan} />
      {chipPembanding ? <p className="-mt-2 inline-flex h-6 w-fit items-center rounded-r1-12 bg-daun-100 px-2 text-xs font-semibold text-hutan-900">{chipPembanding}</p> : null}
      {pembanding ? (
        <p className="-mt-2 flex items-center gap-2 text-xs text-tinta-700">
          <span aria-hidden="true" className="inline-block w-6 border-t-2 border-dashed border-tinta-500" />
          Periode lalu
        </p>
      ) : null}
      {q.isPending ? (
        <Kerangka label="Memuat tren berat sampah masuk">
          <Batang className="h-[260px] w-full" />
        </Kerangka>
      ) : q.isError ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Tren tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : total <= 0 ? (
        <KosongKartu>Belum ada setoran pada periode ini.</KosongKartu>
      ) : (
        <>
          <GrafikKlik jenis="batang" label={`Berat sampah masuk per ${satuan}`} data={titik} terpilih={terpilih ?? null} onPilih={g === 'week' ? undefined : onPilih} formatNilai={kg1} />
          <div className="flex flex-wrap gap-3">
            <Statistik label="Total" nilai={kg1(total)} />
            <Statistik label={`Rata-rata per ${satuan}`} nilai={kg1(total / batang.length)} />
            <Statistik label={`${satuan === 'hari' ? 'Hari' : satuan === 'minggu' ? 'Minggu' : 'Bulan'} puncak`} nilai={puncak ? `${puncak.panjang}, ${kg1(puncak.nilai)}` : '—'} />
          </div>
        </>
      )}
    </KartuPutih>
  );
}

/** Tabel "Berat per bulan" (node 238138): rata-rata harian = berat dibagi hari kalender (bulan berjalan: hari yang sudah berlalu). */
export function KartuBeratPerBulan({ q, batang }: { q: Kueri<unknown>; batang: BatangTren[] }) {
  const adaData = batang.some((b) => b.nilai > 0);
  return (
    <KartuPutih aria-labelledby="judul-bulanan" className="min-w-[300px] flex-1">
      <KepalaKartu id="judul-bulanan" judul="Berat per bulan" keterangan="Rata-rata harian memakai hari kalender; bulan berjalan memakai hari yang sudah berlalu." />
      {q.isPending ? (
        <Kerangka label="Memuat berat per bulan">
          <Batang className="h-[200px] w-full" />
        </Kerangka>
      ) : q.isError ? null : !adaData ? (
        <KosongKartu>Belum ada setoran pada periode ini.</KosongKartu>
      ) : (
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="h-10 bg-krem-50 text-xs font-semibold text-tinta-700">
              <th scope="col" className="rounded-l-[10px] px-3">
                Bulan
              </th>
              <th scope="col" className="px-3 text-right">
                Berat
              </th>
              <th scope="col" className="rounded-r-[10px] px-3 text-right">
                Per hari
              </th>
            </tr>
          </thead>
          <tbody>
            {batang.map((b) => (
              <tr key={b.kunci} className="h-11 border-b border-krem-200 last:border-b-0">
                <th scope="row" className="px-3 font-semibold text-tinta-900">
                  {b.panjang}
                </th>
                <td className="px-3 text-right text-tinta-900">{kg1(b.nilai)}</td>
                <td className="px-3 text-right text-tinta-900">{kg1(b.nilai / hariDalamBulan(b.kunci))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </KartuPutih>
  );
}

/* ---------- Komposisi per jenis (node 152636): jenis sampah digabung menjadi lima baris (catatan desain 150129) ---------- */

const R = 66;
const KELILING = 2 * Math.PI * R;

export function KartuJenisLaporan({ q, labelPeriode }: { q: Kueri<PerJenisLaporan[]>; labelPeriode: string }) {
  const baris = q.data ? kelompokkanJenis(q.data) : [];
  const total = baris.reduce((n, b) => n + b.kg, 0);
  const ringkas = baris.map((b) => `${b.kelompok.label} ${persen1(total > 0 ? (b.kg / total) * 100 : 0)}`).join(', ');
  let mulai = 0;
  return (
    <KartuPutih aria-labelledby="judul-jenis-laporan" className="min-w-[300px] flex-1">
      <KepalaKartu id="judul-jenis-laporan" judul="Komposisi per jenis" keterangan={`Berat ${labelPeriode} menurut jenis`} />
      {q.isPending ? (
        <Kerangka label="Memuat komposisi jenis">
          <Batang className="mx-auto h-[168px] w-[168px] !rounded-full" />
          <Batang className="mt-4 h-[120px] w-full" />
        </Kerangka>
      ) : q.isError ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Komposisi jenis tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : total <= 0 ? (
        <KosongKartu>Belum ada setoran pada periode ini.</KosongKartu>
      ) : (
        <>
          <div className="relative mx-auto h-[168px] w-[168px]">
            <svg viewBox="0 0 168 168" width="168" height="168" role="img" aria-label={`Komposisi jenis sampah: ${ringkas}.`}>
              <g transform="rotate(-90 84 84)" fill="none" strokeWidth="26">
                {baris.map((b) => {
                  const bagian = (b.kg / total) * KELILING;
                  const el =
                    b.kg > 0 ? (
                      <circle
                        key={b.kelompok.id}
                        cx="84"
                        cy="84"
                        r={R}
                        className={b.kelompok.stroke}
                        strokeDasharray={`${Math.max(0, bagian - 2)} ${KELILING - Math.max(0, bagian - 2)}`}
                        strokeDashoffset={-mulai}
                      />
                    ) : null;
                  mulai += bagian;
                  return el;
                })}
              </g>
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
              <span className="text-[26px] font-bold leading-[31px] text-hutan-900">{formatNumber(Math.round(total * 10) / 10)}</span>
              <span className="text-xs text-tinta-700">kg total</span>
            </div>
          </div>
          <ul className="flex flex-col">
            {baris.map((b) => (
              <li key={b.kelompok.id} className="flex min-h-11 items-center gap-3 py-1">
                <span className={`h-[10px] w-[10px] shrink-0 rounded-[3px] ${b.kelompok.bg}`} aria-hidden="true" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[13px] font-semibold leading-4 text-tinta-900">{b.kelompok.label}</span>
                  <span className="text-xs text-tinta-700">{kg1(b.kg)}</span>
                </span>
                <span className="text-sm font-bold text-tinta-900">{persen1((b.kg / total) * 100)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </KartuPutih>
  );
}

/* ---------- Sampah per kecamatan (node 163611) ---------- */

export function KartuKecamatan({ q, labelPeriode }: { q: Kueri<PerKecamatan[]>; labelPeriode: string }) {
  const data = q.data ?? [];
  const totalBerat = data.reduce((n, r) => n + r.totalWeightKg, 0);
  const maks = Math.max(1, ...data.map((r) => r.totalWeightKg));
  return (
    <KartuPutih aria-labelledby="judul-kecamatan" className="min-w-[300px] flex-[2]">
      <KepalaKartu
        id="judul-kecamatan"
        judul="Sampah per kecamatan"
        keterangan={totalBerat > 0 ? `Berat ${labelPeriode} menurut kecamatan, total ${kg1(totalBerat)}.` : `Berat ${labelPeriode} menurut kecamatan.`}
      />
      {q.isPending ? (
        <Kerangka label="Memuat sampah per kecamatan">
          <Batang className="h-[128px] w-full" />
        </Kerangka>
      ) : q.isError ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Rincian kecamatan tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : data.length === 0 ? (
        <KosongKartu>Belum ada setoran pada periode ini.</KosongKartu>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.map((r) => {
            const bagian = r.percentage ?? (totalBerat > 0 ? Math.round((r.totalWeightKg / totalBerat) * 1000) / 10 : 0);
            return (
              <li key={r.kecamatan} className="flex min-h-11 items-center gap-4 px-3">
                <span className="w-32 shrink-0 truncate text-sm font-semibold text-tinta-900">{r.kecamatan}</span>
                <div className="h-2 min-w-0 flex-1 rounded-full bg-krem-50" role="img" aria-label={`${r.kecamatan}: ${persen1(bagian)} dari total`}>
                  <div className="h-2 rounded-full bg-hutan-700" style={{ width: `${(r.totalWeightKg / maks) * 100}%` }} />
                </div>
                <span className="w-40 shrink-0 text-right text-sm font-semibold text-tinta-900">
                  {kg1(r.totalWeightKg)} · {persen1(bagian)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </KartuPutih>
  );
}
