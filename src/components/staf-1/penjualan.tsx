'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { SaleChannel, SaleEntry, SaleStatus } from '@green-community/types';
import { AksiBawah1, KeadaanGagal1, KeadaanKosong1, Lencana1, LencanaKode1, TabSub1, Tombol1 } from '@/components/pwa-1';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useDaftarPenjualan, useStokPenjualan } from '@/hooks/use-penjualan';
import { formatRupiah } from '@/lib/format';

/*
 * Penjualan Pengurus 1.0 (section 21, id 115263): Beranda 115264, Daftar 115317, Kosong 115339, Memuat 115361, Gagal 115383, Tanpa hak 115405.
 * Catat dan batal hanya Pengurus; Petugas boleh melihat Beranda, Daftar, dan Detail (tanpa tombol catat/batal); Anggota Tanpa hak.
 * Uang penjualan = pemasukan kas komunitas dan tidak mengubah saldo anggota (keputusan pemilik 12 Des 2026), jadi tidak ada angka saldo di layar ini.
 */

const LABEL_JALUR: Record<SaleChannel, string> = { BANK_SAMPAH_INDUK: 'Bank sampah induk', PENGEPUL: 'Pengepul' };

export function labelJalur1(channel: SaleChannel): string {
  return LABEL_JALUR[channel];
}

/** Berat kg dengan dua desimal (contoh 103,40). */
export function kg2(n: number): string {
  return new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

export function rp1(n: number): string {
  return `Rp ${formatRupiah(n)}`;
}

/** Tanggal kalender WIB (YYYY-MM-DD) menjadi "Rabu 18 Nov 2026". */
export function tanggalPanjang1(soldAt: string): string {
  const d = new Date(`${soldAt}T12:00:00+07:00`);
  if (Number.isNaN(d.getTime())) return soldAt;
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(d).replace(',', '');
}

/** Badge / Status: Tercatat (Nada=Selesai) dan Dibatalkan (Nada=Netral). */
export function LencanaStatusPenjualan1({ status }: { status: SaleStatus }) {
  return status === 'ACTIVE' ? <Lencana1 varian="terverifikasi">Tercatat</Lencana1> : <Lencana1 varian="netral">Dibatalkan</Lencana1>;
}

/** Kartu penjualan (node 115958, 116138): putih radius 20 bergaris krem/200 1,5, padding 16, jarak 8. */
export function KartuPenjualan1({ penjualan }: { penjualan: SaleEntry }) {
  return (
    <Link
      href={`/app/penjualan/${penjualan.id}`}
      className="flex flex-col gap-2 rounded-r1-20 border-[1.5px] border-krem-200 bg-kartu p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      <span className="flex items-center justify-between gap-3">
        <span className="text-base font-bold leading-[19px] text-tinta-900">{tanggalPanjang1(penjualan.soldAt)}</span>
        <LencanaStatusPenjualan1 status={penjualan.status} />
      </span>
      <span className="text-sm leading-[17px] text-tinta-500">
        {labelJalur1(penjualan.channel)} · {penjualan.lines.map((l) => l.name).join(', ')}
      </span>
      <span className="flex items-center justify-between gap-3">
        <span className="text-sm leading-[17px] text-tinta-500">{kg2(penjualan.totalKg)} kg</span>
        <span className="text-base font-bold leading-[19px] text-tinta-900">{rp1(penjualan.totalValue)}</span>
      </span>
    </Link>
  );
}

/** Keadaan / Memuat (node 115361): teks status dan tiga kerangka kartu krem/200. */
export function MemuatPenjualan1() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3 px-4">
      <p className="text-sm text-tinta-500">Memuat penjualan...</p>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4 motion-safe:animate-pulse">
          <span className="h-5 w-full rounded-lg bg-krem-200" />
          <span className="h-3.5 w-full rounded-[7px] bg-krem-200" />
          <span className="h-[18px] w-[120px] rounded-lg bg-krem-200" />
        </div>
      ))}
    </div>
  );
}

/** Tanpa hak (node 115405): Keadaan / Kosong dengan ikon info, tombol utama Kembali. */
export function TanpaHakPenjualan1({ judul = 'Penjualan' }: { judul?: string }) {
  const router = useRouter();
  return (
    <>
      <AppBarDetail1 judul={judul} onKembali={() => router.back()} />
      <div className="px-4">
        <KeadaanKosong1 judul="Hanya untuk Pengurus" keterangan="Akun Anda tidak punya izin untuk membuka halaman ini. Hubungi Pengurus komunitas Anda." />
      </div>
      <AksiBawah1>
        <Tombol1 className="h-12" onClick={() => router.back()}>
          Kembali
        </Tombol1>
      </AksiBawah1>
    </>
  );
}

/** Peran aktif: PENGURUS bisa catat dan batal; PETUGAS hanya lihat; lainnya tanpa hak. `siap` false selama sesi belum terbaca. */
export function useHakPenjualan1() {
  const { membership } = useActiveMembership();
  const peran = membership?.role;
  return { siap: !!membership, pengurus: peran === 'PENGURUS', lihat: peran === 'PENGURUS' || peran === 'PETUGAS' };
}

const SATU_BARIS = 'flex w-full flex-col gap-2';

/** Beranda Penjualan (node 115264): hero stok saat ini, stok per jenis, penjualan terakhir; bilah aksi bawah. */
export function BerandaPenjualan1() {
  const router = useRouter();
  const hak = useHakPenjualan1();
  const stok = useStokPenjualan(hak.lihat);
  const terakhir = useDaftarPenjualan({ status: 'ACTIVE', pageSize: 1 }, hak.lihat);

  if (!hak.siap) {
    return (
      <>
        <AppBarDetail1 judul="Penjualan" onKembali={() => router.back()} />
        <MemuatPenjualan1 />
      </>
    );
  }
  if (!hak.lihat) return <TanpaHakPenjualan1 />;

  const terakhirItem = terakhir.data?.items[0];
  const memuat = stok.isLoading || (stok.data === undefined && !stok.isError);
  const gagal = stok.isError && !stok.data;

  return (
    <>
      <AppBarDetail1 judul="Penjualan" onKembali={() => router.back()} />
      {memuat ? (
        <MemuatPenjualan1 />
      ) : gagal ? (
        <div className="px-4">
          <KeadaanGagal1 judul="Penjualan belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void stok.refetch()} />
        </div>
      ) : (
        <div className="flex flex-col gap-3 px-4">
          <section className="flex flex-col gap-1 rounded-r1-24 bg-hutan-900 p-5">
            <p className="text-sm font-semibold uppercase text-hutan-100">Stok saat ini</p>
            <p className="text-[40px] font-bold leading-[48px] text-krem-50">{kg2(stok.data?.totalKg ?? 0)} kg</p>
            <p className="text-sm text-hutan-100">Setoran terverifikasi, dikurangi penjualan tercatat</p>
          </section>
          <h2 className="text-base font-bold leading-[19px] text-tinta-900">Stok per jenis</h2>
          {(stok.data?.items ?? []).length === 0 ? (
            <p className="rounded-r1-20 border-[1.5px] border-krem-200 bg-kartu p-4 text-sm text-tinta-500">Belum ada stok yang bisa dijual.</p>
          ) : (
            <ul className="flex flex-col rounded-r1-20 border-[1.5px] border-krem-200 bg-kartu px-4 py-1.5">
              {(stok.data?.items ?? []).map((j) => (
                <li key={j.itemId} className="flex items-center gap-2.5 py-2.5">
                  <LencanaKode1 kode={j.sku} />
                  <span className="min-w-0 flex-1 truncate text-base text-tinta-900">{j.name}</span>
                  <span className="text-base font-bold text-tinta-900">{kg2(j.stokKg)} kg</span>
                </li>
              ))}
            </ul>
          )}
          {terakhirItem ? (
            <>
              <h2 className="text-base font-bold leading-[19px] text-tinta-900">Penjualan terakhir</h2>
              <KartuPenjualan1 penjualan={terakhirItem} />
            </>
          ) : null}
        </div>
      )}
      <AksiBawah1>
        <div className={SATU_BARIS}>
          {hak.pengurus ? (
            <Tombol1 className="h-12" disabled={memuat || gagal} onClick={() => router.push('/app/penjualan/catat')}>
              Catat penjualan
            </Tombol1>
          ) : null}
          <Tombol1 varian="garis" onClick={() => router.push('/app/penjualan?daftar=1')}>
            Lihat semua penjualan
          </Tombol1>
        </div>
      </AksiBawah1>
    </>
  );
}

type FilterJalur = 'SEMUA' | SaleChannel;

/** Daftar penjualan (node 115317, Kosong 115339, Gagal 115383): tab jalur, kartu penjualan, bilah aksi bawah. */
export function DaftarPenjualan1() {
  const router = useRouter();
  const hak = useHakPenjualan1();
  const [jalur, setJalur] = React.useState<FilterJalur>('SEMUA');
  const daftar = useDaftarPenjualan({ channel: jalur === 'SEMUA' ? undefined : jalur, pageSize: 100 }, hak.lihat);
  const keBeranda = () => router.replace('/app/penjualan');

  if (!hak.siap) {
    return (
      <>
        <AppBarDetail1 judul="Penjualan" onKembali={keBeranda} />
        <MemuatPenjualan1 />
      </>
    );
  }
  if (!hak.lihat) return <TanpaHakPenjualan1 />;

  const memuat = daftar.isLoading || (daftar.data === undefined && !daftar.isError);
  const gagal = daftar.isError && !daftar.data;
  const items = daftar.data?.items ?? [];
  const aksiCatat = hak.pengurus ? (
    <Tombol1 className="h-12" disabled={memuat || gagal} onClick={() => router.push('/app/penjualan/catat')}>
      Catat penjualan
    </Tombol1>
  ) : null;

  return (
    <>
      <AppBarDetail1 judul="Penjualan" onKembali={keBeranda} />
      <div className="flex flex-col gap-3 px-4">
        <TabSub1<FilterJalur>
          label="Jalur penjualan"
          nilai={jalur}
          onUbah={setJalur}
          pilihan={[
            { id: 'SEMUA', label: 'Semua' },
            { id: 'BANK_SAMPAH_INDUK', label: 'Bank induk' },
            { id: 'PENGEPUL', label: 'Pengepul' }
          ]}
        />
        {memuat ? (
          <MemuatPenjualan1 />
        ) : gagal ? (
          <KeadaanGagal1 judul="Penjualan belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void daftar.refetch()} />
        ) : items.length === 0 ? (
          <KeadaanKosong1 judul="Belum ada penjualan untuk komunitas ini" keterangan={hak.pengurus ? 'Penjualan yang Anda catat akan tampil di sini.' : 'Penjualan yang dicatat Pengurus akan tampil di sini.'} />
        ) : (
          <>
            {items.map((p) => (
              <KartuPenjualan1 key={p.id} penjualan={p} />
            ))}
            {(daftar.data?.total ?? 0) > items.length ? (
              <p className="text-center text-sm text-tinta-500">
                Menampilkan {items.length} penjualan terbaru dari {daftar.data?.total}.
              </p>
            ) : null}
          </>
        )}
      </div>
      <AksiBawah1>
        <div className={SATU_BARIS}>
          {aksiCatat}
          <Tombol1 varian="garis" onClick={keBeranda}>
            Kembali
          </Tombol1>
        </div>
      </AksiBawah1>
    </>
  );
}
