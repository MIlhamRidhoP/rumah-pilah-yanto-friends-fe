'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, ChevronRight, CircleAlert, Info } from 'lucide-react';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import {
  AksiBawah1,
  AppBarDetail1,
  Banner1,
  BarisRincian1,
  DialogKonfirmasi1,
  KartuHasil1,
  KeadaanGagal1,
  KeadaanKosong1,
  Lencana1,
  MemuatBaris1,
  SheetBawah1,
  TabSub1,
  Tombol1
} from '@/components/pwa-1';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { ApiError } from '@/lib/api-client';
import { invalidateDomains } from '@/lib/query-keys';
import { formatDateTime, formatKg, formatNumber, formatQty, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { PESAN_DITANGGUHKAN } from '@/lib/batas-pencairan';
import type { CashSettlementEntry, CashSettlementPage, SettlementCandidate, SettlementSuggestion, WasteTransactionSummary } from '@green-community/types';
import { periksaFoto, ACCEPT_FOTO } from '@/lib/foto';
import { bandingTeks } from '@/lib/banding-teks';

/*
 * Setoran Bank Sampah staf 1.0: Pengurus 1.0 section 15 (alur 5 langkah, frame 107631 dan seterusnya) dan section 16 (riwayat, detail, batal; frame 105682, 106419).
 * UANG: hanya tampilan di atas endpoint yang ada dan perhitungan yang sama dengan layar lama (tidak diubah):
 * GET komunitas/:id/cash-settlements/eligible, POST .../preview { transactionIds, totalReceived }, POST ... { totalReceived, items[{transactionId, finalAmount}], note? },
 * GET ..., POST .../:id/cancel. Satu-satunya tambahan adalah `note` (opsional, sudah ada di DTO BE, maks. 500) dari langkah "Catatan dan bukti".
 * Bidang tambahan BE tahap 2 (semuanya opsional, dikirim HANYA bila diisi supaya BE lama tidak menolak dengan 400 "field tidak dikenal"):
 * destinationType/destinationName (Pilih tujuan, daftar dari GET .../destinations), finalWeightKg dan bankTotalPrice (Rincian timbangan akhir),
 * receiptPhotoUrl (Foto nota, unggah POST /media/upload folder cash-receipts). Pembatalan memakai body { reason } (wajib di BE tahap 2).
 * Perhitungan uang dan pembagian tidak berubah: total diterima tetap angka yang diisi pengguna.
 */

interface RincianBaris {
  id: string;
  material: string;
  qty: number | string;
  uom: string;
  unitPrice: number | string;
  subtotal: number | string;
}
/** Entri riwayat penyelesaian; bidang BE tahap 2 (cancelReason, tujuan, berat, foto nota) sudah ada di tipe bersama. */
type EntriBank = CashSettlementEntry;
interface TujuanLama {
  destinationType: 'BANK_INDUK' | 'PENGEPUL';
  destinationName: string | null;
  lastUsedAt: string;
}
type TipeTujuan = 'BANK_INDUK' | 'PENGEPUL';
const LABEL_TUJUAN: Record<TipeTujuan, string> = { BANK_INDUK: 'Bank sampah induk', PENGEPUL: 'Pengepul' };
type SubLangkah2 = 'uang' | 'rincian' | 'tujuan';
/** Sama dengan BE (cash-settlements.service): selisih besar bila final beda dari usulan lebih dari 30% (alas minimal Rp 100). */
const selisihBesar = (usulan: number, final: number) => Math.abs(final - usulan) > Math.max(usulan, 100) * 0.3;
/** Orang unik dalam daftar setoran (satu anggota bisa punya beberapa setoran); setoran tanpa anggota dihitung satu. */
const jumlahAnggota = (items: { memberCode?: string | null; anggotaName: string | null }[]) => new Set(items.map((i) => i.memberCode ?? i.anggotaName ?? '')).size;
const angkaDesimal = (v: string) => {
  const n = Number(v.replace(',', '.').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
};
/** Batas atas uang diterima (sama dengan BE): Rp 1 triliun. */
const MAKS_UANG = 1_000_000_000_000;
const PESAN_MAKS_UANG = `Angka terlalu besar. Maksimal ${new Intl.NumberFormat('id-ID').format(MAKS_UANG)} rupiah.`;
const kgId = (n: number) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 3 }).format(n);

interface RincianSetoran extends WasteTransactionSummary {
  notes: string | null;
  lines: RincianBaris[];
}

type Tab = 'setor' | 'riwayat';
type Langkah = 1 | 2 | 3 | 4 | 5;
const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MAKS_CATATAN = 500;
const UKURAN_HALAMAN_RIWAYAT = 20;

const parseRupiah = (value: string): number => {
  const n = Number(value.replace(/\D/g, ''));
  return Number.isFinite(n) ? n : 0;
};
const rp = (n: number) => `Rp ${formatRupiah(n)}`;

function tanggalHari(iso: string): string {
  const d = new Date(iso);
  return `${NAMA_HARI[d.getDay()]}, ${d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

function jamMenit(iso: string): string {
  return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.');
}
/** "Rabu, 18 Nov 2026 · 09.40" (judul kartu riwayat, frame 105682). */
const tanggalJam = (iso: string) => `${tanggalHari(iso)} · ${jamMenit(iso)}`;

type JenisGalatSimpan = 'jaringan' | 'berubah' | 'izin' | 'tidakBisa' | 'lain';
interface GalatSimpan {
  jenis: JenisGalatSimpan;
  pesan: string;
}
/**
 * Galat simpan (frame 110103 jaringan putus, 109442 data berubah, 110047 tidak ada izin, 109991 tidak bisa diselesaikan).
 * 403 dan 423 memakai pesan BE apa adanya; dua galat 400 dikenali dari kalimat BE dan memakai teks frame; sisanya pesan BE.
 */
function klasifikasiGalatSimpan(err: unknown): GalatSimpan {
  if (!(err instanceof ApiError) || err.status === 0) {
    return { jenis: 'jaringan', pesan: 'Koneksi terputus. Penyelesaian belum tentu tersimpan. Periksa Riwayat sebelum mencoba lagi.' };
  }
  if (err.status === 403 || err.status === 423) return { jenis: 'izin', pesan: err.message };
  if (err.status === 400 && /baru saja berubah status/i.test(err.message)) {
    return { jenis: 'berubah', pesan: 'Salah satu setoran baru saja berubah status. Muat ulang daftar, lalu coba lagi. Isian Anda tetap tersimpan di sini.' };
  }
  if (err.status === 400 && /sebagian setoran tidak bisa diselesaikan/i.test(err.message)) {
    return { jenis: 'tidakBisa', pesan: 'Sebagian setoran tidak bisa diselesaikan. Setoran itu belum diverifikasi, sudah diselesaikan, atau bukan milik komunitas ini.' };
  }
  return { jenis: 'lain', pesan: err.message };
}

/** Angka kartu riwayat (frame 105682 dan 106419): Diterima, Usulan sistem, Dibagikan (hutan/700), Sisa; dua kolom jarak 12/10, label 14 tinta/500, nilai 16/700. */
function AngkaRiwayat1({ e, ringkas = false }: { e: EntriBank; ringkas?: boolean }) {
  const sel: [string, number, boolean?][] = [
    ['Diterima', e.totalReceived],
    ['Usulan sistem', e.totalSuggested],
    ['Catatan pembagian (tidak mengubah tabungan anggota)', e.totalFinal, true],
    // Label sisa tetap "Sisa untuk kas komunitas" (keputusan pemilik), walau frame menulis "Sisa".
    // Keputusan pemilik 10 Des: di kartu riwayat (`ringkas`) cukup "Sisa untuk kas" agar satu baris; rincian tetap label lengkap.
    [ringkas ? 'Sisa untuk kas' : 'Sisa untuk kas komunitas', e.retained]
  ];
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
      {sel.map(([label, nilai, hijau]) => (
        <span key={label} className="flex flex-col gap-0.5">
          <span className="text-sm text-tinta-500">{label}</span>
          <span className={cn('text-base font-bold', hijau ? 'text-hutan-700' : 'text-tinta-900')}>{rp(nilai)}</span>
        </span>
      ))}
    </div>
  );
}

/** Teks catatan kartu (frame 105682 "catatan kartu"): 14/700; diubah manual = kuning/900, dibatalkan = tinta/500, selisih besar tetap bahaya. */
function catatanKartu(e: EntriBank, dibatalkan: boolean, waktuBatal: string | null) {
  if (dibatalkan && waktuBatal) return { teks: waktuBatal, kelas: 'text-tinta-500' };
  if (e.adjustedCount > 0) return { teks: `${formatNumber(e.adjustedCount)} setoran diubah manual`, kelas: e.flaggedCount > 0 ? 'text-bahaya-600' : 'text-kuning-900' };
  return { teks: 'Tidak ada angka yang diubah', kelas: 'text-tinta-500' };
}

/**
 * Langkah / n dari 6 (node 107639, ditambah satu langkah: audit M10). Desain memakai "Langkah 2 dari 5" untuk dua layar berbeda (Uang diterima dan
 * Tujuan uang diterima); di sini keduanya diberi nomor sendiri supaya penomoran unik. Satu baris "Langkah n dari 6" (14/600 hutan/700) + nama langkah
 * (14/400 tinta/500), gap 8, lalu batang enam segmen.
 */
const NAMA_LANGKAH_TAMPIL = ['Pilih setoran', 'Uang diterima', 'Tujuan uang diterima', 'Periksa pembagian', 'Catatan dan bukti', 'Konfirmasi'];
function PenandaLangkah1({ no, tujuan }: { no: Langkah; tujuan: boolean }) {
  const nomor = no >= 3 ? no + 1 : no === 2 && tujuan ? 3 : no;
  const nama = NAMA_LANGKAH_TAMPIL[nomor - 1];
  return (
    <div className="flex flex-col gap-2" aria-label={`Langkah ${nomor} dari 6: ${nama}`}>
      <h2 className="flex items-baseline gap-2 text-sm">
        <span className="font-semibold text-hutan-700">Langkah {nomor} dari 6</span>
        <span className="font-normal text-tinta-500">{nama}</span>
      </h2>
      <div className="flex gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <span key={i} className={cn('h-1.5 flex-1 rounded-full', i <= nomor ? 'bg-daun-600' : 'bg-krem-200')} />
        ))}
      </div>
    </div>
  );
}

function InputRupiah1({ nilai, onUbah, label, labelId, tinggi = 56, ...aria }: { nilai: string; onUbah: (v: string) => void; label?: string; labelId?: string; tinggi?: number } & React.AriaAttributes) {
  const angka = parseRupiah(nilai);
  // Angka panjang (ratusan juta ke atas) mengecil bertahap supaya terbaca utuh, tidak pernah di bawah 14px.
  const panjang = formatRupiah(angka).length;
  const hurufAngka = panjang > 15 ? 'text-sm' : panjang > 11 ? 'text-base' : 'text-lg';
  return (
    <div style={{ height: tinggi }} className="flex items-center gap-2 rounded-r1-16 border border-pasir-200 bg-kartu px-3 focus-within:ring-2 focus-within:ring-hutan-700">
      <span aria-hidden="true" className="text-base font-bold text-tinta-500">
        Rp
      </span>
      <input
        inputMode="numeric"
        aria-label={label}
        aria-labelledby={labelId}
        placeholder="0"
        value={nilai ? formatRupiah(angka) : ''}
        onChange={(e) => onUbah(e.target.value)}
        className={cn('h-full min-w-0 flex-1 bg-transparent font-bold text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none', hurufAngka)}
        {...aria}
      />
    </div>
  );
}

/** Setoran Bank / Baris setoran (node 107650): kotak centang 44, nama 16/700, sub 14, nilai 16/700 kanan. */
function BarisPilih1({ c, terpilih, onToggle, onDetail }: { c: SettlementCandidate; terpilih: boolean; onToggle: () => void; onDetail: () => void }) {
  return (
    <div className={cn('flex items-center rounded-r1-16 bg-kartu shadow-r1-kartu', terpilih && 'ring-2 ring-daun-600')}>
      <button
        type="button"
        role="checkbox"
        aria-checked={terpilih}
        aria-label={`${terpilih ? 'Batal pilih' : 'Pilih'} setoran ${c.anggotaName ?? 'tanpa anggota'}`}
        onClick={onToggle}
        className="flex h-11 w-11 shrink-0 items-center justify-center self-stretch focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
      >
        <span aria-hidden="true" className={cn('flex h-6 w-6 items-center justify-center rounded-md border-2 text-sm font-bold', terpilih ? 'border-daun-600 bg-daun-600 text-white' : 'border-tinta-500 bg-kartu text-transparent')}>
          ✓
        </span>
      </button>
      <button type="button" onClick={onDetail} aria-label={`Lihat detail setoran ${c.anggotaName ?? 'tanpa anggota'}`} className="flex min-h-[68px] min-w-0 flex-1 items-center gap-3 py-3 pl-1 pr-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-base font-bold leading-5 text-tinta-900">{c.anggotaName ?? 'Tanpa anggota'}</span>
          <span className="text-sm text-tinta-500">
            {new Date(c.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.')} · {formatNumber(c.pointsAwarded)} poin
          </span>
          {c.nilaiNol ? <span className="text-sm text-tinta-500">Bagian harus diisi manual</span> : null}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-base font-bold leading-5 text-tinta-900">{c.estimatedAmount !== null ? rp(c.estimatedAmount) : 'Nilai belum ada'}</span>
          {c.nilaiNol ? <Lencana1 varian="menunggu">Belum ada harga</Lencana1> : null}
        </span>
      </button>
    </div>
  );
}

function RingkasanAksi({ teks }: { teks: string }) {
  return <p className="text-center text-sm font-semibold text-tinta-900">{teks}</p>;
}

/** Layar Setoran Bank Sampah (alur penyelesaian dan riwayat). Hanya untuk PETUGAS dan PENGURUS; pembatalan hanya PENGURUS. */
export function SetoranBankStaf1() {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const pengurus = membership?.role === 'PENGURUS';
  const staf = pengurus || membership?.role === 'PETUGAS';
  const komunitas = useKomunitasDetail(komunitasId);
  const base = `/komunitas/${komunitasId}/cash-settlements`;

  // `?penyelesaian={id}` (dari rincian setoran terkunci, frame 107947): buka tab Riwayat langsung ke rincian penyelesaian itu.
  const idDariUrl = useSearchParams().get('penyelesaian');
  const [tab, setTab] = useState<Tab>(idDariUrl ? 'riwayat' : 'setor');
  const [langkah, setLangkah] = useState<Langkah>(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [totalInput, setTotalInput] = useState('');
  const [suggestion, setSuggestion] = useState<SettlementSuggestion | null>(null);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [catatan, setCatatan] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [dialogSimpan, setDialogSimpan] = useState(false);
  const [galatSimpan, setGalatSimpan] = useState<GalatSimpan | null>(null);
  // Galat di layar detail penyelesaian: 404 (frame 107479) dan sudah dibatalkan (frame 107413).
  const [galatDetail, setGalatDetail] = useState<'hilang' | 'sudahBatal' | null>(null);
  const [mengerti, setMengerti] = useState(false);
  const [hasil, setHasil] = useState<EntriBank | null>(null);
  const [riwayatDipilih, setRiwayatDipilih] = useState<string | null>(idDariUrl);
  const [batalkan, setBatalkan] = useState<EntriBank | null>(null);
  const [alasanBatal, setAlasanBatal] = useState('');
  const [alasanDisentuh, setAlasanDisentuh] = useState(false);
  const [sub2, setSub2] = useState<SubLangkah2>('uang');
  // Bawaan pertama: Bank sampah induk, nama kosong (keputusan pemilik).
  const [tujuan, setTujuan] = useState<TipeTujuan | null>('BANK_INDUK');
  const [namaTujuan, setNamaTujuan] = useState('');
  const [timbangan, setTimbangan] = useState<Record<string, { kg: string; harga: string }>>({});
  const [bank, setBank] = useState<{ kg: number; total: number } | null>(null);
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [fotoInfo, setFotoInfo] = useState<{ nama: string; ukuran: number; pratinjau: string } | null>(null);
  const [unggah, setUnggah] = useState(false);
  const [galatFoto, setGalatFoto] = useState<string | null>(null);
  const berkasRef = useRef<HTMLInputElement>(null);

  const detailQuery = useQuery({
    queryKey: ['waste-transaction-detail', detailId],
    queryFn: () => api<RincianSetoran>(`/waste-transactions/${detailId}`),
    enabled: !!detailId
  });
  const eligibleQuery = useQuery({
    queryKey: ['cash-settlements', komunitasId, 'eligible'],
    queryFn: () => api<SettlementCandidate[]>(`${base}/eligible`),
    enabled: !!komunitasId && staf
  });
  // Riwayat berhalaman (BE: ?limit=20&cursor=id mengembalikan { items, nextCursor }; tanpa query = larik lama, dipakai Beranda).
  const historyQuery = useInfiniteQuery({
    queryKey: ['cash-settlements', komunitasId, 'riwayat'],
    queryFn: ({ pageParam }) => api<CashSettlementPage>(base, { query: { limit: UKURAN_HALAMAN_RIWAYAT, ...(pageParam ? { cursor: pageParam } : {}) } }),
    initialPageParam: '' as string,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: !!komunitasId && staf && tab === 'riwayat'
  });
  const riwayatItems = useMemo(() => historyQuery.data?.pages.flatMap((p) => p.items) ?? [], [historyQuery.data]);
  // Rincian lewat endpoint rincian (bukan dicari di daftar), jadi penyelesaian lama di luar halaman yang dimuat tetap terbuka. 404 = layar "tidak ditemukan" (107479).
  const rincianPenyelesaian = useQuery({
    queryKey: ['cash-settlements', komunitasId, 'rincian', riwayatDipilih],
    queryFn: () => api<EntriBank>(`${base}/${riwayatDipilih}`),
    enabled: !!komunitasId && staf && !!riwayatDipilih,
    retry: (n, err) => !(err instanceof ApiError && err.status === 404) && n < 2,
    placeholderData: () => riwayatItems.find((e) => e.id === riwayatDipilih)
  });
  const entri = rincianPenyelesaian.data;
  const rincianHilang = rincianPenyelesaian.error instanceof ApiError && rincianPenyelesaian.error.status === 404;
  // Daftar tujuan yang pernah dipakai (BE tahap 2). Bila endpoint belum ada/gagal, langkah "Pilih tujuan" disembunyikan dan alur lama tetap jalan.
  const tujuanQuery = useQuery({
    queryKey: ['cash-settlements', komunitasId, 'destinations'],
    queryFn: () => api<TujuanLama[]>(`${base}/destinations`),
    enabled: !!komunitasId && staf,
    retry: false
  });
  const adaTujuan = tujuanQuery.isSuccess && Array.isArray(tujuanQuery.data);
  const namaSaran = useMemo(() => (tujuanQuery.data ?? []).filter((t) => t.destinationType === tujuan && t.destinationName).map((t) => t.destinationName as string), [tujuanQuery.data, tujuan]);
  // Rincian timbangan akhir: jumlah kg per jenis dari setoran terpilih (hanya baris berstuan kg), dibaca dari GET /waste-transactions/:id.
  const rincianQuery = useQuery({
    queryKey: ['cash-settlements-rincian-timbang', [...selected].sort(bandingTeks)],
    queryFn: () => Promise.all([...selected].map((id) => api<RincianSetoran>(`/waste-transactions/${id}`))),
    enabled: sub2 === 'rincian' && selected.size > 0
  });
  const jenisKg = useMemo(() => {
    // Harga bawaan = harga yang dipakai menghitung nilai setoran (unitPrice tiap baris): rata-rata tertimbang kg; `seragam` bila semua baris sama.
    const per = new Map<string, { kg: number; nilai: number; harga: Set<number> }>();
    for (const tx of rincianQuery.data ?? [])
      for (const l of tx.lines)
        if (l.uom.toLowerCase() === 'kg') {
          const a = per.get(l.material) ?? { kg: 0, nilai: 0, harga: new Set<number>() };
          a.kg += Number(l.qty);
          a.nilai += Number(l.qty) * Number(l.unitPrice);
          a.harga.add(Number(l.unitPrice));
          per.set(l.material, a);
        }
    return [...per.entries()].map(([material, a]) => ({
      material,
      kg: a.kg,
      hargaBawaan: a.kg > 0 ? Math.round(a.nilai / a.kg) : 0,
      hargaSeragam: a.harga.size <= 1
    }));
  }, [rincianQuery.data]);
  // Nilai efektif sub-langkah rincian: yang sudah diubah pengguna (state) menang; selain itu bawaan (kg dicatat, harga dari setoran). Tidak menimpa isian pengguna.
  const bawaanJenis = (j: { kg: number; hargaBawaan: number }) => ({ kg: String(Math.round(j.kg * 1000) / 1000).replace('.', ','), harga: j.hargaBawaan > 0 ? String(j.hargaBawaan) : '' });
  const nilaiJenis = (j: { material: string; kg: number; hargaBawaan: number }) => timbangan[j.material] ?? bawaanJenis(j);
  const subtotalJenis = (j: { material: string; kg: number; hargaBawaan: number }) => Math.round(angkaDesimal(nilaiJenis(j).kg) * parseRupiah(nilaiJenis(j).harga));
  const totalTimbang = jenisKg.reduce((a, j) => a + subtotalJenis(j), 0);
  const kgAkhirTotal = jenisKg.reduce((a, j) => a + angkaDesimal(nilaiJenis(j).kg), 0);

  const candidates = useMemo(() => eligibleQuery.data ?? [], [eligibleQuery.data]);
  const totalReceived = parseRupiah(totalInput);
  const dipilih = candidates.filter((c) => selected.has(c.transactionId));
  const selectedIds = dipilih.map((c) => c.transactionId);
  const selectedEstimate = dipilih.reduce((sum, c) => sum + (c.estimatedAmount ?? 0), 0);
  // Total berat setoran terpilih (frame 109286: "12 setoran · 61,4 kg"); null bila ada setoran tanpa data berat dari server.
  const totalKgDipilih = dipilih.length > 0 && dipilih.every((c) => typeof c.totalWeightKg === 'number') ? dipilih.reduce((sum, c) => sum + (c.totalWeightKg ?? 0), 0) : null;

  const resetPreview = () => {
    setSuggestion(null);
    setAmounts({});
  };
  const invalidate = () => {
    void invalidateDomains(queryClient, 'setoran');
  };

  const previewMutation = useMutation({
    mutationFn: (ids: string[]) => api<SettlementSuggestion>(`${base}/preview`, { method: 'POST', body: { transactionIds: ids, totalReceived } }),
    onSuccess: (data) => {
      setSub2('uang');
      setSuggestion(data);
      setAmounts(Object.fromEntries(data.items.map((i) => [i.transactionId, String(i.suggestedAmount)])));
      setLangkah(3);
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menghitung pembagian')
  });

  const allocated = suggestion ? suggestion.items.reduce((sum, i) => sum + parseRupiah(amounts[i.transactionId] ?? '0'), 0) : 0;
  const overAllocated = allocated > totalReceived;
  const nilaiNolDipilih = dipilih.filter((c) => c.nilaiNol);
  const kelebihanMaks = totalReceived > MAKS_UANG || (suggestion ? suggestion.items.some((i) => parseRupiah(amounts[i.transactionId] ?? '0') > MAKS_UANG) : false);
  const hasZero = suggestion ? suggestion.items.some((i) => parseRupiah(amounts[i.transactionId] ?? '0') < 1) : false;

  const confirmMutation = useMutation({
    mutationFn: () =>
      api<EntriBank>(base, {
        method: 'POST',
        body: {
          totalReceived,
          items: suggestion!.items.map((i) => ({ transactionId: i.transactionId, finalAmount: parseRupiah(amounts[i.transactionId] ?? '0') })),
          ...(catatan.trim() ? { note: catatan.trim() } : {}),
          // Bidang tambahan BE tahap 2: dikirim hanya bila diisi.
          ...(tujuan ? { destinationType: tujuan, ...(namaTujuan.trim() ? { destinationName: namaTujuan.trim() } : {}) } : {}),
          ...(bank && bank.kg > 0 ? { finalWeightKg: Math.round(bank.kg * 1000) / 1000 } : {}),
          ...(bank && bank.total > 0 ? { bankTotalPrice: bank.total } : {}),
          ...(fotoUrl ? { receiptPhotoUrl: fotoUrl } : {})
        }
      }),
    onSuccess: (entry) => {
      setDialogSimpan(false);
      setGalatSimpan(null);
      setHasil(entry);
      setSelected(new Set());
      setTotalInput('');
      setCatatan('');
      setTujuan('BANK_INDUK');
      setNamaTujuan('');
      setBank(null);
      setTimbangan({});
      setFotoUrl(null);
      setFotoInfo(null);
      setSub2('uang');
      resetPreview();
      invalidate();
    },
    onError: (err) => {
      setDialogSimpan(false);
      setGalatSimpan(klasifikasiGalatSimpan(err));
    }
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api(`${base}/${id}/cancel`, { method: 'POST', body: { reason } }),
    onSuccess: () => {
      toast.success('Penyelesaian dibatalkan');
      setBatalkan(null);
      setAlasanBatal('');
      setAlasanDisentuh(false);
      setMengerti(false);
      setRiwayatDipilih(null);
      invalidate();
    },
    onError: (err) => {
      setBatalkan(null);
      // 404 dan "sudah dibatalkan" punya layar sendiri (frame 107479, 107413); galat lain tampil sebagai pesan BE.
      if (err instanceof ApiError && err.status === 404) setGalatDetail('hilang');
      else if (err instanceof ApiError && /sudah dibatalkan/i.test(err.message)) setGalatDetail('sudahBatal');
      else toast.error(err instanceof ApiError ? err.message : 'Gagal membatalkan penyelesaian');
    }
  });

  const toggle = (id: string) => {
    setBank(null);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    resetPreview();
  };
  const toggleAll = () => {
    setBank(null);
    setSelected(selected.size === candidates.length ? new Set() : new Set(candidates.map((c) => c.transactionId)));
    resetPreview();
  };
  /** Keluarkan satu setoran dari pilihan di langkah 3 dan hitung ulang usulan; tanpa sisa, kembali ke langkah 1. */
  const keluarkan = (id: string) => {
    const sisa = selectedIds.filter((x) => x !== id);
    setBank(null);
    setSelected(new Set(sisa));
    if (sisa.length === 0) {
      resetPreview();
      setLangkah(1);
      return;
    }
    previewMutation.mutate(sisa);
  };
  const mulaiBaru = () => {
    setHasil(null);
    setLangkah(1);
    setGalatSimpan(null);
  };
  async function pilihFoto(file: File) {
    setGalatFoto(null);
    const salah = periksaFoto(file);
    if (salah) {
      setGalatFoto(salah);
      if (berkasRef.current) berkasRef.current.value = '';
      return;
    }
    setUnggah(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'cash-receipts');
      if (komunitasId) fd.append('entityId', komunitasId);
      const { url } = await api<{ url: string }>('/media/upload', { method: 'POST', body: fd });
      setFotoUrl(url);
      setFotoInfo({ nama: file.name, ukuran: file.size, pratinjau: URL.createObjectURL(file) });
    } catch (err) {
      setGalatFoto(err instanceof ApiError ? err.message : 'Foto belum terunggah. Coba lagi.');
    } finally {
      setUnggah(false);
      if (berkasRef.current) berkasRef.current.value = '';
    }
  }
  const kembaliLangkah = () => {
    setGalatSimpan(null);
    if (langkah === 2 && sub2 !== 'uang') {
      setSub2('uang');
      return;
    }
    if (langkah > 1) setLangkah((langkah - 1) as Langkah);
    else router.back();
  };

  if (membership && !staf) {
    return (
      <div>
        <AppBarDetail1 judul="Setoran Bank Sampah" onKembali={() => router.push('/app')} />
        <div className="px-4">
          <KeadaanKosong1 judul="Layar ini untuk Petugas dan Pengurus" keterangan="Anda tidak punya akses ke Setoran Bank Sampah di komunitas yang sedang aktif." />
        </div>
      </div>
    );
  }
  if (komunitas.data && !showsRupiah(komunitas.data.rewardDisplay)) {
    return (
      <div>
        <AppBarDetail1 judul="Setoran Bank Sampah" onKembali={() => router.push('/app')} />
        <div className="px-4">
          <KeadaanKosong1 judul="Komunitas ini hanya memakai poin" keterangan="Komunitas ini hanya menampilkan poin, jadi tidak ada uang yang perlu diselesaikan." />
        </div>
      </div>
    );
  }

  /* ---------- Hasil berhasil (frame 109529) ---------- */
  if (hasil) {
    return (
      <div>
        <AppBarDetail1 judul="Setoran Bank Sampah" tanpaKembali />
        <div className="flex flex-col gap-3 px-4 pb-8 pt-1">
          <KartuHasil1
            varian="sukses"
            judul="Penyelesaian tersimpan"
            keterangan={`Catatan pembagian ${rp(hasil.totalFinal)} untuk ${formatNumber(jumlahAnggota(hasil.items))} anggota dari ${rp(hasil.totalReceived)} yang diterima (tidak mengubah tabungan).`}
            aksi={
              <div className="flex flex-col gap-2">
                <Tombol1
                  onClick={() => {
                    mulaiBaru();
                    setTab('riwayat');
                  }}
                >
                  Lihat Riwayat
                </Tombol1>
                <Tombol1
                  varian="garis"
                  onClick={() => {
                    mulaiBaru();
                    router.push('/app');
                  }}
                >
                  Kembali ke Beranda
                </Tombol1>
              </div>
            }
          >
            <div className="flex flex-col gap-1.5">
              <BarisRincian1 label="Setoran ditandai sudah disetor ke bank">{formatNumber(hasil.items.length)} setoran</BarisRincian1>
              <BarisRincian1 label="Sisa untuk kas komunitas">{rp(hasil.retained)}</BarisRincian1>
            </div>
          </KartuHasil1>
          <div className="flex items-center justify-between gap-2 rounded-r1-20 border border-pasir-200 bg-kartu p-3.5">
            <span className="text-sm text-tinta-500">
              {tanggalHari(hasil.confirmedAt)}
              {hasil.createdByName ? ` · oleh ${hasil.createdByName}` : ''}
            </span>
            <Lencana1 varian="terverifikasi">Aktif</Lencana1>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- Detail penyelesaian di riwayat (frame 106419, dibatalkan 106617, Petugas 106693, galat 107479 dan 107413) ---------- */
  const tutupDetail = () => {
    setGalatDetail(null);
    setRiwayatDipilih(null);
    invalidate();
  };
  if (tab === 'riwayat' && riwayatDipilih && (galatDetail === 'hilang' || rincianHilang)) {
    return (
      <div>
        <AppBarDetail1 judul="Rincian penyelesaian" onKembali={tutupDetail} />
        <div className="px-4 pb-28 pt-1">
          <Banner1 varian="galat">Penyelesaian ini tidak ditemukan. Kembali ke riwayat lalu muat ulang.</Banner1>
        </div>
        <AksiBawah1>
          <Tombol1 onClick={tutupDetail}>Kembali ke riwayat</Tombol1>
        </AksiBawah1>
      </div>
    );
  }
  if (tab === 'riwayat' && riwayatDipilih && !entri) {
    return (
      <div>
        <AppBarDetail1 judul="Rincian penyelesaian" onKembali={tutupDetail} />
        <div className="flex flex-col gap-3 px-4 pt-1">
          {rincianPenyelesaian.isError ? (
            <KeadaanGagal1 judul="Rincian belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void rincianPenyelesaian.refetch()} />
          ) : (
            <MemuatBaris1 jumlah={3} tinggi={150} label="Memuat rincian penyelesaian" />
          )}
        </div>
      </div>
    );
  }
  if (tab === 'riwayat' && riwayatDipilih && entri) {
    const dibatalkan = entri.status === 'CANCELLED';
    const bisaBatalkan = pengurus && !dibatalkan;
    const adaAksi = bisaBatalkan || dibatalkan || galatDetail === 'sudahBatal';
    return (
      <div>
        <AppBarDetail1 judul="Rincian penyelesaian" onKembali={() => { setGalatDetail(null); setRiwayatDipilih(null); }} />
        <div className={cn('flex flex-col gap-3 px-4 pt-1', adaAksi ? 'pb-28' : 'pb-8')}>
          {galatDetail === 'sudahBatal' ? <Banner1 varian="galat">Penyelesaian ini sudah dibatalkan. Muat ulang untuk melihat keadaan terbaru.</Banner1> : null}
          <div className="flex flex-col gap-3 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-base font-bold leading-5 text-tinta-900">{tanggalJam(entri.confirmedAt)}</p>
                <p className="text-sm text-tinta-500">
                  {entri.createdByName ? `Oleh ${entri.createdByName} · ` : ''}
                  {formatNumber(jumlahAnggota(entri.items))} anggota
                </p>
              </div>
              <Lencana1 varian={dibatalkan ? 'netral' : 'terverifikasi'} className={dibatalkan ? 'text-tinta-900' : 'text-hutan-700'}>{dibatalkan ? 'Dibatalkan' : 'Aktif'}</Lencana1>
            </div>
            <AngkaRiwayat1 e={entri} />
            {(() => {
              const c = catatanKartu(entri, dibatalkan, dibatalkan && entri.cancelledAt ? `Dibatalkan ${tanggalHari(entri.cancelledAt)} · ${jamMenit(entri.cancelledAt)}${entri.cancelledByName ? ` oleh ${entri.cancelledByName}` : ''}` : null);
              return <p className={cn('text-sm font-bold', c.kelas)}>{c.teks}</p>;
            })()}
            {entri.destinationType ? <BarisRincian1 label="Tujuan">{LABEL_TUJUAN[entri.destinationType]}{entri.destinationName ? ` · ${entri.destinationName}` : ''}</BarisRincian1> : null}
            {typeof entri.finalWeightKg === 'number' ? (
              <BarisRincian1 label="Berat akhir bank">
                {kgId(entri.finalWeightKg)} kg
                {typeof entri.weightDifferenceKg === 'number' && entri.weightDifferenceKg !== 0 ? ` (selisih ${entri.weightDifferenceKg > 0 ? '−' : '+'}${kgId(Math.abs(entri.weightDifferenceKg))} kg)` : ''}
              </BarisRincian1>
            ) : null}
            {typeof entri.bankTotalPrice === 'number' ? <BarisRincian1 label="Total menurut bank">{rp(entri.bankTotalPrice)}</BarisRincian1> : null}
            {entri.receiptPhotoUrl ? (
              <a href={entri.receiptPhotoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                Lihat foto nota
              </a>
            ) : null}
          </div>
          <h2 className="text-base font-bold leading-[19px] text-tinta-900">Pembagian ke {formatNumber(jumlahAnggota(entri.items))} anggota ({formatNumber(entri.items.length)} setoran)</h2>
          <div className="flex flex-col divide-y divide-pasir-200 rounded-r1-20 border border-pasir-200 bg-kartu px-4 py-1">
            {entri.items.map((i) => (
              <div key={i.transactionId} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-bold leading-5 text-tinta-900">{i.anggotaName ?? 'Tanpa anggota'}</p>
                  {i.memberCode || i.lineCodes?.length ? (
                    <p className="text-sm text-tinta-500">
                      {[i.memberCode, i.lineCodes?.length ? `${i.lineCodes[0]} ${kgId(i.totalWeightKg)} kg` : null].filter(Boolean).join(' · ')}
                      {i.recorderRole === 'PETUGAS' ? ' (Petugas)' : ''}
                    </p>
                  ) : null}
                  {i.adjusted ? (
                    <p className={cn('text-sm', i.flagged ? 'font-bold text-bahaya-600' : 'text-tinta-500')}>
                      Usulan {rp(i.suggestedAmount)}, diubah manual{i.flagged ? ' (selisih besar)' : ''}
                    </p>
                  ) : null}
                </div>
                <span className={cn('shrink-0 text-base font-bold leading-5', i.flagged ? 'text-bahaya-600' : 'text-tinta-900')}>{rp(i.finalAmount)}</span>
              </div>
            ))}
          </div>
          <Banner1 varian="info">
            {dibatalkan
              ? `Penyelesaian ini dibatalkan. Tanda sudah disetor ke bank dilepas dan ${entri.items.length === 2 ? 'kedua' : formatNumber(entri.items.length)} setoran kembali ke daftar yang menunggu diselesaikan.`
              : 'Setoran anggota di atas otomatis ditandai sudah disetor ke bank. Poin anggota tidak berubah.'}
          </Banner1>
          {entri.note ? (
            <div className="flex flex-col gap-1 rounded-r1-16 border border-pasir-200 bg-kartu p-4">
              <p className="text-sm text-tinta-500">Catatan</p>
              <p className="text-sm font-bold text-tinta-900">{entri.note}</p>
            </div>
          ) : null}
          {entri.cancelReason ? (
            <div className="flex flex-col gap-1 rounded-r1-16 border border-pasir-200 bg-kartu p-4">
              <p className="text-sm text-tinta-500">Alasan pembatalan</p>
              <p className="text-sm font-bold text-tinta-900">{entri.cancelReason}</p>
            </div>
          ) : null}
          {!pengurus && !dibatalkan ? <Banner1 varian="info">Hanya Pengurus yang dapat membatalkan penyelesaian ini.</Banner1> : null}
        </div>
        {adaAksi ? (
          <AksiBawah1>
            {galatDetail === 'sudahBatal' ? (
              <Tombol1 onClick={tutupDetail}>Muat ulang</Tombol1>
            ) : dibatalkan ? (
              <Tombol1 onClick={() => setRiwayatDipilih(null)}>Kembali ke riwayat</Tombol1>
            ) : (
              <Tombol1 varian="bahaya" disabled={cancelMutation.isPending} onClick={() => { setAlasanBatal(''); setAlasanDisentuh(false); setMengerti(false); setBatalkan(entri); }}>
                Batalkan penyelesaian
              </Tombol1>
            )}
          </AksiBawah1>
        ) : null}
        <SheetBawah1 buka={!!batalkan} onTutup={() => (cancelMutation.isPending ? undefined : setBatalkan(null))} judul={batalkan ? `Batalkan penyelesaian ${new Date(batalkan.confirmedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}?` : 'Batalkan penyelesaian?'}>
          {batalkan ? (
            <>
              <ul className="flex flex-col gap-2.5 rounded-r1-16 bg-krem-50 p-3.5 text-sm text-tinta-900">
                <li className="flex items-start gap-2.5"><CircleAlert className="h-6 w-6 shrink-0 text-bahaya-600" aria-hidden="true" /><span>Tanda sudah disetor ke bank pada {formatNumber(batalkan.items.length)} setoran dilepas ({rp(batalkan.totalFinal)}).</span></li>
                <li className="flex items-start gap-2.5"><CircleAlert className="h-6 w-6 shrink-0 text-bahaya-600" aria-hidden="true" /><span>Setoran kembali ke daftar yang menunggu diselesaikan.</span></li>
                <li className="flex items-start gap-2.5"><Check className="h-6 w-6 shrink-0 text-daun-600" aria-hidden="true" /><span>Poin anggota tidak berubah.</span></li>
                <li className="flex items-start gap-2.5"><Info className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" /><span>Anggota yang tadi diberi tahu akan menerima pemberitahuan ralat.</span></li>
              </ul>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="alasan-batal-bank" className="text-sm font-bold text-tinta-900">Alasan (wajib)</label>
                <textarea
                  id="alasan-batal-bank"
                  value={alasanBatal}
                  maxLength={300}
                  rows={3}
                  disabled={cancelMutation.isPending}
                  placeholder="Tulis alasan pembatalan"
                  aria-invalid={(alasanDisentuh && alasanBatal.trim() === '') || undefined}
                  aria-describedby="bantuan-alasan-batal"
                  onChange={(e) => setAlasanBatal(e.target.value)}
                  className="w-full resize-none rounded-r1-18 border-[1.5px] border-krem-200 bg-kartu p-3 text-base text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 aria-[invalid=true]:border-bahaya-600"
                />
                {/* Pesan sama dengan frame 107152; BE (alasan kosong) menjawab "Alasan pembatalan wajib diisi" bila lolos, tapi FE tidak mengirim alasan kosong. */}
                <p id="bantuan-alasan-batal" role={alasanDisentuh && alasanBatal.trim() === '' ? 'alert' : undefined} className={cn('text-sm', alasanDisentuh && alasanBatal.trim() === '' ? 'font-semibold text-bahaya-600' : 'text-tinta-500')}>
                  {alasanDisentuh && alasanBatal.trim() === '' ? 'Alasan wajib diisi' : 'Contoh: salah mengetik total uang.'}
                </p>
              </div>
              <button
                type="button"
                role="checkbox"
                aria-checked={mengerti}
                disabled={cancelMutation.isPending}
                onClick={() => setMengerti((v) => !v)}
                className="flex min-h-11 items-center gap-3 rounded-r1-12 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
              >
                <span aria-hidden="true" className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 text-sm font-bold', mengerti ? 'border-daun-600 bg-daun-600 text-white' : 'border-tinta-500 bg-kartu text-transparent')}>
                  ✓
                </span>
                <span className="text-[15px] font-bold text-tinta-900">Saya mengerti ini tidak bisa dibatalkan</span>
              </button>
              <div className="flex gap-3">
                <Tombol1 varian="garis" className="flex-1 px-4" disabled={cancelMutation.isPending} onClick={() => setBatalkan(null)}>Batal</Tombol1>
                <Tombol1
                  varian="bahaya"
                  className="flex-1 border-bahaya-600 bg-bahaya-600 px-4 text-white hover:bg-bahaya-600"
                  disabled={cancelMutation.isPending || !mengerti}
                  onClick={() => {
                    setAlasanDisentuh(true);
                    if (alasanBatal.trim() !== '') cancelMutation.mutate({ id: batalkan.id, reason: alasanBatal.trim() });
                  }}
                >
                  {cancelMutation.isPending ? 'Membatalkan...' : 'Ya, batalkan'}
                </Tombol1>
              </div>
            </>
          ) : null}
        </SheetBawah1>
      </div>
    );
  }

  const adaIsi = candidates.length > 0;
  // 423 (komunitas ditangguhkan) dan 403 (Petugas dilarang mencatat Setoran Bank): pesan BE tampil di banner, bukan galat generik.
  const galatEligible = eligibleQuery.error instanceof ApiError && (eligibleQuery.error.status === 403 || eligibleQuery.error.status === 423) ? eligibleQuery.error.message : null;
  const petugasDilarang = !pengurus && komunitas.data?.petugasCanRecordCashSettlement === false;
  const pesanKunci = komunitas.data?.suspendedAt ? PESAN_DITANGGUHKAN : petugasDilarang ? 'Pengurus belum mengizinkan Petugas mencatat Setoran Bank. Hubungi Pengurus komunitas Anda.' : galatEligible;
  const grup = new Map<string, SettlementCandidate[]>();
  for (const c of candidates) {
    const k = tanggalHari(c.createdAt);
    grup.set(k, [...(grup.get(k) ?? []), c]);
  }
  const selisih = totalReceived - selectedEstimate;

  return (
    <div>
      <AppBarDetail1 judul="Setoran Bank Sampah" onKembali={tab === 'setor' ? kembaliLangkah : () => setTab('setor')} />
      <div className="flex flex-col gap-3 px-4 pt-1">
        <TabSub1
          besar
          label="Setoran Bank Sampah"
          nilai={tab}
          pilihan={[
            { id: 'setor', label: 'Setor' },
            { id: 'riwayat', label: 'Riwayat' }
          ]}
          onUbah={(t) => {
            setTab(t);
            setRiwayatDipilih(null);
          }}
        />

        {tab === 'setor' ? (
          <div className="flex flex-col gap-3 pb-44">
            {pesanKunci ? (
              <Banner1 varian="galat" judul="Setoran Bank tidak bisa dicatat">
                {pesanKunci}
              </Banner1>
            ) : null}
            <PenandaLangkah1 no={langkah} tujuan={sub2 === 'tujuan'} />

            {langkah === 1 ? (
              <>
                <p className="text-sm text-tinta-500">Pilih setoran terverifikasi yang uangnya diterima dari bank sampah.</p>
                {nilaiNolDipilih.length > 0 ? (
                  <Banner1 varian="peringatan">
                    {formatNumber(nilaiNolDipilih.length)} setoran dipilih belum punya harga katalog (nilai Rp 0). Bagian anggotanya harus diisi manual di langkah berikut, atau keluarkan setoran itu dari pilihan.
                  </Banner1>
                ) : null}
                {eligibleQuery.isLoading ? <MemuatBaris1 jumlah={4} tinggi={68} label="Memuat setoran" /> : null}
                {eligibleQuery.isError && !eligibleQuery.data && !galatEligible ? (
                  <KeadaanGagal1 judul="Setoran belum bisa dimuat" keterangan="Periksa sambungan internet Anda, lalu coba lagi." onCobaLagi={() => void eligibleQuery.refetch()} />
                ) : null}
                {eligibleQuery.isSuccess && !adaIsi && !pesanKunci ? <KeadaanKosong1 judul="Belum ada setoran untuk diselesaikan" keterangan="Tidak ada setoran yang menunggu diselesaikan dengan bank sampah." /> : null}
                {adaIsi ? (
                  <>
                    <button
                      type="button"
                      onClick={toggleAll}
                      aria-pressed={selected.size === candidates.length}
                      className="flex min-h-[44px] items-center gap-3 self-start rounded-r1-12 pr-3 text-left text-[15px] font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                    >
                      <span aria-hidden="true" className={cn('flex h-6 w-6 items-center justify-center rounded-md border-2 text-sm', selected.size === candidates.length ? 'border-daun-600 bg-daun-600 text-white' : 'border-tinta-500 bg-kartu text-transparent')}>
                        ✓
                      </span>
                      {selected.size === candidates.length ? 'Batal pilih semua' : `Pilih semua (${formatNumber(candidates.length)})`}
                    </button>
                    {Array.from(grup.entries()).map(([tgl, isi]) => (
                      <section key={tgl} aria-label={tgl} className="flex flex-col gap-2.5">
                        <h3 className="text-sm font-bold text-tinta-500">
                          {tgl} · {formatNumber(isi.length)} setoran
                        </h3>
                        {isi.map((c) => (
                          <BarisPilih1 key={c.transactionId} c={c} terpilih={selected.has(c.transactionId)} onToggle={() => toggle(c.transactionId)} onDetail={() => setDetailId(c.transactionId)} />
                        ))}
                      </section>
                    ))}
                  </>
                ) : null}
              </>
            ) : null}

            {langkah === 2 && sub2 === 'tujuan' ? (
              <>
                <h3 className="text-[17px] font-bold leading-[21px] text-tinta-900">Tujuan uang diterima</h3>
                <div role="radiogroup" aria-label="Tujuan uang diterima" className="flex flex-col gap-3">
                  {(['BANK_INDUK', 'PENGEPUL'] as TipeTujuan[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      role="radio"
                      aria-checked={tujuan === t}
                      onClick={() => setTujuan(t)}
                      className={cn('flex min-h-[72px] items-center gap-3 rounded-r1-20 border-[1.5px] bg-kartu p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', tujuan === t ? 'border-hutan-700' : 'border-krem-200')}
                    >
                      <span aria-hidden="true" className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2', tujuan === t ? 'border-hutan-700' : 'border-tinta-500')}>
                        {tujuan === t ? <span className="h-3 w-3 rounded-full bg-hutan-700" /> : null}
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-base font-bold leading-5 text-tinta-900">{LABEL_TUJUAN[t]}</span>
                        <span className="text-sm text-tinta-500">{t === 'BANK_INDUK' ? 'Uang diterima lalu pembagiannya dicatat per anggota, seperti alur ini.' : 'Untuk kardus, besi, dan jelantah yang dijual terpisah.'}</span>
                      </span>
                    </button>
                  ))}
                </div>
                {tujuan ? (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="nama-tujuan-bank" className="text-sm font-bold text-tinta-900">Nama tujuan (boleh dikosongkan)</label>
                    <input id="nama-tujuan-bank" list="saran-tujuan-bank" maxLength={100} value={namaTujuan} onChange={(e) => setNamaTujuan(e.target.value)} className="h-12 w-full rounded-r1-16 border border-pasir-200 bg-kartu px-4 text-base text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700" />
                    <datalist id="saran-tujuan-bank">
                      {namaSaran.map((n) => (
                        <option key={n} value={n} />
                      ))}
                    </datalist>
                  </div>
                ) : null}
                <p className="text-sm text-tinta-500">Pilih salah satu tujuan di atas, lalu tekan Lanjut.</p>
              </>
            ) : null}

            {langkah === 2 && sub2 === 'rincian' ? (
              <>
                <h3 className="text-[17px] font-bold leading-[21px] text-tinta-900">Rincian timbangan akhir per jenis</h3>
                {rincianQuery.isLoading ? <MemuatBaris1 jumlah={2} tinggi={150} label="Memuat rincian jenis" /> : null}
                {rincianQuery.isError ? <KeadaanGagal1 judul="Rincian belum bisa dimuat" keterangan="Periksa sambungan internet Anda, lalu coba lagi." onCobaLagi={() => void rincianQuery.refetch()} /> : null}
                {rincianQuery.isSuccess && jenisKg.length === 0 ? <KeadaanKosong1 judul="Tidak ada jenis berstuan kg" keterangan="Setoran terpilih tidak punya baris berstuan kg. Isi uang diterima langsung." /> : null}
                {jenisKg.map((j) => {
                  const t = nilaiJenis(j);
                  const hargaOtomatis = j.hargaBawaan > 0 && t.harga === bawaanJenis(j).harga;
                  const kgAkhir = angkaDesimal(t.kg);
                  const beda = Math.round((kgAkhir - j.kg) * 1000) / 1000;
                  return (
                    <div key={j.material} className="flex flex-col gap-2 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate text-base font-bold text-tinta-900">{j.material}</span>
                        <span className="shrink-0 text-sm text-tinta-500">Dicatat {kgId(j.kg)} kg</span>
                      </div>
                      <label className="flex items-center justify-between gap-3 text-sm text-tinta-900">
                        Timbangan akhir
                        <input
                          inputMode="decimal"
                          placeholder="0 kg"
                          value={t.kg}
                          onChange={(e) => {
                            const v = e.target.value;
                            setBank(null);
                            setTimbangan((prev) => ({ ...prev, [j.material]: { ...(prev[j.material] ?? bawaanJenis(j)), kg: v } }));
                          }}
                          className="h-11 w-32 rounded-r1-12 border border-pasir-200 bg-kartu px-3 text-right text-base font-bold text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3 text-sm text-tinta-900">
                        Harga bank per kg
                        <input
                          inputMode="numeric"
                          placeholder="Rp 0"
                          value={t.harga ? rp(parseRupiah(t.harga)) : ''}
                          onChange={(e) => {
                            const v = e.target.value;
                            setBank(null);
                            setTimbangan((prev) => ({ ...prev, [j.material]: { ...(prev[j.material] ?? bawaanJenis(j)), harga: v } }));
                          }}
                          className="h-11 w-32 rounded-r1-12 border border-pasir-200 bg-kartu px-3 text-right text-base font-bold text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                        />
                      </label>
                      {hargaOtomatis ? (
                        <p className="text-right text-sm text-tinta-500">{j.hargaSeragam ? 'dari daftar harga' : 'rata-rata harga setoran'}</p>
                      ) : j.hargaBawaan <= 0 && !t.harga ? (
                        <p className="text-right text-sm text-tinta-500">Belum ada harga</p>
                      ) : null}
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="text-tinta-500">{t.kg ? `Selisih ${beda > 0 ? '+' : beda < 0 ? '−' : ''}${kgId(Math.abs(beda))} kg${beda < 0 ? ' (susut)' : ''}` : 'Isi timbangan akhir'}</span>
                        <span className="font-bold text-tinta-900">Subtotal {rp(subtotalJenis(j))}</span>
                      </div>
                    </div>
                  );
                })}
                {jenisKg.length > 0 ? (
                  <div className="flex items-center justify-between gap-3 rounded-r1-16 bg-daun-100 p-4">
                    <span className="text-sm font-bold text-tinta-900">Total timbangan akhir</span>
                    <span className="text-base font-bold text-hutan-700">{rp(totalTimbang)}</span>
                  </div>
                ) : null}
              </>
            ) : null}

            {langkah === 2 && sub2 === 'uang' ? (
              <>
                <label id="lbl-total-bank" className="text-[15px] font-bold text-tinta-900">
                  Uang yang diterima dari bank sampah
                </label>
                <InputRupiah1
                  nilai={totalInput}
                  labelId="lbl-total-bank"
                  aria-describedby="bantuan-total-bank"
                  onUbah={(v) => {
                    setTotalInput(v);
                    setBank(null);
                    resetPreview();
                  }}
                />
                <p id="bantuan-total-bank" className="text-sm text-tinta-500">
                  Isi total rupiah dari bank sampah, tanpa titik atau koma.
                </p>
                {totalReceived > MAKS_UANG ? <Banner1 varian="galat">{PESAN_MAKS_UANG}</Banner1> : null}
                <div className="flex flex-col gap-2 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
                  <BarisRincian1 label="Setoran dipilih">{formatNumber(selectedIds.length)} setoran</BarisRincian1>
                  <BarisRincian1 label="Estimasi dari nilai setoran">{rp(selectedEstimate)}</BarisRincian1>
                  {totalReceived > 0 ? (
                    <BarisRincian1 label="Selisih dengan uang diterima">
                      {selisih < 0 ? '− ' : selisih > 0 ? '+ ' : ''}
                      {rp(Math.abs(selisih))}
                    </BarisRincian1>
                  ) : null}
                </div>
                <Banner1 varian="info">Sistem membagi uang ini ke setiap setoran sesuai nilainya. Anda bisa mengubah angkanya di langkah berikut.</Banner1>
              </>
            ) : null}

            {langkah === 3 && suggestion ? (
              <>
                <div className="flex flex-col gap-2 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
                  <BarisRincian1 label="Diterima dari bank sampah">{rp(totalReceived)}</BarisRincian1>
                  <BarisRincian1 label="Catatan pembagian (tidak mengubah tabungan anggota)">
                    <span className={overAllocated ? 'text-bahaya-600' : undefined}>{rp(allocated)}</span>
                  </BarisRincian1>
                  {overAllocated ? (
                    <BarisRincian1 label="Melebihi uang diterima">
                      <span className="text-bahaya-600">− {rp(allocated - totalReceived)}</span>
                    </BarisRincian1>
                  ) : (
                    <BarisRincian1 label="Sisa untuk kas komunitas">{rp(totalReceived - allocated)}</BarisRincian1>
                  )}
                </div>
                {(() => {
                  const besar = suggestion.items.find((i) => selisihBesar(i.suggestedAmount, parseRupiah(amounts[i.transactionId] ?? '0')));
                  if (!besar) return null;
                  const nilai = parseRupiah(amounts[besar.transactionId] ?? '0');
                  const nama = candidates.find((x) => x.transactionId === besar.transactionId)?.anggotaName ?? 'anggota';
                  return (
                    <Banner1 varian="peringatan">
                      Selisih besar dari usulan: bagian {nama} {rp(Math.abs(nilai - besar.suggestedAmount))} lebih {nilai < besar.suggestedAmount ? 'kecil' : 'besar'} dari usulan. Tambahkan catatan di langkah berikut agar mudah dicek.
                    </Banner1>
                  );
                })()}
                {overAllocated ? <Banner1 varian="galat">Total catatan pembagian melebihi uang yang diterima. Kurangi {rp(allocated - totalReceived)} dari satu atau beberapa anggota.</Banner1> : null}
                {kelebihanMaks ? <Banner1 varian="galat">{PESAN_MAKS_UANG}</Banner1> : null}
                {hasZero ? <Banner1 varian="galat">Ada anggota yang menerima Rp 0. Ubah angkanya atau keluarkan setoran itu dari pilihan.</Banner1> : null}
                {suggestion.items.map((item) => {
                  const c = candidates.find((x) => x.transactionId === item.transactionId);
                  const nilai = parseRupiah(amounts[item.transactionId] ?? '0');
                  const berubah = nilai !== item.suggestedAmount;
                  return (
                    <div key={item.transactionId} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-r1-16 bg-kartu p-3.5 shadow-r1-kartu">
                      <div className="min-w-[8rem] flex-1">
                        <p id={`nm-${item.transactionId}`} className="truncate text-base font-bold leading-5 text-tinta-900">
                          {c?.anggotaName ?? 'Tanpa anggota'}
                        </p>
                        {nilai < 1 && item.nilaiNol ? (
                          <>
                            <p className="text-sm font-semibold text-bahaya-600">Belum ada harga katalog — isi bagian manual atau keluarkan dari pilihan</p>
                            <p className="text-sm text-tinta-500">Usulan {rp(item.suggestedAmount)}</p>
                            <button
                              type="button"
                              disabled={previewMutation.isPending}
                              onClick={() => keluarkan(item.transactionId)}
                              className="mt-1 inline-flex min-h-11 items-center rounded-full border-[1.5px] border-hutan-700 px-4 text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:opacity-60"
                            >
                              Keluarkan
                            </button>
                          </>
                        ) : nilai < 1 ? (
                          <p className="text-sm font-semibold text-bahaya-600">Setiap anggota harus menerima lebih dari Rp 0.</p>
                        ) : (
                          <p className="text-sm text-tinta-500">
                            Usulan {rp(item.suggestedAmount)}
                            {selisihBesar(item.suggestedAmount, nilai) ? ' · selisih besar' : berubah ? ' · diubah' : ''}
                            {/* Varian mode Poin dan Rupiah (frame 109665): poin setoran ikut tampil dan tidak berubah. */}
                            {showsPoints(komunitas.data?.rewardDisplay) ? ` · Poin ${formatNumber(item.currentPoints)} tetap` : ''}
                          </p>
                        )}
                      </div>
                      <div className="min-w-[170px] flex-[1_1_170px]">
                        <InputRupiah1
                          nilai={amounts[item.transactionId] ?? ''}
                          labelId={`nm-${item.transactionId}`}
                          tinggi={48}
                          aria-invalid={nilai < 1 || undefined}
                          onUbah={(v) => setAmounts((prev) => ({ ...prev, [item.transactionId]: v }))}
                        />
                      </div>
                    </div>
                  );
                })}
                <p className="text-sm text-tinta-500">Poin anggota tidak berubah oleh penyelesaian ini.</p>
              </>
            ) : null}

            {langkah === 4 ? (
              <>
                <label htmlFor="catatan-bank" className="text-[15px] font-bold text-tinta-900">
                  Catatan (boleh dikosongkan)
                </label>
                <textarea
                  id="catatan-bank"
                  value={catatan}
                  maxLength={MAKS_CATATAN}
                  rows={4}
                  placeholder="Contoh: uang diterima Rabu 18 Nov 2026"
                  onChange={(e) => setCatatan(e.target.value)}
                  className="w-full resize-none rounded-r1-16 border border-pasir-200 bg-kartu p-3 text-sm text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                />
                <p className="text-right text-[13px] text-tinta-500">{catatan.length} dari {MAKS_CATATAN} huruf</p>
                <p className="text-sm text-tinta-500">Catatan terlihat oleh Pengurus dan Petugas di riwayat. Jangan menulis data pribadi anggota.</p>
                <h3 className="pt-1 text-[15px] font-bold text-tinta-900">Foto nota (boleh dilewati)</h3>
                <input ref={berkasRef} type="file" accept={ACCEPT_FOTO} hidden onChange={(e) => e.target.files?.[0] && void pilihFoto(e.target.files[0])} />
                {galatFoto ? <Banner1 varian="galat">{galatFoto}</Banner1> : null}
                {fotoUrl ? (
                  <div className="flex flex-col gap-2 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
                    {fotoInfo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={fotoInfo.pratinjau} alt="Pratinjau foto nota" className="max-h-56 w-full rounded-r1-12 bg-krem-50 object-contain" />
                    ) : null}
                    {fotoInfo ? <p className="text-sm text-tinta-500">{fotoInfo.nama} · {kgId(fotoInfo.ukuran / 1048576)} MB</p> : null}
                    <div className="flex gap-3">
                      <Tombol1 varian="garis" className="flex-1" disabled={unggah} onClick={() => berkasRef.current?.click()}>{unggah ? 'Mengunggah…' : 'Ganti foto'}</Tombol1>
                      <Tombol1 varian="bahaya" className="flex-1" disabled={unggah} onClick={() => { setFotoUrl(null); setFotoInfo(null); }}>Hapus foto</Tombol1>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 rounded-r1-20 border border-dashed border-pasir-200 bg-kartu p-4">
                    <p className="text-sm text-tinta-500">Foto nota boleh dilewati.</p>
                    <Tombol1 varian="garis" disabled={unggah} onClick={() => berkasRef.current?.click()}>{unggah ? 'Mengunggah…' : 'Tambah foto nota'}</Tombol1>
                  </div>
                )}
              </>
            ) : null}

            {langkah === 5 && suggestion ? (
              <>
                {galatSimpan ? <Banner1 varian="galat">{galatSimpan.pesan}</Banner1> : null}
                <div className="flex flex-col gap-2 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
                  <BarisRincian1 label="Setoran diselesaikan">
                    {formatNumber(suggestion.items.length)} setoran{totalKgDipilih !== null ? ` · ${formatKg(totalKgDipilih)} kg` : ''}
                  </BarisRincian1>
                  <BarisRincian1 label="Uang diterima">{rp(totalReceived)}</BarisRincian1>
                  <BarisRincian1 label={`Catatan pembagian ke ${formatNumber(jumlahAnggota(dipilih))} anggota (tidak mengubah tabungan anggota)`}>{rp(allocated)}</BarisRincian1>
                  <BarisRincian1 label="Sisa untuk kas komunitas">{rp(totalReceived - allocated)}</BarisRincian1>
                  {tujuan ? <BarisRincian1 label="Tujuan">{LABEL_TUJUAN[tujuan]}{namaTujuan.trim() ? ` · ${namaTujuan.trim()}` : ''}</BarisRincian1> : null}
                  {bank && bank.kg > 0 ? <BarisRincian1 label="Berat akhir bank">{kgId(bank.kg)} kg</BarisRincian1> : null}
                  <BarisRincian1 label="Catatan">{catatan.trim() || 'Tidak ada catatan'}</BarisRincian1>
                  <BarisRincian1 label="Foto nota">{fotoUrl ? 'Terlampir' : 'Tidak dilampirkan'}</BarisRincian1>
                </div>
                <button
                  type="button"
                  onClick={() => setLangkah(3)}
                  className="flex min-h-12 items-center justify-between gap-2 rounded-r1-16 text-left text-[15px] font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                >
                  Lihat pembagian per setoran ({formatNumber(suggestion.items.length)})
                  <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                </button>
                <Banner1 varian="info">
                  {formatNumber(suggestion.items.length)} setoran otomatis ditandai sudah disetor ke bank dan dikunci. Penyelesaian bisa dibatalkan oleh Pengurus setelah disimpan. Poin anggota tidak berubah.
                </Banner1>
              </>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col gap-3 pb-8">
            {historyQuery.isLoading ? <MemuatBaris1 jumlah={3} tinggi={150} label="Memuat riwayat penyelesaian" /> : null}
            {historyQuery.isError && !historyQuery.data ? (
              <KeadaanGagal1 judul="Riwayat belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void historyQuery.refetch()} />
            ) : null}
            {historyQuery.isSuccess && riwayatItems.length === 0 ? (
              <KeadaanKosong1
                judul="Belum ada penyelesaian bank sampah"
                keterangan="Uang bank sampah yang sudah Anda bagikan ke anggota akan tampil di sini."
                aksi={<Tombol1 onClick={() => setTab('setor')}>Mulai Setoran Bank</Tombol1>}
              />
            ) : null}
            {riwayatItems.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setGalatDetail(null);
                  setRiwayatDipilih(s.id);
                }}
                aria-label={`Penyelesaian ${tanggalJam(s.confirmedAt)}, diterima ${rp(s.totalReceived)}`}
                className="flex w-full flex-col gap-3 rounded-r1-20 border border-pasir-200 bg-kartu p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block text-base font-bold leading-5 text-tinta-900">{tanggalJam(s.confirmedAt)}</span>
                    <span className="block text-sm text-tinta-500">
                      {s.createdByName ? `Oleh ${s.createdByName} · ` : ''}
                      {formatNumber(jumlahAnggota(s.items))} anggota
                    </span>
                  </span>
                  <Lencana1 varian={s.status === 'CONFIRMED' ? 'terverifikasi' : 'netral'} className={s.status === 'CONFIRMED' ? 'text-hutan-700' : 'text-tinta-900'}>{s.status === 'CONFIRMED' ? 'Aktif' : 'Dibatalkan'}</Lencana1>
                </span>
                <AngkaRiwayat1 e={s} ringkas />
                <span className="flex items-center justify-between gap-1.5 text-sm">
                  {(() => {
                    const c = catatanKartu(s, s.status === 'CANCELLED', s.status === 'CANCELLED' && s.cancelledAt ? `Dibatalkan ${tanggalJam(s.cancelledAt)}` : null);
                    return <span className={cn('font-bold', c.kelas)}>{c.teks}</span>;
                  })()}
                  <ChevronRight className="h-5 w-5 shrink-0 text-tinta-500" aria-hidden="true" />
                </span>
              </button>
            ))}
            {historyQuery.hasNextPage ? (
              <Tombol1 varian="garis" disabled={historyQuery.isFetchingNextPage} onClick={() => void historyQuery.fetchNextPage()}>
                {historyQuery.isFetchingNextPage ? 'Memuat…' : 'Muat lebih banyak'}
              </Tombol1>
            ) : null}
            {historyQuery.isError && historyQuery.data ? <Banner1 varian="galat">Riwayat berikutnya belum bisa dimuat. Coba lagi.</Banner1> : null}
          </div>
        )}
      </div>

      {tab === 'setor' && adaIsi ? (
        <AksiBawah1>
          <div className="flex w-full flex-col gap-2">
            {langkah === 1 ? (
              <>
                <RingkasanAksi teks={selectedIds.length > 0 ? `${formatNumber(selectedIds.length)} setoran dipilih · estimasi ${rp(selectedEstimate)}` : 'Belum ada setoran dipilih'} />
                <Tombol1 disabled={selectedIds.length === 0 || !!pesanKunci} onClick={() => setLangkah(2)}>
                  Lanjut: uang diterima
                </Tombol1>
              </>
            ) : null}
            {langkah === 2 && sub2 === 'uang' ? (
              <>
                <Tombol1 disabled={selectedIds.length === 0 || totalReceived < 1 || totalReceived > MAKS_UANG || previewMutation.isPending} onClick={() => (adaTujuan ? setSub2('tujuan') : previewMutation.mutate(selectedIds))}>
                  {previewMutation.isPending ? 'Menghitung…' : adaTujuan ? 'Lanjut: tujuan' : 'Hitung pembagian'}
                </Tombol1>
                <Tombol1 varian="garis" disabled={selectedIds.length === 0} onClick={() => setSub2('rincian')}>
                  Isi rincian timbangan akhir
                </Tombol1>
                <Tombol1 varian="garis" onClick={kembaliLangkah}>
                  Kembali
                </Tombol1>
              </>
            ) : null}
            {langkah === 2 && sub2 === 'rincian' ? (
              <>
                <Tombol1
                  disabled={totalTimbang < 1}
                  onClick={() => {
                    setTotalInput(String(totalTimbang));
                    setBank({ kg: kgAkhirTotal, total: totalTimbang });
                    resetPreview();
                    setSub2('uang');
                  }}
                >
                  {totalTimbang > 0 ? `Pakai ${rp(totalTimbang)} sebagai uang diterima` : 'Pakai total timbangan sebagai uang diterima'}
                </Tombol1>
                <Tombol1 varian="garis" onClick={kembaliLangkah}>
                  Kembali
                </Tombol1>
              </>
            ) : null}
            {langkah === 2 && sub2 === 'tujuan' ? (
              <>
                <Tombol1 disabled={!tujuan || previewMutation.isPending} onClick={() => previewMutation.mutate(selectedIds)}>
                  {previewMutation.isPending ? 'Menghitung…' : 'Lanjut'}
                </Tombol1>
                <Tombol1 varian="garis" onClick={kembaliLangkah}>
                  Kembali
                </Tombol1>
              </>
            ) : null}
            {langkah === 3 ? (
              <>
                <RingkasanAksi teks={overAllocated ? `Catatan pembagian ${rp(allocated)} · Melebihi ${rp(allocated - totalReceived)}` : `Catatan pembagian ${rp(allocated)} (tidak mengubah tabungan anggota) · Sisa untuk kas ${rp(totalReceived - allocated)}`} />
                <Tombol1 disabled={overAllocated || hasZero || kelebihanMaks} onClick={() => setLangkah(4)}>
                  Lanjut: catatan dan bukti
                </Tombol1>
                <Tombol1 varian="garis" onClick={kembaliLangkah}>
                  Kembali
                </Tombol1>
              </>
            ) : null}
            {langkah === 4 ? (
              <>
                <Tombol1 onClick={() => setLangkah(5)}>Lanjut: konfirmasi</Tombol1>
                <Tombol1 varian="garis" onClick={kembaliLangkah}>
                  Kembali
                </Tombol1>
              </>
            ) : null}
            {langkah === 5 ? (
              <>
                {confirmMutation.isPending ? <RingkasanAksi teks="Jangan tutup halaman ini sampai penyimpanan selesai." /> : null}
                {galatSimpan?.jenis === 'izin' || galatSimpan?.jenis === 'tidakBisa' ? (
                  <Tombol1
                    onClick={() => {
                      setGalatSimpan(null);
                      void eligibleQuery.refetch();
                      setLangkah(1);
                    }}
                  >
                    Kembali ke daftar setoran
                  </Tombol1>
                ) : galatSimpan?.jenis === 'berubah' ? (
                  <Tombol1
                    onClick={() => {
                      setGalatSimpan(null);
                      void eligibleQuery.refetch();
                      setDialogSimpan(true);
                    }}
                  >
                    Muat ulang dan coba lagi
                  </Tombol1>
                ) : (
                  <Tombol1 disabled={overAllocated || hasZero || confirmMutation.isPending} onClick={() => setDialogSimpan(true)}>
                    {confirmMutation.isPending ? 'Menyimpan...' : galatSimpan ? 'Coba lagi' : 'Simpan penyelesaian'}
                  </Tombol1>
                )}
                {galatSimpan?.jenis === 'jaringan' ? (
                  <Tombol1
                    varian="garis"
                    onClick={() => {
                      void queryClient.invalidateQueries({ queryKey: ['cash-settlements', komunitasId, 'riwayat'] });
                      setTab('riwayat');
                    }}
                  >
                    Lihat Riwayat
                  </Tombol1>
                ) : (
                  <Tombol1 varian="garis" disabled={confirmMutation.isPending} onClick={kembaliLangkah}>
                    Kembali
                  </Tombol1>
                )}
              </>
            ) : null}
          </div>
        </AksiBawah1>
      ) : null}

      <DialogKonfirmasi1
        buka={dialogSimpan}
        onTutup={() => setDialogSimpan(false)}
        judul="Simpan penyelesaian?"
        isi={`Catatan pembagian ${rp(allocated)} untuk ${formatNumber(jumlahAnggota(dipilih))} anggota (tidak mengubah tabungan). Sisa ${rp(totalReceived - allocated)} untuk kas komunitas. ${formatNumber(suggestion?.items.length ?? 0)} setoran ditandai sudah disetor ke bank dan dikunci.`}
        labelYa="Ya, simpan"
        labelBatal="Batal"
        sejajar
        onYa={() => {
          // Dialog ditutup lebih dulu supaya layar "Menyimpan" (frame 109390) terlihat selama permintaan berjalan.
          setDialogSimpan(false);
          setGalatSimpan(null);
          confirmMutation.mutate();
        }}
        sibuk={confirmMutation.isPending}
      />

      <SheetBawah1 buka={!!detailId} onTutup={() => setDetailId(null)} judul="Detail setoran">
        {detailQuery.isLoading ? <MemuatBaris1 jumlah={2} tinggi={80} label="Memuat detail" /> : null}
        {detailQuery.isError ? <p role="alert" className="text-center text-sm font-bold text-bahaya-600">Gagal memuat detail setoran.</p> : null}
        {detailQuery.data ? (
          (() => {
            const tx = detailQuery.data;
            const c = candidates.find((x) => x.transactionId === tx.id);
            const terpilih = selected.has(tx.id);
            return (
              <div className="flex flex-col gap-3">
                <div className="text-center">
                  <p className="text-base font-bold text-tinta-900">{tx.anggotaName ?? 'Tanpa anggota'}</p>
                  <p className="text-sm text-tinta-500">{formatDateTime(tx.createdAt)}</p>
                </div>
                <div className="flex flex-col gap-2 rounded-r1-16 bg-krem-50 p-3">
                  {tx.lines.map((l) => (
                    <div key={l.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate font-bold text-tinta-900">{l.material}</span>
                        <span className="block text-tinta-500">
                          {formatQty(l.qty, l.uom)} {l.uom} × {rp(Number(l.unitPrice))}
                        </span>
                      </span>
                      <span className="shrink-0 font-bold text-tinta-900">{rp(Number(l.subtotal))}</span>
                    </div>
                  ))}
                  {tx.lines.length === 0 ? <p className="text-center text-sm text-tinta-500">Tidak ada rincian item.</p> : null}
                </div>
                <BarisRincian1 label={`Total ${formatKg(tx.totalWeightKg)} kg`}>{rp(Number(tx.totalValue))}</BarisRincian1>
                <BarisRincian1 label={tx.selfReported ? 'Sumber' : 'Pencatat'}>{tx.selfReported ? 'Lapor mandiri' : (tx.recordedByName ?? tx.petugasName ?? '–')}</BarisRincian1>
                {c ? <BarisRincian1 label="Estimasi uang">{c.estimatedAmount !== null ? rp(c.estimatedAmount) : 'Nilai belum ada'}</BarisRincian1> : null}
                {tx.notes ? (
                  <p className="flex items-start gap-1.5 rounded-r1-12 bg-krem-50 p-3 text-sm text-tinta-900">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    {tx.notes}
                  </p>
                ) : null}
                {c ? (
                  <Tombol1
                    varian={terpilih ? 'garis' : 'primer'}
                    onClick={() => {
                      toggle(tx.id);
                      setDetailId(null);
                    }}
                  >
                    {terpilih ? 'Batal pilih setoran ini' : 'Pilih setoran ini'}
                  </Tombol1>
                ) : null}
              </div>
            );
          })()
        ) : null}
      </SheetBawah1>
    </div>
  );
}
