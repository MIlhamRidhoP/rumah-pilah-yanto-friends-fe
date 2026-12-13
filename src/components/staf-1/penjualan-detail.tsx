'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Check, CircleAlert, Info } from 'lucide-react';
import type { SaleEntry, SalePerson } from '@green-community/types';
import { AksiBawah1, Banner1, KeadaanGagal1, KeadaanKosong1, LencanaKode1, SheetBawah1, Tombol1 } from '@/components/pwa-1';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { useBatalPenjualan, useDetailPenjualan } from '@/hooks/use-penjualan';
import { ApiError } from '@/lib/api-client';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { kg2, labelJalur1, LencanaStatusPenjualan1, MemuatPenjualan1, rp1, tanggalPanjang1, TanpaHakPenjualan1, useHakPenjualan1 } from './penjualan';

/*
 * Detail penjualan (Pengurus 1.0 frame 115625) dan Batal penjualan (frame 118011, Sheet / Aksi risiko). Status hanya Tercatat dan Dibatalkan.
 * Batalkan hanya Pengurus dan hanya penjualan Tercatat; Petugas melihat tanpa tombol. Alasan wajib 5 sampai 300 karakter; BE menolak
 * pembatalan lewat batas koreksi (403) dan yang sudah batal (400): pesannya ditampilkan apa adanya di sheet.
 */

const MIN_ALASAN = 5;
const MAKS_ALASAN = 300;

function namaPeran(p: SalePerson): string {
  const peran = p.role ? KOMUNITAS_ROLE_LABEL[p.role] : undefined;
  return peran ? `${p.name} (${peran})` : p.name;
}

function BarisInfo1({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm leading-[17px]">
      <span className="shrink-0 text-tinta-500">{label}</span>
      <span className="min-w-0 break-words text-right font-bold text-tinta-900">{nilai}</span>
    </div>
  );
}

function RingkasanDetail1({ p }: { p: SaleEntry }) {
  return (
    <section aria-label="Ringkasan penjualan" className="flex flex-col gap-2.5 rounded-r1-20 border-[1.5px] border-krem-200 bg-kartu p-4">
      <BarisInfo1 label="Jalur" nilai={labelJalur1(p.channel)} />
      <BarisInfo1 label="Pembeli" nilai={p.buyerName} />
      <BarisInfo1 label="Dicatat oleh" nilai={namaPeran(p.createdBy)} />
      {p.note ? <BarisInfo1 label="Catatan" nilai={p.note} /> : null}
      <span aria-hidden="true" className="h-px w-full bg-krem-200" />
      {p.lines.map((l) => (
        <div key={l.id} className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2.5">
            <LencanaKode1 kode={l.sku} />
            <span className="min-w-0 flex-1 truncate text-base font-bold leading-[19px] text-tinta-900">{l.name}</span>
            <span className="text-base font-bold leading-[19px] text-tinta-900">{rp1(l.value)}</span>
          </div>
          <p className="text-sm leading-[17px] text-tinta-500">
            {kg2(l.quantityKg)} kg × {rp1(l.pricePerKg)} per kg
          </p>
        </div>
      ))}
      <span aria-hidden="true" className="h-px w-full bg-krem-200" />
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-bold text-tinta-900">Total · {kg2(p.totalKg)} kg</span>
        <span className="text-xl font-bold leading-6 text-tinta-900">{rp1(p.totalValue)}</span>
      </div>
    </section>
  );
}

function BarisDampak1({ ikon, children, warna }: { ikon: React.ReactNode; children: React.ReactNode; warna: string }) {
  return (
    <li className="flex items-start gap-2.5 text-sm leading-[17px] text-tinta-900">
      <span aria-hidden="true" className={cn('mt-px shrink-0', warna)}>
        {ikon}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </li>
  );
}

/** Batal penjualan (node 118011): Sheet / Aksi risiko berisi dampak, alasan wajib, tombol Batal dan "Ya, batalkan". */
function SheetBatal1({ buka, onTutup, penjualan }: { buka: boolean; onTutup: () => void; penjualan: SaleEntry }) {
  const batal = useBatalPenjualan(penjualan.id);
  const [alasan, setAlasan] = React.useState('');
  const [galat, setGalat] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (buka) {
      setAlasan('');
      setGalat(null);
      batal.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buka]);

  const sibuk = batal.isPending;
  const sah = alasan.trim().length >= MIN_ALASAN;
  const nama = penjualan.lines.map((l) => l.name);
  const daftarNama = nama.length <= 1 ? nama.join('') : `${nama.slice(0, -1).join(', ')} dan ${nama[nama.length - 1]}`;

  function kirim() {
    if (!sah || sibuk) return;
    setGalat(null);
    batal.mutate(alasan.trim(), {
      onSuccess: () => onTutup(),
      onError: (err) => setGalat(err instanceof ApiError ? err.message : 'Penjualan gagal dibatalkan. Periksa koneksi lalu coba lagi.')
    });
  }

  return (
    <SheetBawah1 buka={buka} onTutup={() => (sibuk ? undefined : onTutup())} judul="Batalkan penjualan?" rapat>
      <ul className="flex flex-col gap-2.5 rounded-r1-16 bg-krem-50 p-3.5">
        <BarisDampak1 ikon={<CircleAlert className="h-5 w-5" />} warna="text-kuning-900">
          Stok {daftarNama} bertambah kembali {kg2(penjualan.totalKg)} kg.
        </BarisDampak1>
        <BarisDampak1 ikon={<CircleAlert className="h-5 w-5" />} warna="text-bahaya-600">
          Pembatalan tidak bisa diurungkan. Catat penjualan baru bila perlu.
        </BarisDampak1>
        <BarisDampak1 ikon={<Check className="h-5 w-5" />} warna="text-daun-600">
          Penjualan lain tidak terpengaruh.
        </BarisDampak1>
        <BarisDampak1 ikon={<Info className="h-5 w-5" />} warna="text-langit-700">
          Penjualan tetap tampil di riwayat dengan status Dibatalkan.
        </BarisDampak1>
      </ul>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="alasan-batal-penjualan" className="text-sm font-semibold leading-[17px] text-tinta-500">
          Alasan (wajib)
        </label>
        <textarea
          id="alasan-batal-penjualan"
          value={alasan}
          maxLength={MAKS_ALASAN}
          rows={3}
          disabled={sibuk}
          placeholder="Tulis alasan pembatalan"
          aria-describedby="alasan-batal-bantuan"
          onChange={(e) => setAlasan(e.target.value)}
          className="w-full resize-none rounded-r1-14 border-[1.5px] border-tinta-500 bg-kartu p-3.5 text-base text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
        />
        <p id="alasan-batal-bantuan" className="text-sm leading-[17px] text-tinta-500">
          Alasan wajib diisi (minimal {MIN_ALASAN} karakter) sebelum pembatalan diproses.
        </p>
      </div>
      {galat ? (
        <Banner1 varian="galat" role="alert">
          {galat}
        </Banner1>
      ) : null}
      <div className="flex gap-3">
        <Tombol1 varian="garis" className="flex-1 px-3" disabled={sibuk} onClick={onTutup}>
          Batal
        </Tombol1>
        <Tombol1 varian="bahaya" className="flex-1 border-bahaya-600 bg-bahaya-600 px-3 text-white hover:bg-bahaya-600 aria-disabled:border-pasir-200 aria-disabled:bg-krem-200 aria-disabled:text-tinta-700" disabled={!sah || sibuk} onClick={kirim}>
          {sibuk ? 'Membatalkan...' : 'Ya, batalkan'}
        </Tombol1>
      </div>
    </SheetBawah1>
  );
}

/** Detail penjualan (rute /app/penjualan/[id]). */
export function DetailPenjualan1({ saleId }: { saleId: string }) {
  const router = useRouter();
  const hak = useHakPenjualan1();
  const detail = useDetailPenjualan(hak.lihat ? saleId : undefined);
  const [sheet, setSheet] = React.useState(false);
  const keDaftar = () => router.push('/app/penjualan?daftar=1');
  const judul = 'Detail penjualan';

  if (!hak.siap) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={() => router.back()} />
        <MemuatPenjualan1 />
      </>
    );
  }
  if (!hak.lihat) return <TanpaHakPenjualan1 judul={judul} />;

  const p = detail.data;
  if (!p) {
    const tidakAda = detail.error instanceof ApiError && detail.error.status === 404;
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={keDaftar} />
        {detail.isError ? (
          <div className="px-4">
            {tidakAda ? (
              <KeadaanKosong1 judul="Penjualan tidak ditemukan" keterangan="Penjualan ini tidak ada di komunitas Anda." />
            ) : (
              <KeadaanGagal1 judul="Penjualan belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void detail.refetch()} />
            )}
          </div>
        ) : (
          <MemuatPenjualan1 />
        )}
        <AksiBawah1>
          <Tombol1 varian="garis" onClick={keDaftar}>
            Kembali
          </Tombol1>
        </AksiBawah1>
      </>
    );
  }

  const bisaBatal = hak.pengurus && p.status === 'ACTIVE';
  return (
    <>
      <AppBarDetail1 judul={judul} onKembali={keDaftar} />
      <div className="flex flex-col gap-3 px-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold leading-6 text-tinta-900">{tanggalPanjang1(p.soldAt)}</h2>
          <LencanaStatusPenjualan1 status={p.status} />
        </div>
        {p.status === 'CANCELLED' ? (
          <Banner1 varian="info" judul="Penjualan dibatalkan">
            {p.cancelledBy ? `Dibatalkan oleh ${namaPeran(p.cancelledBy)}. ` : ''}
            {p.cancelReason ? `Alasan: ${p.cancelReason}` : ''}
          </Banner1>
        ) : null}
        <RingkasanDetail1 p={p} />
      </div>
      <AksiBawah1>
        <div className="flex w-full gap-3">
          <Tombol1 varian="garis" className="flex-1 px-3" onClick={keDaftar}>
            Kembali
          </Tombol1>
          {bisaBatal ? (
            <Tombol1 varian="bahaya" className="flex-1 px-3" onClick={() => setSheet(true)}>
              Batalkan penjualan
            </Tombol1>
          ) : null}
        </div>
      </AksiBawah1>
      {bisaBatal ? <SheetBatal1 buka={sheet} onTutup={() => setSheet(false)} penjualan={p} /> : null}
    </>
  );
}
