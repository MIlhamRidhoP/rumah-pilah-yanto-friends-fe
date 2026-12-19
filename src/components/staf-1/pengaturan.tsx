'use client';

import { Saklar1 } from '@/components/anggota-1/umum';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, House, Medal, Users, Wallet } from 'lucide-react';
import { catalogCategoriesForFacilities, type KomunitasDetail, type PaginatedData, type WasteCatalogItemSummary } from '@green-community/types';
import { toast } from 'sonner';
import { AppBarDetail1, Banner1, KeadaanGagal1, KeadaanKosong1, MemuatBaris1, SheetBawah1, Tombol1 } from '@/components/pwa-1';
import { DialogKonfirmasi1 } from '@/components/pwa-1/sheet';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { ApiError } from '@/lib/api-client';
import { formatRupiah } from '@/lib/format';
import { WASTE_FACILITY_LABEL } from '@/lib/labels';
import { SELECTABLE_WASTE_FACILITY_TYPES } from '@/lib/waste-types';
import { SheetKurs1, useKursTerbaru } from './pengaturan-kurs';

/*
 * Pengaturan komunitas Pengurus 1.0 (Daftar 112189, Sheet Syarat tarik 112575, Fasilitas 114392, Lapor Mandiri konfirmasi 115156).
 * Hanya pengaturan yang punya endpoint: syarat tarik (PATCH /withdraw-rule), Lapor Mandiri, fasilitas, batas tanggal mundur
 * (backdateLimitDays) dan batas koreksi Petugas (correctionLimitDays) lewat PATCH /komunitas/:id (angka 1..365); batas koreksi Pengurus dan dua sakelar aturan Pengurus (frame 250028).
 * Profil komunitas (/app/kelola/pengaturan/profil) dan Mode imbalan (/app/kelola/pengaturan/imbalan) punya layar 1.0 sendiri, juga untuk Petugas (hanya lihat, frame 114613 memperlihatkan panah); kelola anggota memakai layar yang sudah ada. Kuota akun staf (Daftar 112189, Sheet 113196, galat batas bawah 115012): maxPetugas/maxPengurus 1..50 atau null (tanpa batas) lewat PATCH /komunitas/:id; hitungan hanya dikirim BE ke Pengurus.
 * Tahap 3-5 (frame 251260): sakelar atur ulang sandi (pengurusCanResetPassword), grup Harga (priceChangeNotify), grup Anomali (anomalyPendingDays, anomalyCorrectionsPerDeposit/PerRecorder,
 * anomalyPaperDiffTolerance), sheet Syarat tarik berbentuk stepper (112575), banner Ditangguhkan (112380), dialog konfirmasi matikan fasilitas (119005; jumlah jenis terdampak dihitung
 * di klien dari GET /waste-catalog), dan tampilan baca-saja Petugas (114613: banner info, tanpa tombol Ubah dan sakelar mati). Pesan 400 BE (kuota di bawah jumlah terpakai) tampil lewat toast.
 */

/** Peran Petugas: kartu dan sakelar baca-saja (frame 114613). */
const BacaSajaCtx = createContext(false);

const MAKS_SYARAT = 52;
const MAKS_HARI = 365;
type KunciBatas = 'backdateLimitDays' | 'correctionLimitDays' | 'pengurusCorrectionLimitDays' | 'cashSettlementReminderDays' | 'unusualWeightKg' | 'anomalyPendingDays';
// Pengingat Setoran Bank dibatasi 1..90 hari oleh BE; batas hari lain 1..365.
const MAKS_PENGINGAT = 90;
// Peringatan berat tidak lazim (Pengurus tahap 4, keputusan No. 9; BE unusualWeightKg 1..1000 kg, bawaan 50) memakai sheet yang sama dengan batas hari, bersatuan kg.
const MAKS_BERAT = 1000;
// Menunggu lama: BE anomalyPendingDays 1..60.
const MAKS_MENUNGGU = 60;
const maksHari = (k: KunciBatas | null) => (k === 'cashSettlementReminderDays' ? MAKS_PENGINGAT : k === 'unusualWeightKg' ? MAKS_BERAT : k === 'anomalyPendingDays' ? MAKS_MENUNGGU : MAKS_HARI);
// Nilai bawaan BE bila komunitas belum menyetel.
const BAWAAN_HARI: Record<KunciBatas, number> = { backdateLimitDays: 14, correctionLimitDays: 7, pengurusCorrectionLimitDays: 365, cashSettlementReminderDays: 14, unusualWeightKg: 50, anomalyPendingDays: 3 };
const TEKS_BATAS: Record<KunciBatas, { judul: string; penjelasan: string; sub: (n: number) => string }> = {
  backdateLimitDays: {
    judul: 'Batas tanggal mundur',
    penjelasan: 'Berapa hari ke belakang tanggal timbang boleh dipilih saat mencatat setoran.',
    sub: (n) => `Tanggal timbang setoran boleh sampai ${n} hari ke belakang.`
  },
  correctionLimitDays: {
    judul: 'Batas koreksi Petugas',
    penjelasan: 'Berapa hari setelah tanggal timbang Petugas masih boleh mengoreksi setoran.',
    sub: (n) => `Petugas boleh mengoreksi setoran sampai ${n} hari sejak ditimbang. Setoran terverifikasi lewat pengajuan.`
  },
  // Frame 250028 (Daftar dengan aturan koreksi dan hapus): PATCH /komunitas/:id { pengurusCorrectionLimitDays } 1..365.
  pengurusCorrectionLimitDays: {
    judul: 'Batas koreksi Pengurus',
    penjelasan: 'Berapa hari setelah tanggal timbang Pengurus masih boleh mengoreksi setoran terverifikasi.',
    sub: (n) => `Pengurus boleh mengoreksi setoran sampai ${n} hari sejak ditimbang.`
  },
  // Usulan 250532: baris Setoran Bank di Perlu tindakan berwarna kuning bila setoran tertua belum dijual lebih dari N hari (BE cashSettlementReminderDays 1..90).
  cashSettlementReminderDays: {
    judul: 'Pengingat Setoran Bank',
    penjelasan: 'Berapa hari setoran tertua boleh belum dijual ke bank sebelum barisnya di Perlu tindakan berwarna kuning.',
    sub: (n) => `Baris di Perlu tindakan berwarna kuning bila setoran tertua belum dijual lebih dari ${n} hari.`
  },
  // Frame 251260 grup Pencatatan (node 251452): label, nilai "50 kg", keterangan.
  unusualWeightKg: {
    judul: 'Peringatan berat tidak lazim',
    penjelasan: 'Pencatat melihat peringatan bila berat satu jenis lebih dari angka ini. Setoran tetap bisa disimpan.',
    sub: (n) => `Pencatat melihat peringatan bila berat satu jenis lebih dari ${n} kg. Setoran tetap bisa disimpan.`
  },
  // Frame 251260 grup Anomali (node 251582).
  anomalyPendingDays: {
    judul: 'Setoran menunggu terlalu lama',
    penjelasan: 'Berapa hari setoran boleh belum diverifikasi sebelum ditandai di Monitoring.',
    sub: (n) => `Ditandai di Monitoring bila setoran belum diverifikasi lebih dari ${n} hari.`
  }
};

type KunciSakelar = 'pengurusCorrectionNeedsApproval' | 'pengurusCanDeleteDeposits' | 'petugasCanRecordCashSettlement' | 'pengurusCanResetPassword' | 'priceChangeNotify';
// Nilai bawaan BE bila komunitas belum menyetel (sama dengan useSetelanPengurus).
const BAWAAN_SAKELAR: Record<KunciSakelar, boolean> = { pengurusCorrectionNeedsApproval: false, pengurusCanDeleteDeposits: true, petugasCanRecordCashSettlement: true, pengurusCanResetPassword: true, priceChangeNotify: false };

// BE tahap 2: batas pencairan (withdrawMinAmount/withdrawMaxAmount, null = tanpa batas) dan pembulatan pembagian Setoran Bank (0|100|500).
const PILIHAN_BULAT: { nilai: number; label: string }[] = [
  { nilai: 0, label: 'Tanpa pembulatan' },
  { nilai: 100, label: 'Rp 100' },
  { nilai: 500, label: 'Rp 500' }
];
const labelBulat = (n: number) => PILIHAN_BULAT.find((p) => p.nilai === n)?.label ?? `Rp ${formatRupiah(n)}`;
const angkaRupiah = (v: string) => Number(v.replace(/\D/g, '').slice(0, 12)) || 0;
const teksBatasPencairan = (min?: number | null, maks?: number | null) =>
  typeof min === 'number' || typeof maks === 'number' ? `${typeof min === 'number' ? `Rp ${formatRupiah(min)}` : 'Tanpa minimal'} – ${typeof maks === 'number' ? `Rp ${formatRupiah(maks)}` : 'tanpa maksimal'}` : 'Tanpa batas';

/** Kartu / Pengaturan (frame 250147): putih, radius 20, bayangan kartu, padding 16, jarak 8; label 14/700 tinta/500 + Ubah, nilai 22/700, sub 14. */
function KartuPengaturan1({ judul, nilai, sub, onUbah }: { judul: string; nilai: string; sub: string; onUbah: () => void }) {
  const bacaSaja = useContext(BacaSajaCtx);
  return (
    <div className="flex flex-col gap-2 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
      <div className="flex min-h-[44px] items-center justify-between gap-3">
        <span className="min-w-0 flex-1 text-sm font-bold text-tinta-500">{judul}</span>
        {bacaSaja ? null : (
          <button
            type="button"
            onClick={onUbah}
            aria-label={`Ubah ${judul}`}
            className="min-h-11 rounded-full px-3 text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          >
            Ubah
          </button>
        )}
      </div>
      <p className="text-[22px] font-bold leading-[27px] text-tinta-900">{nilai}</p>
      <p className="text-sm text-tinta-500">{sub}</p>
    </div>
  );
}
const LABEL_IMBALAN: Record<string, string> = { POINTS: 'Poin', RUPIAH: 'Rupiah', BOTH: 'Poin dan Rupiah' };

/** Judul grup 14/700 tinta/500 lalu kartu terpisah berjarak 12 (frame 250147). */
function Kelompok1({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-bold text-tinta-500">{judul}</h2>
      {children}
    </section>
  );
}

/** Baris / Akun (frame 250147): kartu putih radius 20 + bayangan, lingkar ikon 36 daun/100, label 16/600, nilai 14, panah. */
function BarisNilai1({ judul, nilai, href, onClick, ikon, tetapTaut }: { judul: string; nilai?: string; href?: string; onClick?: () => void; ikon?: React.ReactNode; /** Tetap berupa tautan walau baca-saja (Kelola anggota). */ tetapTaut?: boolean }) {
  const bacaSaja = useContext(BacaSajaCtx) && !tetapTaut;
  const isi = (
    <>
      {ikon ? (
        <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-daun-100 text-tinta-900">
          {ikon}
        </span>
      ) : null}
      <span className="shrink-0 whitespace-nowrap text-base font-semibold text-tinta-900">{judul}</span>
      {/* Nilai panjang (mis. nama komunitas) dipotong agar judul tetap satu baris. */}
      <span className="min-w-0 flex-1 truncate text-right text-sm text-tinta-500">{nilai ?? ''}</span>
      {bacaSaja ? null : <ChevronRight className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />}
    </>
  );
  const kelas = 'flex min-h-14 w-full items-center gap-3 rounded-r1-20 bg-kartu px-4 py-2 text-left shadow-r1-kartu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700';
  if (bacaSaja) return <div className={kelas}>{isi}</div>;
  return href ? (
    <Link href={href} className={kelas}>
      {isi}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={kelas}>
      {isi}
    </button>
  );
}

/** Kartu sakelar (frame 250147 "kartu Lapor Mandiri"): label 16/700, sub 14, sakelar di kanan. `polos` = tanpa kartu (di dalam sheet). */
function BarisSakelar1({ judul, sub, aktif, disabled, onUbah, polos }: { judul: string; sub?: string; aktif: boolean; disabled?: boolean; onUbah: (v: boolean) => void; polos?: boolean }) {
  const bacaSaja = useContext(BacaSajaCtx);
  return (
    <div className={polos ? 'flex min-h-[56px] items-center gap-3 py-2' : 'flex min-h-[56px] items-center gap-3 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu'}>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold text-tinta-900">{judul}</span>
        {sub ? <span className="block text-sm text-tinta-500">{sub}</span> : null}
      </span>
      {/* Saklar 1.0 (node 23564): target sentuh 44; menggantikan Switch lama (tinggi 24). */}
      <Saklar1 nyala={aktif} nonaktif={disabled || bacaSaja} onUbah={onUbah} aria-label={judul} />
    </div>
  );
}

const MAKS_KUOTA = 50;

/** Isian kuota satu peran (Sheet 113196/115012): label terpakai, stepper -/+ (1..50), galat batas bawah, sakelar Tanpa batas. */
function BarisKuota1({ peran, terpakai, nilai, tanpa, bawah, onNilai, onTanpa }: { peran: string; terpakai: number; nilai: number; tanpa: boolean; bawah: boolean; onNilai: (n: number) => void; onTanpa: (v: boolean) => void }) {
  const tombol = 'flex h-11 w-11 items-center justify-center rounded-full border border-pasir-200 bg-kartu text-xl font-bold text-tinta-900 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700';
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-bold text-tinta-900">
        {peran} · terpakai {terpakai} akun
      </p>
      <div className="flex items-center justify-between gap-3">
        <button type="button" aria-label={`Kurangi kuota ${peran}`} disabled={tanpa || nilai <= 1} onClick={() => onNilai(nilai - 1)} className={tombol}>
          −
        </button>
        <p className="text-center text-base font-bold text-tinta-900" aria-live="polite">
          {tanpa ? 'Tanpa batas' : `${nilai} akun ${peran}`}
        </p>
        <button type="button" aria-label={`Tambah kuota ${peran}`} disabled={tanpa || nilai >= MAKS_KUOTA} onClick={() => onNilai(nilai + 1)} className={tombol}>
          +
        </button>
      </div>
      {bawah ? <p className="text-sm text-bahaya-600">Tidak boleh kurang dari jumlah akun yang sudah ada.</p> : null}
      <BarisSakelar1 polos judul="Tanpa batas" sub={tanpa ? 'Aktif' : 'Nonaktif'} aktif={tanpa} onUbah={onTanpa} />
    </div>
  );
}

export function PengaturanStaf1() {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const pengurus = membership?.role === 'PENGURUS';
  const petugas = membership?.role === 'PETUGAS';
  const detail = useKomunitasDetail(komunitasId, { enabled: pengurus || petugas });
  const d = detail.data;
  const [sheetSyarat, setSheetSyarat] = useState(false);
  // Kurs rupiah ke poin: sheet bisa dibuka langsung lewat ?kurs=1 (tautan dari Mode imbalan / bookmark). Komponen ini dipasang di dalam <Suspense> oleh page.tsx.
  const params = useSearchParams();
  const [sheetKurs, setSheetKurs] = useState(false);
  const kurs = useKursTerbaru(komunitasId, pengurus || petugas);
  useEffect(() => {
    if (params.get('kurs') === '1' && pengurus) {
      setSheetKurs(true);
      router.replace('/app/kelola/pengaturan');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, pengurus]);
  const [teksSyarat, setTeksSyarat] = useState('');
  const [konfirmasiMati, setKonfirmasiMati] = useState(false);
  const [sheetBatas, setSheetBatas] = useState<KunciBatas | null>(null);
  const [teksBatas, setTeksBatas] = useState('');
  const [sheetBatasCair, setSheetBatasCair] = useState(false);
  const [teksMin, setTeksMin] = useState('');
  const [teksMaks, setTeksMaks] = useState('');
  const [sheetBulat, setSheetBulat] = useState(false);
  const [pilihBulat, setPilihBulat] = useState(100);
  const [sheetKoreksi, setSheetKoreksi] = useState(false);
  const [teksKoreksi, setTeksKoreksi] = useState({ setoran: '', pencatat: '' });
  const [sheetSelisih, setSheetSelisih] = useState(false);
  const [teksSelisih, setTeksSelisih] = useState('');
  const [matikanFasilitas, setMatikanFasilitas] = useState<string | null>(null);
  const [sheetKuota, setSheetKuota] = useState(false);
  const [kuota, setKuota] = useState<{ p: number; pTanpa: boolean; g: number; gTanpa: boolean }>({ p: 3, pTanpa: false, g: 2, gTanpa: false });

  useEffect(() => {
    if (sheetSyarat) setTeksSyarat(String(d?.withdrawMinDeposits ?? 0));
  }, [sheetSyarat, d?.withdrawMinDeposits]);

  useEffect(() => {
    if (sheetBatas) setTeksBatas(String(d?.[sheetBatas] ?? BAWAAN_HARI[sheetBatas]));
  }, [sheetBatas, d]);

  // Isian dimuat sekali saat sheet dibuka; refetch latar tidak menimpa ketikan.
  useEffect(() => {
    if (!sheetBatasCair) return;
    setTeksMin(typeof d?.withdrawMinAmount === 'number' ? String(d.withdrawMinAmount) : '');
    setTeksMaks(typeof d?.withdrawMaxAmount === 'number' ? String(d.withdrawMaxAmount) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetBatasCair]);

  useEffect(() => {
    if (!sheetKoreksi) return;
    setTeksKoreksi({ setoran: String(d?.anomalyCorrectionsPerDeposit ?? 2), pencatat: String(d?.anomalyCorrectionsPerRecorder ?? 3) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetKoreksi]);

  useEffect(() => {
    if (!sheetSelisih) return;
    setTeksSelisih(String(d?.anomalyPaperDiffTolerance ?? 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetSelisih]);

  useEffect(() => {
    if (!sheetBulat) return;
    setPilihBulat(d?.cashSettlementRounding ?? 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetBulat]);

  useEffect(() => {
    if (!sheetKuota) return;
    setKuota({
      p: d?.maxPetugas ?? Math.max(d?.petugasCount ?? 1, 1),
      pTanpa: d?.maxPetugas === null,
      g: d?.maxPengurus ?? Math.max(d?.pengurusCount ?? 1, 1),
      gTanpa: d?.maxPengurus === null
    });
    // Hanya saat sheet dibuka; refetch latar tidak boleh menimpa isian.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetKuota]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['komunitas-detail', komunitasId] });
  const galat = (pesan: string) => (e: unknown) => toast.error(e instanceof ApiError ? e.message : pesan);

  const nilaiSyarat = Number(teksSyarat);
  const syaratSah = teksSyarat.trim() !== '' && Number.isInteger(nilaiSyarat) && nilaiSyarat >= 0 && nilaiSyarat <= MAKS_SYARAT;
  const syarat = useMutation({
    mutationFn: () => api(`/komunitas/${komunitasId}/withdraw-rule`, { method: 'PATCH', body: { withdrawMinDeposits: nilaiSyarat } }),
    onSuccess: () => {
      toast.success('Syarat tarik diperbarui');
      setSheetSyarat(false);
      void refresh();
    },
    onError: galat('Gagal menyimpan syarat tarik')
  });
  const nilaiBatas = Number(teksBatas);
  const batasSah = teksBatas.trim() !== '' && Number.isInteger(nilaiBatas) && nilaiBatas >= 1 && nilaiBatas <= maksHari(sheetBatas);
  const batas = useMutation({
    mutationFn: (kunci: KunciBatas) => api(`/komunitas/${komunitasId}`, { method: 'PATCH', body: { [kunci]: nilaiBatas } }),
    onSuccess: (_r, kunci) => {
      toast.success(`${TEKS_BATAS[kunci].judul} diperbarui`);
      setSheetBatas(null);
      void refresh();
    },
    onError: galat('Gagal menyimpan batas hari')
  });
  // Kosong = tanpa batas (null). Validasi FE: minimal tidak boleh melebihi maksimal; BE tetap menolak 400.
  const nilaiMin = teksMin.trim() === '' ? null : angkaRupiah(teksMin);
  const nilaiMaks = teksMaks.trim() === '' ? null : angkaRupiah(teksMaks);
  const batasCairSalah = nilaiMin !== null && nilaiMaks !== null && nilaiMin > nilaiMaks;
  const batasCair = useMutation({
    mutationFn: () => api(`/komunitas/${komunitasId}`, { method: 'PATCH', body: { withdrawMinAmount: nilaiMin, withdrawMaxAmount: nilaiMaks } }),
    onSuccess: () => {
      toast.success('Batas pencairan diperbarui');
      setSheetBatasCair(false);
      void refresh();
    },
    onError: galat('Gagal menyimpan batas pencairan')
  });
  const bulat = useMutation({
    mutationFn: (nilai: number) => api(`/komunitas/${komunitasId}`, { method: 'PATCH', body: { cashSettlementRounding: nilai } }),
    onSuccess: () => {
      toast.success('Pembulatan pembagian uang diperbarui');
      setSheetBulat(false);
      void refresh();
    },
    onError: galat('Gagal menyimpan pembulatan')
  });
  const nilaiKorSetoran = Number(teksKoreksi.setoran);
  const nilaiKorPencatat = Number(teksKoreksi.pencatat);
  const koreksiSah = teksKoreksi.setoran.trim() !== '' && Number.isInteger(nilaiKorSetoran) && nilaiKorSetoran >= 1 && nilaiKorSetoran <= 20 && teksKoreksi.pencatat.trim() !== '' && Number.isInteger(nilaiKorPencatat) && nilaiKorPencatat >= 1 && nilaiKorPencatat <= 100;
  const koreksi = useMutation({
    mutationFn: () => api(`/komunitas/${komunitasId}`, { method: 'PATCH', body: { anomalyCorrectionsPerDeposit: nilaiKorSetoran, anomalyCorrectionsPerRecorder: nilaiKorPencatat } }),
    onSuccess: () => {
      toast.success('Batas koreksi berulang diperbarui');
      setSheetKoreksi(false);
      void refresh();
    },
    onError: galat('Gagal menyimpan batas koreksi berulang')
  });
  const nilaiSelisih = angkaRupiah(teksSelisih);
  const selisihSah = teksSelisih.trim() !== '' && nilaiSelisih >= 0 && nilaiSelisih <= 10_000_000;
  const selisih = useMutation({
    mutationFn: () => api(`/komunitas/${komunitasId}`, { method: 'PATCH', body: { anomalyPaperDiffTolerance: nilaiSelisih } }),
    onSuccess: () => {
      toast.success('Batas selisih total kertas diperbarui');
      setSheetSelisih(false);
      void refresh();
    },
    onError: galat('Gagal menyimpan batas selisih total kertas')
  });
  // S12: jumlah jenis aktif yang tidak bisa dipilih lagi bila fasilitas dimatikan = jenis di kategori yang hanya ditanggung fasilitas itu. Dihitung di klien dari GET /waste-catalog.
  const katalog = useQuery({
    queryKey: ['waste-catalog', komunitasId, 'pengaturan-fasilitas'],
    queryFn: () => api<PaginatedData<WasteCatalogItemSummary>>('/waste-catalog', { query: { komunitasId, pageSize: 100 } }),
    enabled: !!komunitasId && pengurus && matikanFasilitas !== null
  });
  const jenisTerdampak = useMemo(() => {
    if (!matikanFasilitas || !katalog.data) return null;
    const sisa = new Set<string>(catalogCategoriesForFacilities((d?.facilities ?? []).filter((x) => x !== matikanFasilitas)));
    const hilang = new Set<string>(catalogCategoriesForFacilities([matikanFasilitas]).filter((c) => !sisa.has(c)));
    return katalog.data.items.filter((i) => i.status !== 'ARCHIVED' && hilang.has(i.category)).length;
  }, [matikanFasilitas, katalog.data, d?.facilities]);
  const petugasCount = d?.petugasCount ?? 0;
  const pengurusCount = d?.pengurusCount ?? 0;
  // Frame 115012: nilai di bawah jumlah akun aktif menampilkan galat batas bawah dan Simpan mati.
  const pBawah = !kuota.pTanpa && kuota.p < petugasCount;
  const gBawah = !kuota.gTanpa && kuota.g < pengurusCount;
  const simpanKuota = useMutation({
    mutationFn: () => api(`/komunitas/${komunitasId}`, { method: 'PATCH', body: { maxPetugas: kuota.pTanpa ? null : kuota.p, maxPengurus: kuota.gTanpa ? null : kuota.g } }),
    onSuccess: () => {
      toast.success('Kuota akun staf diperbarui');
      setSheetKuota(false);
      void refresh();
    },
    onError: galat('Gagal menyimpan kuota akun staf')
  });
  const teksKuota = (n: number, maks: number | null | undefined) => (maks === null ? `${n}, tanpa batas` : `${n} dari ${maks ?? '-'}`);
  const hariBatas = (k: KunciBatas) => d?.[k] ?? BAWAAN_HARI[k];
  const lapor = useMutation({
    mutationFn: (selfReportEnabled: boolean) => api(`/komunitas/${komunitasId}`, { method: 'PATCH', body: { selfReportEnabled } }),
    onSuccess: (_r, aktif) => {
      toast.success(aktif ? 'Lapor Mandiri diaktifkan' : 'Lapor Mandiri dimatikan');
      setKonfirmasiMati(false);
      void refresh();
    },
    onError: galat('Gagal mengubah Lapor Mandiri')
  });
  // Sakelar aturan koreksi/hapus Pengurus: optimistis (cache detail langsung diubah), dikembalikan bila BE menolak.
  const kunciDetail = ['komunitas-detail', komunitasId];
  const sakelar = useMutation({
    mutationFn: ({ kunci, nilai }: { kunci: KunciSakelar; nilai: boolean }) => api(`/komunitas/${komunitasId}`, { method: 'PATCH', body: { [kunci]: nilai } }),
    onMutate: async ({ kunci, nilai }) => {
      await queryClient.cancelQueries({ queryKey: kunciDetail });
      const sebelum = queryClient.getQueryData<KomunitasDetail>(kunciDetail);
      if (sebelum) queryClient.setQueryData<KomunitasDetail>(kunciDetail, { ...sebelum, [kunci]: nilai });
      return { sebelum };
    },
    onError: (e, _v, konteks) => {
      if (konteks?.sebelum) queryClient.setQueryData(kunciDetail, konteks.sebelum);
      toast.error(e instanceof ApiError ? e.message : 'Gagal menyimpan aturan');
    },
    onSettled: () => void refresh()
  });
  const nilaiSakelar = (k: KunciSakelar) => d?.[k] ?? BAWAAN_SAKELAR[k];
  const fasilitas = useMutation({
    mutationFn: (facilities: string[]) => api(`/komunitas/${komunitasId}`, { method: 'PATCH', body: { facilities } }),
    onSuccess: () => void refresh(),
    onError: galat('Gagal menyimpan fasilitas')
  });

  const ubahFasilitas = (f: string, nyala: boolean) => {
    const sekarang = d?.facilities ?? [];
    const baru = nyala ? [...sekarang, f] : sekarang.filter((x) => x !== f);
    if (baru.length === 0) {
      toast.error('Minimal satu jenis sampah harus aktif');
      return;
    }
    if (!nyala) {
      setMatikanFasilitas(f);
      return;
    }
    fasilitas.mutate(baru);
  };

  // Petugas 1.0 (frame 114613): tampilan yang sama dengan Pengurus, baca-saja (BacaSajaCtx): tanpa tombol Ubah, sakelar mati, dan banner info.
  if (membership && !pengurus && !petugas) {
    return (
      <div>
        <AppBarDetail1 judul="Pengaturan komunitas" onKembali={() => router.push('/app/akun')} />
        <div className="px-4">
          <KeadaanKosong1 judul="Tanpa hak ubah" keterangan="Pengaturan komunitas hanya bisa dibuka oleh Pengurus." />
        </div>
      </div>
    );
  }

  return (
    <BacaSajaCtx.Provider value={petugas}>
    <div>
      <AppBarDetail1 judul="Pengaturan komunitas" onKembali={() => router.push('/app/akun')} />
      <div className="flex flex-col gap-3 px-4 pb-8 pt-1.5">
        {detail.isLoading || !membership ? (
          <MemuatBaris1 jumlah={5} tinggi={56} label="Memuat pengaturan" />
        ) : detail.isError || !d ? (
          <KeadaanGagal1 judul="Pengaturan belum bisa dimuat" keterangan="Periksa sambungan, lalu coba lagi." onCobaLagi={() => void detail.refetch()} />
        ) : (
          <>
            {petugas ? <Banner1 varian="info">Anda hanya bisa melihat setelan ini. Hanya Pengurus yang bisa mengubahnya.</Banner1> : null}
            {d.suspendedAt ? (
              <Banner1 varian="peringatan">
                Komunitas ditangguhkan sejak {new Date(d.suspendedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}. Setoran, verifikasi, kode QR, dan Pasar berhenti sementara. Hubungi admin untuk membukanya kembali.
              </Banner1>
            ) : null}
            <p className="text-sm text-tinta-500">
              {d.name} · {d.memberCount ?? 0} anggota
            </p>

            <Kelompok1 judul="Profil">
              <BarisNilai1 judul="Profil komunitas" nilai={d.name} href="/app/kelola/pengaturan/profil" tetapTaut ikon={<House className="h-6 w-6" />} />
              <BarisNilai1 judul="Lambang dan level" href="/app/kelola/pengaturan/lambang" tetapTaut ikon={<Medal className="h-6 w-6" />} />
            </Kelompok1>

            <Kelompok1 judul="Imbalan dan tabungan">
              <BarisNilai1 judul="Mode imbalan" nilai={LABEL_IMBALAN[d.rewardDisplay] ?? ''} href="/app/kelola/pengaturan/imbalan" tetapTaut ikon={<Wallet className="h-6 w-6" />} />
              <KartuPengaturan1
                judul="Kurs rupiah ke poin"
                nilai={kurs.isLoading ? 'Memuat...' : kurs.terbaru ? `Rp ${formatRupiah(kurs.terbaru.rupiahPerPoint)} per poin` : 'Belum diatur'}
                sub="Dipakai mengubah saldo Rupiah warga menjadi poin saat komunitas beralih ke mode Poin saja."
                onUbah={() => setSheetKurs(true)}
              />
              <KartuPengaturan1
                judul="Syarat tarik tabungan"
                nilai={d.withdrawMinDeposits ? `${d.withdrawMinDeposits} kali setor` : 'Tanpa syarat'}
                sub={
                  d.withdrawMinDeposits
                    ? `Berlaku untuk ${d.memberCount ?? 0} anggota. Perlu ${d.withdrawMinDeposits} setoran terverifikasi sebelum menarik.`
                    : `Berlaku untuk ${d.memberCount ?? 0} anggota. Tidak ada syarat jumlah setoran sebelum menarik.`
                }
                onUbah={() => setSheetSyarat(true)}
              />
              <KartuPengaturan1
                judul="Batas pencairan"
                nilai={teksBatasPencairan(d.withdrawMinAmount, d.withdrawMaxAmount)}
                sub="Minimal dan maksimal rupiah per pengajuan pencairan. Kosongkan bila tanpa batas."
                onUbah={() => setSheetBatasCair(true)}
              />
            </Kelompok1>

            {/* Frame 250147 menyatukan butir Setoran Bank ke grup Setoran; "Pengingat Setoran Bank" tidak ada di frame tetapi BE-nya ada, jadi tetap di akhir grup. */}
            <Kelompok1 judul="Setoran">
              <KartuPengaturan1
                judul={TEKS_BATAS.backdateLimitDays.judul}
                nilai={`${hariBatas('backdateLimitDays')} hari`}
                sub={TEKS_BATAS.backdateLimitDays.sub(hariBatas('backdateLimitDays'))}
                onUbah={() => setSheetBatas('backdateLimitDays')}
              />
              <KartuPengaturan1
                judul={TEKS_BATAS.correctionLimitDays.judul}
                nilai={`${hariBatas('correctionLimitDays')} hari`}
                sub={TEKS_BATAS.correctionLimitDays.sub(hariBatas('correctionLimitDays'))}
                onUbah={() => setSheetBatas('correctionLimitDays')}
              />
              <KartuPengaturan1
                judul={TEKS_BATAS.pengurusCorrectionLimitDays.judul}
                nilai={`${hariBatas('pengurusCorrectionLimitDays')} hari`}
                sub={TEKS_BATAS.pengurusCorrectionLimitDays.sub(hariBatas('pengurusCorrectionLimitDays'))}
                onUbah={() => setSheetBatas('pengurusCorrectionLimitDays')}
              />
              <BarisSakelar1
                judul="Lapor Mandiri warga"
                sub="Warga boleh melapor setoran sendiri."
                aktif={!!d.selfReportEnabled}
                disabled={lapor.isPending}
                onUbah={(v) => (v ? lapor.mutate(true) : setKonfirmasiMati(true))}
              />
              <BarisSakelar1
                judul="Koreksi Pengurus perlu disetujui"
                sub="Koreksi setoran terverifikasi disetujui Pengurus lain. Berlaku bila ada 2 Pengurus atau lebih."
                aktif={nilaiSakelar('pengurusCorrectionNeedsApproval')}
                onUbah={(v) => sakelar.mutate({ kunci: 'pengurusCorrectionNeedsApproval', nilai: v })}
              />
              <BarisSakelar1
                judul="Pengurus boleh menghapus setoran"
                sub="Alasan wajib. Ditolak bila saldo atau poin jadi minus."
                aktif={nilaiSakelar('pengurusCanDeleteDeposits')}
                onUbah={(v) => sakelar.mutate({ kunci: 'pengurusCanDeleteDeposits', nilai: v })}
              />
              <KartuPengaturan1
                judul="Pembulatan pembagian uang"
                nilai={labelBulat(d.cashSettlementRounding ?? 100)}
                sub="Uang Setoran Bank dibagi ke anggota dengan pembulatan ini. Sisa pembulatan masuk kas komunitas."
                onUbah={() => setSheetBulat(true)}
              />
              <BarisSakelar1
                judul="Petugas boleh mencatat Setoran Bank"
                sub="Batal penyelesaian tetap hanya Pengurus."
                aktif={nilaiSakelar('petugasCanRecordCashSettlement')}
                onUbah={(v) => sakelar.mutate({ kunci: 'petugasCanRecordCashSettlement', nilai: v })}
              />
              <KartuPengaturan1
                judul={TEKS_BATAS.cashSettlementReminderDays.judul}
                nilai={`${hariBatas('cashSettlementReminderDays')} hari`}
                sub={TEKS_BATAS.cashSettlementReminderDays.sub(hariBatas('cashSettlementReminderDays'))}
                onUbah={() => setSheetBatas('cashSettlementReminderDays')}
              />
            </Kelompok1>

            <Kelompok1 judul="Anggota dan staf">
              {d.petugasCount !== undefined && d.pengurusCount !== undefined && d.maxPetugas !== undefined && d.maxPengurus !== undefined ? (
                <KartuPengaturan1
                  judul="Kuota akun staf"
                  nilai={`Petugas ${teksKuota(d.petugasCount, d.maxPetugas)}`}
                  sub={`Pengurus ${teksKuota(d.pengurusCount, d.maxPengurus)}. Tombol tambah mati bila kuota penuh.`}
                  onUbah={() => setSheetKuota(true)}
                />
              ) : null}
              <BarisSakelar1
                judul="Pengurus boleh mengatur ulang sandi anggota"
                sub="Untuk Anggota dan Petugas yang lupa sandi. Sandi sementara tampil sekali."
                aktif={nilaiSakelar('pengurusCanResetPassword')}
                onUbah={(v) => sakelar.mutate({ kunci: 'pengurusCanResetPassword', nilai: v })}
              />
              <BarisNilai1 judul="Kelola anggota" nilai={`${d.memberCount ?? 0} anggota`} href="/app/anggota" ikon={<Users className="h-6 w-6" />} tetapTaut />
            </Kelompok1>

            {/* Frame 250147 memakai satu baris "Fasilitas aktif" ke layar sendiri (114392); sakelar fasilitas tetap di sini sampai layar itu ada. */}
            <Kelompok1 judul="Fasilitas">
              {SELECTABLE_WASTE_FACILITY_TYPES.map((f) => (
                <BarisSakelar1
                  key={f}
                  judul={WASTE_FACILITY_LABEL[f] ?? f}
                  aktif={d.facilities.includes(f)}
                  disabled={fasilitas.isPending}
                  onUbah={(v) => ubahFasilitas(f, v)}
                />
              ))}
            </Kelompok1>

            {/* Frame 251260 (node 251450): grup Pencatatan setelah Fasilitas. */}
            <Kelompok1 judul="Pencatatan">
              <KartuPengaturan1
                judul={TEKS_BATAS.unusualWeightKg.judul}
                nilai={`${hariBatas('unusualWeightKg')} kg`}
                sub={TEKS_BATAS.unusualWeightKg.sub(hariBatas('unusualWeightKg'))}
                onUbah={() => setSheetBatas('unusualWeightKg')}
              />
            </Kelompok1>

            {/* Frame 251260 grup Harga (node 251515) dan Anomali (node 251580). */}
            <Kelompok1 judul="Harga">
              <BarisSakelar1
                judul="Kabari anggota saat harga berubah"
                sub="Anggota mendapat pemberitahuan saat harga jenis sampah berubah."
                aktif={nilaiSakelar('priceChangeNotify')}
                onUbah={(v) => sakelar.mutate({ kunci: 'priceChangeNotify', nilai: v })}
              />
            </Kelompok1>

            <Kelompok1 judul="Anomali">
              <KartuPengaturan1
                judul={TEKS_BATAS.anomalyPendingDays.judul}
                nilai={`${hariBatas('anomalyPendingDays')} hari`}
                sub={TEKS_BATAS.anomalyPendingDays.sub(hariBatas('anomalyPendingDays'))}
                onUbah={() => setSheetBatas('anomalyPendingDays')}
              />
              <KartuPengaturan1
                judul="Koreksi berulang"
                nilai={`${d.anomalyCorrectionsPerDeposit ?? 2} per setoran · ${d.anomalyCorrectionsPerRecorder ?? 3} per pencatat/30 hari`}
                sub={`Ditandai bila satu setoran dikoreksi ${d.anomalyCorrectionsPerDeposit ?? 2} kali, atau satu pencatat mengoreksi ${d.anomalyCorrectionsPerRecorder ?? 3} kali dalam 30 hari.`}
                onUbah={() => setSheetKoreksi(true)}
              />
              <KartuPengaturan1
                judul="Selisih total kertas"
                nilai={`Rp ${formatRupiah(d.anomalyPaperDiffTolerance ?? 0)}`}
                sub="Ditandai bila total di catatan kertas berbeda dari total aplikasi lebih dari batas ini."
                onUbah={() => setSheetSelisih(true)}
              />
            </Kelompok1>
          </>
        )}
      </div>

      <SheetKurs1 buka={sheetKurs} onTutup={() => setSheetKurs(false)} komunitasId={komunitasId} />

      <SheetBawah1 buka={sheetSyarat} onTutup={() => setSheetSyarat(false)} judul="Syarat tarik tabungan" deskripsi={`Setoran terverifikasi yang dibutuhkan sebelum anggota menarik tabungan. Berlaku untuk ${d?.memberCount ?? 0} anggota.`}>
        <div className="flex items-center justify-between gap-3" role="group" aria-label="Jumlah setoran minimal">
          <button type="button" aria-label="Kurangi" disabled={!syaratSah || nilaiSyarat <= 0} onClick={() => setTeksSyarat(String(Math.max(0, nilaiSyarat - 1)))} className="flex h-14 w-14 items-center justify-center rounded-full border border-pasir-200 bg-kartu text-2xl font-bold text-tinta-900 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
            −
          </button>
          <p className="flex flex-col items-center text-center" aria-live="polite">
            <span className="text-[40px] font-bold leading-[48px] text-tinta-900">{syaratSah ? nilaiSyarat : 0}</span>
            <span className="text-sm text-tinta-500">kali setor terverifikasi</span>
          </p>
          <button type="button" aria-label="Tambah" disabled={nilaiSyarat >= MAKS_SYARAT} onClick={() => setTeksSyarat(String(Math.min(MAKS_SYARAT, (syaratSah ? nilaiSyarat : 0) + 1)))} className="flex h-14 w-14 items-center justify-center rounded-full border border-pasir-200 bg-kartu text-2xl font-bold text-tinta-900 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
            +
          </button>
        </div>
        <p className="text-sm text-tinta-500">Berlaku untuk penarikan berikutnya. Setoran dan saldo yang sudah ada tidak berubah. Isi 0 untuk tanpa syarat.</p>
        <div className="flex gap-3 pt-1">
          <Tombol1 varian="garis" className="flex-1 px-4" onClick={() => setSheetSyarat(false)}>
            Batal
          </Tombol1>
          <Tombol1 className="flex-1 px-4" disabled={!syaratSah || syarat.isPending} onClick={() => syarat.mutate()}>
            {syarat.isPending ? 'Menyimpan...' : 'Simpan'}
          </Tombol1>
        </div>
      </SheetBawah1>

      <SheetBawah1 buka={sheetBatasCair} onTutup={() => setSheetBatasCair(false)} judul="Batas pencairan" deskripsi="Nominal minimal dan maksimal per pengajuan pencairan. Kosongkan isian bila tanpa batas.">
        {([
          { id: 'batas-min', label: 'Minimal per pengajuan (opsional)', nilai: teksMin, ubah: setTeksMin },
          { id: 'batas-maks', label: 'Maksimal per pengajuan (opsional)', nilai: teksMaks, ubah: setTeksMaks }
        ] as const).map((f) => (
          <label key={f.id} htmlFor={f.id} className="flex flex-col gap-1">
            <span className="text-sm font-bold text-tinta-900">{f.label}</span>
            <span className="flex h-12 items-center gap-2 rounded-r1-16 border border-pasir-200 bg-kartu px-3 focus-within:ring-2 focus-within:ring-hutan-700">
              <span aria-hidden="true" className="text-base font-bold text-tinta-500">Rp</span>
              <input
                id={f.id}
                inputMode="numeric"
                placeholder="Tanpa batas"
                value={f.nilai.trim() === '' ? '' : formatRupiah(angkaRupiah(f.nilai))}
                onChange={(e) => f.ubah(e.target.value.replace(/\D/g, '').slice(0, 12))}
                aria-invalid={batasCairSalah || undefined}
                className="h-full min-w-0 flex-1 bg-transparent text-base text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none"
              />
            </span>
          </label>
        ))}
        {batasCairSalah ? <p role="alert" className="text-sm text-bahaya-600">Minimal tidak boleh lebih besar dari maksimal.</p> : null}
        <Banner1 varian="info">Berlaku untuk pengajuan dan pencatatan pencairan baru. Pengajuan yang sudah masuk tidak berubah.</Banner1>
        <Tombol1 disabled={batasCairSalah || batasCair.isPending} onClick={() => batasCair.mutate()}>
          {batasCair.isPending ? 'Menyimpan...' : 'Simpan'}
        </Tombol1>
        <Tombol1 varian="teks" onClick={() => setSheetBatasCair(false)}>
          Batal
        </Tombol1>
      </SheetBawah1>

      <SheetBawah1 buka={sheetBulat} onTutup={() => setSheetBulat(false)} judul="Pembulatan pembagian uang" deskripsi="Bagian tiap anggota pada Setoran Bank dibulatkan ke bawah. Sisa pembulatan masuk kas komunitas.">
        <div role="radiogroup" aria-label="Pembulatan pembagian uang" className="flex flex-col gap-2">
          {PILIHAN_BULAT.map((p) => (
            <button
              key={p.nilai}
              type="button"
              role="radio"
              aria-checked={pilihBulat === p.nilai}
              onClick={() => setPilihBulat(p.nilai)}
              className={`flex min-h-[56px] items-center gap-3 rounded-r1-16 border-[1.5px] bg-kartu px-4 text-left text-base font-bold text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 ${pilihBulat === p.nilai ? 'border-hutan-700' : 'border-krem-200'}`}
            >
              <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${pilihBulat === p.nilai ? 'border-hutan-700' : 'border-tinta-500'}`}>
                {pilihBulat === p.nilai ? <span className="h-3 w-3 rounded-full bg-hutan-700" /> : null}
              </span>
              {p.label}
            </button>
          ))}
        </div>
        <Tombol1 disabled={bulat.isPending} onClick={() => bulat.mutate(pilihBulat)}>
          {bulat.isPending ? 'Menyimpan...' : 'Simpan'}
        </Tombol1>
        <Tombol1 varian="teks" onClick={() => setSheetBulat(false)}>
          Batal
        </Tombol1>
      </SheetBawah1>

      <SheetBawah1
        buka={sheetBatas !== null}
        onTutup={() => setSheetBatas(null)}
        judul={sheetBatas ? TEKS_BATAS[sheetBatas].judul : ''}
        deskripsi={sheetBatas ? TEKS_BATAS[sheetBatas].penjelasan : undefined}
      >
        <label className="flex flex-col gap-1">
          <span className="text-sm font-bold text-tinta-900">{sheetBatas === 'unusualWeightKg' ? 'Jumlah kg' : 'Jumlah hari'} (1 sampai {maksHari(sheetBatas)})</span>
          <input
            inputMode="numeric"
            value={teksBatas}
            onChange={(e) => setTeksBatas(e.target.value.replace(/\D/g, '').slice(0, 4))}
            className="h-12 rounded-r1-16 border border-pasir-200 bg-kartu px-3 text-base text-tinta-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          />
        </label>
        {!batasSah ? <p className="text-sm text-bahaya-600">Isi angka bulat 1 sampai {maksHari(sheetBatas)}.</p> : null}
        <Banner1 varian="info">{sheetBatas === 'unusualWeightKg' ? 'Berlaku untuk pencatatan berikutnya. Setoran yang sudah tercatat tidak berubah.' : 'Berlaku untuk setoran baru. Setoran yang sudah tercatat tidak berubah.'}</Banner1>
        <Tombol1 disabled={!batasSah || batas.isPending || !sheetBatas} onClick={() => sheetBatas && batas.mutate(sheetBatas)}>
          {batas.isPending ? 'Menyimpan...' : 'Simpan'}
        </Tombol1>
        <Tombol1 varian="teks" onClick={() => setSheetBatas(null)}>
          Batal
        </Tombol1>
      </SheetBawah1>

      <SheetBawah1 buka={sheetKuota} onTutup={() => setSheetKuota(false)} judul="Kuota akun staf" deskripsi="Batas jumlah akun aktif per peran. Akun yang sudah ada tetap aktif.">
        <BarisKuota1
          peran="Petugas"
          terpakai={petugasCount}
          nilai={kuota.p}
          tanpa={kuota.pTanpa}
          bawah={pBawah}
          onNilai={(n) => setKuota((k) => ({ ...k, p: n }))}
          onTanpa={(v) => setKuota((k) => ({ ...k, pTanpa: v }))}
        />
        <BarisKuota1
          peran="Pengurus"
          terpakai={pengurusCount}
          nilai={kuota.g}
          tanpa={kuota.gTanpa}
          bawah={gBawah}
          onNilai={(n) => setKuota((k) => ({ ...k, g: n }))}
          onTanpa={(v) => setKuota((k) => ({ ...k, gTanpa: v }))}
        />
        <p className="text-sm text-tinta-500">Kuota hanya menahan penambahan akun baru. Akun yang sudah aktif tidak dinonaktifkan.</p>
        <Tombol1 disabled={pBawah || gBawah || simpanKuota.isPending} onClick={() => simpanKuota.mutate()}>
          {simpanKuota.isPending ? 'Menyimpan...' : 'Simpan'}
        </Tombol1>
        <Tombol1 varian="teks" onClick={() => setSheetKuota(false)}>
          Batal
        </Tombol1>
      </SheetBawah1>

      <SheetBawah1 buka={sheetKoreksi} onTutup={() => setSheetKoreksi(false)} judul="Koreksi berulang" deskripsi="Setoran atau pencatat ditandai di Anomali bila jumlah koreksinya mencapai angka ini.">
        {([
          { id: 'kor-setoran', label: 'Koreksi per setoran (1 sampai 20)', kunci: 'setoran' },
          { id: 'kor-pencatat', label: 'Koreksi per pencatat dalam 30 hari (1 sampai 100)', kunci: 'pencatat' }
        ] as const).map((f) => (
          <label key={f.id} htmlFor={f.id} className="flex flex-col gap-1">
            <span className="text-sm font-bold text-tinta-900">{f.label}</span>
            <input
              id={f.id}
              inputMode="numeric"
              value={teksKoreksi[f.kunci]}
              onChange={(e) => setTeksKoreksi((t) => ({ ...t, [f.kunci]: e.target.value.replace(/\D/g, '').slice(0, 3) }))}
              className="h-12 rounded-r1-16 border border-pasir-200 bg-kartu px-3 text-base text-tinta-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
            />
          </label>
        ))}
        {!koreksiSah ? <p className="text-sm text-bahaya-600">Isi angka bulat: per setoran 1 sampai 20, per pencatat 1 sampai 100.</p> : null}
        <Banner1 varian="info">Sistem hanya menandai di Anomali; koreksi tetap bisa dilakukan.</Banner1>
        <Tombol1 disabled={!koreksiSah || koreksi.isPending} onClick={() => koreksi.mutate()}>
          {koreksi.isPending ? 'Menyimpan...' : 'Simpan'}
        </Tombol1>
        <Tombol1 varian="teks" onClick={() => setSheetKoreksi(false)}>
          Batal
        </Tombol1>
      </SheetBawah1>

      <SheetBawah1 buka={sheetSelisih} onTutup={() => setSheetSelisih(false)} judul="Selisih total kertas" deskripsi="Ditandai bila total di catatan kertas berbeda dari total aplikasi lebih dari batas ini. Isi 0 bila sekecil apa pun selisih ditandai.">
        <label htmlFor="selisih-kertas" className="flex flex-col gap-1">
          <span className="text-sm font-bold text-tinta-900">Batas selisih (Rp 0 sampai 10.000.000)</span>
          <span className="flex h-12 items-center gap-2 rounded-r1-16 border border-pasir-200 bg-kartu px-3 focus-within:ring-2 focus-within:ring-hutan-700">
            <span aria-hidden="true" className="text-base font-bold text-tinta-500">Rp</span>
            <input id="selisih-kertas" inputMode="numeric" value={teksSelisih.trim() === '' ? '' : formatRupiah(nilaiSelisih)} onChange={(e) => setTeksSelisih(e.target.value.replace(/\D/g, '').slice(0, 8))} className="h-full min-w-0 flex-1 bg-transparent text-base text-tinta-900 focus-visible:outline-none" />
          </span>
        </label>
        {!selisihSah ? <p className="text-sm text-bahaya-600">Isi nominal 0 sampai 10.000.000.</p> : null}
        <Tombol1 disabled={!selisihSah || selisih.isPending} onClick={() => selisih.mutate()}>
          {selisih.isPending ? 'Menyimpan...' : 'Simpan'}
        </Tombol1>
        <Tombol1 varian="teks" onClick={() => setSheetSelisih(false)}>
          Batal
        </Tombol1>
      </SheetBawah1>

      <DialogKonfirmasi1
        buka={matikanFasilitas !== null}
        onTutup={() => setMatikanFasilitas(null)}
        judul={`Matikan fasilitas ${matikanFasilitas ? (WASTE_FACILITY_LABEL[matikanFasilitas] ?? matikanFasilitas) : ''}?`}
        isi={`Jenis di kategori terkait tidak bisa dipilih di Catat setoran${jenisTerdampak !== null ? ` (${jenisTerdampak} jenis aktif)` : ''}. Setoran lama tetap. Menyalakan lagi tidak menghapus jenis.`}
        labelYa="Ya, matikan"
        labelBatal="Batal"
        sejajar
        aksiBahaya
        sibuk={fasilitas.isPending}
        onYa={() => {
          const f = matikanFasilitas;
          if (!f) return;
          fasilitas.mutate((d?.facilities ?? []).filter((x) => x !== f), { onSettled: () => setMatikanFasilitas(null) });
        }}
      />

      <SheetBawah1 buka={konfirmasiMati} onTutup={() => setKonfirmasiMati(false)} judul="Matikan Lapor Mandiri?" deskripsi="Warga tidak bisa lagi melaporkan setoran sendiri. Laporan yang sudah masuk tetap diproses.">
        <Tombol1 varian="bahaya" disabled={lapor.isPending} onClick={() => lapor.mutate(false)}>
          {lapor.isPending ? 'Memproses...' : 'Ya, matikan'}
        </Tombol1>
        <Tombol1 varian="teks" onClick={() => setKonfirmasiMati(false)}>
          Batal
        </Tombol1>
      </SheetBawah1>
    </div>
    </BacaSajaCtx.Provider>
  );
}
