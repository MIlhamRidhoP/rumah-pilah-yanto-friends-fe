'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import type { CreateSaleInput, SaleChannel, SaleEntry, SaleStockItem } from '@green-community/types';
import { AksiBawah1, Banner1, BarisRincian1, Chip1, DialogKonfirmasi1, KartuHasil1, KeadaanGagal1, KeadaanKosong1, LangkahCatat1, LencanaKode1, Tombol1 } from '@/components/pwa-1';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { useCatatPenjualan, useSaranPembeli, useStokPenjualan } from '@/hooks/use-penjualan';
import { tanggalWib } from '@/hooks/use-olahan';
import { ApiError } from '@/lib/api-client';
import { buatKunciIdempoten } from '@/lib/catat-setoran';
import { cn } from '@/lib/utils';
import { KartuBedaSetoranBank1, TautanBedaSetoranBank1 } from './penjualan-beda';
import { kg2, labelJalur1, MemuatPenjualan1, rp1, tanggalPanjang1, TanpaHakPenjualan1, useHakPenjualan1 } from './penjualan';

/*
 * Catat penjualan (Pengurus 1.0 section 21, id 115263): Langkah 1 Pilih jalur 115427, 2 Pilih stok 115449, 3 Berat dan harga 115471 / Harga terisi 119347 /
 * Galat melebihi stok 116882, 4 Periksa dan konfirmasi 115515, Dialog konfirmasi simpan 117276, Menyimpan 117335, Galat simpan 117394, Hasil berhasil 115603.
 * Tanpa menu bawah; bilah aksi bawah. Total dan subtotal hanya pratinjau di klien: BE (sumber kebenaran) menghitung ulang dan menolak berat di atas stok.
 * Nama pembeli tidak ada di frame mana pun; ditambahkan di Langkah 1 (setelah jalur dipilih) dan ditampilkan di Langkah 4, karena BE mewajibkannya.
 */

const JALUR: { id: SaleChannel; nama: string; sub: string }[] = [
  { id: 'BANK_SAMPAH_INDUK', nama: 'Bank sampah induk', sub: 'Jual stok terkumpul ke bank sampah induk.' },
  { id: 'PENGEPUL', nama: 'Pengepul', sub: 'Jual stok terkumpul ke pengepul.' }
];

const NAMA_LANGKAH = ['Pilih jalur', 'Pilih stok', 'Berat dan harga', 'Periksa dan konfirmasi'] as const;

/** Angka dari teks isian (koma atau titik desimal); NaN bila kosong atau tidak valid. */
function angka(teks: string): number {
  if (teks.trim() === '') return Number.NaN;
  return Number(teks.replace(',', '.'));
}

/** Isian desimal: hanya angka dan satu koma, maksimal dua desimal (BE menolak lebih dari 2 desimal). */
function bersihkanDesimal(teks: string): string {
  const t = teks.replace(/\./g, ',').replace(/[^\d,]/g, '');
  const [bulat, ...sisa] = t.split(',');
  const pecahan = sisa.join('').slice(0, 2);
  const depan = bulat.replace(/^0+(?=\d)/, '').slice(0, 9);
  return sisa.length > 0 ? `${depan},${pecahan}` : depan;
}

/** Teks harga katalog (angka JS) menjadi isian desimal. */
function teksDariAngka(n: number): string {
  return String(Math.round(n * 100) / 100).replace('.', ',');
}

function sama2(a: number, b: number): number {
  return Math.round(a * 100) - Math.round(b * 100);
}

interface BarisJual {
  item: SaleStockItem;
  beratTeks: string;
  hargaTeks: string;
  berat: number;
  harga: number;
  melebihi: boolean;
  lengkap: boolean;
  subtotal: number | null;
}

/** Radio jalur (node 115692, 115711): putih radius 20, garis krem/200 1,5, padding 16, jarak 12; terpilih bergaris daun/600 2 berlatar daun/100. */
function BarisJalur1({ nama, sub, terpilih, onPilih }: { nama: string; sub: string; terpilih: boolean; onPilih: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={terpilih}
      onClick={onPilih}
      className={cn(
        'flex w-full items-center gap-3 rounded-r1-20 p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
        terpilih ? 'border-2 border-daun-600 bg-daun-100' : 'border-[1.5px] border-krem-200 bg-kartu'
      )}
    >
      <span aria-hidden="true" className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 bg-kartu', terpilih ? 'border-daun-600' : 'border-tinta-500')}>
        {terpilih ? <span className="h-3.5 w-3.5 rounded-full bg-daun-600" /> : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-base font-bold leading-[19px] text-tinta-900">{nama}</span>
        <span className="text-sm leading-[17px] text-tinta-500">{sub}</span>
      </span>
    </button>
  );
}

/** Baris jenis (node 116634): putih radius 20 garis krem/200 padding 14, kotak centang 28; terpilih daun/100 bergaris daun/600 2. */
function BarisPilihJenis1({ jenis, terpilih, onUbah }: { jenis: SaleStockItem; terpilih: boolean; onUbah: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={terpilih}
      onClick={onUbah}
      className={cn(
        'flex w-full items-center gap-3 rounded-r1-20 p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
        terpilih ? 'border-2 border-daun-600 bg-daun-100' : 'border-2 border-krem-200 bg-kartu'
      )}
    >
      <span aria-hidden="true" className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2', terpilih ? 'border-daun-600 bg-daun-600 text-white' : 'border-tinta-500 bg-kartu')}>
        {terpilih ? <Check className="h-4 w-4" strokeWidth={3} /> : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-center gap-2.5">
          <LencanaKode1 kode={jenis.sku} />
          <span className="min-w-0 truncate text-base font-bold leading-[19px] text-tinta-900">{jenis.name}</span>
        </span>
        <span className="text-sm leading-[17px] text-tinta-500">Tersedia {kg2(jenis.stokKg)} kg</span>
      </span>
    </button>
  );
}

/** Kolom isian (node 119374/119379): tinggi 48, radius 14, putih, garis 1,5; awalan Rp atau satuan kg. */
function KolomIsian1({
  id,
  label,
  nilai,
  onUbah,
  placeholder,
  awalan,
  satuan,
  galat,
  bantuan
}: {
  id: string;
  label: string;
  nilai: string;
  onUbah: (v: string) => void;
  placeholder: string;
  awalan?: string;
  satuan?: string;
  galat?: string | null;
  bantuan?: string | null;
}) {
  const idKet = `${id}-ket`;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold leading-[17px] text-tinta-500">
        {label}
      </label>
      <label
        htmlFor={id}
        className={cn(
          'flex h-12 cursor-text items-center gap-1.5 rounded-r1-14 border-[1.5px] bg-kartu px-3.5 focus-within:ring-2 focus-within:ring-hutan-700',
          galat ? 'border-bahaya-600 bg-bahaya-50' : 'border-tinta-500'
        )}
      >
        {awalan ? <span className="text-sm text-tinta-500">{awalan}</span> : null}
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={nilai}
          placeholder={placeholder}
          aria-invalid={galat ? true : undefined}
          aria-describedby={galat || bantuan ? idKet : undefined}
          onChange={(e) => onUbah(bersihkanDesimal(e.target.value))}
          className="h-full min-w-0 flex-1 bg-transparent text-base font-bold text-tinta-900 placeholder:font-normal placeholder:text-tinta-500 focus:outline-none"
        />
        {satuan ? <span className="text-sm text-tinta-500">{satuan}</span> : null}
      </label>
      {galat ? (
        <p id={idKet} role="alert" className="text-sm font-semibold leading-[17px] text-bahaya-600">
          {galat}
        </p>
      ) : bantuan ? (
        <p id={idKet} className="text-sm leading-[17px] text-tinta-500">
          {bantuan}
        </p>
      ) : null}
    </div>
  );
}

function Garis1() {
  return <span aria-hidden="true" className="h-px w-full bg-krem-200" />;
}

/** Ringkasan penjualan (node 117167): putih radius 20 garis krem/200 1,5 padding 16 jarak 10; rumus "60,00 kg × Rp 1.700 per kg". */
function RingkasanPenjualan1({ baris, jalur, pembeli, tanggal, totalKg, totalNilai }: { baris: BarisJual[]; jalur: string; pembeli: string; tanggal: string; totalKg: number; totalNilai: number }) {
  return (
    <section aria-label="Ringkasan penjualan" className="flex flex-col gap-2.5 rounded-r1-20 border-[1.5px] border-krem-200 bg-kartu p-4">
      <BarisInfo1 label="Jalur" nilai={jalur} />
      <BarisInfo1 label="Pembeli" nilai={pembeli} />
      <BarisInfo1 label="Tanggal penjualan" nilai={tanggal} />
      <Garis1 />
      {baris.map((b) => (
        <div key={b.item.itemId} className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2.5">
            <LencanaKode1 kode={b.item.sku} />
            <span className="min-w-0 flex-1 truncate text-base font-bold leading-[19px] text-tinta-900">{b.item.name}</span>
            <span className="text-base font-bold leading-[19px] text-tinta-900">{rp1(b.subtotal ?? 0)}</span>
          </div>
          <p className="text-sm leading-[17px] text-tinta-500">
            {kg2(b.berat)} kg × {rp1(b.harga)} per kg
          </p>
        </div>
      ))}
      <Garis1 />
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-bold text-tinta-900">Total · {kg2(totalKg)} kg</span>
        <span className="text-xl font-bold leading-6 text-tinta-900">{rp1(totalNilai)}</span>
      </div>
    </section>
  );
}

function BarisInfo1({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm leading-[17px]">
      <span className="shrink-0 text-tinta-500">{label}</span>
      <span className="min-w-0 break-words text-right font-bold text-tinta-900">{nilai}</span>
    </div>
  );
}

function daftarNama(baris: BarisJual[]): string {
  const nama = baris.map((b) => b.item.name);
  if (nama.length <= 1) return nama.join('');
  return `${nama.slice(0, -1).join(', ')} dan ${nama[nama.length - 1]}`;
}

interface GalatSimpan {
  pesan: string;
  jaringan: boolean;
  /** Penjualan yang sudah tersimpan dari kiriman sebelumnya (isian diubah sesudahnya). */
  saleId?: string;
}

/** Catat penjualan, empat langkah lalu hasil. Hanya Pengurus (Petugas dan Anggota: Tanpa hak). */
export function CatatPenjualan1() {
  const router = useRouter();
  const hak = useHakPenjualan1();
  const stok = useStokPenjualan(hak.pengurus);
  const simpan = useCatatPenjualan();

  const [hariIni] = React.useState(() => tanggalWib());
  const [langkah, setLangkah] = React.useState<1 | 2 | 3 | 4>(1);
  const [jalur, setJalur] = React.useState<SaleChannel | null>(null);
  const [pembeli, setPembeli] = React.useState('');
  const [terpilih, setTerpilih] = React.useState<string[]>([]);
  const [beratTeks, setBeratTeks] = React.useState<Record<string, string>>({});
  const [hargaTeks, setHargaTeks] = React.useState<Record<string, string>>({});
  const [catatan, setCatatan] = React.useState('');
  const [konfirmasi, setKonfirmasi] = React.useState(false);
  const [galat, setGalat] = React.useState<GalatSimpan | null>(null);
  const [bedaBuka, setBedaBuka] = React.useState(false);
  const [hasil, setHasil] = React.useState<{ penjualan: SaleEntry; stokSebelum: Record<string, number> } | null>(null);

  // Kunci idempoten per penjualan, dan isi kiriman terakhir yang belum ada jawabannya: "Coba lagi" tidak mencatat penjualan kedua.
  const kunciRef = React.useRef('');
  const tertundaRef = React.useRef<CreateSaleInput | null>(null);

  const saran = useSaranPembeli(jalur);
  const sibuk = simpan.isPending;

  const jenis = React.useMemo(() => stok.data?.items ?? [], [stok.data]);
  // Jenis terpilih mengikuti urutan stok, dan jenis yang sudah tidak punya stok dibuang dari pilihan.
  const dipilih = React.useMemo(() => jenis.filter((j) => terpilih.includes(j.itemId)), [jenis, terpilih]);

  const baris: BarisJual[] = dipilih.map((item) => {
    const bTeks = beratTeks[item.itemId] ?? '';
    const hTeks = hargaTeks[item.itemId] ?? '';
    const berat = angka(bTeks);
    const harga = angka(hTeks);
    const beratAda = Number.isFinite(berat) && berat > 0;
    const hargaAda = Number.isFinite(harga) && harga >= 0;
    const melebihi = beratAda && sama2(berat, item.stokKg) > 0;
    const lengkap = beratAda && hargaAda && !melebihi;
    return {
      item,
      beratTeks: bTeks,
      hargaTeks: hTeks,
      berat: beratAda ? berat : 0,
      harga: hargaAda ? harga : 0,
      melebihi,
      lengkap,
      subtotal: beratAda && hargaAda ? Math.round(berat * harga) : null
    };
  });
  const semuaLengkap = baris.length > 0 && baris.every((b) => b.lengkap);
  const totalKg = baris.reduce((s, b) => s + b.berat, 0);
  const totalNilai = baris.reduce((s, b) => s + (b.subtotal ?? 0), 0);
  const namaPembeli = pembeli.trim();

  function pilihJalur(j: SaleChannel) {
    if (j !== jalur) setPembeli('');
    setJalur(j);
  }

  function ubahJenis(itemId: string) {
    setTerpilih((cur) => (cur.includes(itemId) ? cur.filter((x) => x !== itemId) : [...cur, itemId]));
  }

  function keLangkah3() {
    // Harga katalog hanya saran: diisikan sekali untuk jenis yang belum punya isian, tetap bisa diubah.
    setHargaTeks((cur) => {
      const baru = { ...cur };
      for (const j of dipilih) {
        if (baru[j.itemId] === undefined && j.hargaKatalogPerKg !== null) baru[j.itemId] = teksDariAngka(j.hargaKatalogPerKg);
      }
      return baru;
    });
    setLangkah(3);
  }

  function kirim() {
    const note = catatan.trim();
    // Kiriman yang belum ada jawabannya dikirim apa adanya: stok di layar mungkin sudah berkurang oleh kiriman itu sendiri.
    const tertunda = galat?.jaringan ? tertundaRef.current : null;
    if (!tertunda && (!jalur || !semuaLengkap || namaPembeli === '')) return;
    if (!kunciRef.current) kunciRef.current = buatKunciIdempoten();
    const isi: CreateSaleInput = {
      ...(tertunda ?? {
        channel: jalur!,
        buyerName: namaPembeli,
        soldAt: hariIni,
        lines: baris.map((b) => ({ itemId: b.item.itemId, quantityKg: b.berat, pricePerKg: b.harga }))
      }),
      note: note || undefined,
      clientRequestId: kunciRef.current
    };
    setGalat(null);
    const stokSebelum: Record<string, number> = {};
    for (const b of baris) stokSebelum[b.item.itemId] = b.item.stokKg;
    simpan.mutate(
      isi,
      {
        onSuccess: (penjualan) => setHasil({ penjualan, stokSebelum }),
        onError: (err) => {
          const status = err instanceof ApiError ? err.status : 0;
          const jaringan = status === 0 || status >= 500;
          const saleId = err instanceof ApiError && err.code === 'PENJUALAN_SUDAH_TERCATAT' ? (err.data as { saleId: string }).saleId : undefined;
          tertundaRef.current = jaringan ? isi : null;
          // 409 lain: penjualan berkunci ini sudah dibatalkan, jadi kiriman berikutnya adalah penjualan baru.
          if (status === 409 && !saleId) kunciRef.current = '';
          setGalat({ jaringan, saleId, pesan: err instanceof ApiError ? err.message : 'Penjualan gagal disimpan. Periksa koneksi lalu coba lagi.' });
          if (jaringan) return;
          // Stok mungkin berubah (setoran dikoreksi, penjualan lain): segarkan supaya langkah 3 menampilkan angka terbaru.
          void stok.refetch();
        }
      }
    );
  }

  const keDaftar = () => router.replace('/app/penjualan');
  const mundur = () => {
    if (sibuk) return;
    setGalat(null);
    if (langkah === 1) router.back();
    else setLangkah((l) => (l - 1) as 1 | 2 | 3);
  };

  if (!hak.siap) {
    return (
      <>
        <AppBarDetail1 judul="Catat penjualan" onKembali={() => router.back()} />
        <MemuatPenjualan1 />
      </>
    );
  }
  if (!hak.pengurus) return <TanpaHakPenjualan1 />;

  // Hasil berhasil (node 115603): Kartu / Hasil Sukses, bilah Selesai dan Lihat penjualan.
  if (hasil) {
    const p = hasil.penjualan;
    return (
      <>
        <AppBarDetail1 judul="Penjualan" onKembali={keDaftar} />
        <div className="px-4">
          <KartuHasil1
            varian="sukses"
            judul="Penjualan tersimpan"
            keterangan={`${kg2(p.totalKg)} kg ke ${labelJalur1(p.channel)} · ${rp1(p.totalValue)}`}
            aksi={null}
          >
            <div className="flex flex-col gap-2">
              {p.lines.map((l) => {
                const sebelum = hasil.stokSebelum[l.itemId];
                return (
                  <BarisRincian1 key={l.id} label={`Stok ${l.name} (${l.sku})`}>
                    {sebelum === undefined ? `${kg2(l.quantityKg)} kg terjual` : `${kg2(sebelum)} → ${kg2(Math.max(0, sebelum - l.quantityKg))} kg`}
                  </BarisRincian1>
                );
              })}
            </div>
          </KartuHasil1>
        </div>
        <AksiBawah1>
          <div className="flex w-full gap-3">
            <Tombol1 varian="garis" className="flex-1 px-3" onClick={keDaftar}>
              Selesai
            </Tombol1>
            <Tombol1 className="h-12 flex-1 px-3" onClick={() => router.replace(`/app/penjualan/${p.id}`)}>
              Lihat penjualan
            </Tombol1>
          </div>
        </AksiBawah1>
      </>
    );
  }

  if (stok.isLoading || (stok.data === undefined && !stok.isError)) {
    return (
      <>
        <AppBarDetail1 judul="Catat penjualan" onKembali={() => router.back()} />
        <MemuatPenjualan1 />
      </>
    );
  }
  if (stok.isError && !stok.data) {
    return (
      <>
        <AppBarDetail1 judul="Catat penjualan" onKembali={() => router.back()} />
        <div className="px-4">
          <KeadaanGagal1 judul="Stok belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void stok.refetch()} />
        </div>
      </>
    );
  }

  const bilah = (kiri: { label: string; onKlik: () => void; nonaktif?: boolean }, kanan: { label: string; onKlik: () => void; nonaktif?: boolean }) => (
    <AksiBawah1>
      <div className="flex w-full gap-3">
        <Tombol1 varian="garis" className="flex-1 px-3" disabled={kiri.nonaktif} onClick={kiri.onKlik}>
          {kiri.label}
        </Tombol1>
        <Tombol1 className="h-12 flex-1 px-3" disabled={kanan.nonaktif} onClick={kanan.onKlik}>
          {kanan.label}
        </Tombol1>
      </div>
    </AksiBawah1>
  );

  const kepala = (
    <>
      <AppBarDetail1 judul="Catat penjualan" onKembali={mundur} />
      <LangkahCatat1 no={langkah} nama={NAMA_LANGKAH[langkah - 1]} />
    </>
  );

  // Langkah 1: Pilih jalur (node 115427).
  if (langkah === 1) {
    const kata = pembeli.trim().toLowerCase();
    const usulan = (saran.data ?? []).filter((n) => n.toLowerCase() !== kata && (kata === '' || n.toLowerCase().includes(kata))).slice(0, 5);
    return (
      <>
        {kepala}
        <div className="flex flex-col gap-3 px-4 pt-4">
          <h2 className="text-base font-bold leading-[19px] text-tinta-900">Stok dijual ke mana?</h2>
          <div role="radiogroup" aria-label="Jalur penjualan" className="flex flex-col gap-3">
            {JALUR.map((j) => (
              <BarisJalur1 key={j.id} nama={j.nama} sub={j.sub} terpilih={jalur === j.id} onPilih={() => pilihJalur(j.id)} />
            ))}
          </div>
          {jalur ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="nama-pembeli" className="text-sm font-semibold leading-[17px] text-tinta-500">
                Nama pembeli
              </label>
              <input
                id="nama-pembeli"
                value={pembeli}
                maxLength={120}
                autoComplete="off"
                placeholder={jalur === 'PENGEPUL' ? 'Misalnya: nama pengepul' : 'Misalnya: nama bank sampah induk'}
                onChange={(e) => setPembeli(e.target.value)}
                className="h-12 w-full rounded-r1-14 border-[1.5px] border-tinta-500 bg-kartu px-3.5 text-base text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
              />
              {usulan.length > 0 ? (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Saran nama pembeli dari penjualan sebelumnya">
                  {usulan.map((n) => (
                    <Chip1 key={n} onClick={() => setPembeli(n)}>
                      {n}
                    </Chip1>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
          <Banner1 varian="info">Penjualan mencatat stok yang dijual ke pembeli.</Banner1>
          <TautanBedaSetoranBank1 onBuka={() => setBedaBuka(true)} />
        </div>
        {bilah({ label: 'Batal', onKlik: () => router.back() }, { label: 'Lanjut', onKlik: () => setLangkah(2), nonaktif: !jalur || namaPembeli === '' })}
        <KartuBedaSetoranBank1 buka={bedaBuka} onTutup={() => setBedaBuka(false)} />
      </>
    );
  }

  // Langkah 2: Pilih stok (node 115449).
  if (langkah === 2) {
    const totalTersedia = dipilih.reduce((s, j) => s + j.stokKg, 0);
    return (
      <>
        {kepala}
        <div className="flex flex-col gap-3 px-4 pb-4 pt-4">
          <h2 className="text-base font-bold leading-[19px] text-tinta-900">Pilih jenis yang dijual</h2>
          {jenis.length === 0 ? (
            <KeadaanKosong1 judul="Belum ada stok untuk dijual" keterangan="Stok muncul setelah ada setoran terverifikasi." />
          ) : (
            <>
              <div role="group" aria-label="Jenis yang dijual" className="flex flex-col gap-3">
                {jenis.map((j) => (
                  <BarisPilihJenis1 key={j.itemId} jenis={j} terpilih={terpilih.includes(j.itemId)} onUbah={() => ubahJenis(j.itemId)} />
                ))}
              </div>
              <p role="status" className="rounded-r1-16 bg-hutan-100 p-3.5 text-sm font-semibold leading-[17px] text-hutan-900">
                {dipilih.length === 0 ? 'Belum ada jenis dipilih' : `${dipilih.length} jenis dipilih · stok tersedia ${kg2(totalTersedia)} kg`}
              </p>
            </>
          )}
        </div>
        {bilah({ label: 'Kembali', onKlik: mundur }, { label: 'Lanjut', onKlik: keLangkah3, nonaktif: dipilih.length === 0 })}
      </>
    );
  }

  // Langkah 3: Berat dan harga (node 115471, 119347, 116882).
  if (langkah === 3) {
    return (
      <>
        {kepala}
        <div className="flex flex-col gap-3 px-4 pb-4 pt-4">
          <h2 className="text-base font-bold leading-[19px] text-tinta-900">Isi berat dan harga jual</h2>
          {baris.map((b) => (
            <section key={b.item.itemId} aria-label={b.item.name} className="flex flex-col gap-3 rounded-r1-20 border-[1.5px] border-krem-200 bg-kartu p-4">
              <div className="flex items-center gap-2.5">
                <LencanaKode1 kode={b.item.sku} />
                <span className="min-w-0 truncate text-base font-bold leading-[19px] text-tinta-900">{b.item.name}</span>
                <span className="ml-auto shrink-0 text-sm text-tinta-500">Tersedia {kg2(b.item.stokKg)} kg</span>
              </div>
              <div className="flex gap-3">
                <KolomIsian1
                  id={`berat-${b.item.itemId}`}
                  label="Berat (kg)"
                  nilai={b.beratTeks}
                  placeholder="0,00"
                  satuan="kg"
                  onUbah={(v) => setBeratTeks((cur) => ({ ...cur, [b.item.itemId]: v }))}
                  galat={b.melebihi ? `Melebihi stok tersedia (${kg2(b.item.stokKg)} kg).` : null}
                />
                <KolomIsian1
                  id={`harga-${b.item.itemId}`}
                  label="Harga per kg (Rp)"
                  nilai={b.hargaTeks}
                  placeholder="Isi harga per kg"
                  awalan={b.hargaTeks !== '' ? 'Rp' : undefined}
                  onUbah={(v) => setHargaTeks((cur) => ({ ...cur, [b.item.itemId]: v }))}
                  bantuan={b.item.hargaKatalogPerKg !== null ? `Saran katalog ${rp1(b.item.hargaKatalogPerKg)}` : null}
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-tinta-500">Subtotal</span>
                <span className="text-base font-bold leading-[19px] text-tinta-900">{b.subtotal !== null && !b.melebihi ? rp1(b.subtotal) : '–'}</span>
              </div>
            </section>
          ))}
          <section aria-label="Total penjualan" className="flex flex-col gap-1.5 rounded-r1-16 bg-daun-100 p-3.5">
            <div className="flex items-center justify-between gap-3 text-sm text-tinta-900">
              <span>Total berat</span>
              <span className="font-bold">{kg2(totalKg)} kg</span>
            </div>
            <div className="flex items-center justify-between gap-3 text-tinta-900">
              <span className="text-sm">Total penjualan</span>
              <span className="text-xl font-bold leading-6">{semuaLengkap ? rp1(totalNilai) : '–'}</span>
            </div>
          </section>
        </div>
        {bilah({ label: 'Kembali', onKlik: mundur }, { label: 'Lanjut', onKlik: () => setLangkah(4), nonaktif: !semuaLengkap })}
      </>
    );
  }

  // Langkah 4: Periksa dan konfirmasi (node 115515, Dialog 117276, Menyimpan 117335, Galat simpan 117394).
  const namaStok = daftarNama(baris);
  return (
    <>
      {kepala}
      <div className="flex flex-col gap-3 px-4 pb-4 pt-4">
        {sibuk ? <Banner1 varian="info">Menyimpan penjualan. Mohon tunggu dan jangan tutup layar ini.</Banner1> : null}
        {galat && !sibuk ? (
          <Banner1 varian="galat" judul={galat.jaringan ? 'Belum ada jawaban server' : galat.saleId ? 'Perubahan belum tersimpan' : 'Penjualan belum tersimpan'}>
            {galat.pesan}
            {galat.jaringan ? ' Tekan Coba lagi untuk memastikan; penjualan yang sama tidak dicatat dua kali.' : ''}
          </Banner1>
        ) : null}
        <h2 className="text-base font-bold leading-[19px] text-tinta-900">Periksa sebelum menyimpan</h2>
        <RingkasanPenjualan1 baris={baris} jalur={jalur ? labelJalur1(jalur) : ''} pembeli={namaPembeli} tanggal={tanggalPanjang1(hariIni)} totalKg={totalKg} totalNilai={totalNilai} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="catatan-penjualan" className="text-sm font-semibold leading-[17px] text-tinta-500">
            Catatan (boleh dikosongkan)
          </label>
          <input
            id="catatan-penjualan"
            value={catatan}
            maxLength={300}
            disabled={sibuk}
            placeholder="Misalnya: diangkut sore hari"
            onChange={(e) => setCatatan(e.target.value)}
            className="h-14 w-full rounded-r1-14 border-[1.5px] border-tinta-500 bg-kartu p-3.5 text-base text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          />
        </div>
        <Banner1 varian="info">{`Setelah disimpan, stok ${namaStok} berkurang ${kg2(totalKg)} kg.`}</Banner1>
      </div>
      {bilah(
        { label: 'Kembali', onKlik: mundur, nonaktif: sibuk },
        galat?.saleId
          ? { label: 'Lihat penjualan', onKlik: () => router.push(`/app/penjualan/${galat.saleId}`) }
          : galat && !sibuk ? { label: 'Coba lagi', onKlik: kirim } : { label: sibuk ? 'Menyimpan...' : 'Simpan penjualan', onKlik: () => setKonfirmasi(true), nonaktif: sibuk }
      )}
      <DialogKonfirmasi1
        buka={konfirmasi}
        onTutup={() => setKonfirmasi(false)}
        judul="Simpan penjualan?"
        isi={`Stok ${namaStok} berkurang ${kg2(totalKg)} kg. Total ${rp1(totalNilai)} ke ${jalur ? labelJalur1(jalur) : ''}.`}
        labelYa="Ya, simpan"
        labelBatal="Batal"
        sejajar
        sibuk={sibuk}
        onYa={() => {
          setKonfirmasi(false);
          kirim();
        }}
      />
    </>
  );
}

