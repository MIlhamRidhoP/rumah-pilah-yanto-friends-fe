'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { CalendarDays, Check, CircleAlert, Info, Leaf } from 'lucide-react';
import { Banner1, Chip1, KeadaanKosong1, Tombol1 } from '@/components/pwa-1/elemen';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { bulanWib, tanggalOlahanTerlama, tanggalWib, useCatatanOlahanTerakhir, useCatatOlahan, useJenisOlahan, useRingkasanOlahan, type CatatanOlahan } from '@/hooks/use-olahan';
import { ApiError } from '@/lib/api-client';
import { angkaDariIsian, tanggalPanjangId } from '@/lib/catat-setoran';
import { formatNumber } from '@/lib/format';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';

/*
 * Catat hasil olahan Petugas 1.0 (halaman 32388, section 12 id 147243): Awal 147144, Terisi 147088, Galat jumlah 0 147032, Galat >2 desimal 146976,
 * Galat jenis kosong 146919, Menyimpan 146863, Berhasil 146826, Gagal simpan 146764, Memuat jenis 146741, Gagal memuat jenis 146686,
 * Belum ada jenis aktif 146671, Tanpa hak (Anggota) 146723; Jenis olahan Dilihat Petugas 146610; Kelola jenis Tanpa hak (Petugas) 146705.
 * Ukuran dari node: konten padding 4/16/12/16 jarak 12; kartu radius 20 padding 16 bayangan kartu; stepper tombol 56 (garis 2), angka 40/700;
 * kolom isian tinggi 52 radius 12 garis 1,5 garis-kolom; Aksi bawah krem/50 padding 12/16/16/16.
 */

const LANGKAH_KG = 0.25;
const MAKS_KG = 100000;

/** Angka kg dua desimal, koma desimal, tanpa pemisah ribuan (bisa dibaca ulang oleh `angkaDariIsian`). */
function teksKg(n: number): string {
  return n.toFixed(2).replace('.', ',');
}

/** Tampilan kg dua desimal dengan pemisah id-ID ("63,50"). */
export function kg2(n: number): string {
  return new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

function bersihkanAngka(raw: string): string {
  const s = raw.replace(/[^0-9.,]/g, '').replace(/\./g, ',');
  const i = s.indexOf(',');
  const rapi = i >= 0 ? s.slice(0, i + 1) + s.slice(i + 1).replace(/,/g, '') : s;
  return rapi.slice(0, 12);
}

function jumlahDesimal(teks: string): number {
  const bagian = teks.trim().split(',')[1];
  return bagian ? bagian.length : 0;
}

function jamWib(iso: string): string {
  return `${new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })} WIB`;
}

function AksiBawahOlahan1({ children, kolom }: { children: React.ReactNode; kolom?: boolean }) {
  return <div className={cn('fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md bg-krem-50 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3', kolom ? 'flex flex-col gap-2' : 'flex gap-3')}>{children}</div>;
}

const kelasKartu = 'flex flex-col rounded-r1-20 bg-kartu p-4 shadow-r1-kartu';
const kelasTombolGaris = 'h-12 flex-1 border-[1.5px] border-daun-600 text-daun-600 aria-disabled:border-pasir-200 aria-disabled:text-tinta-500';
const kelasTombolUtama = 'h-12 flex-1 aria-disabled:text-tinta-500';

function BintikHutan1() {
  return (
    <>
      <span aria-hidden="true" className="absolute left-[250px] top-[50px] h-[120px] w-[200px] rounded-full bg-daun-600 opacity-30" />
      <span aria-hidden="true" className="absolute left-[280px] top-[80px] h-[110px] w-[180px] rounded-full bg-limau-400 opacity-25" />
    </>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Keadaan
// ---------------------------------------------------------------------------------------------------------------------------------

/** Memuat jenis (frame 146741): tiga "Keadaan / Memuat kartu" (358x170, radius 24, padding 12, jarak 10; thumbnail 96, batang 120x14 dan 64x14). */
export function MemuatJenisOlahan1({ label = 'Memuat jenis hasil olahan' }: { label?: string }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3 px-4 pb-3 pt-1">
      <span className="sr-only">{label}</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-2.5 rounded-r1-24 border border-krem-200 bg-kartu p-3">
          <div className="h-24 rounded-r1-14 bg-krem-200 motion-safe:animate-pulse" />
          <div className="h-3.5 w-[120px] rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
          <div className="h-3.5 w-16 rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
        </div>
      ))}
    </div>
  );
}

/** Gagal memuat jenis (frame 146686): kartu Keadaan / Gagal; tombol "Coba lagi" ada di Aksi bawah. */
export function GagalMuatJenisOlahan1({ judul = 'Jenis olahan belum bisa dimuat', keterangan = 'Periksa jaringan Anda, lalu coba lagi. Anda belum perlu mengisi ulang apa pun.', onCobaLagi }: { judul?: string; keterangan?: string; onCobaLagi: () => void }) {
  return (
    <>
      <div className="px-4 pb-3 pt-1">
        <div role="alert" className="flex flex-col items-center gap-2.5 rounded-r1-24 border border-bahaya-300 bg-bahaya-50 p-6 text-center">
          <span aria-hidden="true" className="flex h-[72px] w-[72px] items-center justify-center rounded-full border-4 border-bahaya-300 bg-bahaya-100">
            <CircleAlert className="h-6 w-6 text-bahaya-600" />
          </span>
          <h2 className="text-base font-bold leading-[19px] text-bahaya-600">{judul}</h2>
          <p className="max-w-[280px] text-sm leading-[17px] text-tinta-500">{keterangan}</p>
        </div>
      </div>
      <AksiBawahOlahan1>
        <Tombol1 className="h-12 flex-1" onClick={onCobaLagi}>
          Coba lagi
        </Tombol1>
      </AksiBawahOlahan1>
    </>
  );
}

/** Belum ada jenis aktif (frame 146671): Keadaan / Kosong dengan ikon daun. */
function KosongJenisOlahan1() {
  return (
    <div className="px-4 pb-3 pt-1">
      <KeadaanKosong1 judul="Belum ada jenis aktif" keterangan="Jenis hasil olahan belum tersedia untuk dipilih." ikon={<Leaf className="h-6 w-6 text-daun-600" />} />
    </div>
  );
}

/** Tanpa hak (Anggota) (frame 146723): hanya Petugas dan Pengurus yang bisa mencatat; Aksi bawah "Kembali". */
export function TanpaHakOlahan1() {
  const router = useRouter();
  return (
    <>
      <AppBarDetail1 judul="Catat hasil olahan" />
      <div className="flex flex-col gap-3 px-4 pb-3 pt-1">
        <Banner1 varian="info" role="status">
          <p>Hanya Petugas dan Pengurus yang bisa mencatat hasil olahan.</p>
        </Banner1>
        <p className="text-sm text-tinta-500">Anda masih bisa memakai menu anggota seperti biasa.</p>
      </div>
      <AksiBawahOlahan1>
        <Tombol1 className="h-12 flex-1" onClick={() => router.push('/app')}>
          Kembali
        </Tombol1>
      </AksiBawahOlahan1>
    </>
  );
}

/**
 * Kelola jenis, Tanpa hak (Petugas) (frame 146705). Menambah atau mengubah jenis hanya hak Pengurus di BE; layar Pengurus untuk kelola jenis
 * ada di paket Pengurus (Pengurus 1.0, halaman 76994), jadi Pengurus dialihkan kembali ke daftar jenis.
 */
export function KelolaJenisTanpaHak1() {
  const router = useRouter();
  const { membership } = useActiveMembership();
  const pengurus = membership?.role === 'PENGURUS';
  React.useEffect(() => {
    if (pengurus) router.replace('/app/pendataan/olahan/jenis');
  }, [pengurus, router]);
  if (pengurus) return null;
  return (
    <>
      <AppBarDetail1 judul="Jenis hasil olahan" />
      <div className="flex flex-col gap-3 px-4 pb-3 pt-1">
        <Banner1 varian="info" role="status">
          <p>Menambah atau mengubah jenis tidak tersedia untuk akun Anda.</p>
        </Banner1>
        <p className="text-sm text-tinta-500">Anda tetap bisa memilih jenis saat mencatat hasil olahan.</p>
      </div>
      <AksiBawahOlahan1>
        <Tombol1 className="h-12 flex-1" onClick={() => router.push('/app/pendataan/olahan')}>
          Catat hasil olahan
        </Tombol1>
      </AksiBawahOlahan1>
    </>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Catat hasil olahan
// ---------------------------------------------------------------------------------------------------------------------------------

interface GalatSimpan {
  /** true = jaringan putus atau server bermasalah (frame Gagal simpan 146764); false = BE menolak dengan pesan. */
  jaringan: boolean;
  pesan: string;
}

function BidangIsian1({ id, label, bantuan, galat, children }: { id: string; label: string; bantuan: string; galat?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-tinta-900">
        {label}
      </label>
      {children}
      <p id={`${id}-bantuan`} className={cn('text-sm', galat ? 'font-semibold text-bahaya-600' : 'text-tinta-500')}>
        {bantuan}
      </p>
    </div>
  );
}

const kelasKotak = 'relative flex h-[52px] items-center rounded-r1-12 border-[1.5px] border-garis-kolom bg-kartu px-4 focus-within:ring-2 focus-within:ring-hutan-700';

/**
 * Catat hasil olahan (rute /app/pendataan/olahan). Jenis dari GET processing-types?active=true; simpan lewat POST processing-records
 * (kunci idempoten per draf). Validasi di layar mengikuti BE: jumlah > 0 dan maks 2 desimal, tanggal tidak masa depan (WIB) dan maks 1 tahun mundur.
 */
export function CatatOlahan1() {
  const router = useRouter();
  const { data: session } = useSession();
  const { membership } = useActiveMembership();
  const jenis = useJenisOlahan();
  const bulan = bulanWib();
  const ringkasan = useRingkasanOlahan(bulan);
  const { mutation, draftBaru } = useCatatOlahan();

  const hariIni = tanggalWib();
  const terlama = tanggalOlahanTerlama(hariIni);
  const [jenisId, setJenisId] = React.useState<string | null>(null);
  const [teks, setTeks] = React.useState('0,00');
  const [tanggal, setTanggal] = React.useState(hariIni);
  const [catatan, setCatatan] = React.useState('');
  const [dicoba, setDicoba] = React.useState(false);
  const [galat, setGalat] = React.useState<GalatSimpan | null>(null);
  const [hasil, setHasil] = React.useState<CatatanOlahan | null>(null);

  React.useEffect(() => {
    draftBaru();
  }, [draftBaru]);

  const peran = membership?.role;
  const staf = peran === 'PETUGAS' || peran === 'PENGURUS';
  const jumlah = angkaDariIsian(teks);
  const desimalBanyak = jumlahDesimal(teks) > 2;
  const galatJenis = dicoba && !jenisId;
  const galatJumlah = dicoba ? (desimalBanyak ? 'Maksimal 2 angka di belakang koma, mis. 12,50.' : jumlah === null || jumlah <= 0 ? 'Jumlah harus lebih dari 0.' : jumlah > MAKS_KG ? 'Jumlah melebihi batas wajar (maksimal 100.000 kg).' : null) : null;
  const tanggalSah = tanggal >= terlama && tanggal <= hariIni;
  const siap = !!jenisId && !galatJumlah && jumlah !== null && jumlah > 0 && !desimalBanyak && jumlah <= MAKS_KG && tanggalSah;
  const jumlahSah = jumlah !== null && jumlah > 0 && !desimalBanyak && jumlah <= MAKS_KG;
  const nilaiSimpan = jumlahSah ? Math.round(jumlah * 100) / 100 : 0;
  const nama = session?.user?.name ?? '';
  const pencatat = `${nama} (${KOMUNITAS_ROLE_LABEL[peran ?? 'PETUGAS']})${membership?.memberCode ? ` · ${membership.memberCode}` : ''}`;

  function ubahTeks(v: string) {
    setTeks(bersihkanAngka(v));
    setGalat(null);
  }

  function ubahLangkah(arah: 1 | -1) {
    const sekarang = angkaDariIsian(teks) ?? 0;
    const baru = Math.min(MAKS_KG, Math.max(0, Math.round((sekarang + arah * LANGKAH_KG) * 100) / 100));
    setTeks(teksKg(baru));
    setGalat(null);
  }

  function simpan() {
    setDicoba(true);
    if (!siap || !jenisId || mutation.isPending) return;
    setGalat(null);
    mutation.mutate(
      { typeId: jenisId, quantityKg: nilaiSimpan, recordedOn: tanggal, note: catatan },
      {
        onSuccess: (r) => setHasil(r),
        onError: (err) => {
          const status = err instanceof ApiError ? err.status : 0;
          const jaringan = status === 0 || status >= 500;
          setGalat({ jaringan, pesan: jaringan ? 'Hasil olahan belum bisa disimpan. Isian Anda masih ada; periksa jaringan lalu coba lagi.' : err instanceof ApiError ? err.message : 'Hasil olahan gagal disimpan.' });
        }
      }
    );
  }

  function catatLagi() {
    draftBaru();
    mutation.reset();
    setHasil(null);
    setJenisId(null);
    setTeks('0,00');
    setCatatan('');
    setDicoba(false);
    setGalat(null);
  }

  const judul = 'Catat hasil olahan';

  if (!membership) {
    return (
      <>
        <AppBarDetail1 judul={judul} />
        <MemuatJenisOlahan1 />
        <AksiBawahOlahan1>
          <Tombol1 disabled className="h-12 flex-1 aria-disabled:text-tinta-500">
            Catat hasil
          </Tombol1>
        </AksiBawahOlahan1>
      </>
    );
  }
  if (!staf) return <TanpaHakOlahan1 />;

  if (jenis.isLoading) {
    return (
      <>
        <AppBarDetail1 judul={judul} />
        <MemuatJenisOlahan1 />
        <AksiBawahOlahan1>
          <Tombol1 disabled className="h-12 flex-1 aria-disabled:text-tinta-500">
            Catat hasil
          </Tombol1>
        </AksiBawahOlahan1>
      </>
    );
  }
  if (jenis.isError || !jenis.data) {
    return (
      <>
        <AppBarDetail1 judul={judul} />
        <GagalMuatJenisOlahan1 onCobaLagi={() => void jenis.refetch()} />
      </>
    );
  }
  if (jenis.data.length === 0) {
    return (
      <>
        <AppBarDetail1 judul={judul} />
        <KosongJenisOlahan1 />
      </>
    );
  }

  // ---- Berhasil (frame 146826) ----
  if (hasil) {
    const total = ringkasan.data?.perType.find((p) => p.typeId === hasil.typeId)?.totalKg;
    const totalTeks = ringkasan.isFetching || total === undefined ? 'Memuat…' : `${kg2(total)} kg`;
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={() => router.push('/app')} />
        <div className="flex flex-col gap-3 px-4 pb-24 pt-7">
          <section role="status" className="relative flex flex-col gap-1.5 overflow-hidden rounded-r1-20 bg-gradient-to-br from-hutan-900 to-hutan-700 px-5 py-6 shadow-r1-kartu">
            <span aria-hidden="true" className="absolute left-[150px] top-[110px] h-[130px] w-[280px] rounded-full bg-daun-600 opacity-30" />
            <span aria-hidden="true" className="absolute left-[220px] top-[140px] h-[120px] w-[230px] rounded-full bg-limau-400 opacity-25" />
            <span aria-hidden="true" className="relative mb-1.5 flex h-12 w-12 items-center justify-center rounded-full bg-limau-400 text-hutan-900">
              <Check className="h-6 w-6" />
            </span>
            <h2 className="relative text-lg font-bold leading-[22px] text-krem-50">Hasil olahan tercatat</h2>
            <p className="relative flex items-end gap-2">
              <span className="text-[40px] font-bold leading-[48px] text-limau-400">{kg2(hasil.quantityKg)}</span>
              <span className="pb-px text-lg font-bold leading-[22px] text-krem-50">kg</span>
            </p>
            <p className="relative text-base text-hutan-100">{hasil.typeName}</p>
          </section>

          <dl className="flex flex-col overflow-hidden rounded-r1-20 bg-kartu shadow-r1-kartu">
            <div className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm">
              <dt className="text-tinta-500">Tanggal produksi</dt>
              <dd className="text-right text-tinta-900">{tanggalPanjangId(hasil.recordedOn)}</dd>
            </div>
            <div className="h-px bg-krem-200" />
            <div className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm">
              <dt className="text-tinta-500">Waktu dicatat</dt>
              <dd className="text-right text-tinta-900">{jamWib(hasil.createdAt)}</dd>
            </div>
            <div className="h-px bg-krem-200" />
            <div className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm">
              <dt className="text-tinta-500">Dicatat oleh</dt>
              <dd className="text-right text-tinta-900">
                {hasil.createdBy.name} ({KOMUNITAS_ROLE_LABEL[peran ?? 'PETUGAS']})
                {hasil.createdBy.memberCode ? (
                  <>
                    <br />
                    {hasil.createdBy.memberCode}
                  </>
                ) : null}
              </dd>
            </div>
            <div className="h-px bg-krem-200" />
            <div className="flex items-center justify-between gap-3 bg-daun-100 px-4 py-3.5">
              <dt className="text-sm text-tinta-900">{hasil.typeName} bulan ini</dt>
              <dd className="text-base font-bold text-hutan-700">{totalTeks}</dd>
            </div>
          </dl>
        </div>
        <AksiBawahOlahan1 kolom>
          <Tombol1 className="h-14 text-base" onClick={catatLagi}>
            Catat lagi
          </Tombol1>
          <div className="flex gap-3">
            <button type="button" className="flex min-h-12 flex-1 items-center justify-center rounded-full text-base font-bold text-daun-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700" onClick={() => router.push('/app')}>
              Selesai
            </button>
            <button type="button" className="flex min-h-12 flex-1 items-center justify-center rounded-full text-base font-bold text-daun-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700" onClick={() => router.push('/app/pendataan/olahan/riwayat')}>
              Lihat riwayat
            </button>
          </div>
        </AksiBawahOlahan1>
      </>
    );
  }

  const menyimpan = mutation.isPending;
  const kurangMati = (jumlah ?? 0) <= 0;
  const labelSimpan = menyimpan ? 'Menyimpan...' : galat?.jaringan ? 'Coba simpan lagi' : jumlahSah ? `Catat ${kg2(nilaiSimpan)} kg` : 'Catat hasil';
  const adaGalatJumlah = !!galatJumlah;
  const kelasTombolStepper = 'flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 text-[28px] font-bold leading-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2';

  return (
    <>
      <AppBarDetail1 judul={judul} />
      <div className="flex flex-col gap-3 px-4 pb-24 pt-1">
        {galat ? (
          <Banner1 varian="galat" role="alert">
            <p>{galat.pesan}</p>
          </Banner1>
        ) : null}

        <section aria-labelledby="olahan-jenis-label" className={cn(kelasKartu, 'gap-3', galatJenis && 'border border-bahaya-600')}>
          <h2 id="olahan-jenis-label" className="text-base font-bold leading-5 text-tinta-900">
            Jenis hasil olahan
          </h2>
          <div role="group" aria-labelledby="olahan-jenis-label" aria-describedby={galatJenis ? 'olahan-jenis-galat' : undefined} className="flex flex-wrap gap-2">
            {jenis.data.map((j) => (
              <Chip1
                key={j.id}
                aktif={jenisId === j.id}
                disabled={menyimpan}
                onClick={() => {
                  setJenisId(j.id);
                  setGalat(null);
                }}
                className={cn(jenisId !== j.id && 'border-[1.5px] border-krem-200')}
              >
                {j.name}
              </Chip1>
            ))}
          </div>
          {galatJenis ? (
            <p id="olahan-jenis-galat" role="alert" className="text-sm font-semibold text-bahaya-600">
              Pilih jenis hasil olahan.
            </p>
          ) : null}
        </section>

        <section aria-labelledby="olahan-jumlah-label" className={cn(kelasKartu, 'gap-2')}>
          <h2 id="olahan-jumlah-label" className="text-base font-bold leading-5 text-tinta-900">
            Jumlah hasil
          </h2>
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              aria-label="Kurangi 0,25 kg"
              aria-disabled={kurangMati || menyimpan || undefined}
              onClick={() => (kurangMati || menyimpan ? undefined : ubahLangkah(-1))}
              className={cn(kelasTombolStepper, kurangMati || menyimpan ? 'cursor-not-allowed border-pasir-200 bg-nonaktif-bg text-tinta-500' : 'border-daun-600 bg-kartu text-daun-600')}
            >
              −
            </button>
            <div className="flex min-w-0 flex-1 flex-col items-center gap-0.5">
              <input
                inputMode="decimal"
                autoComplete="off"
                aria-label="Jumlah hasil olahan dalam kilogram"
                aria-invalid={adaGalatJumlah || undefined}
                aria-describedby="olahan-jumlah-bantuan"
                value={teks}
                disabled={menyimpan}
                onChange={(e) => ubahTeks(e.target.value)}
                onFocus={(e) => e.currentTarget.select()}
                onBlur={() => {
                  const n = angkaDariIsian(teks);
                  if (n !== null && jumlahDesimal(teks) <= 2) setTeks(teksKg(n));
                }}
                className={cn('h-12 w-full min-w-0 bg-transparent text-center text-[40px] font-bold leading-[48px] focus:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', adaGalatJumlah ? 'text-bahaya-600' : 'text-tinta-900')}
              />
              <span className="text-sm text-tinta-500">kg</span>
            </div>
            <button
              type="button"
              aria-label="Tambah 0,25 kg"
              aria-disabled={menyimpan || undefined}
              onClick={() => (menyimpan ? undefined : ubahLangkah(1))}
              className={cn(kelasTombolStepper, 'border-daun-600 bg-kartu text-daun-600')}
            >
              +
            </button>
          </div>
          <p id="olahan-jumlah-bantuan" role={adaGalatJumlah ? 'alert' : undefined} className={cn('text-sm', adaGalatJumlah ? 'font-semibold text-bahaya-600' : 'text-tinta-500')}>
            {galatJumlah ?? 'Naik atau turun 0,25 kg. Ketuk angka untuk mengetik.'}
          </p>
        </section>

        <BidangIsian1 id="olahan-tanggal" label="Tanggal produksi" bantuan={tanggalSah ? 'Pilih tanggal hasil ini dibuat.' : 'Tanggal tidak boleh di masa depan atau lebih dari 1 tahun ke belakang.'} galat={!tanggalSah}>
          <div className={kelasKotak}>
            <span className="min-w-0 flex-1 truncate text-base text-tinta-900" aria-hidden="true">
              {tanggalPanjangId(tanggal)}
              {tanggal === hariIni ? ' (hari ini)' : ''}
            </span>
            <CalendarDays className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />
            <input
              id="olahan-tanggal"
              type="date"
              value={tanggal}
              min={terlama}
              max={hariIni}
              disabled={menyimpan}
              aria-describedby="olahan-tanggal-bantuan"
              onChange={(e) => {
                if (e.target.value) {
                  setTanggal(e.target.value);
                  setGalat(null);
                }
              }}
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker?.();
                } catch {
                  /* peramban tanpa showPicker: pemilih tanggal terbuka lewat ketukan bawaan */
                }
              }}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>
        </BidangIsian1>

        <BidangIsian1 id="olahan-catatan" label="Catatan (opsional)" bantuan="Maksimal 300 karakter.">
          <div className={kelasKotak}>
            <input
              id="olahan-catatan"
              maxLength={300}
              value={catatan}
              disabled={menyimpan}
              placeholder="Mis. batch ke-3, sudah matang"
              aria-describedby="olahan-catatan-bantuan"
              onChange={(e) => setCatatan(e.target.value)}
              className="h-full w-full min-w-0 bg-transparent text-base text-tinta-900 placeholder:text-tinta-500 focus:outline-none"
            />
          </div>
        </BidangIsian1>

        <p className="text-sm font-semibold text-tinta-500">Dicatat oleh {pencatat}</p>
      </div>

      <AksiBawahOlahan1>
        <Tombol1 varian="garis" disabled={menyimpan} className={kelasTombolGaris} onClick={() => router.back()}>
          Batal
        </Tombol1>
        <Tombol1 disabled={menyimpan} className={kelasTombolUtama} onClick={simpan}>
          {labelSimpan}
        </Tombol1>
      </AksiBawahOlahan1>
    </>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Jenis olahan (Dilihat Petugas) dan kartu Beranda
// ---------------------------------------------------------------------------------------------------------------------------------

/**
 * Jenis olahan, Dilihat Petugas (frame 146610): daftar baca-saja jenis aktif dengan total bulan ini per jenis (GET summary).
 * Tanggal "terakhir" per jenis tidak ada di respons ringkasan, jadi baris hanya memuat jumlah catatan.
 */
export function JenisOlahan1() {
  const router = useRouter();
  const { membership } = useActiveMembership();
  const ringkasan = useRingkasanOlahan(bulanWib());
  const judul = 'Jenis hasil olahan';
  const staf = membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS';

  if (!membership || ringkasan.isLoading) {
    return (
      <>
        <AppBarDetail1 judul={judul} />
        <MemuatJenisOlahan1 label="Memuat jenis olahan" />
      </>
    );
  }
  if (!staf) return <TanpaHakOlahan1 />;
  if (ringkasan.isError || !ringkasan.data) {
    return (
      <>
        <AppBarDetail1 judul={judul} />
        <GagalMuatJenisOlahan1 onCobaLagi={() => void ringkasan.refetch()} />
      </>
    );
  }
  const data = ringkasan.data;
  if (data.perType.length === 0) {
    return (
      <>
        <AppBarDetail1 judul={judul} />
        <KosongJenisOlahan1 />
      </>
    );
  }

  return (
    <>
      <AppBarDetail1 judul={judul} />
      <div className="flex flex-col gap-3 px-4 pb-24 pt-1">
        <section className="relative flex min-h-[130px] flex-col justify-center gap-1 overflow-hidden rounded-r1-20 bg-gradient-to-br from-hutan-900 to-hutan-700 p-5 shadow-r1-kartu">
          <BintikHutan1 />
          <p className="relative flex items-end gap-2">
            <span className="text-[40px] font-bold leading-[48px] text-limau-400">{formatNumber(data.activeTypeCount)}</span>
            <span className="pb-px text-lg font-bold leading-[22px] text-krem-50">jenis aktif</span>
          </p>
          <p className="relative text-sm text-hutan-100">Total bulan ini {kg2(data.totalKg)} kg</p>
          <p className="relative text-sm text-hutan-100">
            {membership.komunitasName} · satuan kg
          </p>
        </section>

        <ul className="flex flex-col overflow-hidden rounded-r1-20 bg-kartu shadow-r1-kartu">
          {data.perType.map((p, i) => (
            <li key={p.typeId} className={cn('flex min-h-[72px] items-center gap-3 px-4 py-3.5', i > 0 && 'border-t border-krem-200')}>
              <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-daun-100 text-hutan-700">
                <Leaf className="h-6 w-6" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="min-w-0 truncate text-base font-bold text-tinta-900">{p.name}</p>
                  <p className="shrink-0 text-base font-bold text-hutan-700">{kg2(p.totalKg)} kg</p>
                </div>
                <p className="text-sm text-tinta-500">{p.count > 0 ? `${formatNumber(p.count)} catatan bulan ini` : 'Belum ada catatan bulan ini'}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-3 rounded-r1-16 border border-pasir-200 bg-krem-50 p-3">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-langit-100 text-langit-700">
            <Info className="h-6 w-6" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="text-base font-bold leading-5 text-tinta-900">Pilihan saat mencatat</p>
            <p className="text-sm text-tinta-500">Jenis ini tampil di pilihan saat mencatat hasil olahan.</p>
          </div>
        </div>
      </div>
      <AksiBawahOlahan1>
        <Tombol1 className="h-12 flex-1" onClick={() => router.push('/app/pendataan/olahan')}>
          Catat hasil olahan
        </Tombol1>
      </AksiBawahOlahan1>
    </>
  );
}

/**
 * Kartu "Hasil olahan bulan ini" di Beranda Petugas (kartu Hasil olahan ringkas, node 147528): putih, radius 24, garis pasir/200, padding 16, jarak 10;
 * judul 17/700, keterangan 14, angka 22/700 hutan/700, tombol Outline 48. Data: summary bulan berjalan (WIB) dan catatan terakhir milik sendiri.
 */
export function KartuOlahanBeranda1() {
  const ringkasan = useRingkasanOlahan(bulanWib());
  const terakhir = useCatatanOlahanTerakhir();
  const kelasKartuBeranda = 'flex flex-col gap-2.5 rounded-r1-24 border border-pasir-200 bg-kartu p-4';

  if (ringkasan.isLoading) {
    return (
      <div role="status" aria-busy="true" className={kelasKartuBeranda}>
        <span className="sr-only">Memuat hasil olahan</span>
        <div className="h-[21px] w-48 rounded-r1-12 bg-krem-200 motion-safe:animate-pulse" />
        <div className="h-[17px] w-64 rounded-r1-12 bg-krem-200 motion-safe:animate-pulse" />
        <div className="h-[27px] w-28 rounded-r1-12 bg-krem-200 motion-safe:animate-pulse" />
        <div className="h-12 rounded-full bg-krem-200 motion-safe:animate-pulse" />
      </div>
    );
  }

  const data = ringkasan.data;
  const catatan = terakhir.data?.items[0];
  const keterangan = data ? `${formatNumber(data.activeTypeCount)} jenis · ${catatan ? `terakhir dicatat ${tanggalPanjangId(catatan.recordedOn)}` : 'belum ada catatan Anda'}` : 'Hasil olahan belum bisa dimuat. Coba lagi nanti.';

  return (
    <section aria-label="Hasil olahan bulan ini" className={kelasKartuBeranda}>
      <Link href="/app/pendataan/olahan/jenis" className="flex flex-col gap-2.5 rounded-r1-12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
        <h2 className="text-[17px] font-bold leading-[21px] text-tinta-900">Hasil olahan bulan ini</h2>
        <p className={cn('text-sm', data ? 'text-tinta-500' : 'font-semibold text-bahaya-600')}>{keterangan}</p>
        {data ? <p className="text-[22px] font-bold leading-[27px] text-hutan-700">{kg2(data.totalKg)} kg</p> : null}
      </Link>
      <Link
        href="/app/pendataan/olahan"
        className="flex h-12 items-center justify-center rounded-full border-[1.5px] border-daun-600 bg-kartu px-7 text-[15px] font-bold text-daun-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
      >
        Catat hasil olahan
      </Link>
    </section>
  );
}
