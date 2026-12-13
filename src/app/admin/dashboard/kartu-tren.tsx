'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { GrafikKlik } from '@/components/admin-1';
import { cn } from '@/lib/utils';
import { Batang, GalatKartu, KartuPutih, KepalaKartu, Kerangka, KosongKartu } from './bagian';
import { hariIniWib, kg, pesanGalat, useTren, type Granularitas, type TitikTren } from './data';

interface Batangan {
  kunci: string;
  /** Label sumbu X (singkat) dan label panjang untuk pembaca layar dan tooltip. */
  singkat: string;
  panjang: string;
  nilai: number;
}

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const HARI_DALAM_JENDELA = 30;
const MINGGU_DALAM_JENDELA = 8;

/** 30 hari terakhir (WIB) berakhir hari ini; hari tanpa setoran diisi 0 karena BE hanya mengirim hari yang punya data. */
function susunHarian(data: TitikTren[]): Batangan[] {
  const peta = new Map(data.map((p) => [p.period, p.totalWeightKg]));
  const [y, m, d] = hariIniWib().split('-').map(Number);
  const hasil: Batangan[] = [];
  for (let i = HARI_DALAM_JENDELA - 1; i >= 0; i--) {
    const t = new Date(Date.UTC(y, m - 1, d - i));
    const kunci = t.toISOString().slice(0, 10);
    hasil.push({ kunci, singkat: String(t.getUTCDate()), panjang: `${t.getUTCDate()} ${BULAN[t.getUTCMonth()]}`, nilai: peta.get(kunci) ?? 0 });
  }
  return hasil;
}

/** Minggu dari BE (kunci YYYY-Www); hanya minggu yang punya data, delapan terakhir. */
function susunMingguan(data: TitikTren[]): Batangan[] {
  return data.slice(-MINGGU_DALAM_JENDELA).map((p) => {
    const mgg = Number(p.period.split('-W')[1]);
    return { kunci: p.period, singkat: `M${mgg}`, panjang: `Minggu ke-${mgg} ${p.period.slice(0, 4)}`, nilai: p.totalWeightKg };
  });
}

/** Grafik klik: batang harian membuka daftar Setoran pada hari itu (periode di URL); mingguan hanya tooltip. */
function Grafik({ data, g }: { data: Batangan[]; g: Granularitas }) {
  const router = useRouter();
  return (
    <GrafikKlik
      jenis="batang"
      label={`Berat sampah masuk per ${g === 'day' ? 'hari' : 'minggu'}`}
      data={data.map((d) => ({ kunci: d.kunci, label: d.panjang, singkat: d.singkat, nilai: d.nilai }))}
      formatNilai={kg}
      onPilih={g === 'day' ? (k) => k && router.push(`/admin/transaksi?dari=${k}&sampai=${k}`) : undefined}
    />
  );
}

function Statistik({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 rounded-[14px] bg-krem-50 px-4 py-3">
      <span className="text-xs font-medium text-tinta-700">{label}</span>
      <span className="text-lg font-bold leading-[22px] text-tinta-900">{nilai}</span>
    </div>
  );
}

/**
 * Kartu Tren sampah masuk (node 149743, 229379). Data: GET /reports/trend?granularity=day|week (berat, tanggal timbang, WIB).
 * Endpoint hanya menerima jumlah bulan, bukan rentang tanggal, jadi periode tetap 30 hari / 8 minggu terakhir dan tidak ada pemilih periode.
 * Pembanding periode lintas komunitas dan jumlah setoran per hari tidak ada di endpoint ini (BUTUH BE). Klik batang harian membuka Setoran pada hari itu.
 */
export function KartuTren() {
  const [g, setG] = React.useState<Granularitas>('day');
  const q = useTren(g);
  const data = React.useMemo(() => (q.data ? (g === 'day' ? susunHarian(q.data) : susunMingguan(q.data)) : []), [q.data, g]);
  const total = data.reduce((n, d) => n + d.nilai, 0);
  const adaData = total > 0;
  const maks = Math.max(0, ...data.map((d) => d.nilai));
  const puncak = data.find((d) => d.nilai === maks);
  const satuan = g === 'day' ? 'hari' : 'minggu';

  const tab = (id: Granularitas, label: string) => (
    <button
      key={id}
      type="button"
      role="tab"
      aria-selected={g === id}
      onClick={() => setG(id)}
      className={cn(
        'flex h-11 min-w-[44px] items-center justify-center rounded-r1-12 px-5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
        g === id ? 'bg-hutan-900 text-white' : 'bg-krem-50 text-tinta-700 hover:bg-krem-200'
      )}
    >
      {label}
    </button>
  );

  return (
    <KartuPutih aria-labelledby="judul-tren" className="min-w-0 flex-[2]">
      <KepalaKartu
        id="judul-tren"
        judul="Tren sampah masuk"
        keterangan={`Berat per ${satuan} lintas komunitas, ${g === 'day' ? `${HARI_DALAM_JENDELA} hari terakhir` : `${MINGGU_DALAM_JENDELA} minggu terakhir yang punya setoran`}`}
        aksi={
          <div role="tablist" aria-label="Rincian tren" className="flex gap-2">
            {tab('day', 'Harian')}
            {tab('week', 'Mingguan')}
          </div>
        }
      />
      {q.isPending ? (
        <Kerangka label="Memuat tren sampah masuk">
          <Batang className="h-[260px] w-full" />
        </Kerangka>
      ) : q.isError ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Tren tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : !adaData ? (
        <KosongKartu>Belum ada setoran pada rentang ini.</KosongKartu>
      ) : (
        <>
          <Grafik data={data} g={g} />
          <div className="flex flex-wrap gap-3">
            <Statistik label="Total" nilai={kg(total)} />
            <Statistik label={`Rata-rata per ${satuan}`} nilai={kg(total / data.length)} />
            <Statistik label={g === 'day' ? 'Hari puncak' : 'Minggu puncak'} nilai={puncak ? `${puncak.panjang}, ${kg(puncak.nilai)}` : '—'} />
          </div>
        </>
      )}
    </KartuPutih>
  );
}
