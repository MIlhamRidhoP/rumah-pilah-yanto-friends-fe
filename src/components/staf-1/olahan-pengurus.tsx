'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { Check, ChevronRight, Leaf, Plus } from 'lucide-react';
import { AppBarDetail1, Saklar1, rupiah1 } from '@/components/anggota-1/umum';
import { GrafikBatang1, type DatumBatang1 } from '@/components/pwa-1/grafik-batang';
import { Banner1, Chip1, KeadaanGagal1, KeadaanKosong1, Lencana1, MemuatBaris1, TabSub1, Tombol1 } from '@/components/pwa-1/elemen';
import { AksiBawah1, BidangAlasan1, InputBerat1 } from '@/components/pwa-1/koreksi';
import { DialogAlasan1, DialogKonfirmasi1, SheetBawah1 } from '@/components/pwa-1/sheet';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import {
  bulanWib,
  tanggalOlahanTerlama,
  tanggalWib,
  useHapusOlahan,
  useJadikanProduk,
  useJenisOlahan,
  useKoreksiOlahan,
  useRingkasanOlahan,
  useRiwayatKoreksiOlahan,
  useRiwayatOlahan,
  useSemuaJenisOlahan,
  useSeriOlahan,
  useSimpanJenisOlahan,
  type CatatanOlahan,
  type GranularitasOlahan,
  type JenisOlahan
} from '@/hooks/use-olahan';
import { ApiError } from '@/lib/api-client';
import { angkaDariIsian, tanggalPanjangId } from '@/lib/catat-setoran';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { kelasIsianGalat1, kelasIsianPutih1 } from './kelola-konten-1';
import { kg2 } from './olahan';

/*
 * Output Pengolahan untuk Pengurus 1.0 (halaman 76994): section 27 (139186) Jenis olahan 139189 / Nonaktif 139437 / Kosong 139554 / Gagal 139667 / Memuat 139709 /
 * Tanpa hak 140002, Tambah jenis 141087 / Menyimpan 141364 / Galat nama 141152, Ubah jenis 141203 / Nonaktifkan konfirmasi 141393;
 * section 28 (139187) Riwayat olahan Terisi 139200 / Kosong 140273 / Memuat 140374 / Gagal 140475 / Tanpa hasil 140172 / Filter lembar bawah 140071 /
 * Detail catatan 140576 / Koreksi form 140677 / konfirmasi 142461 / galat 142424 / berhasil 144492, Grafik Hari 143219 / Minggu 142991 / Bulan 143331 /
 * Rentang lembar bawah 143443 / Kosong 143555 / Memuat 143667 / Gagal 143779 / Tanpa hak 143891;
 * section 29 (139188) Jadikan produk Pilih catatan 141262 / Isi 139298 / Konfirmasi terbit 141492 / Menyimpan 139907 / Galat jumlah dan harga 139803 /
 * Berhasil 140054 / Gagal 139224 / Memuat 141653, Beranda dengan produksi olahan 142132 / kosong 142614.
 * Ukuran dari node 139200: baris catatan putih radius 20 padding 14/16, jarak 12; pil jenis radius penuh krem/200 dengan titik 10; lencana "Dikoreksi"
 * kuning/100 teks kuning/900; bilah filter putih radius 16 padding 12/12/12/16 dengan tombol Filter 44.
 * Hak (BE): Pengurus mengoreksi catatan siapa pun dalam batas koreksi komunitas (bawaan 365 hari); Petugas hanya catatan sendiri dalam 1 hari sejak dibuat
 * (lewat itu tombol Koreksi terkunci dengan penjelasan); hapus hanya Pengurus.
 */

/** Kg yang sudah dipakai produk Pasar (BE 7719615). Respons lama tanpa usedKg: catatan berproduk dianggap terpakai penuh. */
const terpakaiKg = (r: CatatanOlahan) => (typeof r.usedKg === 'number' ? r.usedKg : r.productId ? r.quantityKg : 0);
const sisaKgCatatan = (r: CatatanOlahan) => (typeof r.sisaKg === 'number' ? r.sisaKg : Math.max(0, Math.round((r.quantityKg - terpakaiKg(r)) * 100) / 100));
const teksPemakaian = (r: CatatanOlahan) => `Terpakai ${kg2(terpakaiKg(r))} kg · sisa ${kg2(sisaKgCatatan(r))} kg`;

const TITIK_JENIS = ['bg-daun-600', 'bg-kuning-500', 'bg-langit-700', 'bg-limau-400'];
const HARI_MS = 86_400_000;

function pesanGalat(e: unknown, bawaan: string): string {
  return e instanceof ApiError && e.message ? e.message : bawaan;
}

function jamWib(iso: string): string {
  return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).replace(':', '.');
}

function namaBulan(bulan: string): string {
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date(`${bulan}-15T12:00:00`));
}

/** 12 bulan terakhir berakhir di bulan ini (YYYY-MM), terbaru dulu. */
function bulanTerakhir(n = 12): string[] {
  const [y, m] = bulanWib().split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}

function batasBulan(bulan: string): { from: string; to: string } {
  const [y, m] = bulan.split('-').map(Number);
  return { from: `${bulan}-01`, to: new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) };
}

const tglSingkat = (iso: string) => {
  const d = new Date(`${iso}T12:00:00`);
  return `${d.getDate()} ${new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(d)}`;
};

/** Hak koreksi per catatan; `alasanKunci` bila terkunci (ditampilkan sebagai penjelasan). */
function useHakKoreksi() {
  const { membership } = useActiveMembership();
  const pengurus = membership?.role === 'PENGURUS';
  const detail = useKomunitasDetail(membership?.komunitasId, { enabled: pengurus });
  const batasHari = detail.data?.pengurusCorrectionLimitDays ?? 365;
  return {
    pengurus,
    cek(r: CatatanOlahan): { boleh: boolean; alasanKunci: string | null } {
      const umur = Date.now() - new Date(r.createdAt).getTime();
      if (pengurus) {
        return umur > batasHari * HARI_MS ? { boleh: false, alasanKunci: `Catatan ini lebih dari ${batasHari} hari sejak dibuat, jadi tidak bisa lagi dikoreksi.` } : { boleh: true, alasanKunci: null };
      }
      if (r.createdBy.membershipId !== membership?.membershipId) return { boleh: false, alasanKunci: 'Petugas hanya bisa mengoreksi catatan miliknya sendiri. Minta Pengurus untuk catatan orang lain.' };
      if (umur > HARI_MS) return { boleh: false, alasanKunci: 'Petugas hanya bisa mengoreksi catatan dalam 1 hari sejak dicatat. Minta Pengurus untuk koreksi selanjutnya.' };
      return { boleh: true, alasanKunci: null };
    }
  };
}

const kelasKartu = 'rounded-r1-20 bg-kartu p-4 shadow-r1-kartu';
const kelasKotak = cn(kelasIsianPutih1, 'h-[52px] rounded-r1-12');

function TanpaHakPengurus1({ judul, keterangan = 'Hanya Pengurus yang bisa mengelola hasil olahan.' }: { judul: string; keterangan?: string }) {
  const router = useRouter();
  return (
    <div>
      <AppBarDetail1 judul={judul} onKembali={() => router.push('/app/lainnya')} />
      <div className="px-4">
        <KeadaanKosong1 judul="Layar ini untuk Pengurus" keterangan={keterangan} aksi={<Tombol1 varian="garis" onClick={() => router.push('/app/lainnya')}>Kembali</Tombol1>} />
      </div>
    </div>
  );
}

function PilJenis({ nama, urut }: { nama: string; urut: number }) {
  return (
    <span className="inline-flex min-h-[28px] max-w-full items-center gap-1.5 rounded-full bg-krem-200 px-2.5 py-1 text-sm font-bold text-tinta-900">
      <span aria-hidden="true" className={cn('h-2.5 w-2.5 shrink-0 rounded-full', TITIK_JENIS[urut % TITIK_JENIS.length])} />
      <span className="truncate">{nama}</span>
    </span>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Jenis olahan (Pengurus): Aktif / Nonaktif, Tambah, Ubah
// ---------------------------------------------------------------------------------------------------------------------------------

type ModeSheetJenis = { mode: 'tambah' } | { mode: 'ubah'; jenis: JenisOlahan } | null;

function SheetJenis({ sheet, onTutup }: { sheet: ModeSheetJenis; onTutup: () => void }) {
  const simpan = useSimpanJenisOlahan();
  const [nama, setNama] = React.useState('');
  const [ditekan, setDitekan] = React.useState(false);
  const [galat, setGalat] = React.useState<string | null>(null);
  const [konfirmasiNonaktif, setKonfirmasiNonaktif] = React.useState(false);
  React.useEffect(() => {
    setNama(sheet?.mode === 'ubah' ? sheet.jenis.name : '');
    setDitekan(false);
    setGalat(null);
    setKonfirmasiNonaktif(false);
  }, [sheet]);
  if (!sheet) return null;
  const ubah = sheet.mode === 'ubah';
  const galatNama = ditekan && !nama.trim() ? 'Nama jenis wajib diisi' : null;

  const kirim = (patch?: { active: boolean }) => {
    setDitekan(true);
    if (!nama.trim() || simpan.isPending) return;
    setGalat(null);
    simpan.mutate(ubah ? { id: sheet.jenis.id, name: nama.trim(), ...(patch ?? {}) } : { name: nama.trim() }, {
      onSuccess: () => {
        toast.success(patch ? (patch.active ? 'Jenis diaktifkan lagi' : 'Jenis dinonaktifkan') : ubah ? 'Jenis diperbarui' : 'Jenis ditambahkan');
        onTutup();
      },
      onError: (e) => {
        setKonfirmasiNonaktif(false);
        setGalat(pesanGalat(e, 'Jenis belum bisa disimpan. Coba lagi.'));
      }
    });
  };

  return (
    <>
      <SheetBawah1 buka onTutup={onTutup} judul={ubah ? 'Ubah jenis olahan' : 'Tambah jenis olahan'}>
        <div className="flex flex-col gap-3">
          {galat ? (
            <Banner1 varian="galat" role="alert">
              <p>{galat}</p>
            </Banner1>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="jenis-nama" className="text-sm font-semibold text-tinta-900">
              Nama jenis
            </label>
            <input id="jenis-nama" value={nama} maxLength={80} placeholder="Mis. Kompos padat" aria-invalid={!!galatNama || undefined} aria-describedby={galatNama ? 'jenis-nama-galat' : undefined} onChange={(e) => setNama(e.target.value)} className={cn(kelasKotak, galatNama && kelasIsianGalat1)} />
            {galatNama ? (
              <p id="jenis-nama-galat" role="alert" className="text-sm font-bold text-bahaya-600">
                {galatNama}
              </p>
            ) : (
              <p className="text-sm text-tinta-500">Satuan selalu kg. Nama tidak boleh sama dengan jenis lain.</p>
            )}
          </div>
          <Tombol1 className="h-12" disabled={simpan.isPending} onClick={() => kirim()}>
            {simpan.isPending ? 'Menyimpan...' : ubah ? 'Simpan perubahan' : 'Tambah jenis'}
          </Tombol1>
          {ubah ? (
            sheet.jenis.active ? (
              <Tombol1 varian="bahaya" className="h-12" disabled={simpan.isPending} onClick={() => setKonfirmasiNonaktif(true)}>
                Nonaktifkan jenis
              </Tombol1>
            ) : (
              <Tombol1 varian="garis" className="h-12" disabled={simpan.isPending} onClick={() => kirim({ active: true })}>
                Aktifkan lagi
              </Tombol1>
            )
          ) : null}
        </div>
      </SheetBawah1>
      <DialogKonfirmasi1
        buka={konfirmasiNonaktif}
        onTutup={() => setKonfirmasiNonaktif(false)}
        judul="Nonaktifkan jenis ini?"
        isi="Jenis tidak muncul lagi di pilihan saat mencatat hasil olahan. Catatan lama tetap ada dan bisa diaktifkan lagi."
        labelYa="Ya, nonaktifkan"
        sibuk={simpan.isPending}
        onYa={() => kirim({ active: false })}
      />
    </>
  );
}

/** Jenis olahan untuk Pengurus (139189 Aktif, 139437 Nonaktif, 139554 Kosong, 139667 Gagal, 139709 Memuat); Petugas dan Anggota memakai layar baca-saja/tanpa hak. */
export function JenisOlahanPengurus1() {
  const router = useRouter();
  const { membership } = useActiveMembership();
  const semua = useSemuaJenisOlahan();
  const ringkasan = useRingkasanOlahan(bulanWib());
  const [tab, setTab] = React.useState<'aktif' | 'nonaktif'>('aktif');
  const [sheet, setSheet] = React.useState<ModeSheetJenis>(null);
  const judul = 'Jenis hasil olahan';

  if (!membership || semua.isLoading) {
    return (
      <div>
        <AppBarDetail1 judul={judul} onKembali={() => router.push('/app/lainnya')} />
        <div className="px-4">
          <MemuatBaris1 jumlah={4} tinggi={72} label="Memuat jenis olahan" />
        </div>
      </div>
    );
  }
  if (semua.isError || !semua.data) {
    return (
      <div>
        <AppBarDetail1 judul={judul} onKembali={() => router.push('/app/lainnya')} />
        <div className="px-4">
          <KeadaanGagal1 judul="Jenis olahan belum bisa dimuat" keterangan="Periksa jaringan Anda, lalu coba lagi." onCobaLagi={() => void semua.refetch()} />
        </div>
      </div>
    );
  }
  const aktif = semua.data.filter((j) => j.active);
  const nonaktif = semua.data.filter((j) => !j.active);
  const daftar = tab === 'aktif' ? aktif : nonaktif;
  const total = new Map((ringkasan.data?.perType ?? []).map((p) => [p.typeId, p]));

  return (
    <div className="pb-28">
      <AppBarDetail1 judul={judul} onKembali={() => router.push('/app/lainnya')} />
      <div className="flex flex-col gap-3 px-4">
        <section className="flex flex-col gap-1 rounded-r1-20 bg-gradient-to-br from-hutan-900 to-hutan-700 p-5 shadow-r1-kartu">
          <p className="flex items-end gap-2">
            <span className="text-[40px] font-bold leading-[48px] text-limau-400">{formatNumber(aktif.length)}</span>
            <span className="pb-px text-lg font-bold text-krem-50">jenis aktif</span>
          </p>
          <p className="text-sm text-hutan-100">Total bulan ini {kg2(ringkasan.data?.totalKg ?? 0)} kg</p>
          <p className="text-sm text-hutan-100">{membership.komunitasName} · satuan kg</p>
        </section>

        <TabSub1
          label="Status jenis"
          nilai={tab}
          onUbah={setTab}
          pilihan={[
            { id: 'aktif', label: `Aktif ${aktif.length}` },
            { id: 'nonaktif', label: `Nonaktif ${nonaktif.length}` }
          ]}
        />

        {daftar.length === 0 ? (
          <KeadaanKosong1 ikon={<Leaf className="h-6 w-6 text-daun-600" />} judul={tab === 'aktif' ? 'Belum ada jenis aktif' : 'Tidak ada jenis nonaktif'} keterangan={tab === 'aktif' ? 'Tambah jenis hasil olahan supaya Petugas bisa mencatat.' : 'Jenis yang dinonaktifkan akan tampil di sini.'} />
        ) : (
          <ul className="flex flex-col overflow-hidden rounded-r1-20 bg-kartu shadow-r1-kartu">
            {daftar.map((j, i) => {
              const p = total.get(j.id);
              return (
                <li key={j.id} className={cn(i > 0 && 'border-t border-krem-200')}>
                  <button type="button" onClick={() => setSheet({ mode: 'ubah', jenis: j })} className="flex min-h-[72px] w-full items-center gap-3 px-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-hutan-700">
                    <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-daun-100 text-hutan-700">
                      <Leaf className="h-6 w-6" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="min-w-0 truncate text-base font-bold text-tinta-900">{j.name}</span>
                        <span className="shrink-0 text-base font-bold text-hutan-700">{kg2(p?.totalKg ?? 0)} kg</span>
                      </span>
                      <span className="text-sm text-tinta-500">{p && p.count > 0 ? `${formatNumber(p.count)} catatan bulan ini` : 'Belum ada catatan bulan ini'}</span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-tinta-500" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <ul className="flex flex-col overflow-hidden rounded-r1-20 bg-kartu shadow-r1-kartu">
          {[
            { href: '/app/pendataan/olahan', label: 'Catat hasil olahan' },
            { href: '/app/pendataan/olahan/riwayat', label: 'Riwayat' },
            { href: '/app/pendataan/olahan/grafik', label: 'Grafik' },
            { href: '/app/pendataan/olahan/produk', label: 'Jadikan produk' }
          ].map((t, i) => (
            <li key={t.href} className={cn(i > 0 && 'border-t border-krem-200')}>
              <Link href={t.href} className="flex min-h-[56px] items-center justify-between gap-3 px-4 text-base font-bold text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-hutan-700">
                {t.label}
                <ChevronRight className="h-5 w-5 text-tinta-500" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <AksiBawah1>
        <Tombol1 className="h-12 flex-1" onClick={() => setSheet({ mode: 'tambah' })}>
          <Plus className="mr-1 h-5 w-5" aria-hidden="true" />
          Tambah jenis
        </Tombol1>
      </AksiBawah1>
      <SheetJenis sheet={sheet} onTutup={() => setSheet(null)} />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Riwayat olahan (Pengurus dan Petugas), Detail, Koreksi, Hapus
// ---------------------------------------------------------------------------------------------------------------------------------

const TAB_RIWAYAT: { id: 'riwayat' | 'grafik'; label: string }[] = [
  { id: 'riwayat', label: 'Riwayat' },
  { id: 'grafik', label: 'Grafik' }
];

function TabRiwayatGrafik({ aktif }: { aktif: 'riwayat' | 'grafik' }) {
  const router = useRouter();
  return <TabSub1 label="Tampilan riwayat olahan" besar nilai={aktif} onUbah={(id) => router.replace(`/app/pendataan/olahan/${id}`)} pilihan={TAB_RIWAYAT} />;
}

function BarisKoreksi({ r }: { r: { before: { quantityKg: number; recordedOn: string; typeName: string | null; note: string | null }; after: { quantityKg: number; recordedOn: string; typeName: string | null; note: string | null } } }) {
  const ubah: string[] = [];
  if (r.before.typeName !== r.after.typeName) ubah.push(`Jenis: ${r.before.typeName ?? '-'} menjadi ${r.after.typeName ?? '-'}`);
  if (r.before.quantityKg !== r.after.quantityKg) ubah.push(`Jumlah: ${kg2(r.before.quantityKg)} kg menjadi ${kg2(r.after.quantityKg)} kg`);
  if (r.before.recordedOn !== r.after.recordedOn) ubah.push(`Tanggal: ${tanggalPanjangId(r.before.recordedOn)} menjadi ${tanggalPanjangId(r.after.recordedOn)}`);
  if ((r.before.note ?? '') !== (r.after.note ?? '')) ubah.push(`Catatan: "${r.before.note ?? ''}" menjadi "${r.after.note ?? ''}"`);
  return (
    <ul className="flex flex-col gap-0.5 text-sm text-tinta-900">
      {ubah.map((u) => (
        <li key={u}>{u}</li>
      ))}
    </ul>
  );
}

function SheetDetailCatatan({ rec, urutJenis, onTutup, onKoreksi, onHapus }: { rec: CatatanOlahan | null; urutJenis: number; onTutup: () => void; onKoreksi: () => void; onHapus: () => void }) {
  const hak = useHakKoreksi();
  const koreksi = useRiwayatKoreksiOlahan(rec && rec.correctedAt ? rec.id : null);
  const router = useRouter();
  if (!rec) return null;
  const izin = hak.cek(rec);
  return (
    <SheetBawah1 buka onTutup={onTutup} judul="Detail catatan">
      <div className="flex flex-col gap-3">
        <div className={cn(kelasKartu, 'flex flex-col gap-2 bg-krem-50 shadow-none')}>
          <div className="flex items-center justify-between gap-2">
            <PilJenis nama={rec.typeName} urut={urutJenis} />
            <p className="text-lg font-bold text-tinta-900">{kg2(rec.quantityKg)} kg</p>
          </div>
          <dl className="flex flex-col gap-1.5 text-sm">
            {[
              ['Tanggal produksi', tanggalPanjangId(rec.recordedOn)],
              ['Dicatat', `${jamWib(rec.createdAt)} WIB`],
              ['Pencatat', rec.createdBy.name],
              ...(rec.note ? [['Catatan', rec.note]] : [])
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-tinta-500">{k}</dt>
                <dd className="text-right text-tinta-900">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-1.5">
            {rec.correctedAt ? <Lencana1 varian="menunggu">Dikoreksi</Lencana1> : null}
            {terpakaiKg(rec) > 0 ? <Lencana1 varian="terverifikasi">{teksPemakaian(rec)}</Lencana1> : null}
          </div>
        </div>

        {rec.correctedAt ? (
          <section aria-label="Riwayat koreksi" className="flex flex-col gap-2">
            <h3 className="text-base font-bold text-tinta-900">Riwayat koreksi</h3>
            {koreksi.isLoading ? (
              <p className="text-sm text-tinta-500">Memuat riwayat koreksi...</p>
            ) : koreksi.isError ? (
              <p role="alert" className="text-sm font-bold text-bahaya-600">
                {pesanGalat(koreksi.error, 'Riwayat koreksi belum bisa dimuat.')}
              </p>
            ) : (
              (koreksi.data?.items ?? []).map((k) => (
                <div key={k.id} className="flex flex-col gap-1 rounded-r1-16 border border-pasir-200 p-3">
                  <p className="text-sm text-tinta-500">
                    {tanggalPanjangId(k.createdAt.slice(0, 10))}, {jamWib(k.createdAt)} WIB · {k.correctedBy.name ?? 'Pengguna'}
                  </p>
                  <BarisKoreksi r={k} />
                  <p className="text-sm text-tinta-900">
                    <span className="font-bold">Alasan:</span> {k.reason}
                  </p>
                </div>
              ))
            )}
          </section>
        ) : null}

        {!izin.boleh && izin.alasanKunci ? (
          <Banner1 varian="info" role="status">
            <p>{izin.alasanKunci}</p>
          </Banner1>
        ) : null}
        {terpakaiKg(rec) > 0 ? (
          <Banner1 varian="info" role="status">
            <p>
              {kg2(terpakaiKg(rec))} kg catatan ini sudah dipakai untuk produk Pasar, jadi catatan tidak bisa dihapus dan jenisnya tidak bisa diubah. Jumlah hanya bisa dikoreksi sampai {kg2(terpakaiKg(rec))} kg.
            </p>
          </Banner1>
        ) : null}
        <Tombol1 className="h-12" disabled={!izin.boleh} onClick={onKoreksi}>
          Koreksi catatan
        </Tombol1>
        {hak.pengurus ? (
          <div className="flex gap-3">
            <Tombol1 varian="garis" className="h-12 flex-1" disabled={terpakaiKg(rec) > 0 || !izin.boleh} onClick={onHapus}>
              Hapus
            </Tombol1>
            {sisaKgCatatan(rec) > 0 ? (
              <Tombol1 varian="garis" className="h-12 flex-1" onClick={() => router.push(`/app/pendataan/olahan/produk?catatan=${rec.id}&jenis=${rec.typeId}`)}>
                Jadikan produk
              </Tombol1>
            ) : null}
          </div>
        ) : null}
      </div>
    </SheetBawah1>
  );
}

function SheetKoreksi({ rec, onTutup }: { rec: CatatanOlahan | null; onTutup: () => void }) {
  const jenis = useJenisOlahan();
  const koreksi = useKoreksiOlahan();
  const hariIni = tanggalWib();
  const terlama = tanggalOlahanTerlama(hariIni);
  const [typeId, setTypeId] = React.useState('');
  const [jumlahBaru, setJumlahBaru] = React.useState<number | null>(null);
  const [rincianBuka, setRincianBuka] = React.useState(false);
  const riwayatKoreksi = useRiwayatKoreksiOlahan(rec && rec.correctedAt ? rec.id : null);
  const [tanggal, setTanggal] = React.useState('');
  const [catatan, setCatatan] = React.useState('');
  const [alasan, setAlasan] = React.useState('');
  const [ditekan, setDitekan] = React.useState(false);
  const [konfirmasi, setKonfirmasi] = React.useState(false);
  const [galat, setGalat] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!rec) return;
    setTypeId(rec.typeId);
    setJumlahBaru(rec.quantityKg);
    setRincianBuka(false);
    setTanggal(rec.recordedOn);
    setCatatan(rec.note ?? '');
    setAlasan('');
    setDitekan(false);
    setKonfirmasi(false);
    setGalat(null);
  }, [rec]);
  if (!rec) return null;

  const jumlah = jumlahBaru;
  const galatJumlah = jumlah === null || jumlah <= 0 ? 'Jumlah harus lebih dari 0, maksimal 2 desimal' : Math.abs(jumlah * 100 - Math.round(jumlah * 100)) > 1e-6 ? 'Jumlah harus lebih dari 0, maksimal 2 desimal' : jumlah > 100000 ? 'Jumlah melebihi batas wajar (maksimal 100.000 kg).' : Math.round(jumlah * 100) < Math.round(terpakaiKg(rec) * 100) ? `Jumlah tidak boleh di bawah ${kg2(terpakaiKg(rec))} kg yang sudah dipakai untuk produk Pasar.` : null;
  const pengoreksi = riwayatKoreksi.data?.items?.[0]?.correctedBy.name ?? null;
  const galatTanggal = tanggal < terlama || tanggal > hariIni ? 'Tanggal tidak boleh di masa depan atau lebih dari 1 tahun ke belakang.' : null;
  const alasanBersih = alasan.trim();
  const galatAlasan = alasanBersih.length < 5 ? 'Alasan wajib diisi, minimal 5 karakter.' : null;
  const catatanBaru = catatan.trim();
  const kgBaru = jumlah !== null ? Math.round(jumlah * 100) / 100 : rec.quantityKg;
  const berubah = typeId !== rec.typeId || kgBaru !== rec.quantityKg || tanggal !== rec.recordedOn || catatanBaru !== (rec.note ?? '');
  const jenisBaru = (jenis.data ?? []).find((j) => j.id === typeId)?.name ?? rec.typeName;

  const lanjut = () => {
    setDitekan(true);
    setGalat(null);
    if (galatJumlah || galatTanggal || galatAlasan) return;
    if (!berubah) {
      setGalat('Belum ada yang diubah. Ubah jenis, jumlah, tanggal, atau catatan.');
      return;
    }
    setKonfirmasi(true);
  };
  const kirim = () => {
    koreksi.mutate(
      {
        id: rec.id,
        reason: alasanBersih,
        ...(typeId !== rec.typeId ? { typeId } : {}),
        ...(kgBaru !== rec.quantityKg ? { quantityKg: kgBaru } : {}),
        ...(tanggal !== rec.recordedOn ? { recordedOn: tanggal } : {}),
        ...(catatanBaru !== (rec.note ?? '') ? { note: catatanBaru || null } : {})
      },
      {
        onSuccess: () => {
          setKonfirmasi(false);
          toast.success('Catatan dikoreksi. Petugas pencatat diberi tahu.');
          onTutup();
        },
        onError: (e) => {
          setKonfirmasi(false);
          setGalat(pesanGalat(e, 'Koreksi belum bisa disimpan. Isian Anda masih ada, coba lagi.'));
        }
      }
    );
  };

  return (
    <>
      <div role="dialog" aria-modal="true" aria-label="Koreksi catatan" className="fixed inset-0 z-50 overflow-y-auto bg-krem-50">
        <div className="mx-auto max-w-md pb-36">
          <AppBarDetail1 judul="Koreksi catatan" onKembali={onTutup} />
          <div className="flex flex-col gap-3 px-4">
            {galat ? (
              <Banner1 varian="galat" role="alert">
                <p>{galat}</p>
              </Banner1>
            ) : null}
            <section aria-label="Catatan yang dikoreksi" className={cn(kelasKartu, 'flex flex-col gap-2')}>
              <h2 className="text-sm font-bold text-tinta-900">Catatan yang dikoreksi</h2>
              <div>
                <PilJenis nama={rec.typeName} urut={Math.max(0, (jenis.data ?? []).findIndex((j) => j.id === rec.typeId))} />
              </div>
              <p className="text-sm text-tinta-500">
                {tanggalPanjangId(rec.recordedOn)} · {jamWib(rec.createdAt)} · dicatat {rec.createdBy.name}
              </p>
              <p className="text-base font-bold text-tinta-900">Jumlah tercatat {kg2(rec.quantityKg)} kg</p>
              {rec.correctedAt && pengoreksi ? <p className="text-sm text-tinta-500">Dikoreksi oleh {pengoreksi}</p> : null}
            </section>
            <InputBerat1 label="Jumlah baru (kg)" satuan="kg" nilai={jumlah} langkah={0.25} bantuan={terpakaiKg(rec) > 0 ? `Langkah 0,25 kg · minimal ${kg2(terpakaiKg(rec))} kg (sudah dipakai produk Pasar)` : 'Langkah 0,25 kg · maks. 2 desimal'} galat={ditekan ? galatJumlah : null} onUbah={setJumlahBaru} />
            <section className={cn(kelasKartu, 'flex flex-col gap-3')}>
              <button type="button" aria-expanded={rincianBuka} onClick={() => setRincianBuka((v) => !v)} className="flex min-h-11 items-center justify-between gap-2 text-left text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                Ubah jenis, tanggal, atau catatan
                <ChevronRight className={cn('h-5 w-5 shrink-0 transition-transform', rincianBuka && 'rotate-90')} aria-hidden="true" />
              </button>
              {rincianBuka ? (
                <>
                  {terpakaiKg(rec) > 0 ? <p className="text-sm text-tinta-500">Jenis tidak bisa diubah karena catatan ini sudah dipakai untuk produk Pasar.</p> : null}
                  <div role="group" aria-label="Jenis hasil olahan" className="flex flex-wrap gap-2">
                    {(jenis.data ?? [{ id: rec.typeId, name: rec.typeName, unit: 'kg', active: true }]).map((j) => (
                      <Chip1 key={j.id} aktif={typeId === j.id} disabled={terpakaiKg(rec) > 0 && j.id !== rec.typeId} onClick={() => setTypeId(j.id)}>
                        {j.name}
                      </Chip1>
                    ))}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="koreksi-tanggal" className="text-sm font-semibold text-tinta-900">
                      Tanggal produksi
                    </label>
                    <input id="koreksi-tanggal" type="date" value={tanggal} min={terlama} max={hariIni} onChange={(e) => e.target.value && setTanggal(e.target.value)} className={cn(kelasKotak, ditekan && galatTanggal && kelasIsianGalat1)} />
                    {ditekan && galatTanggal ? (
                      <p role="alert" className="text-sm font-bold text-bahaya-600">
                        {galatTanggal}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="koreksi-catatan" className="text-sm font-semibold text-tinta-900">
                      Catatan (opsional)
                    </label>
                    <input id="koreksi-catatan" value={catatan} maxLength={300} onChange={(e) => setCatatan(e.target.value)} className={kelasKotak} />
                  </div>
                </>
              ) : null}
            </section>
            <div className={kelasKartu}>
              <BidangAlasan1 id="koreksi-alasan" label="Alasan koreksi (wajib)" nilai={alasan} onUbah={setAlasan} placeholder="Tulis alasan, misalnya salah baca timbangan" maksimum={300} galat={ditekan && !!galatAlasan} pesanGalat={galatAlasan ?? ''} />
            </div>
          </div>
          <AksiBawah1>
            <Tombol1 varian="garis" className="h-12 flex-1 px-4" onClick={onTutup}>
              Batal
            </Tombol1>
            <Tombol1 className="h-12 flex-1 px-4" disabled={koreksi.isPending} onClick={lanjut}>
              Simpan koreksi
            </Tombol1>
          </AksiBawah1>
        </div>
      </div>
      <DialogKonfirmasi1
        buka={konfirmasi}
        onTutup={() => setKonfirmasi(false)}
        judul="Simpan koreksi?"
        isi={
          <span className="flex flex-col gap-1">
            <span>
              {rec.typeName === jenisBaru ? rec.typeName : `${rec.typeName} menjadi ${jenisBaru}`}: {kg2(rec.quantityKg)} kg menjadi {kg2(kgBaru)} kg.
            </span>
            <span>Petugas pencatat akan diberi tahu. Koreksi tercatat di riwayat dan jejak audit.</span>
          </span>
        }
        labelYa={koreksi.isPending ? 'Menyimpan...' : 'Ya, simpan'}
        sibuk={koreksi.isPending}
        onYa={kirim}
      />
    </>
  );
}

/** Riwayat olahan (139200 Terisi, 140273 Kosong, 140374 Memuat, 140475 Gagal, 140172 Tanpa hasil, 140071 Filter). Petugas melihat catatan miliknya (BE) dan boleh mengoreksi dalam 1 hari. */
export function RiwayatOlahan1() {
  const router = useRouter();
  const { membership } = useActiveMembership();
  const staf = membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS';
  const hak = useHakKoreksi();
  const [bulan, setBulan] = React.useState<string>(bulanWib());
  const [typeId, setTypeId] = React.useState('');
  const [filterBuka, setFilterBuka] = React.useState(false);
  const [dipilih, setDipilih] = React.useState<CatatanOlahan | null>(null);
  const [mode, setMode] = React.useState<'detail' | 'koreksi' | 'hapus' | null>(null);
  const rentang = bulan ? batasBulan(bulan) : {};
  const riwayat = useRiwayatOlahan({ ...rentang, typeId: typeId || undefined }, staf);
  const jenis = useSemuaJenisOlahan(staf && hak.pengurus);
  const jenisAktif = useJenisOlahan(staf && !hak.pengurus);
  const hapus = useHapusOlahan();
  const [galatHapus, setGalatHapus] = React.useState<string | null>(null);
  const daftarJenis = (hak.pengurus ? jenis.data : jenisAktif.data) ?? [];
  const urutJenis = (id: string) => Math.max(0, daftarJenis.findIndex((j) => j.id === id));

  if (!membership) return <MemuatBaris1 jumlah={4} tinggi={76} label="Memuat riwayat olahan" />;
  if (!staf) return <TanpaHakPengurus1 judul="Riwayat olahan" keterangan="Hanya Petugas dan Pengurus yang bisa melihat riwayat hasil olahan." />;

  const items = (riwayat.data?.pages ?? []).flatMap((p) => p.items);
  const total = riwayat.data?.pages[0]?.total ?? 0;
  const totalKg = items.reduce((n, r) => n + r.quantityKg, 0);
  const hari = new Map<string, CatatanOlahan[]>();
  for (const r of items) hari.set(r.recordedOn, [...(hari.get(r.recordedOn) ?? []), r]);
  const adaFilter = !!typeId || bulan !== bulanWib();
  const ringkasFilter = `${bulan ? (bulan === bulanWib() ? 'Bulan ini' : namaBulan(bulan)) : 'Semua waktu'}`;
  const ringkasJenis = `${typeId ? (daftarJenis.find((j) => j.id === typeId)?.name ?? 'Satu jenis') : 'Semua jenis'}${hak.pengurus ? ' · Semua pencatat' : ' · Catatan Anda'}`;

  const tutup = () => {
    setMode(null);
    setDipilih(null);
  };
  // Setelah koreksi, tampilkan data segar di detail berikutnya.
  const segar = dipilih ? (items.find((r) => r.id === dipilih.id) ?? dipilih) : null;

  return (
    <div className="pb-28">
      <AppBarDetail1 judul="Riwayat olahan" onKembali={() => router.push(hak.pengurus ? '/app/pendataan/olahan/jenis' : '/app/lainnya')} />
      <div className="flex flex-col gap-3 px-4">
        {hak.pengurus ? <TabRiwayatGrafik aktif="riwayat" /> : null}
        <div className="flex items-center gap-3 rounded-r1-16 bg-kartu py-3 pl-4 pr-3">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="text-[15px] font-bold leading-[19px] text-tinta-900">{ringkasFilter}</p>
            <p className="truncate text-sm text-tinta-500">{ringkasJenis}</p>
          </div>
          <Tombol1 varian="garis" className="h-11 w-auto shrink-0 px-[18px]" onClick={() => setFilterBuka(true)}>
            Filter
          </Tombol1>
        </div>

        {riwayat.isLoading ? (
          <MemuatBaris1 jumlah={4} tinggi={76} label="Memuat riwayat olahan" />
        ) : riwayat.isError ? (
          <KeadaanGagal1 judul="Riwayat belum bisa dimuat" keterangan="Periksa jaringan Anda, lalu coba lagi." onCobaLagi={() => void riwayat.refetch()} />
        ) : items.length === 0 ? (
          adaFilter ? (
            <KeadaanKosong1 judul="Tidak ada catatan yang cocok" keterangan="Coba ganti bulan atau jenis pada filter." aksi={<Tombol1 varian="garis" onClick={() => (setBulan(bulanWib()), setTypeId(''))}>Hapus filter</Tombol1>} />
          ) : (
            <KeadaanKosong1 ikon={<Leaf className="h-6 w-6 text-daun-600" />} judul="Belum ada catatan" keterangan="Hasil olahan yang dicatat akan tampil di sini." aksi={<Tombol1 onClick={() => router.push('/app/pendataan/olahan')}>Catat hasil olahan</Tombol1>} />
          )
        ) : (
          <>
            <div className="flex items-center justify-between px-1 pt-1">
              <p className="text-sm text-tinta-500">{formatNumber(total)} catatan</p>
              <p className="text-[15px] font-bold text-tinta-900">
                {riwayat.hasNextPage ? 'Tampil ' : 'Total '}
                {kg2(totalKg)} kg
              </p>
            </div>
            {[...hari.entries()].map(([tgl, baris]) => (
              <section key={tgl} aria-label={tanggalPanjangId(tgl)} className="flex flex-col gap-2">
                <h2 className="text-sm text-tinta-500">{tanggalPanjangId(tgl)}</h2>
                {baris.map((r) => (
                  <button key={r.id} type="button" onClick={() => (setDipilih(r), setMode('detail'))} className="flex min-h-[76px] items-center gap-3 rounded-r1-20 bg-kartu px-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                    <span className="w-11 shrink-0 self-start pt-0.5 text-sm text-tinta-500">{jamWib(r.createdAt)}</span>
                    <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
                      <PilJenis nama={r.typeName} urut={urutJenis(r.typeId)} />
                      <span className="text-sm text-tinta-500">{r.createdBy.name}</span>
                      {terpakaiKg(r) > 0 ? (
                        <Lencana1 varian="terverifikasi" className="min-h-[24px]">
                          {teksPemakaian(r)}
                        </Lencana1>
                      ) : null}
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-base font-bold text-tinta-900">{kg2(r.quantityKg)} kg</span>
                      {r.correctedAt ? <Lencana1 varian="menunggu" className="min-h-[24px]">Dikoreksi</Lencana1> : null}
                    </span>
                  </button>
                ))}
              </section>
            ))}
            {riwayat.hasNextPage ? (
              <Tombol1 varian="garis" className="h-12" disabled={riwayat.isFetchingNextPage} onClick={() => void riwayat.fetchNextPage()}>
                {riwayat.isFetchingNextPage ? 'Memuat...' : 'Muat catatan lebih lama'}
              </Tombol1>
            ) : null}
          </>
        )}
      </div>

      <SheetBawah1 buka={filterBuka} onTutup={() => setFilterBuka(false)} judul="Filter riwayat">
        <div className="flex flex-col gap-3">
          <p className="text-sm font-bold text-tinta-900">Bulan</p>
          <div className="flex flex-wrap gap-2">
            <Chip1 aktif={bulan === ''} onClick={() => setBulan('')}>
              Semua
            </Chip1>
            {bulanTerakhir(6).map((b) => (
              <Chip1 key={b} aktif={bulan === b} onClick={() => setBulan(b)}>
                {b === bulanWib() ? 'Bulan ini' : namaBulan(b)}
              </Chip1>
            ))}
          </div>
          <p className="text-sm font-bold text-tinta-900">Jenis</p>
          <div className="flex flex-wrap gap-2">
            <Chip1 aktif={typeId === ''} onClick={() => setTypeId('')}>
              Semua jenis
            </Chip1>
            {daftarJenis.map((j) => (
              <Chip1 key={j.id} aktif={typeId === j.id} onClick={() => setTypeId(j.id)}>
                {j.name}
              </Chip1>
            ))}
          </div>
          <Tombol1 className="h-12" onClick={() => setFilterBuka(false)}>
            Terapkan
          </Tombol1>
        </div>
      </SheetBawah1>

      <SheetDetailCatatan rec={mode === 'detail' ? segar : null} urutJenis={segar ? urutJenis(segar.typeId) : 0} onTutup={tutup} onKoreksi={() => setMode('koreksi')} onHapus={() => (setGalatHapus(null), setMode('hapus'))} />
      <SheetKoreksi rec={mode === 'koreksi' ? segar : null} onTutup={tutup} />
      <DialogAlasan1
        buka={mode === 'hapus'}
        onTutup={tutup}
        judul="Hapus catatan ini?"
        isi={galatHapus ?? (segar ? `${segar.typeName} ${kg2(segar.quantityKg)} kg, ${tanggalPanjangId(segar.recordedOn)}. Catatan hilang dari rekap dan Petugas pencatat diberi tahu.` : '')}
        labelField="Alasan hapus"
        keteranganLabel="(wajib, 5 sampai 300 karakter)"
        aksiPadat
        placeholder="Mis. Salah catat jenis"
        maksimum={300}
        labelAksi="Ya, hapus"
        sibuk={hapus.isPending}
        onKirim={(alasan) => {
          if (!segar) return;
          if (alasan.trim().length < 5) {
            setGalatHapus('Alasan minimal 5 karakter.');
            return;
          }
          hapus.mutate(
            { id: segar.id, reason: alasan.trim() },
            {
              onSuccess: () => {
                toast.success('Catatan dihapus');
                tutup();
              },
              onError: (e) => setGalatHapus(pesanGalat(e, 'Catatan belum bisa dihapus. Coba lagi.'))
            }
          );
        }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Grafik olahan
// ---------------------------------------------------------------------------------------------------------------------------------

/** Grafik olahan (Hari 143219, Minggu 142991, Bulan 143331, Rentang lembar bawah 143443, Kosong 143555, Memuat 143667, Gagal 143779, Tanpa hak 143891). Data `series` dari BE. */
export function GrafikOlahan1() {
  const router = useRouter();
  const { membership } = useActiveMembership();
  const pengurus = membership?.role === 'PENGURUS';
  const [gran, setGran] = React.useState<GranularitasOlahan>('minggu');
  const [bulan, setBulan] = React.useState(bulanWib());
  const [rentangBuka, setRentangBuka] = React.useState(false);
  const seri = useSeriOlahan(bulan, gran, pengurus);
  const semua = useSemuaJenisOlahan(pengurus);
  if (!membership) return <MemuatBaris1 jumlah={3} tinggi={120} label="Memuat grafik olahan" />;
  if (!pengurus) return <TanpaHakPengurus1 judul="Grafik olahan" keterangan="Hanya Pengurus yang bisa melihat grafik hasil olahan komunitas." />;

  const titik = seri.data?.series ?? [];
  const data: DatumBatang1[] = titik.map((t, i) => {
    const label = gran === 'hari' ? (i % 5 === 0 || i === titik.length - 1 ? String(Number(t.start.slice(8))) : '') : gran === 'minggu' ? (t.start === t.end ? tglSingkat(t.start) : `${Number(t.start.slice(8))}-${Number(t.end.slice(8))}`) : new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(new Date(`${t.start}T12:00:00`));
    const sr = gran === 'bulan' ? namaBulan(t.start.slice(0, 7)) : t.start === t.end ? tanggalPanjangId(t.start) : `${tglSingkat(t.start)} sampai ${tglSingkat(t.end)}`;
    return { label, nilai: t.totalKg, labelSr: sr, detail: [`${kg2(t.totalKg)} kg`] };
  });
  const jumlahSeri = titik.reduce((n, t) => n + t.totalKg, 0);
  const kosong = !seri.isLoading && !seri.isError && jumlahSeri === 0;
  const rataRata = data.length > 0 ? jumlahSeri / data.length : 0;
  const perJenis = [...(seri.data?.perType ?? [])].filter((p) => p.totalKg > 0).sort((a, b) => b.totalKg - a.totalKg);
  const totalBulan = seri.data?.totalKg ?? 0;
  const jumlahCatatan = (seri.data?.perType ?? []).reduce((n, p) => n + p.count, 0);
  const urut = (id: string) => Math.max(0, (semua.data ?? []).findIndex((j) => j.id === id));
  const puncak = titik.reduce<(typeof titik)[number] | null>((p, t) => (!p || t.totalKg > p.totalKg ? t : p), null);

  return (
    <div className="pb-8">
      <AppBarDetail1 judul="Grafik olahan" onKembali={() => router.push('/app/pendataan/olahan/jenis')} />
      <div className="flex flex-col gap-3 px-4">
        <TabRiwayatGrafik aktif="grafik" />
        <div role="group" aria-label="Rincian grafik" className="flex gap-2">
          {(['hari', 'minggu', 'bulan'] as const).map((g) => (
            <Chip1 key={g} aktif={gran === g} className="flex-1" onClick={() => setGran(g)}>
              {g === 'hari' ? 'Hari' : g === 'minggu' ? 'Minggu' : 'Bulan'}
            </Chip1>
          ))}
        </div>
        <button type="button" onClick={() => setRentangBuka(true)} className="flex min-h-12 items-center justify-between gap-3 rounded-r1-16 bg-kartu px-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
          <span className="text-sm text-tinta-900">
            <span className="text-tinta-500">{gran === 'bulan' ? '12 bulan sampai ' : 'Rentang: '}</span>
            <span className="font-bold">{namaBulan(bulan)}</span>
          </span>
          <span className="text-sm font-bold text-hutan-700">Ubah</span>
        </button>

        {seri.isLoading ? (
          <MemuatBaris1 jumlah={3} tinggi={120} label="Memuat grafik olahan" />
        ) : seri.isError ? (
          <KeadaanGagal1 judul="Grafik belum bisa dimuat" keterangan="Periksa jaringan Anda, lalu coba lagi." onCobaLagi={() => void seri.refetch()} />
        ) : kosong ? (
          <KeadaanKosong1 ikon={<Leaf className="h-6 w-6 text-daun-600" />} judul="Belum ada hasil olahan" keterangan={`Tidak ada catatan pada rentang ${namaBulan(bulan)}. Coba ganti rentang.`} aksi={<Tombol1 varian="garis" onClick={() => setRentangBuka(true)}>Ubah rentang</Tombol1>} />
        ) : (
          <>
            <section className="flex flex-col gap-1 rounded-r1-20 bg-gradient-to-br from-hutan-900 to-hutan-700 p-5 shadow-r1-kartu">
              <p className="text-sm text-hutan-100">{gran === 'bulan' ? '12 bulan terakhir' : namaBulan(bulan)}</p>
              <p className="flex items-end gap-2">
                <span className="text-[40px] font-bold leading-[48px] text-limau-400">{kg2(gran === 'bulan' ? jumlahSeri : totalBulan)}</span>
                <span className="pb-px text-lg font-bold text-krem-50">kg</span>
              </p>
              {puncak && puncak.totalKg > 0 ? (
                <p className="text-sm text-hutan-100">
                  {gran !== 'bulan' && jumlahCatatan > 0 ? `${formatNumber(jumlahCatatan)} catatan · ` : ''}Tertinggi {kg2(puncak.totalKg)} kg ({puncak.start === puncak.end ? tglSingkat(puncak.start) : gran === 'bulan' ? namaBulan(puncak.start.slice(0, 7)) : `${tglSingkat(puncak.start)} sampai ${tglSingkat(puncak.end)}`})
                </p>
              ) : null}
            </section>
            <section className={cn(kelasKartu, 'flex flex-col gap-3')}>
              <h2 className="text-base font-bold text-tinta-900">Per {gran === 'hari' ? 'hari' : gran === 'minggu' ? 'minggu' : 'bulan'}</h2>
              <GrafikBatang1 data={data} sorot="puncak" satuan="kg" tinggi={150} tampilkanNilaiSorot garisRataRata={{ nilai: rataRata, keterangan: `Rata-rata ${kg2(rataRata)} kg per ${gran}` }} ariaLabel={`Grafik hasil olahan per ${gran}, ${namaBulan(bulan)}`} interaktif />
            </section>
            {perJenis.length > 0 ? (
              <section className={cn(kelasKartu, 'flex flex-col gap-2')}>
                <h2 className="flex items-baseline justify-between gap-2 text-base font-bold text-tinta-900">
                  <span>Total per jenis · {namaBulan(bulan)}</span>
                  <span className="text-sm text-tinta-500">{kg2(totalBulan)} kg</span>
                </h2>
                <ul className="flex flex-col gap-2">
                  {perJenis.map((p) => (
                    <li key={p.typeId} className="flex items-center justify-between gap-3 text-sm">
                      <PilJenis nama={p.name} urut={urut(p.typeId)} />
                      <span className="shrink-0 text-tinta-900">
                        <span className="font-bold">{kg2(p.totalKg)} kg</span>
                        <span className="text-tinta-500"> · {totalBulan > 0 ? Math.round((p.totalKg / totalBulan) * 100) : 0}%</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        )}
      </div>

      <SheetBawah1 buka={rentangBuka} onTutup={() => setRentangBuka(false)} judul="Pilih rentang" deskripsi={gran === 'bulan' ? 'Grafik menampilkan 12 bulan yang berakhir di bulan pilihan.' : 'Pilih bulan yang ditampilkan.'}>
        <div className="flex flex-col gap-2">
          {bulanTerakhir(12).map((b) => (
            <button
              key={b}
              type="button"
              aria-pressed={bulan === b}
              onClick={() => (setBulan(b), setRentangBuka(false))}
              className={cn('flex min-h-12 items-center justify-between rounded-r1-16 border px-4 text-left text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', bulan === b ? 'border-daun-600 bg-daun-100 font-bold text-hutan-900' : 'border-pasir-200 bg-kartu text-tinta-900')}
            >
              {namaBulan(b)}
              {bulan === b ? <Check className="h-5 w-5 text-hutan-700" aria-hidden="true" /> : null}
            </button>
          ))}
        </div>
      </SheetBawah1>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Jadikan produk
// ---------------------------------------------------------------------------------------------------------------------------------

const MAKS_HARGA = 100_000_000;
const MAKS_STOK = 1_000_000;
/** Satuan jual tetap "pak" (frame 139310: "Satuan: pak"); isi per kemasan hanya dipakai FE untuk menghitung kg yang dipakai. */
const SATUAN_KEMASAN = 'pak';

const bulatKg = (n: number) => Math.round(n * 100) / 100;
/** Sisa kg catatan (BE 7719615: sisaKg = quantityKg - usedKg). Respons lama tanpa sisaKg: catatan berproduk dianggap habis. */
const sisaCatatan = (r: CatatanOlahan) => (typeof r.sisaKg === 'number' ? r.sisaKg : r.productId ? 0 : r.quantityKg);
/** Bagi kg yang dipakai ke catatan terpilih berurutan (terlama dulu) sampai habis. Mengembalikan null bila sisa tidak cukup. */
function bagiPemakaian(catatan: CatatanOlahan[], totalKg: number): { recordId: string; usedKg: number }[] | null {
  const urutTerlama = [...catatan].sort((a, b) => a.recordedOn.localeCompare(b.recordedOn) || a.createdAt.localeCompare(b.createdAt));
  let sisaCent = Math.round(totalKg * 100);
  const hasil: { recordId: string; usedKg: number }[] = [];
  for (const r of urutTerlama) {
    if (sisaCent <= 0) break;
    const ambil = Math.min(sisaCent, Math.round(sisaCatatan(r) * 100));
    if (ambil <= 0) continue;
    hasil.push({ recordId: r.id, usedKg: ambil / 100 });
    sisaCent -= ambil;
  }
  return sisaCent > 0 ? null : hasil;
}

/** Pasar / Kartu produk (139635): foto 64, nama, harga, meta, bar stok, lencana lingkup dan saklar Tayang (44). */
function PratinjauProduk1({ nama, harga, stok, tayang, onTayang }: { nama: string; harga: number; stok: number; tayang: boolean; onTayang?: (v: boolean) => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-r1-12 bg-daun-100 text-hutan-700">
          <Leaf className="h-6 w-6" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="line-clamp-2 text-base font-bold text-tinta-900">{nama}</p>
          <p className="text-base font-bold text-hutan-700">
            {rupiah1(harga)} / {SATUAN_KEMASAN}
          </p>
          <p className="text-sm text-tinta-500">Hasil olahan · Milik komunitas</p>
        </div>
        <ChevronRight className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="text-sm text-tinta-900">
          Stok {formatNumber(stok)} {SATUAN_KEMASAN}
        </p>
        <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-krem-200">
          <div className="h-full w-full rounded-full bg-daun-600" />
        </div>
      </div>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <Lencana1 varian="netral">Komunitas</Lencana1>
        {onTayang ? (
          <div className="flex items-center gap-2">
            <span id="pratinjau-tayang" className="text-sm font-bold text-tinta-900">
              Tayang
            </span>
            <Saklar1 nyala={tayang} onUbah={onTayang} aria-labelledby="pratinjau-tayang" />
          </div>
        ) : (
          <span className="text-sm font-bold text-tinta-900">{tayang ? 'Tayang' : 'Draf'}</span>
        )}
      </div>
    </div>
  );
}

/** Kartu Catatan sumber (139500): jenis, tanggal dan pencatat, Jumlah dicatat dan Sisa belum dijual. Tanpa catatan: ajakan memilih. */
function KartuCatatanSumber1({ sumber, sisaKg, onGanti }: { sumber: CatatanOlahan[]; sisaKg: number; onGanti: () => void }) {
  const dicatatKg = bulatKg(sumber.reduce((n, r) => n + r.quantityKg, 0));
  const pertama = sumber[0] ?? null;
  const banyak = sumber.length > 1;
  return (
    <section aria-label="Catatan sumber" className={cn(kelasKartu, 'flex flex-col gap-1')}>
      <div className="flex min-h-11 items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-tinta-900">Catatan sumber</h2>
        <button type="button" onClick={onGanti} className="inline-flex min-h-11 items-center rounded-r1-12 px-2 text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
          {pertama ? 'Ganti catatan' : 'Pilih catatan'}
        </button>
      </div>
      {pertama ? (
        <>
          <p className="text-lg font-bold leading-6 text-tinta-900">{pertama.typeName}</p>
          <p className="text-sm text-tinta-500">
            {banyak ? `${formatNumber(sumber.length)} catatan · ${kg2(sisaKg)} kg` : `${tanggalPanjangId(pertama.recordedOn)} · ${pertama.createdBy.name}`}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-0.5 rounded-r1-12 bg-krem-50 p-3">
              <span className="text-sm text-tinta-500">Jumlah dicatat</span>
              <span className="text-lg font-bold text-tinta-900">{kg2(dicatatKg)} kg</span>
            </div>
            <div className="flex flex-col gap-0.5 rounded-r1-12 bg-krem-50 p-3">
              <span className="text-sm text-tinta-500">Sisa belum dijual</span>
              <span className="text-lg font-bold text-tinta-900">{kg2(sisaKg)} kg</span>
            </div>
          </div>
        </>
      ) : (
        <p className="text-sm text-tinta-500">Pilih catatan hasil olahan yang akan dijadikan produk Pasar.</p>
      )}
    </section>
  );
}

/** Sheet / Pilih catatan (141430): catatan dikelompokkan per jenis; sisa belum dijual di kanan, catatan yang sudah jadi produk "Sudah habis". */
function SheetPilihCatatan1({
  buka,
  onTutup,
  catatan,
  memuat,
  gagal,
  adaLagi,
  memuatLagi,
  terpilihIds,
  onPilih,
  onCobaLagi,
  onMuatLagi
}: {
  buka: boolean;
  onTutup: () => void;
  catatan: CatatanOlahan[];
  memuat: boolean;
  gagal: boolean;
  adaLagi: boolean;
  memuatLagi: boolean;
  terpilihIds: string[];
  onPilih: (r: CatatanOlahan[]) => void;
  onCobaLagi: () => void;
  onMuatLagi: () => void;
}) {
  const [draf, setDraf] = React.useState<string[]>(terpilihIds);
  React.useEffect(() => {
    if (buka) setDraf(terpilihIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buka]);
  const kelompok = new Map<string, CatatanOlahan[]>();
  for (const r of catatan) kelompok.set(r.typeId, [...(kelompok.get(r.typeId) ?? []), r]);
  const dipilih = catatan.filter((r) => draf.includes(r.id) && sisaCatatan(r) > 0);
  // Keputusan pemilik No. 10: boleh banyak catatan, tetapi hanya satu jenis; jenis lain terkunci begitu satu dipilih.
  const jenisTerkunci = dipilih[0]?.typeId ?? null;
  const ganti = (id: string) => setDraf((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
  return (
    <SheetBawah1 buka={buka} onTutup={onTutup} judul="Pilih catatan olahan" deskripsi="Pilih satu atau beberapa catatan dengan jenis yang sama. Sisa belum dijual ditampilkan di kanan.">
      <div className="flex flex-col gap-3">
        {memuat ? (
          <MemuatBaris1 jumlah={3} tinggi={72} label="Memuat catatan olahan" />
        ) : gagal ? (
          <KeadaanGagal1 judul="Catatan belum bisa dimuat" keterangan="Periksa jaringan Anda, lalu coba lagi." onCobaLagi={onCobaLagi} />
        ) : catatan.length === 0 ? (
          <KeadaanKosong1 ikon={<Leaf className="h-6 w-6 text-daun-600" />} judul="Belum ada catatan olahan" keterangan="Catatan hasil olahan yang dicatat akan tampil di sini." />
        ) : (
          [...kelompok.entries()].map(([id, baris]) => (
            <section key={id} aria-label={baris[0].typeName} className="flex flex-col gap-2">
              <h3 className="text-sm font-bold text-tinta-500">{baris[0].typeName}</h3>
              {baris.map((r) => {
                const sisa = sisaCatatan(r);
                const habis = sisa <= 0;
                const aktif = draf.includes(r.id) && !habis;
                const beda = !habis && jenisTerkunci !== null && r.typeId !== jenisTerkunci;
                const mati = habis || beda;
                return (
                  <button
                    key={r.id}
                    type="button"
                    aria-pressed={aktif}
                    aria-disabled={mati || undefined}
                    onClick={() => (mati ? undefined : ganti(r.id))}
                    className={cn(
                      'flex min-h-[72px] w-full items-center gap-3 rounded-r1-16 border-[1.5px] px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                      aktif ? 'border-daun-600 bg-daun-100' : 'border-pasir-200 bg-kartu',
                      mati && 'cursor-not-allowed bg-krem-50'
                    )}
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-base font-bold text-tinta-900">
                        {r.typeName} · {tglSingkat(r.recordedOn)}
                      </span>
                      <span className="text-sm text-tinta-500">
                        {r.createdBy.name} · dicatat {kg2(r.quantityKg)} kg{(r.usedKg ?? 0) > 0 && !habis ? ` · terpakai ${kg2(r.usedKg ?? 0)} kg` : ''}
                      </span>
                    </span>
                    <span className={cn('shrink-0 text-base font-bold', mati ? 'text-sm text-tinta-500' : 'text-tinta-900')}>{habis ? 'Sudah habis' : beda ? 'Jenis berbeda' : `Sisa ${kg2(sisa)} kg`}</span>
                  </button>
                );
              })}
            </section>
          ))
        )}
        {adaLagi ? (
          <Tombol1 varian="garis" disabled={memuatLagi} onClick={onMuatLagi}>
            {memuatLagi ? 'Memuat...' : 'Muat catatan lebih lama'}
          </Tombol1>
        ) : null}
        <Tombol1 className="h-12" disabled={dipilih.length === 0} onClick={() => dipilih.length > 0 && onPilih(dipilih)}>
          {dipilih.length > 0 ? `Pilih ${formatNumber(dipilih.length)} catatan` : 'Pilih catatan'}
        </Tombol1>
      </div>
    </SheetBawah1>
  );
}

interface SnapshotHasil {
  id: string;
  nama: string;
  harga: number;
  stok: number;
  totalKg: number;
  tayang: boolean;
  jenis: string;
  tanggal: string;
  banyak: number;
  dicatatKg: number;
  sisaSetelahKg: number;
}

/**
 * Jadikan produk (Pilih catatan 141262, Isi 139298, Konfirmasi terbit 141492, Menyimpan 139907, Galat 139803, Berhasil 140054, Gagal 139224, Memuat 141653, Tanpa hak Petugas 139207).
 * Satu catatan sumber dipilih lewat sheet (jalan masuk dari Lainnya: sheet terbuka otomatis; dari detail catatan: ?catatan=ID).
 * Pemetaan ke BE (POST .../manage/products/from-processing): items=[{recordId, usedKg}], stock=Jumlah kemasan (bulat), unit="pak", price=Harga per kemasan,
 * name opsional (bawaan BE: nama jenis), status=Tayang ? ACTIVE : DRAFT. "Isi per kemasan (kg)" hanya untuk hitungan FE (kemasan x isi tidak boleh melebihi catatan).
 * BE 7719615 mencatat sisa kg per catatan: kirim items[{recordId, usedKg}] dibagi ke catatan terpilih terlama dulu; catatan boleh dipakai beberapa produk selama sisa cukup.
 */
export function JadikanProduk1() {
  const router = useRouter();
  const params = useSearchParams();
  const { membership } = useActiveMembership();
  const pengurus = membership?.role === 'PENGURUS';
  const riwayat = useRiwayatOlahan({}, pengurus);
  const jadikan = useJadikanProduk();
  const paramCatatan = params.get('catatan');
  const [sumberIds, setSumberIds] = React.useState<string[]>(paramCatatan ? [paramCatatan] : []);
  const [sheetBuka, setSheetBuka] = React.useState(!paramCatatan);
  const [nama, setNama] = React.useState('');
  const [isi, setIsi] = React.useState('1,00');
  const [harga, setHarga] = React.useState('');
  const [jumlah, setJumlah] = React.useState<number | null>(1);
  const [tayang, setTayang] = React.useState(true);
  const [ditekan, setDitekan] = React.useState(false);
  const [konfirmasi, setKonfirmasi] = React.useState(false);
  const [galat, setGalat] = React.useState<string | null>(null);
  const [hasil, setHasil] = React.useState<SnapshotHasil | null>(null);

  const semuaCatatan = (riwayat.data?.pages ?? []).flatMap((p) => p.items);
  const sumberSemua = sumberIds.map((id) => semuaCatatan.find((r) => r.id === id && sisaCatatan(r) > 0)).filter((r): r is CatatanOlahan => !!r);
  const sumber = sumberSemua[0] ?? null;
  const sumberId = sumberIds[0] ?? null;
  // Catatan dari ?catatan= bisa ada di halaman berikutnya: muat sampai ketemu.
  React.useEffect(() => {
    if (sumberId && !sumber && riwayat.hasNextPage && !riwayat.isFetchingNextPage) void riwayat.fetchNextPage();
  }, [sumberId, sumber, riwayat]);
  const urut = [...semuaCatatan].sort((a, b) => Number(sisaCatatan(a) <= 0) - Number(sisaCatatan(b) <= 0));

  if (!membership) return <MemuatBaris1 jumlah={4} tinggi={72} label="Memuat catatan olahan" />;
  if (!pengurus) return <TanpaHakPengurus1 judul="Jadikan produk" keterangan="Hanya Pengurus yang bisa menjadikan hasil olahan sebagai produk Pasar." />;

  if (hasil) {
    return (
      <div>
        <AppBarDetail1 judul="Selesai" tanpaKembali />
        <div className="flex flex-col gap-3 px-4 pb-8">
          <section role="status" className="flex flex-col items-center gap-1.5 rounded-r1-20 bg-gradient-to-br from-hutan-900 to-hutan-700 px-5 py-6 text-center shadow-r1-kartu">
            <span aria-hidden="true" className="mb-1.5 flex h-14 w-14 items-center justify-center rounded-full bg-limau-400 text-hutan-900">
              <Check className="h-6 w-6" />
            </span>
            <h2 className="text-xl font-bold leading-6 text-krem-50">{hasil.tayang ? 'Produk sudah terbit di Pasar' : 'Produk tersimpan sebagai draf'}</h2>
            <p className="text-sm text-hutan-100">
              {formatNumber(hasil.stok)} {SATUAN_KEMASAN} ({kg2(hasil.totalKg)} kg) {hasil.jenis} dari catatan {tanggalPanjangId(hasil.tanggal).replace(/^[^,]+, /, '')}
            </p>
          </section>
          <PratinjauProduk1 nama={hasil.nama} harga={hasil.harga} stok={hasil.stok} tayang={hasil.tayang} />
          <Banner1 varian="info" role="status">
            <p>
              {hasil.banyak > 1 ? `${formatNumber(hasil.banyak)} catatan ${hasil.jenis}` : `Catatan ${hasil.jenis} ${tglSingkat(hasil.tanggal)}`} tetap utuh: {kg2(hasil.dicatatKg)} kg dicatat, sisa {kg2(hasil.sisaSetelahKg)} kg. Stok Pasar sekarang berdiri sendiri dan tidak mengubah catatan produksi.
            </p>
          </Banner1>
          <Tombol1 onClick={() => router.push('/app/pasar/kelola')}>Buka di Kelola Pasar</Tombol1>
          <Tombol1 varian="garis" onClick={() => router.push('/app')}>
            Kembali ke Beranda
          </Tombol1>
        </div>
      </div>
    );
  }

  const sisaKg = bulatKg(sumberSemua.reduce((n, r) => n + sisaCatatan(r), 0));
  const isiKg = angkaDariIsian(isi);
  const desimalIsi = (isi.split(',')[1] ?? '').length;
  const hargaAngka = Number(harga.replace(/\D/g, ''));
  const galatIsi = isiKg === null || isiKg <= 0 ? 'Isi per kemasan harus lebih dari 0' : desimalIsi > 2 ? 'Maksimal 2 angka di belakang koma' : null;
  const maks = isiKg && isiKg > 0 ? Math.floor(bulatKg(sisaKg) / isiKg + 1e-9) : 0;
  const totalKg = bulatKg((jumlah ?? 0) * (isiKg && isiKg > 0 ? isiKg : 0));
  const melebihi = !!sumber && !galatIsi && totalKg > bulatKg(sisaKg);
  const galatJumlah = !jumlah || jumlah < 1 ? 'Jumlah kemasan minimal 1' : jumlah > MAKS_STOK ? 'Jumlah kemasan terlalu besar' : melebihi ? `${formatNumber(jumlah)} kemasan x ${kg2(isiKg ?? 0)} kg = ${kg2(totalKg)} kg melebihi sisa catatan ${kg2(sisaKg)} kg.` : null;
  const galatHarga = !harga.trim() || hargaAngka < 1 ? 'Harga harus lebih dari 0' : hargaAngka > MAKS_HARGA ? 'Harga terlalu besar' : null;
  const galatNama = nama.trim() && nama.trim().length < 2 ? 'Nama produk minimal 2 karakter' : null;
  const namaTampil = nama.trim() || sumber?.typeName || 'Produk olahan';

  const lanjut = () => {
    setDitekan(true);
    setGalat(null);
    if (!sumber) {
      setSheetBuka(true);
      return;
    }
    if (galatIsi || galatJumlah || galatHarga || galatNama) return;
    setKonfirmasi(true);
  };
  const kirim = () => {
    if (!sumber || !jumlah) return;
        const items = bagiPemakaian(sumberSemua, totalKg);
    if (!items) {
      setKonfirmasi(false);
      setGalat(`${kg2(totalKg)} kg melebihi sisa catatan ${kg2(sisaKg)} kg.`);
      return;
    }
    const snapshot = { nama: namaTampil, harga: hargaAngka, stok: jumlah, totalKg, tayang, jenis: sumber.typeName, tanggal: sumber.recordedOn, banyak: sumberSemua.length, dicatatKg: bulatKg(sumberSemua.reduce((n, r) => n + r.quantityKg, 0)), sisaSetelahKg: bulatKg(sisaKg - totalKg) };
    jadikan.mutate(
      { items, price: hargaAngka, ...(nama.trim() ? { name: nama.trim() } : {}), unit: SATUAN_KEMASAN, stock: jumlah, status: tayang ? 'ACTIVE' : 'DRAFT' },
      {
        onSuccess: (h) => {
          setKonfirmasi(false);
          setHasil({ ...snapshot, id: h.id, nama: h.name || snapshot.nama });
        },
        onError: (e) => {
          setKonfirmasi(false);
          setGalat(pesanGalat(e, 'Produk belum bisa dibuat. Pilihan Anda masih ada, coba lagi.'));
          if (e instanceof ApiError && (e.status === 409 || e.status === 400)) void riwayat.refetch();
        }
      }
    );
  };

  const kotakIsian = (galatKolom: boolean) => cn(kelasKotak, galatKolom && kelasIsianGalat1);

  return (
    <div className="pb-32">
      <AppBarDetail1 judul="Jadikan produk" onKembali={() => router.back()} />
      <div className="flex flex-col gap-3 px-4">
        {galat ? (
          <Banner1 varian="galat" role="alert">
            <p>{galat}</p>
          </Banner1>
        ) : null}
        {riwayat.isError && !riwayat.data ? (
          <KeadaanGagal1 judul="Catatan belum bisa dimuat" keterangan="Periksa jaringan Anda, lalu coba lagi." onCobaLagi={() => void riwayat.refetch()} />
        ) : sumberId && !sumber && (riwayat.isLoading || riwayat.hasNextPage) ? (
          <MemuatBaris1 jumlah={3} tinggi={120} label="Memuat catatan olahan" />
        ) : (
          <>
            <KartuCatatanSumber1 sumber={sumberSemua} sisaKg={sisaKg} onGanti={() => setSheetBuka(true)} />
            {ditekan && !sumber ? (
              <p role="alert" className="text-sm font-bold text-bahaya-600">
                Pilih catatan olahan dulu
              </p>
            ) : null}
            {sumber ? (
              <>
                <InputBerat1
                  label="Jumlah kemasan"
                  satuan={SATUAN_KEMASAN}
                  nilai={jumlah}
                  langkah={1}
                  bantuan={`Langkah 1 kemasan. Maksimal ${formatNumber(maks)} kemasan (sisa catatan ${kg2(sisaKg)} kg).`}
                  galat={(ditekan || melebihi) && galatJumlah ? galatJumlah : null}
                  onUbah={(n) => setJumlah(n === null ? null : Math.floor(n))}
                />
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="produk-nama" className="text-sm font-semibold text-tinta-900">
                    Nama produk
                  </label>
                  <input id="produk-nama" value={nama} maxLength={120} placeholder={sumber.typeName} aria-invalid={!!galatNama || undefined} onChange={(e) => setNama(e.target.value)} className={kotakIsian(!!galatNama)} />
                  <p className={cn('text-sm', galatNama ? 'font-bold text-bahaya-600' : 'text-tinta-500')}>{galatNama ?? `Kategori otomatis Hasil olahan. Satuan: ${SATUAN_KEMASAN}.`}</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <label htmlFor="produk-isi" className="text-sm font-semibold text-tinta-900">
                      Isi per kemasan (kg)
                    </label>
                    <input id="produk-isi" inputMode="decimal" value={isi} aria-invalid={(ditekan && !!galatIsi) || undefined} onChange={(e) => setIsi(e.target.value.replace(/[^0-9.,]/g, '').replace(/\./g, ','))} className={kotakIsian(ditekan && !!galatIsi)} />
                    {ditekan && galatIsi ? (
                      <p role="alert" className="text-sm font-bold text-bahaya-600">
                        {galatIsi}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <label htmlFor="produk-harga" className="text-sm font-semibold text-tinta-900">
                      Harga per kemasan (Rp)
                    </label>
                    <input id="produk-harga" inputMode="numeric" value={harga ? formatNumber(hargaAngka) : ''} placeholder="0" aria-invalid={(ditekan && !!galatHarga) || undefined} onChange={(e) => setHarga(e.target.value.replace(/\D/g, ''))} className={kotakIsian(ditekan && !!galatHarga)} />
                    {ditekan && galatHarga ? (
                      <p role="alert" className="text-sm font-bold text-bahaya-600">
                        {galatHarga}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div aria-live="polite" className={cn('flex flex-col gap-0.5 rounded-r1-16 p-4', melebihi ? 'bg-bahaya-50' : 'bg-daun-100')}>
                  <p className="text-base font-bold text-tinta-900">
                    {formatNumber(jumlah ?? 0)} x {kg2(isiKg && isiKg > 0 ? isiKg : 0)} kg = {kg2(totalKg)} kg dari {kg2(sisaKg)} kg
                  </p>
                  <p className={cn('text-sm', melebihi ? 'font-bold text-bahaya-600' : 'text-tinta-500')}>{melebihi ? 'Melebihi sisa catatan' : `Sisa catatan ${kg2(bulatKg(sisaKg - totalKg))} kg`}</p>
                </div>
                <h2 className="pt-1 text-sm font-bold text-tinta-900">Pratinjau di Pasar</h2>
                <PratinjauProduk1 nama={namaTampil} harga={hargaAngka} stok={jumlah ?? 0} tayang={tayang} onTayang={setTayang} />
                <Banner1 varian="info" role="status">
                  <p>Stok Pasar setelah ini berdiri sendiri dan tidak mengubah catatan produksi.</p>
                </Banner1>
              </>
            ) : null}
          </>
        )}
      </div>
      <AksiBawah1>
        <Tombol1 varian="garis" className="h-12 w-auto shrink-0 px-6" onClick={() => router.back()}>
          Batal
        </Tombol1>
        <Tombol1 className="h-12 flex-1 px-4" disabled={jadikan.isPending} onClick={lanjut}>
          {jadikan.isPending ? 'Menyimpan...' : sumber ? (tayang ? 'Periksa dan terbitkan' : 'Periksa dan simpan') : 'Pilih catatan'}
        </Tombol1>
      </AksiBawah1>
      <SheetPilihCatatan1
        buka={sheetBuka}
        onTutup={() => setSheetBuka(false)}
        catatan={urut}
        memuat={riwayat.isLoading}
        gagal={riwayat.isError}
        adaLagi={!!riwayat.hasNextPage}
        memuatLagi={riwayat.isFetchingNextPage}
        terpilihIds={sumberSemua.map((r) => r.id)}
        onPilih={(rs) => {
          if (rs.map((r) => r.id).join() !== sumberSemua.map((r) => r.id).join()) setJumlah(1);
          setSumberIds(rs.map((r) => r.id));
          setSheetBuka(false);
          setGalat(null);
        }}
        onCobaLagi={() => void riwayat.refetch()}
        onMuatLagi={() => void riwayat.fetchNextPage()}
      />
      <DialogKonfirmasi1
        buka={konfirmasi}
        onTutup={() => setKonfirmasi(false)}
        sejajar
        judul={tayang ? 'Terbitkan ke Pasar?' : 'Simpan sebagai draf?'}
        isi={`${namaTampil}: ${formatNumber(jumlah ?? 0)} ${SATUAN_KEMASAN} (${kg2(totalKg)} kg) dari ${sumberSemua.length > 1 ? `${formatNumber(sumberSemua.length)} catatan` : 'catatan'} ${sumber?.typeName ?? ''} ${sumber && sumberSemua.length === 1 ? tglSingkat(sumber.recordedOn) : ''}, ${rupiah1(hargaAngka)} / ${SATUAN_KEMASAN}. ${tayang ? 'Produk langsung tayang di Pasar.' : 'Warga belum melihat produk ini.'}`}
        labelYa={jadikan.isPending ? 'Menyimpan...' : tayang ? 'Ya, terbitkan' : 'Ya, simpan'}
        sibuk={jadikan.isPending}
        onYa={kirim}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Beranda Pengurus: kartu Produksi olahan (142132, kosong 142614)
// ---------------------------------------------------------------------------------------------------------------------------------

export function KartuProduksiOlahanBeranda1() {
  const ringkasan = useRingkasanOlahan(bulanWib());
  const seri = useSeriOlahan(bulanWib(), 'minggu');
  const kelas = 'flex flex-col gap-3 rounded-r1-24 border border-pasir-200 bg-kartu p-4';
  if (ringkasan.isLoading) {
    return (
      <div role="status" aria-busy="true" className={kelas}>
        <span className="sr-only">Memuat produksi olahan</span>
        <div className="h-[21px] w-40 rounded-r1-12 bg-krem-200 motion-safe:animate-pulse" />
        <div className="h-16 rounded-r1-12 bg-krem-200 motion-safe:animate-pulse" />
      </div>
    );
  }
  if (ringkasan.isError || !ringkasan.data) return null;
  const d = ringkasan.data;
  const catatan = d.perType.reduce((n, p) => n + p.count, 0);
  const jenis = d.perType.filter((p) => p.count > 0).length;
  const titik = seri.data?.series ?? [];
  if (catatan === 0) {
    return (
      <section aria-label="Produksi bulan ini" className={kelas}>
        <h2 className="text-sm font-bold uppercase tracking-wide text-tinta-500">Produksi bulan ini</h2>
        <p className="text-base font-bold text-tinta-900">Belum ada hasil olahan bulan ini</p>
        <p className="text-sm text-tinta-500">Catatan hasil olahan Petugas dan Anda akan tampil di sini.</p>
        <Link href="/app/pendataan/olahan" className="flex h-12 items-center justify-center rounded-full border-[1.5px] border-daun-600 bg-kartu px-7 text-[15px] font-bold text-daun-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2">
          Catat hasil olahan
        </Link>
      </section>
    );
  }
  return (
    <section aria-label="Produksi bulan ini" className={kelas}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wide text-tinta-500">Produksi bulan ini</h2>
        <Link href="/app/pendataan/olahan/grafik" className="inline-flex min-h-11 items-center gap-0.5 text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
          Lihat grafik
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <Link href="/app/pendataan/olahan/riwayat" className="flex items-end justify-between gap-3 rounded-r1-12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
        <span className="flex flex-col">
          <span className="text-[28px] font-bold leading-8 text-hutan-700">{kg2(d.totalKg)} kg</span>
          <span className="text-sm text-tinta-500">
            {formatNumber(catatan)} catatan · {formatNumber(jenis)} jenis
          </span>
        </span>
        {titik.length > 0 ? (
          <GrafikBatang1 data={titik.map((t) => ({ label: '', nilai: t.totalKg, labelSr: `${tglSingkat(t.start)} sampai ${tglSingkat(t.end)}`, detail: [`${kg2(t.totalKg)} kg`] }))} sorot="puncak" satuan="kg" tinggi={56} ariaLabel="Produksi olahan per minggu bulan ini" className="w-28" />
        ) : null}
      </Link>
    </section>
  );
}
