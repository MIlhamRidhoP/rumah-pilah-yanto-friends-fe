'use client';

import * as React from 'react';
import { useSession } from 'next-auth/react';
import { Suspense } from 'react';
import { Download, Save } from 'lucide-react';
import { isSuperAdminUser } from '@green-community/types';
import { cn } from '@/lib/utils';
import { JudulHalaman, PilihanBercari, Tombol } from '@/components/admin-1';
import { useOpsiKomunitas } from '@/components/admin-shell-1/opsi-komunitas';
import { DialogEksporLaporan } from './dialog-ekspor';
import { DialogSimpanLaporan } from '../pengaturan/laporan-tersimpan';
import { BarisKpiLaporan, KartuBeratPerBulan, KartuJenisLaporan, KartuKecamatan, KartuTrenLaporan } from './kartu';
import { KartuOlahan, KartuPenjualan } from './kartu-pasar';
import { TabelKomunitas } from './tabel-komunitas';
import {
  awalPeriodeWib,
  labelPeriode,
  pembandingBatang,
  rentangDariKunci,
  susunBatang,
  useOlahan,
  usePenjualan,
  usePerJenis,
  usePerKecamatan,
  useRingkasan,
  useTabelKomunitas,
  useTrenLaporan,
  useTrenPembanding,
  type Granularitas,
  type Preset
} from './data';

const PRESET: { id: Preset; label: string }[] = [
  { id: 'month', label: 'Bulan ini' },
  { id: 'quarter', label: 'Kuartal' },
  { id: 'year', label: 'Tahun' }
];

const GRANULARITAS: { id: Granularitas; label: string }[] = [
  { id: 'day', label: 'Harian' },
  { id: 'week', label: 'Mingguan' },
  { id: 'month', label: 'Bulanan' }
];

/** Segmen filter (node 152718, 152727): krem/50 radius 14, padding 4, gap 4; tombol 44. */
function Segmen<T extends string>({ label, pilihan, nilai, onUbah }: { label: string; pilihan: { id: T; label: string }[]; nilai: T; onUbah: (id: T) => void }) {
  return (
    <div role="tablist" aria-label={label} className="flex w-fit max-w-full gap-1 rounded-[14px] bg-krem-50 p-1">
      {pilihan.map((p) => {
        const aktif = p.id === nilai;
        return (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={aktif}
            onClick={() => onUbah(p.id)}
            className={cn(
              'flex h-11 items-center justify-center rounded-[10px] px-[14px] text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
              aktif ? 'bg-hutan-900 font-semibold text-white' : 'font-normal text-tinta-700 hover:bg-krem-200'
            )}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Laporan Admin 1.0 (section 150467: Normal 151900, grafik disaring 259168, Atur kolom 259917, Ekspor 191347/254176/254883, tablet 262395).
 * Data: GET /reports/summary|trend|by-waste-type (komunitasId, compare=prev), /by-komunitas (C4), /sales dan /processing (C5), /reports/export (C6).
 * Filter komunitas dan toggle "Bandingkan dengan periode lalu" ada di bar filter. Klik batang tren (harian atau bulanan) menyaring tabel
 * Perbandingan komunitas ke periode batang itu. Cetak digantikan PDF di dialog Ekspor.
 * Belum ada di BE (BUTUH BE): penyaringan tabel menurut jenis sampah (by-komunitas tidak menerima jenis), Riwayat ekspor, laporan terjadwal.
 * A5: tombol "Simpan sebagai laporan" (dialog 303178) menyimpan preset dari filter aktif (periode, komunitas) ke /admin/saved-reports; dijalankan dari Pengaturan, tab Laporan tersimpan.
 */
export default function LaporanPage() {
  // Tabel Perbandingan komunitas menyimpan cari/urut/halaman di query URL (useSearchParams): wajib di dalam <Suspense>.
  return (
    <Suspense fallback={null}>
      <Laporan />
    </Suspense>
  );
}

function Laporan() {
  const { data: session } = useSession();
  const superAdmin = isSuperAdminUser(session?.user);
  const [preset, setPreset] = React.useState<Preset>('month');
  const [g, setG] = React.useState<Granularitas>('day');
  const [dialogEkspor, setDialogEkspor] = React.useState(false);
  const [dialogSimpan, setDialogSimpan] = React.useState(false);
  const [komunitas, setKomunitas] = React.useState('ALL');
  const [bandingkan, setBandingkan] = React.useState(false);
  const [kunciPilih, setKunciPilih] = React.useState<string | null>(null);
  const opsiKomunitas = useOpsiKomunitas();
  const komunitasId = komunitas === 'ALL' ? undefined : komunitas;
  const namaKomunitas = komunitasId ? opsiKomunitas.data?.find((o) => o.value === komunitasId)?.label : undefined;

  // Frame Kuartal dan Tahun memakai Bulanan; Harian hanya bermakna untuk satu bulan.
  const pilihanG = preset === 'month' ? GRANULARITAS : GRANULARITAS.filter((x) => x.id !== 'day');
  const gAktif: Granularitas = pilihanG.some((x) => x.id === g) ? g : 'month';

  function ubahPreset(p: Preset) {
    setPreset(p);
    setKunciPilih(null);
    if (p !== 'month') setG('month');
  }

  const ringkasan = useRingkasan(preset, komunitasId, bandingkan);
  const tren = useTrenLaporan(preset, gAktif, komunitasId);
  const trenBanding = useTrenPembanding(preset, gAktif, bandingkan, komunitasId);
  const jenis = usePerJenis(preset, komunitasId);
  const kecamatan = usePerKecamatan(preset, superAdmin);
  const penjualan = usePenjualan(preset, komunitasId);
  const olahan = useOlahan(preset, komunitasId);

  const periode = labelPeriode(preset);
  // Filter aktif untuk laporan tersimpan: rentang preset sebagai tanggal WIB (YYYY-MM-DD, tetap saat disimpan) dan komunitas bila dipilih.
  const filterTersimpan = React.useMemo(() => {
    const hariWib = (d: Date) => new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
    return { dateFrom: hariWib(awalPeriodeWib(preset)), dateTo: hariWib(new Date()), ...(komunitasId ? { komunitasId } : {}) };
  }, [preset, komunitasId]);
  const batang = React.useMemo(() => (tren.data ? susunBatang(tren.data, preset, gAktif) : []), [tren.data, preset, gAktif]);
  const pembanding = React.useMemo(() => (bandingkan && trenBanding.data ? pembandingBatang(batang, trenBanding.data, gAktif) : undefined), [bandingkan, trenBanding.data, batang, gAktif]);
  const rentang = kunciPilih ? rentangDariKunci(kunciPilih, gAktif) : null;
  const tabel = useTabelKomunitas(preset, komunitasId, rentang);
  const labelDipilih = batang.find((b) => b.kunci === kunciPilih)?.panjang;

  const bulanIniEnamBulan = preset === 'month' && gAktif === 'month';
  const labelPreset = (p: { id: Preset; label: string }) => (p.id === 'month' && bulanIniEnamBulan ? '6 bulan' : p.label);
  const ketTren = bulanIniEnamBulan
    ? 'Per bulan, 6 bulan terakhir. Bulan berjalan baru sebagian.'
    : `Per ${gAktif === 'day' ? 'hari' : gAktif === 'week' ? 'minggu' : 'bulan'}, ${periode}. Menurut tanggal timbang.`;

  const tglPendek = (iso: string) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso));
  const prev = ringkasan.data?.previous;
  const labelBanding = prev ? `${tglPendek(prev.dateFrom)}–${tglPendek(prev.dateTo)}` : undefined;
  const persenBerat = ringkasan.data?.delta?.totalWeightKg.percent;
  const chipPembanding = bandingkan && labelBanding ? `${persenBerat === null || persenBerat === undefined ? 'Baru' : `${persenBerat >= 0 ? '+' : '−'}${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(Math.abs(persenBerat))}%`} vs ${labelBanding}` : undefined;

  return (
    <>
      <JudulHalaman
        remahRoti={
          <nav aria-label="Remah roti">
            Admin <span aria-hidden="true">/</span> Laporan
          </nav>
        }
        judul="Laporan"
        subjudul={`Tren, komposisi, dan perbandingan ${namaKomunitas ?? (superAdmin ? 'semua komunitas' : 'komunitas di wilayah Anda')}. Data ${periode}.`}
        aksi={
          <div className="flex flex-wrap items-center gap-4">
            <Tombol varian="sekunder" onClick={() => setDialogSimpan(true)}>
              <Save className="h-5 w-5" aria-hidden="true" />
              Simpan sebagai laporan
            </Tombol>
            <Tombol varian="sekunder" onClick={() => setDialogEkspor(true)}>
              <Download className="h-5 w-5" aria-hidden="true" />
              Ekspor
            </Tombol>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-r1-20 bg-kartu px-4 py-3">
        <Segmen label="Periode laporan" pilihan={PRESET.map((p) => ({ id: p.id, label: labelPreset(p) }))} nilai={preset} onUbah={ubahPreset} />
        <PilihanBercari
          label="Komunitas"
          opsi={opsiKomunitas.data ?? [{ value: 'ALL', label: 'Semua' }]}
          nilai={komunitas}
          onUbah={(v) => {
            setKomunitas(v);
            setKunciPilih(null);
          }}
          placeholderCari="Cari komunitas…"
        />
        <Segmen label="Rincian tren" pilihan={pilihanG} nilai={gAktif} onUbah={(x) => { setG(x); setKunciPilih(null); }} />
        <label className="ml-auto flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-tinta-900">
          <button
            type="button"
            role="switch"
            aria-checked={bandingkan}
            aria-label="Bandingkan dengan periode lalu"
            onClick={() => setBandingkan((b) => !b)}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors before:absolute before:-inset-y-2.5 before:inset-x-0 before:content-['']  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2 ${bandingkan ? 'bg-hutan-700' : 'bg-tinta-500'}`}
          >
            <span aria-hidden="true" className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${bandingkan ? 'left-[22px]' : 'left-0.5'}`} />
          </button>
          Bandingkan dengan {labelBanding ? labelBanding : 'periode lalu'}
        </label>
      </div>

      <BarisKpiLaporan q={ringkasan} labelPeriode={periode} labelBanding={labelBanding} />

      <div className="flex flex-wrap items-stretch gap-6">
        <KartuTrenLaporan
          q={tren}
          batang={batang}
          g={gAktif}
          keterangan={ketTren}
          pembanding={pembanding}
          chipPembanding={chipPembanding}
          terpilih={kunciPilih}
          onPilih={setKunciPilih}
        />
        {gAktif === 'month' ? <KartuBeratPerBulan q={tren} batang={batang} /> : <KartuJenisLaporan q={jenis} labelPeriode={periode} />}
      </div>

      {gAktif === 'month' || superAdmin ? (
        <div className="flex flex-wrap items-stretch gap-6">
          {gAktif === 'month' ? <KartuJenisLaporan q={jenis} labelPeriode={periode} /> : null}
          {superAdmin ? <KartuKecamatan q={kecamatan} labelPeriode={periode} /> : null}
        </div>
      ) : null}

      {labelDipilih ? (
        <p role="status" className="text-sm text-tinta-700">
          Tabel perbandingan disaring ke {labelDipilih}. Klik batang yang sama untuk menghapus saringan.
        </p>
      ) : null}
      <TabelKomunitas q={tabel} filterRingkas={labelDipilih ? `Disaring: ${labelDipilih}.` : undefined} onEkspor={() => setDialogEkspor(true)} />

      <div className="flex flex-wrap items-stretch gap-6">
        <KartuPenjualan q={penjualan} labelPeriode={periode} />
        <KartuOlahan q={olahan} labelPeriode={periode} />
      </div>

      <DialogSimpanLaporan
        buka={dialogSimpan}
        onBukaBerubah={setDialogSimpan}
        awal={{ bagian: 'ringkasan' }}
        filter={filterTersimpan}
      />
      <DialogEksporLaporan buka={dialogEkspor} onBukaBerubah={setDialogEkspor} komunitasId={komunitasId} namaKomunitas={namaKomunitas} />
    </>
  );
}
