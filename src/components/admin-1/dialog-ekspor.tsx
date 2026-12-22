'use client';

import * as React from 'react';
import { ApiError, type BerkasUnduhan } from '@/lib/api-client';
import { unduhBlob } from '@/lib/csv';
import { useUnduhEkspor, type ParamEkspor } from '@/hooks/use-unduh-ekspor';
import { DialogFormulir, KotakDampak, RingkasanDialog } from './dialog';

export type FormatEkspor = 'csv' | 'xlsx' | 'pdf';

const DAFTAR_FORMAT: Record<FormatEkspor, { judul: string; keterangan: string; ekstensi: string }> = {
  csv: { judul: 'CSV', keterangan: 'Teks bertanda koma; cocok untuk diolah ulang.', ekstensi: 'csv' },
  xlsx: { judul: 'Excel', keterangan: 'Lembar kerja .xlsx dengan kolom berformat.', ekstensi: 'xlsx' },
  pdf: { judul: 'PDF', keterangan: 'Dokumen siap cetak.', ekstensi: 'pdf' }
};

export interface DialogEksporProps {
  buka: boolean;
  onBukaBerubah: (buka: boolean) => void;
  judul: string;
  /** Mis. "Sesuai filter yang sedang aktif". */
  objek?: string;
  /** Endpoint BE (tanpa host), mis. `/audit-logs/export`. */
  url: string;
  /** Filter aktif yang dikirim apa adanya sebagai query (rentang tanggal dan filter lain mengikuti halaman). */
  params?: ParamEkspor;
  /** Ringkasan filter di kartu krem, termasuk rentang (Periode). */
  ringkasan?: { label: string; nilai: string }[];
  /** Format yang ditawarkan. Bawaan semuanya. Satu format = tanpa pilihan. */
  format?: FormatEkspor[];
  /** Nama query format. Bawaan `format`. Tidak dikirim bila hanya satu format yang ditawarkan, kecuali `selaluKirimFormat`. */
  namaParamFormat?: string;
  selaluKirimFormat?: boolean;
  /** Bagian opsional (mis. ringkasan, rincian). Dikirim sebagai `sections=a,b` (nama query dapat diubah). */
  bagian?: { id: string; label: string; keterangan?: string; bawaan?: boolean }[];
  namaParamBagian?: string;
  /** Perkiraan jumlah baris; > batas memunculkan peringatan sebelum diunduh. */
  jumlah?: number;
  /** Batas baris di BE (keputusan D5: 10.000). */
  batas?: number;
  /** Satuan di pesan, mis. "peristiwa". */
  satuan?: string;
  /** Kotak keterangan di bawah ringkasan (isi berkas, perhatian). */
  catatan?: React.ReactNode;
  /** Dipanggil setelah berkas berhasil diambil (mis. toast). */
  onSelesai?: (hasil: BerkasUnduhan) => void;
}

type Tahap = 'diam' | 'memproses' | 'siap' | 'galat';

/**
 * Dialog Ekspor bersama Admin 1.0 (pola frame 191347 dan 193146): pilihan format CSV / Excel / PDF, rentang dan filter yang sedang
 * aktif, bagian opsional. Tahap: diam, memproses, siap diunduh (tombol "Unduh lagi" memakai berkas yang sama), galat (pesan BE).
 * Hasil yang dipotong BE (header X-Export-Truncated) diberi tahu. Mengunduh lewat `useUnduhEkspor` (token sesi).
 */
export function DialogEkspor({
  buka,
  onBukaBerubah,
  judul,
  objek,
  url,
  params,
  ringkasan,
  format = ['csv', 'xlsx', 'pdf'],
  namaParamFormat = 'format',
  selaluKirimFormat,
  bagian,
  namaParamBagian = 'sections',
  jumlah,
  batas = 10000,
  satuan = 'baris',
  catatan,
  onSelesai
}: DialogEksporProps) {
  const unduhEkspor = useUnduhEkspor();
  const [dipilih, setDipilih] = React.useState<FormatEkspor>(format[0]);
  const [bagianDipilih, setBagianDipilih] = React.useState<string[]>(() => (bagian ?? []).filter((b) => b.bawaan !== false).map((b) => b.id));
  const [tahap, setTahap] = React.useState<Tahap>('diam');
  const [galat, setGalat] = React.useState<string | undefined>();
  const [berkas, setBerkas] = React.useState<BerkasUnduhan | null>(null);
  const idFormat = React.useId();

  // Setiap kali dibuka: mulai dari awal.
  React.useEffect(() => {
    if (buka) {
      setTahap('diam');
      setGalat(undefined);
      setBerkas(null);
    }
  }, [buka]);

  // Filter berubah saat dialog terbuka: berkas lama tidak boleh dipakai lagi oleh "Unduh lagi", tetapi format pilihan dipertahankan.
  const kunciParams = JSON.stringify(params ?? {});
  const kunciTerkini = React.useRef(kunciParams);
  React.useEffect(() => {
    if (kunciTerkini.current === kunciParams) return;
    kunciTerkini.current = kunciParams;
    setTahap('diam');
    setGalat(undefined);
    setBerkas(null);
  }, [kunciParams]);

  const melebihiBatas = jumlah !== undefined && jumlah > batas;
  const terpotong = berkas?.terpotong ?? false;

  async function unduh() {
    if (tahap === 'siap' && berkas) {
      unduhBlob(berkas.blob, berkas.namaBerkas ?? `ekspor.${DAFTAR_FORMAT[dipilih].ekstensi}`);
      return;
    }
    setTahap('memproses');
    setGalat(undefined);
    try {
      const q: ParamEkspor = { ...params };
      if (format.length > 1 || selaluKirimFormat) q[namaParamFormat] = dipilih;
      if (bagian && bagian.length > 0) q[namaParamBagian] = bagianDipilih.join(',');
      const hasil = await unduhEkspor(url, q, { namaCadangan: `ekspor.${DAFTAR_FORMAT[dipilih].ekstensi}` });
      if (kunciTerkini.current !== kunciParams) return;
      setBerkas(hasil);
      setTahap('siap');
      onSelesai?.(hasil);
    } catch (err) {
      if (kunciTerkini.current !== kunciParams) return;
      // Galat apa pun tampil di dalam dialog (role=alert) dan dialog tetap bisa ditutup lewat Batal, Esc, atau klik di luar.
      setGalat(
        err instanceof ApiError && err.message
          ? err.message
          : err instanceof Error && err.message
            ? `Gagal mengekspor: ${err.message}`
            : 'Gagal mengekspor. Coba lagi.'
      );
      setTahap('galat');
    }
  }

  const siap = tahap === 'siap';
  const label = tahap === 'memproses' ? 'Menyiapkan…' : siap ? 'Unduh lagi' : tahap === 'galat' ? 'Coba lagi' : `Unduh ${DAFTAR_FORMAT[dipilih].judul}`;

  return (
    <DialogFormulir
      buka={buka}
      onBukaBerubah={onBukaBerubah}
      judul={judul}
      objek={objek}
      labelBatal={siap ? 'Selesai' : 'Batal'}
      labelSimpan={label}
      onSimpan={() => void unduh()}
      simpanNonaktif={jumlah === 0 || (Boolean(bagian?.length) && bagianDipilih.length === 0)}
      sedangMemproses={tahap === 'memproses'}
      galat={galat}
    >
      {ringkasan && ringkasan.length > 0 ? <RingkasanDialog baris={ringkasan} /> : null}

      {format.length > 1 ? (
        <fieldset className="flex flex-col gap-1" disabled={tahap === 'memproses'}>
          <legend className="mb-2 text-sm font-bold text-hutan-900">Format berkas</legend>
          {format.map((f) => (
            <label key={f} className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
              <input
                type="radio"
                name={`${idFormat}-format`}
                value={f}
                checked={dipilih === f}
                onChange={() => {
                  setDipilih(f);
                  setTahap('diam');
                  setBerkas(null);
                }}
                className="mt-0.5 h-5 w-5 shrink-0 accent-hutan-900"
              />
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold text-tinta-900">{DAFTAR_FORMAT[f].judul}</span>
                <span className="text-xs text-tinta-700">{DAFTAR_FORMAT[f].keterangan}</span>
              </span>
            </label>
          ))}
        </fieldset>
      ) : null}

      {bagian && bagian.length > 0 ? (
        <fieldset className="flex flex-col gap-1" disabled={tahap === 'memproses'}>
          <legend className="mb-2 text-sm font-bold text-hutan-900">Bagian yang disertakan</legend>
          {bagian.map((b) => (
            <label key={b.id} className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
              <input
                type="checkbox"
                checked={bagianDipilih.includes(b.id)}
                onChange={(e) => {
                  setBagianDipilih((lama) => (e.target.checked ? [...lama, b.id] : lama.filter((x) => x !== b.id)));
                  setTahap('diam');
                  setBerkas(null);
                }}
                className="mt-0.5 h-5 w-5 shrink-0 accent-hutan-900"
              />
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold text-tinta-900">{b.label}</span>
                {b.keterangan ? <span className="text-xs text-tinta-700">{b.keterangan}</span> : null}
              </span>
            </label>
          ))}
        </fieldset>
      ) : null}

      {catatan}

      {siap ? (
        <KotakDampak nada="daun" judul="Berkas siap diunduh">
          {berkas?.jumlah != null ? `${new Intl.NumberFormat('id-ID').format(berkas.jumlah)} ${satuan} dalam berkas ${DAFTAR_FORMAT[dipilih].judul}. ` : ''}
          Bila unduhan tidak mulai, pakai tombol Unduh lagi.
        </KotakDampak>
      ) : null}
      {terpotong || (melebihiBatas && !siap) ? (
        <KotakDampak nada="kuning" judul={terpotong ? `Hasil dibatasi ${new Intl.NumberFormat('id-ID').format(batas)} baris` : `Hasil akan dibatasi ${new Intl.NumberFormat('id-ID').format(batas)} baris`}>
          {terpotong
            ? `Berkas hanya berisi ${new Intl.NumberFormat('id-ID').format(batas)} ${satuan} terbaru. Persempit filter, mis. periode, lalu ekspor lagi untuk sisanya.`
            : `Berkas hanya akan berisi ${new Intl.NumberFormat('id-ID').format(batas)} ${satuan} terbaru. Persempit filter, mis. periode, agar semuanya ikut.`}
        </KotakDampak>
      ) : null}
    </DialogFormulir>
  );
}
