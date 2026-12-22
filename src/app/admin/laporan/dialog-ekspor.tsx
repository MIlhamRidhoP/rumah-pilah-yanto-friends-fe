'use client';

import * as React from 'react';
import { DialogEkspor, type FormatEkspor, KotakDampak, tampilkanToastBerhasil } from '@/components/admin-1';
import { formatNumber } from '@/lib/format';
import { awalPeriodeWib, labelPeriode, type Preset } from './data';

type Bagian = 'lengkap' | 'ringkasan' | 'per-komunitas' | 'per-jenis' | 'penjualan' | 'olahan';
type Rincian = 'komunitas' | 'jenis' | 'periode';

const BAGIAN: { id: Bagian; judul: string; keterangan: string }[] = [
  { id: 'lengkap', judul: 'Laporan lengkap', keterangan: 'Semua bagian dalam satu berkas: ringkasan, tren, per komunitas, per jenis, penjualan, dan olahan' },
  { id: 'ringkasan', judul: 'Ringkasan periode', keterangan: 'Berat, setoran, poin, Rupiah, komunitas aktif, anggota' },
  { id: 'per-komunitas', judul: 'Perbandingan komunitas', keterangan: 'Satu baris per komunitas dengan selisih periode lalu' },
  { id: 'per-jenis', judul: 'Komposisi per jenis', keterangan: 'Berat per jenis sampah' },
  { id: 'penjualan', judul: 'Penjualan', keterangan: 'Total dan rincian penjualan sampah terpilah' },
  { id: 'olahan', judul: 'Olahan', keterangan: 'Total dan rincian hasil olahan' }
];
/** PDF lebih dulu: laporan paling sering dicetak atau dikirim ke pihak luar. */
const FORMAT: FormatEkspor[] = ['pdf', 'xlsx', 'csv'];
const RINCIAN: { id: Rincian; label: string }[] = [
  { id: 'komunitas', label: 'Per komunitas' },
  { id: 'jenis', label: 'Per jenis' },
  { id: 'periode', label: 'Per periode' }
];
const SEGMEN: { id: Preset; label: string }[] = [
  { id: 'month', label: 'Bulan ini' },
  { id: 'quarter', label: 'Kuartal' },
  { id: 'year', label: 'Tahun' }
];

/**
 * Dialog Ekspor laporan (frames 191347 normal, 254176 memproses, 254883 terpotong): CSV, Excel, atau PDF dari GET /reports/export (C6).
 * Segmen periode bawaan "Bulan ini" (bukan mengikuti layar); bagian yang diekspor dipilih satu. Hasil dibatasi BE 10.000 baris
 * (header X-Export-Truncated) dan itu diberitahukan oleh DialogEkspor. Pilihan format tetap saat segmen atau bagian berubah.
 */
export function DialogEksporLaporan({
  buka,
  onBukaBerubah,
  komunitasId,
  namaKomunitas
}: {
  buka: boolean;
  onBukaBerubah: (b: boolean) => void;
  komunitasId?: string;
  namaKomunitas?: string;
}) {
  const [segmen, setSegmen] = React.useState<Preset>('month');
  const [bagian, setBagian] = React.useState<Bagian>('lengkap');
  const [rincian, setRincian] = React.useState<Rincian>('komunitas');

  React.useEffect(() => {
    if (buka) {
      setSegmen('month');
      setBagian('lengkap');
      setRincian('komunitas');
    }
  }, [buka]);

  const perlu = bagian === 'penjualan' || bagian === 'olahan';
  const dateFrom = awalPeriodeWib(segmen).toISOString();
  const label = labelPeriode(segmen);

  return (
    <DialogEkspor
      buka={buka}
      onBukaBerubah={onBukaBerubah}
      judul="Ekspor laporan"
      objek={`${label}${namaKomunitas ? `, ${namaKomunitas}` : ', semua komunitas'}`}
      url="/reports/export"
      params={{ bagian, dateFrom, komunitasId, rincian: perlu ? rincian : undefined }}
      ringkasan={[
        { label: 'Periode', nilai: label },
        { label: 'Komunitas', nilai: namaKomunitas ?? 'Semua komunitas' }
      ]}
      format={FORMAT}
      selaluKirimFormat
      satuan="baris"
      onSelesai={(h) => tampilkanToastBerhasil('Berkas diunduh', h.jumlah === null ? undefined : `${formatNumber(h.jumlah)} baris dalam berkas.`)}
      catatan={
        <>
          <div role="tablist" aria-label="Periode ekspor" className="flex w-fit gap-1 rounded-[14px] bg-krem-50 p-1">
            {SEGMEN.map((s) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={segmen === s.id}
                onClick={() => setSegmen(s.id)}
                className={`flex h-11 items-center rounded-[10px] px-[14px] text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 ${segmen === s.id ? 'bg-hutan-900 font-semibold text-white' : 'text-tinta-700 hover:bg-krem-200'}`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-2 text-sm font-bold text-hutan-900">Bagian yang diekspor</legend>
            {BAGIAN.map((b) => (
              <label key={b.id} className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
                <input type="radio" name="bagian-ekspor" value={b.id} checked={bagian === b.id} onChange={() => setBagian(b.id)} className="mt-0.5 h-5 w-5 shrink-0 accent-hutan-900" />
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm font-semibold text-tinta-900">{b.judul}</span>
                  <span className="text-xs text-tinta-700">{b.keterangan}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {perlu ? (
            <fieldset className="flex flex-wrap gap-4">
              <legend className="mb-2 text-sm font-bold text-hutan-900">Rincian</legend>
              {RINCIAN.map((r) => (
                <label key={r.id} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-tinta-900">
                  <input type="radio" name="rincian-ekspor" value={r.id} checked={rincian === r.id} onChange={() => setRincian(r.id)} className="h-5 w-5 accent-hutan-900" />
                  {r.label}
                </label>
              ))}
            </fieldset>
          ) : null}
          <KotakDampak nada="kuning" judul="Ekspor ikut tercatat">
            Pengunduhan dicatat di jejak audit. Berkas dibatasi 10.000 baris.
          </KotakDampak>
        </>
      }
    />
  );
}
