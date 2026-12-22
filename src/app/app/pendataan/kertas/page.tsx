'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CalendarDays, ChevronDown, Lock, Plus, TriangleAlert, Check } from 'lucide-react';
import {
  AksiBawah1,
  AppBarDetail1,
  Banner1,
  BarisNasabahKertas1,
  BidangCariKertas1,
  BidangTanggal1,
  Chip1,
  ChipJenis1,
  DialogKonfirmasi1,
  IkonHasilKertas1,
  InputBerat1,
  KartuHitung1,
  KartuNasabahKertas1,
  KeadaanGagal1,
  KeadaanKosong1,
  KemajuanNasabah1,
  LangkahCatat1,
  Lencana1,
  LencanaKode1,
  MemuatNasabah1,
  PeringatanKertas1,
  Tombol1
} from '@/components/pwa-1';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { SheetDihitungOleh1, useKandidatDihitung } from '@/components/staf-1/dihitung-oleh';
import { usePointRules } from '@/hooks/use-point-rules';
import { usePratinjauPoinServer } from '@/hooks/use-points-preview';
import { ApiError } from '@/lib/api-client';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { invalidateDomains } from '@/lib/query-keys';
import { depositPointsEstimate, pointsForWeight } from '@/lib/points';
import { activeWasteTypesForKomunitas, catalogCategoriesFor, COLLECTION_WASTE_TYPES, fetchCatalogItemsForCategories } from '@/lib/waste-types';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import { formatQty, formatRupiah } from '@/lib/format';
import { bulatkanKg, evaluateItemWeighings, formatWeighingsBreakdown, MAX_WEIGHINGS_PER_ITEM } from '@/lib/weighings';
import {
  angkaDariIsian,
  buatBarisSetoran,
  buatKunciIdempoten,
  localDateString,
  tanggalPanjangId,
  tanggalTimbangTerlamaHari,
  petunjukBatasMundur,
  cekDuplikat,
  pesanDuplikat,
  weighedAtDariTanggal
} from '@/lib/catat-setoran';
import {
  BERAT_TIDAK_LAZIM_KG,
  barisBaru,
  bacaDraf,
  daftarDraf,
  drafBaru,
  hapusDraf,
  hariLalu,
  hitungBaris,
  jumlahTerisi,
  pindahTanggalDraf,
  tulisDraf,
  type BarisDraf,
  type DrafSesi
} from '@/lib/kertas-draf';
import { displayName } from '@/lib/utils';
import { cn } from '@/lib/utils';
import type { CreateWasteTransactionInput, PaginatedData, WasteCatalogItemSummary, WasteTransactionSummary } from '@green-community/types';
import { useStatusSesiStabil } from '@/hooks/use-sesi-siap';

/*
 * Input dari kertas (Petugas 1.0 section 2, halaman 32388): Pilih sesi 33229 dan 34631 (ada draf), Daftar nasabah 34979 / 35658 kosong / 35572 gagal /
 * 35486 memuat, Isi timbangan 37702 / 39565 tidak lazim / 39247 galat 0 dan pcs / 38725 galat desimal / 37925 timbangan berantai, Ringkasan sesi
 * 39813 / 40755 Rupiah saja dan selisih / 40651 Poin saja, Hasil kirim 41277 / 48392 / 48357, tanggal melewati batas 41955, jaringan putus 41916,
 * selisih total terkirim 41450. Duplikat terdeteksi (frame Pengurus 98028): dibangun lewat POST /waste-transactions/duplicate-check per nasabah sebelum kirim;
 * aksi "Lewati yang duplikat (n)" mengirim hanya nasabah yang tidak duplikat dan menandai sisanya 'dilewati' di draf, "Tetap kirim sebagai setoran baru" mengirim semua.
 * Tiap nasabah = satu POST /waste-transactions (payload sama dengan Catat langsung) dengan clientRequestId milik baris yang tersimpan di draf.
 */

type Layar = 'pilih' | 'daftar' | 'isi' | 'ringkasan' | 'hasil';
type Saring = 'semua' | 'belum' | 'selesai';
type SetoranTersimpan = WasteTransactionSummary;

interface RingkasHasil {
  tanggal: string;
  jumlah: number;
  totalKg: number;
  rupiah: number;
  poin: number;
  /** True bila poin berasal dari pratinjau server (bukan perkiraan lokal). */
  poinPasti?: boolean;
  terverifikasi: number;
  menunggu: number;
  /** Total di kertas dikurangi hitungan aplikasi; null bila tidak diisi atau tanpa Rupiah. */
  selisih: number | null;
  totalKertas: number | null;
  totalAplikasi: number;
}

type HasilKirim =
  | ({ jenis: 'berhasil' } & RingkasHasil)
  | ({ jenis: 'sebagian'; gagal: { nomor: number; nama: string; pesan: string }[]; dilewati: { nomor: number; nama: string }[]; terkirim: number } & Pick<RingkasHasil, 'tanggal'>)
  | ({ jenis: 'jaringan'; terkirim: number } & Pick<RingkasHasil, 'tanggal'>)
  | ({ jenis: 'tanggal'; pesan: string } & Pick<RingkasHasil, 'tanggal'>);

/** Tombol / Outline (node 41310): putih, garis 1,5 daun/600, teks daun/600 15/700. */
const kelasGaris = 'border-[1.5px] border-daun-600 bg-kartu text-daun-600 hover:bg-kartu';
const kg2 = (n: number) => n.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qtyTeks = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 2 });
const rp = (n: number) => `Rp ${formatRupiah(Math.round(n))}`;
/**
 * Poin di layar ini: dari server (GET /waste-transactions/points-preview, M3) bila sudah ada = poin final; selama belum ada (offline, gagal, atau
 * baru diketik) memakai rumus lokal yang sama dan diberi "≈". Poin final tetap dihitung server saat diverifikasi.
 */
const pts = (n: number, pasti = false) => `${pasti ? '' : '≈ '}${formatRupiah(Math.round(n))} pts`;

/** Pesan galat berat sesuai frame 39247 dan 38725 (aturan validasinya tetap dari src/lib/weighings.ts). */
function pesanGalatBerat(raw: string | undefined, uom: string, pesan: string | null): string | null {
  if (!pesan) return null;
  const t = (raw ?? '').trim().replace(',', '.');
  if (uom === 'PCS') return /bilangan bulat/i.test(pesan) ? 'Jumlah pcs harus bilangan bulat. Tulis tanpa koma, mis. 3. Angka tidak dibulatkan otomatis.' : pesan;
  const tigaDesimal = /^\d+\.\d{3,}$/.test(t);
  if (tigaDesimal) {
    const n = Number(t);
    const bawah = (Math.floor(n * 100) / 100).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const atas = (Math.ceil(n * 100) / 100).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `Maksimal 2 angka di belakang koma. Ubah jadi ${bawah} atau ${atas}; aplikasi tidak membulatkan sendiri.`;
  }
  if (/lebih dari 0/i.test(pesan)) return 'Berat harus lebih dari 0. Ketik angka, mis. 5,5.';
  return pesan;
}

/** Bingkai layar: AppBar Detail, Langkah n dari 4, isi (padding 8/16/16, gap 12) dan bilah aksi bawah. Di luar komponen halaman supaya isian tidak dibuat ulang tiap render. */
function Kerangka({
  langkah,
  nama,
  onKembali,
  judul = 'Input dari kertas',
  bawah,
  children
}: {
  langkah: 1 | 2 | 3 | 4;
  nama: string;
  onKembali: () => void;
  judul?: string;
  bawah?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <AppBarDetail1 judul={judul} onKembali={onKembali} />
      <div className="pt-2">
        <LangkahCatat1 no={langkah} nama={nama} />
      </div>
      <div className={cn('flex flex-col gap-3 px-4 pt-3', bawah ? 'pb-44' : 'pb-8')}>{children}</div>
      {bawah ? (
        <AksiBawah1>
          <div className="flex w-full flex-col gap-2">{bawah}</div>
        </AksiBawah1>
      ) : null}
    </>
  );
}

export default function InputDariKertasPage() {
  const router = useRouter();
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const sessionStatus = useStatusSesiStabil();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const userId = session?.user?.id;

  const hariIni = localDateString();

  const [layar, setLayar] = useState<Layar>('pilih');
  const [draf, setDrafState] = useState<DrafSesi | null>(null);
  const [hasil, setHasil] = useState<HasilKirim | null>(null);
  const [tersimpan, setTersimpan] = useState<DrafSesi[]>([]);
  const [tanggalBaru, setTanggalBaru] = useState(hariIni);
  const [ubahTanggal, setUbahTanggal] = useState(false);
  const [drafTerpilih, setDrafTerpilih] = useState<string | null>(null);
  const [buangDraf, setBuangDraf] = useState<DrafSesi | null>(null);
  const [kataCari, setKataCari] = useState('');
  const [saring, setSaring] = useState<Saring>('semua');
  const [nasabahAktif, setNasabahAktif] = useState<string | null>(null);
  const [jenisAktif, setJenisAktif] = useState<string | undefined>(undefined);
  const [idxAktif, setIdxAktif] = useState(0);
  const [mengubah, setMengubah] = useState(false);
  const [semuaNasabah, setSemuaNasabah] = useState(false);
  const [mengirim, setMengirim] = useState<{ selesai: number; total: number } | null>(null);
  const [gantiTanggal, setGantiTanggal] = useState(false);
  // Pengurus 1.0 frame 95845 (kartu "Dihitung oleh"): bawaan Pengurus sendiri; dipilih lain -> PUT counted-by setelah setoran terkirim.
  const [dihitungOleh, setDihitungOleh] = useState<string | null>(null);
  const [sheetDihitung, setSheetDihitung] = useState(false);
  const [tanggalGanti, setTanggalGanti] = useState(hariIni);
  const kirimRef = useRef(false);
  // Nasabah yang punya setoran serupa (duplicate-check): menahan kirim sampai "Tetap kirim sebagai setoran baru"; tidak pernah memblokir.
  const [duplikatSesi, setDuplikatSesi] = useState<Array<{ id: string; nama: string; pesan: string }>>([]);

  const { data: komunitas } = useKomunitasDetail(komunitasId);
  // Setelan komunitas (Pengurus tahap 4, keputusan No. 9): ambang peringatan berat tidak lazim; bawaan 50 kg bila belum terbaca.
  const ambangLazim = komunitas?.unusualWeightKg ?? BERAT_TIDAK_LAZIM_KG;
  const pengurusKertas = membership?.role === 'PENGURUS';
  const kandidatHitung = useKandidatDihitung(komunitasId, pengurusKertas);
  // Batas mundur per komunitas (diatur Pengurus; default BE 14 hari): hari ini dikurangi backdateLimitDays.
  const batasMundur = komunitas?.backdateLimitDays;
  const tanggalTerlama = tanggalTimbangTerlamaHari(batasMundur);
  const teksBatas = petunjukBatasMundur(batasMundur);
  const facilitiesLoaded = komunitas !== undefined;
  const imbalan = komunitas?.rewardDisplay;
  const tampilRupiah = showsRupiah(imbalan);
  const tampilPoin = showsPoints(imbalan);
  const { pointsPerKg, keaktifanPoints } = usePointRules();

  // Katalog: sama dengan Catat langsung (satu cache).
  const jenisTersedia = useMemo(
    () => [...activeWasteTypesForKomunitas(komunitas?.facilities, COLLECTION_WASTE_TYPES)].sort((a, b) => a.name.localeCompare(b.name, 'id')),
    [komunitas]
  );
  const kategoriKatalog = useMemo(() => jenisTersedia.flatMap((wt) => catalogCategoriesFor(wt, komunitas?.facilities)), [jenisTersedia, komunitas]);
  const katalog = useQuery({
    queryKey: ['waste-catalog', komunitasId, kategoriKatalog.join(',')],
    queryFn: () =>
      fetchCatalogItemsForCategories(
        (category) => api<PaginatedData<WasteCatalogItemSummary>>('/waste-catalog', { query: { komunitasId, category, pageSize: 50 } }),
        kategoriKatalog
      ),
    enabled: kategoriKatalog.length > 0 && !!komunitasId && sessionStatus === 'authenticated' && jenisTersedia.length > 0
  });
  const itemKatalog = useMemo(() => katalog.data?.items ?? [], [katalog.data]);
  const bisaDipilih = (item: WasteCatalogItemSummary) => item.status !== 'PENDING' && item.currentPrice != null;

  // Nasabah: anggota aktif komunitas (endpoint dan kunci cache sama dengan Pilih anggota Catat langsung).
  const anggota = useQuery({
    queryKey: ['members', komunitasId, 'scan-list'],
    queryFn: () =>
      api<{
        items: { id: string; role: string; memberCode: string | null; status: string; user: { id: string; name: string } }[];
      }>(`/komunitas/${komunitasId}/members`, { query: { pageSize: 300 } }),
    enabled: !!komunitasId && sessionStatus === 'authenticated'
  });
  const nasabah = useMemo(() => {
    const aktif = (anggota.data?.items ?? []).filter((m) => m.role === 'ANGGOTA' && m.status === 'ACTIVE');
    aktif.sort((a, b) => (a.memberCode ?? '￿').localeCompare(b.memberCode ?? '￿', 'id') || a.user.name.localeCompare(b.user.name, 'id'));
    return aktif.map((m, i) => {
      const nomorTersimpan = draf?.baris[m.id]?.nomor;
      return { membershipId: m.id, nomor: nomorTersimpan ?? i + 1, nama: displayName(m.user.name), kode: m.memberCode };
    });
  }, [anggota.data, draf]);

  // Daftar draf tersimpan di perangkat untuk Pilih sesi.
  useEffect(() => {
    if (!komunitasId || !userId || layar !== 'pilih') return;
    const daftar = daftarDraf(komunitasId, userId);
    setTersimpan(daftar);
    setDrafTerpilih((cur) => (cur && daftar.some((d) => d.tanggal === cur) ? cur : (daftar[0]?.tanggal ?? null)));
  }, [komunitasId, userId, layar, buangDraf]);

  // Jumlah nasabah ikut tercatat di draf (kemajuan di Pilih sesi sebelum daftar termuat).
  useEffect(() => {
    if (layar !== 'hasil' && draf && nasabah.length > 0 && draf.jumlahNasabah !== nasabah.length) {
      const next = { ...draf, jumlahNasabah: nasabah.length };
      setDrafState(next);
      if (jumlahTerisi(next) > 0) tulisDraf(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nasabah.length]);

  function simpan(next: DrafSesi) {
    setDrafState(next);
    tulisDraf(next);
  }

  function mulai(tanggal: string) {
    if (!komunitasId || !userId) return;
    const ada = bacaDraf(komunitasId, userId, tanggal) ?? drafBaru(komunitasId, userId, tanggal);
    setDrafState(ada);
    setKataCari('');
    setSaring('semua');
    setLayar('daftar');
  }

  const baris = (id: string): BarisDraf | undefined => draf?.baris[id];
  const hitungDari = (b: BarisDraf | undefined) => (draf && b ? hitungBaris(b, draf.item, ambangLazim) : null);

  const hitungSemua = useMemo(() => {
    if (!draf) return [];
    return Object.values(draf.baris)
      .sort((a, b) => a.nomor - b.nomor)
      .map((b) => ({ baris: b, hitung: hitungBaris(b, draf.item, ambangLazim) }));
  }, [draf, ambangLazim]);
  const terisiList = hitungSemua.filter((x) => x.hitung.ada);
  const jumlahIsi = terisiList.length;
  const totalNasabah = nasabah.length || draf?.jumlahNasabah || 0;
  const totalKgSesi = terisiList.reduce((s, x) => s + x.hitung.totalKg, 0);
  const totalNilaiSesi = terisiList.reduce((s, x) => s + x.hitung.totalNilai, 0);
  const pratinjauPoin = usePratinjauPoinServer(
    terisiList.map((x) => x.hitung.totalKg),
    (kg) => depositPointsEstimate(kg, pointsPerKg, keaktifanPoints)
  );
  const poinBaris = (kgBaris: number) => pratinjauPoin.poin(kgBaris).nilai;
  const poinPasti = (kgList: number[]) => kgList.every((kg) => pratinjauPoin.poin(kg).pasti);
  /**
   * R-4: selisih poin nasabah (server bila ada) dan jumlah poin baris per jenis = bonus keaktifan (sekali per setoran). Baris per jenis
   * dibulatkan sendiri-sendiri supaya jumlah baris + bonus tepat sama dengan total nasabah.
   */
  const bonusKeaktifan = (h: { totalKg: number; rincian: { item: { uom: string }; qty: number }[] }) =>
    Math.round(poinBaris(h.totalKg)) - h.rincian.reduce((s, r) => s + (r.item.uom === 'KG' ? Math.round(pointsForWeight(r.qty, pointsPerKg)) : 0), 0);
  const totalPoinSesi = terisiList.reduce((s, x) => s + poinBaris(x.hitung.totalKg), 0);
  const totalPoinPasti = poinPasti(terisiList.map((x) => x.hitung.totalKg));
  const adaGalatSesi = terisiList.some((x) => x.hitung.adaGalat || x.hitung.tidakLaziBelumDikonfirmasi.length > 0);
  const kertasAngka = draf && draf.totalKertas !== '' ? Number(draf.totalKertas) : null;
  const selisihKertas = tampilRupiah && kertasAngka !== null && Number.isFinite(kertasAngka) ? Math.round(kertasAngka - totalNilaiSesi) : null;

  /** Nasabah berikutnya yang belum diisi: setelah nomor sekarang, lalu dari awal. */
  function berikutnyaSetelah(nomorSekarang: number | null): (typeof nasabah)[number] | null {
    const belum = nasabah.filter((n) => !hitungDari(baris(n.membershipId))?.ada);
    const setelah = belum.find((n) => nomorSekarang === null || n.nomor > nomorSekarang);
    return setelah ?? belum[0] ?? null;
  }

  function bukaNasabah(id: string) {
    setNasabahAktif(id);
    const b = baris(id);
    const pertama = b && Object.keys(b.timbangan)[0];
    const awal = pertama ?? itemKatalog.find(bisaDipilih)?.id;
    setJenisAktif(awal);
    setIdxAktif(0);
    setMengubah(false);
    setLayar('isi');
  }

  function ubahBaris(id: string, fn: (b: BarisDraf) => BarisDraf, itemSnap?: WasteCatalogItemSummary) {
    if (!draf) return;
    const n = nasabah.find((x) => x.membershipId === id);
    const lama = draf.baris[id] ?? (n ? barisBaru(n) : undefined);
    if (!lama) return;
    const baru = { ...fn(lama), diubah: Date.now(), status: lama.status === 'gagal' || lama.status === 'dilewati' ? ('belum' as const) : lama.status };
    simpan({
      ...draf,
      item: itemSnap ? { ...draf.item, [itemSnap.id]: itemSnap } : draf.item,
      baris: { ...draf.baris, [id]: baru },
      jumlahNasabah: nasabah.length || draf.jumlahNasabah
    });
  }

  function ubahTimbangan(id: string, item: WasteCatalogItemSummary, index: number, raw: string) {
    ubahBaris(
      id,
      (b) => {
        const cur = b.timbangan[item.id] ? [...b.timbangan[item.id]] : [''];
        cur[index] = raw;
        const kosong = cur.every((v) => v.trim() === '');
        if (kosong && cur.length === 1) {
          const { [item.id]: _buang, ...sisa } = b.timbangan;
          return { ...b, timbangan: sisa };
        }
        return { ...b, timbangan: { ...b.timbangan, [item.id]: cur } };
      },
      item
    );
  }

  function tambahTimbangan(id: string, item: WasteCatalogItemSummary) {
    const panjang = baris(id)?.timbangan[item.id]?.length ?? 1;
    if (panjang >= MAX_WEIGHINGS_PER_ITEM) return;
    ubahBaris(id, (b) => ({ ...b, timbangan: { ...b.timbangan, [item.id]: [...(b.timbangan[item.id] ?? ['']), ''] } }), item);
    setIdxAktif(panjang);
    setMengubah(true);
  }

  function hapusTimbangan(id: string, item: WasteCatalogItemSummary, index: number) {
    ubahBaris(id, (b) => {
      const cur = b.timbangan[item.id] ?? [''];
      const next = cur.filter((_, i) => i !== index);
      if (next.length === 0 || (next.length === 1 && next[0].trim() === '')) {
        const { [item.id]: _buang, ...sisa } = b.timbangan;
        return { ...b, timbangan: sisa };
      }
      return { ...b, timbangan: { ...b.timbangan, [item.id]: next } };
    });
    setIdxAktif(Math.max(0, index - 1));
    setMengubah(false);
  }

  function ubahTotalKertas(teks: string) {
    if (!draf) return;
    simpan({ ...draf, totalKertas: teks.replace(/\D/g, '').slice(0, 12) });
  }

  // ---------------- Kirim ----------------
  /**
   * `opsi.semua`: "Tetap kirim sebagai setoran baru", nasabah yang sebelumnya dilewati ikut dikirim.
   * `opsi.lewati`: "Lewati yang duplikat", id nasabah duplikat ditandai 'dilewati' di draf dan tidak dikirim.
   * Tanpa opsi (kirim ulang), nasabah berstatus 'dilewati' tetap dilewati; Kirim sesi biasa (cek ulang) menyertakannya lagi.
   */
  async function kirimSesi(lewatiCek = false, opsi: { semua?: boolean; lewati?: Set<string> } = {}) {
    if (!draf || !komunitasId || !membership?.membershipId || kirimRef.current || !facilitiesLoaded) return;
    kirimRef.current = true;
    setDuplikatSesi([]);
    const tanggalSesi = draf.tanggal;
    const selisih = selisihKertas;
    const totalAplikasi = totalNilaiSesi;
    let kini = draf;
    const sertakanDilewati = !lewatiCek || !!opsi.semua || !!opsi.lewati;
    if (opsi.lewati && opsi.lewati.size > 0) {
      // Tandai di draf supaya tidak hilang tanpa jejak; kunci (clientRequestId) tetap.
      const baris2 = { ...kini.baris };
      for (const id of opsi.lewati) {
        if (baris2[id] && baris2[id].status !== 'terkirim') baris2[id] = { ...baris2[id], status: 'dilewati', galat: undefined };
      }
      kini = { ...kini, baris: baris2 };
      tulisDraf(kini);
      setDrafState(kini);
    }
    const sasaran = Object.values(kini.baris)
      .filter((b) => hitungBaris(b, kini.item, ambangLazim).ada && b.status !== 'terkirim' && (b.status !== 'dilewati' || (sertakanDilewati && !opsi.lewati?.has(b.membershipId))))
      .sort((a, b) => a.nomor - b.nomor);
    const sudah = Object.values(kini.baris).filter((b) => b.status === 'terkirim').length;
    if (!lewatiCek) {
      // Cek setoran serupa per nasabah sebelum kirim. Galat pengecekan diabaikan (kirim tetap jalan).
      setMengirim({ selesai: 0, total: sasaran.length });
      const ditemukan: Array<{ id: string; nama: string; pesan: string }> = [];
      for (const b of sasaran) {
        const h = hitungBaris(b, kini.item, ambangLazim);
        const lines = buatBarisSetoran(h.rincian, komunitas?.facilities);
        if (lines.length === 0) continue;
        const dup = await cekDuplikat(api, {
          komunitasId,
          anggotaMembershipId: b.membershipId,
          weighedAt: weighedAtDariTanggal(kini.tanggal, hariIni),
          totalWeightKg: bulatkanKg(h.totalKg),
          lines
        });
        if (dup.length > 0) ditemukan.push({ id: b.membershipId, nama: b.nama, pesan: pesanDuplikat(dup[0]) });
      }
      if (ditemukan.length > 0) {
        setDuplikatSesi(ditemukan);
        setMengirim(null);
        kirimRef.current = false;
        return;
      }
    }
    setMengirim({ selesai: 0, total: sasaran.length });
    let berhenti: HasilKirim | null = null;
    let selesai = 0;
    for (const b of sasaran) {
      const h = hitungBaris(b, kini.item, ambangLazim);
      const lines = buatBarisSetoran(h.rincian, komunitas?.facilities);
      let barisBaru2: BarisDraf;
      if (lines.length === 0) {
        barisBaru2 = { ...b, status: 'gagal', galat: 'Jenis sampah tidak tersedia di komunitas ini.' };
      } else {
        const payload: CreateWasteTransactionInput = {
          komunitasId,
          anggotaMembershipId: b.membershipId,
          recordedByMembershipId: membership.membershipId,
          totalWeightKg: bulatkanKg(h.totalKg),
          weighedAt: weighedAtDariTanggal(kini.tanggal, hariIni),
          clientRequestId: b.kunci,
          sumber: 'KERTAS',
          lines
        };
        try {
          const data = await api<SetoranTersimpan>('/waste-transactions', { method: 'POST', body: payload, timeoutMs: 20_000 });
          barisBaru2 = { ...b, status: 'terkirim', galat: undefined, terkirim: { transactionId: data.id, totalValue: Number(data.totalValue), status: data.status } };
        } catch (err) {
          if (err instanceof ApiError && err.status === 0) {
            berhenti = { jenis: 'jaringan', terkirim: sudah + selesai, tanggal: tanggalSesi };
            break;
          }
          if (err instanceof ApiError && err.status === 400 && /tanggal timbang/i.test(err.message)) {
            berhenti = { jenis: 'tanggal', pesan: err.message, tanggal: tanggalSesi };
            break;
          }
          // 409: setoran berkunci ini sudah dihapus; kunci diganti supaya kirim ulang menjadi setoran baru.
          barisBaru2 = {
            ...b,
            status: 'gagal',
            galat:
              err instanceof ApiError
                ? err.code === 'SETORAN_SUDAH_TERCATAT'
                  ? `${err.message} Kembalikan isian seperti semula lalu kirim ulang, kemudian perbaiki lewat Koreksi.`
                  : err.message
                : 'Gagal mengirim setoran',
            ...(err instanceof ApiError && err.status === 409 && err.code !== 'SETORAN_SUDAH_TERCATAT' ? { kunci: buatKunciIdempoten() } : {})
          };
        }
      }
      if (barisBaru2.status === 'terkirim') selesai += 1;
      kini = { ...kini, baris: { ...kini.baris, [b.membershipId]: barisBaru2 } };
      tulisDraf(kini);
      setDrafState(kini);
      setMengirim({ selesai: selesai, total: sasaran.length });
    }
    setMengirim(null);
    kirimRef.current = false;
    void invalidateDomains(queryClient, 'setoran');
    if (pengurusKertas && dihitungOleh && selesai > 0) {
      // Dicatat terpisah dari setoran: galatnya tidak membatalkan hasil kirim; Pengurus bisa mengubahnya lagi di Rekap.
      try {
        await api(`/komunitas/${komunitasId}/weigh-sessions/${tanggalSesi}/counted-by`, { method: 'PUT', body: { membershipId: dihitungOleh } });
        void queryClient.invalidateQueries({ queryKey: ['weigh-sessions'] });
        void queryClient.invalidateQueries({ queryKey: ['weigh-session-detail'] });
      } catch {
        toast.error('Setoran terkirim, tetapi "Dihitung oleh" belum tersimpan. Ubah lagi dari Rekap.');
      }
    }
    if (berhenti) {
      setHasil(berhenti);
      setGantiTanggal(false);
      setLayar('hasil');
      return;
    }
    const semua = Object.values(kini.baris)
      .filter((b) => hitungBaris(b, kini.item, ambangLazim).ada || b.status === 'terkirim')
      .sort((a, b) => a.nomor - b.nomor);
    const dilewati = semua.filter((b) => b.status === 'dilewati');
    const gagal = semua.filter((b) => b.status !== 'terkirim' && b.status !== 'dilewati');
    if (gagal.length > 0 || dilewati.length > 0) {
      setHasil({
        jenis: 'sebagian',
        tanggal: tanggalSesi,
        terkirim: semua.length - gagal.length - dilewati.length,
        gagal: gagal.map((b) => ({ nomor: b.nomor, nama: b.nama, pesan: b.galat ?? 'Belum terkirim' })),
        dilewati: dilewati.map((b) => ({ nomor: b.nomor, nama: b.nama }))
      });
      setLayar('hasil');
      return;
    }
    const terkirimList = semua;
    const kgKirim = terkirimList.reduce((s, b) => s + hitungBaris(b, kini.item, ambangLazim).totalKg, 0);
    hapusDraf(kini.komunitasId, kini.userId, kini.tanggal);
    setHasil({
      jenis: 'berhasil',
      tanggal: tanggalSesi,
      jumlah: terkirimList.length,
      totalKg: kgKirim,
      rupiah: terkirimList.reduce((s, b) => s + (b.terkirim?.totalValue ?? 0), 0),
      poin: terkirimList.reduce((s, b) => s + poinBaris(hitungBaris(b, kini.item, ambangLazim).totalKg), 0),
      poinPasti: poinPasti(terkirimList.map((b) => hitungBaris(b, kini.item, ambangLazim).totalKg)),
      terverifikasi: terkirimList.filter((b) => b.terkirim?.status === 'VERIFIED').length,
      menunggu: terkirimList.filter((b) => b.terkirim?.status !== 'VERIFIED').length,
      selisih,
      totalKertas: kertasAngka,
      totalAplikasi
    });
    setLayar('hasil');
  }

  function simpanTanggalGanti() {
    if (!draf || tanggalGanti > hariIni || tanggalGanti < tanggalTerlama || !tanggalGanti) return;
    const baru = pindahTanggalDraf(draf, tanggalGanti);
    setDrafState(baru);
    setHasil(null);
    setGantiTanggal(false);
    setLayar('ringkasan');
  }

  if (!membership || !userId) {
    return (
      <Kerangka langkah={1} nama="Pilih sesi" onKembali={() => router.push('/app')}>
        <p role="status" className="text-sm text-tinta-500">
          Memuat...
        </p>
      </Kerangka>
    );
  }

  // =============== Hasil kirim ===============
  if (layar === 'hasil' && hasil) {
    const tanggalPanjang = tanggalPanjangId(hasil.tanggal);
    const namaSapaan = displayName(session?.user?.name);
    if (hasil.jenis === 'berhasil') {
      const adaSelisih = hasil.selisih !== null && hasil.selisih !== 0;
      return (
        <Kerangka langkah={4} nama="Kirim sesi" judul="Hasil kirim" onKembali={() => router.push('/app')}
          bawah={
            <>
              <Link href={`/app/rekap/${hasil.tanggal}`} className="flex h-12 w-full items-center justify-center rounded-full bg-daun-600 text-[15px] font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2">
                Lihat Rekap sesi
              </Link>
              <Tombol1 varian="garis" className={kelasGaris} onClick={() => router.push('/app')}>
                Kembali ke Home
              </Tombol1>
            </>
          }
        >
          <div role="status" className="flex flex-col items-center gap-3 pt-8 text-center">
            <IkonHasilKertas1 varian={adaSelisih ? 'sukses-perhatian' : 'sukses'} />
            <h2 className="text-2xl font-bold leading-7 text-hutan-900">
              {adaSelisih ? `Sesi terkirim, ada selisih ${rp(Math.abs(hasil.selisih ?? 0))}` : 'Sesi berhasil dikirim'}
            </h2>
            <p className="max-w-[320px] text-[15px] text-tinta-500">
              {adaSelisih
                ? 'Sesi tetap diterima. Pengurus akan melihat selisihnya saat mengecek.'
                : `Terima kasih, ${namaSapaan}. Semua nasabah di kertas sudah tercatat.`}
            </p>
          </div>
          {adaSelisih ? (
            <Banner1 varian="peringatan">
              Total di kertas {rp(hasil.totalKertas ?? 0)}, hitungan aplikasi {rp(hasil.totalAplikasi)} (selisih {rp(Math.abs(hasil.selisih ?? 0))}). Sesi sudah terkirim.
            </Banner1>
          ) : null}
          <div className="flex flex-col gap-1.5 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
            <p className="text-base font-bold text-hutan-900">{tanggalPanjang}</p>
            <p className="text-[15px] text-tinta-900">
              {hasil.jumlah.toLocaleString('id-ID')} nasabah · {kg2(hasil.totalKg)} kg
            </p>
            {tampilRupiah ? <p className="text-[32px] font-bold leading-[39px] text-hutan-900">{rp(hasil.rupiah)}</p> : null}
            {tampilPoin ? <p className={cn('font-bold text-hutan-900', tampilRupiah ? 'text-xl' : 'text-[32px] leading-[39px]')}>{pts(hasil.poin, hasil.poinPasti)}</p> : null}
            <Lencana1 varian={hasil.menunggu === 0 ? 'terverifikasi' : 'menunggu'} className="mt-1 w-fit">
              {hasil.menunggu === 0 ? 'Terverifikasi' : hasil.terverifikasi === 0 ? 'Menunggu verifikasi' : `${hasil.terverifikasi} terverifikasi · ${hasil.menunggu} menunggu verifikasi`}
            </Lencana1>
            {hasil.menunggu > 0 && tampilPoin ? <p className="text-[13px] text-tinta-500">Poin perkiraan; poin masuk setelah diverifikasi.</p> : null}
          </div>
        </Kerangka>
      );
    }

    const kartuDraf = (
      <div className="flex flex-col gap-1.5 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
        <p className="text-base font-bold text-hutan-900">{hasil.jenis === 'jaringan' ? 'Draf sesi tersimpan di HP ini' : tanggalPanjang}</p>
        {hasil.jenis === 'tanggal' ? (
          <>
            <p className="text-[15px] text-tinta-900">
              {hariLalu(hasil.tanggal, hariIni).toLocaleString('id-ID')} hari lalu · {jumlahIsi.toLocaleString('id-ID')} nasabah · {kg2(totalKgSesi)} kg
            </p>
            <p className="text-[15px] text-tinta-900">Batas mundur {batasMundur ? `${batasMundur} hari` : '1 tahun'}</p>
          </>
        ) : (
          <>
            <p className="text-[15px] text-tinta-900">
              {tanggalPanjang} · {jumlahIsi.toLocaleString('id-ID')} nasabah · {kg2(totalKgSesi)} kg
            </p>
            {tampilRupiah ? <p className="text-[32px] font-bold leading-[39px] text-hutan-900">{rp(totalNilaiSesi)}</p> : null}
            {tampilPoin ? <p className={cn('font-bold text-hutan-900', tampilRupiah ? 'text-xl' : 'text-[32px] leading-[39px]')}>{pts(totalPoinSesi, totalPoinPasti)}</p> : null}
            <Lencana1 className="mt-1 w-fit">{hasil.jenis === 'jaringan' && hasil.terkirim > 0 ? `${hasil.terkirim} nasabah sudah terkirim` : 'Belum terkirim'}</Lencana1>
          </>
        )}
      </div>
    );

    if (hasil.jenis === 'tanggal') {
      const tanggalGantiGalat = !tanggalGanti || tanggalGanti > hariIni || tanggalGanti < tanggalTerlama;
      return (
        <Kerangka langkah={3} nama="Cek ringkasan" judul="Hasil kirim" onKembali={() => setLayar('ringkasan')}
          bawah={
            gantiTanggal ? (
              <>
                <Tombol1 disabled={tanggalGantiGalat} onClick={simpanTanggalGanti}>
                  Simpan tanggal sesi
                </Tombol1>
                <Tombol1 varian="garis" className={kelasGaris} onClick={() => setGantiTanggal(false)}>
                  Batal
                </Tombol1>
              </>
            ) : (
              <>
                <Tombol1
                  onClick={() => {
                    setTanggalGanti(hariIni);
                    setGantiTanggal(true);
                  }}
                >
                  Ganti tanggal sesi
                </Tombol1>
                <Tombol1 varian="garis" className={kelasGaris} onClick={() => router.push('/app')}>
                  Kembali ke Home
                </Tombol1>
              </>
            )
          }
        >
          <div role="status" className="flex flex-col items-center gap-3 pt-8 text-center">
            <IkonHasilKertas1 varian="perhatian" />
            <h2 className="text-2xl font-bold leading-7 text-hutan-900">Tanggal sesi terlalu lama</h2>
            <p className="max-w-[320px] text-[15px] text-tinta-500">Sesi belum terkirim. Tanggal yang dipilih sudah lewat batas mundur.</p>
          </div>
          <Banner1 varian="galat">{hasil.pesan}. Pilih tanggal yang lebih baru.</Banner1>
          {kartuDraf}
          {gantiTanggal ? (
            <div className="flex flex-col gap-2">
              <label htmlFor="tanggal-ganti" className="text-sm font-bold text-tinta-900">
                Tanggal sesi baru
              </label>
              <BidangTanggal1 id="tanggal-ganti" nilai={tanggalGanti} min={tanggalTerlama} maks={hariIni} onUbah={setTanggalGanti} galat={tanggalGantiGalat} penanda={tanggalGanti === hariIni ? 'Hari ini' : null} />
              {teksBatas ? <p className="text-sm text-tinta-500">{teksBatas}</p> : null}
            </div>
          ) : null}
        </Kerangka>
      );
    }

    if (hasil.jenis === 'jaringan') {
      return (
        <Kerangka langkah={3} nama="Cek ringkasan" judul="Hasil kirim" onKembali={() => setLayar('ringkasan')}
          bawah={
            <>
              <Tombol1 disabled={!!mengirim} onClick={() => void kirimSesi(true)}>
                {mengirim ? `Mengirim ${mengirim.selesai} dari ${mengirim.total}...` : 'Kirim ulang'}
              </Tombol1>
              <Tombol1 varian="garis" className={kelasGaris} onClick={() => router.push('/app')}>
                Simpan draf dan keluar
              </Tombol1>
            </>
          }
        >
          <div role="status" className="flex flex-col items-center gap-3 pt-8 text-center">
            <IkonHasilKertas1 varian="perhatian" />
            <h2 className="text-2xl font-bold leading-7 text-hutan-900">Belum terkirim: jaringan putus</h2>
            <p className="max-w-[320px] text-[15px] text-tinta-500">Tenang, isian Anda tidak hilang. Draf sudah tersimpan di HP ini.</p>
          </div>
          {kartuDraf}
        </Kerangka>
      );
    }

    // Sebagian gagal (tidak digambar di desain; memakai pola Hasil kirim).
    return (
      <Kerangka langkah={3} nama="Cek ringkasan" judul="Hasil kirim" onKembali={() => setLayar('ringkasan')}
        bawah={
          <>
            {hasil.gagal.length > 0 ? (
              <Tombol1 disabled={!!mengirim} onClick={() => void kirimSesi(true)}>
                {mengirim ? `Mengirim ${mengirim.selesai} dari ${mengirim.total}...` : 'Kirim ulang yang gagal'}
              </Tombol1>
            ) : null}
            <Tombol1 varian={hasil.gagal.length > 0 ? 'garis' : undefined} className={hasil.gagal.length > 0 ? kelasGaris : undefined} onClick={() => router.push('/app')}>
              Simpan draf dan keluar
            </Tombol1>
          </>
        }
      >
        <div role="status" className="flex flex-col items-center gap-3 pt-8 text-center">
          <IkonHasilKertas1 varian="perhatian" />
          <h2 className="text-2xl font-bold leading-7 text-hutan-900">{hasil.gagal.length > 0 ? 'Sebagian nasabah belum terkirim' : 'Sesi terkirim, sebagian dilewati'}</h2>
          <p className="max-w-[320px] text-[15px] text-tinta-500">
            {hasil.terkirim.toLocaleString('id-ID')} nasabah sudah tercatat.
            {hasil.gagal.length > 0 ? ` ${hasil.gagal.length.toLocaleString('id-ID')} lainnya tersimpan di draf; Anda bisa mengirim ulang.` : ''}
            {hasil.dilewati.length > 0 ? ` ${hasil.dilewati.length.toLocaleString('id-ID')} dilewati karena sudah tercatat; tetap tersimpan di draf.` : ''}
          </p>
        </div>
        {hasil.dilewati.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {hasil.dilewati.map((d) => (
              <li key={d.nomor} className="rounded-r1-16 border border-pasir-200 bg-kartu p-3.5">
                <p className="text-[15px] font-bold text-tinta-900">
                  {d.nomor} · {d.nama}
                </p>
                <p className="text-sm font-semibold text-kuning-900">Dilewati (sudah tercatat)</p>
              </li>
            ))}
          </ul>
        ) : null}
        <ul className="flex flex-col gap-2">
          {hasil.gagal.map((g) => (
            <li key={g.nomor} className="rounded-r1-16 border border-bahaya-300 bg-bahaya-50 p-3.5">
              <p className="text-[15px] font-bold text-tinta-900">
                {g.nomor} · {g.nama}
              </p>
              <p className="text-sm font-semibold text-bahaya-600">{g.pesan}</p>
            </li>
          ))}
        </ul>
      </Kerangka>
    );
  }

  // =============== Ringkasan sesi ===============
  if (layar === 'ringkasan' && draf) {
    const tampilDaftar = semuaNasabah ? terisiList : terisiList.slice(0, 4);
    const sisa = terisiList.slice(4);
    const kgSisa = sisa.reduce((s, x) => s + x.hitung.totalKg, 0);
    const nilaiSisa = sisa.reduce((s, x) => s + x.hitung.totalNilai, 0);
    const poinSisa = sisa.reduce((s, x) => s + poinBaris(x.hitung.totalKg), 0);
    const poinSisaPasti = poinPasti(sisa.map((x) => x.hitung.totalKg));
    const belumDiisi = Math.max(0, totalNasabah - jumlahIsi);
    const kertasTeks = draf.totalKertas === '' ? '' : Number(draf.totalKertas).toLocaleString('id-ID');
    const modeTeks = tampilPoin && tampilRupiah ? null : tampilRupiah ? 'Rupiah saja' : 'Poin saja';
    const bisaKirim = jumlahIsi > 0 && !adaGalatSesi && facilitiesLoaded;
    return (
      <Kerangka
        langkah={3}
        nama="Cek ringkasan"
        onKembali={() => setLayar('daftar')}
        bawah={
          <>
            {duplikatSesi.length > 0 ? (
              <>
                {/* Frame Pengurus 1.0 Kertas / Duplikat terdeteksi (98028): utama "Lewati yang duplikat (n)", garis "Periksa dulu". "Tetap kirim sebagai setoran baru" (frame Petugas 35320) tetap ada. */}
                <Tombol1 disabled={!bisaKirim || !!mengirim} onClick={() => void kirimSesi(true, { lewati: new Set(duplikatSesi.map((d) => d.id)) })}>
                  {mengirim ? `Mengirim ${mengirim.selesai} dari ${mengirim.total}...` : `Lewati yang duplikat (${duplikatSesi.length.toLocaleString('id-ID')})`}
                </Tombol1>
                <Tombol1 varian="garis" disabled={!!mengirim} onClick={() => setDuplikatSesi([])}>
                  Periksa dulu
                </Tombol1>
                <Tombol1 varian="garis" disabled={!bisaKirim || !!mengirim} onClick={() => void kirimSesi(true, { semua: true })}>
                  {mengirim ? `Mengirim ${mengirim.selesai} dari ${mengirim.total}...` : 'Tetap kirim sebagai setoran baru'}
                </Tombol1>
              </>
            ) : (
              <Tombol1 disabled={!bisaKirim || !!mengirim} aria-describedby={!bisaKirim ? 'alasan-kirim' : undefined} onClick={() => void kirimSesi(false)}>
                {mengirim ? `Mengirim ${mengirim.selesai} dari ${mengirim.total}...` : `Kirim sesi (${jumlahIsi.toLocaleString('id-ID')} nasabah)`}
              </Tombol1>
            )}
            {!bisaKirim ? (
              <p id="alasan-kirim" className="sr-only">
                {jumlahIsi === 0 ? 'Isi timbangan minimal satu nasabah.' : 'Perbaiki isian nasabah yang bertanda galat.'}
              </p>
            ) : null}
          </>
        }
      >
        <h2 className="text-[22px] font-bold leading-[27px] text-hutan-900">Cek dulu sebelum dikirim</h2>
        {duplikatSesi.length > 0 ? (
          <Banner1 varian="peringatan" judul="Ada nasabah yang sudah tercatat">
            <span className="flex flex-col gap-1">
              {duplikatSesi.slice(0, 5).map((d) => (
                <span key={d.nama}>
                  {d.nama}: {d.pesan}
                </span>
              ))}
              {duplikatSesi.length > 5 ? <span>Dan {duplikatSesi.length - 5} nasabah lainnya.</span> : null}
            </span>
          </Banner1>
        ) : null}
        {selisihKertas !== null && selisihKertas !== 0 ? (
          <Banner1 varian="peringatan">
            Total di kertas {rp(kertasAngka ?? 0)}, hitungan aplikasi {rp(totalNilaiSesi)} (selisih {rp(Math.abs(selisihKertas))}). Anda tetap bisa kirim.
          </Banner1>
        ) : null}
        {modeTeks ? (
          <p className="text-sm text-tinta-500">
            Mode imbalan: {modeTeks} (diatur {KOMUNITAS_ROLE_LABEL.PENGURUS})
          </p>
        ) : null}
        <section aria-label="Total sesi" className="flex flex-col gap-1 rounded-r1-24 bg-hutan-100 p-[18px]">
          <p className="text-sm font-medium text-hutan-700">Total sesi · {tanggalPanjangId(draf.tanggal)}</p>
          {tampilRupiah ? <p className="text-4xl font-bold leading-[44px] text-hutan-900">{rp(totalNilaiSesi)}</p> : null}
          {tampilPoin ? <p className={cn('font-bold text-hutan-900', tampilRupiah ? 'text-[22px] leading-7' : 'text-4xl leading-[44px]')}>{pts(totalPoinSesi, totalPoinPasti)}</p> : null}
          <p className="text-[15px] text-tinta-900">
            {jumlahIsi.toLocaleString('id-ID')} nasabah · {kg2(totalKgSesi)} kg
          </p>
          {tampilPoin ? <p className="text-[13px] text-tinta-500">{totalPoinPasti ? 'Poin = jumlah poin tiap nasabah menurut perhitungan server (bonus keaktifan sekali per nasabah).' : 'Poin perkiraan = jumlah poin tiap nasabah (termasuk bonus keaktifan per setoran). Poin final dihitung server saat diverifikasi.'}</p> : null}
          <p className="text-sm font-medium text-hutan-700">
            {belumDiisi === 0 ? `Semua ${jumlahIsi.toLocaleString('id-ID')} nasabah sudah diisi` : `${belumDiisi.toLocaleString('id-ID')} nasabah belum diisi dan tidak ikut dikirim`}
          </p>
        </section>

        {tampilRupiah ? (
          <section aria-label="Total di kertas" className="flex flex-col gap-2.5 rounded-r1-24 border border-pasir-200 bg-kartu p-[18px]">
            <label htmlFor="total-kertas" className="text-sm font-bold text-tinta-900">
              Total di kertas (opsional)
            </label>
            <div className="flex h-[52px] items-center gap-2 rounded-r1-16 border border-pasir-200 bg-krem-50 px-4 focus-within:ring-2 focus-within:ring-hutan-700">
              <span aria-hidden="true" className="text-base font-medium text-tinta-500">
                Rp
              </span>
              <input
                id="total-kertas"
                inputMode="numeric"
                autoComplete="off"
                value={kertasTeks}
                onChange={(e) => ubahTotalKertas(e.target.value)}
                placeholder="Total di kertas"
                aria-describedby="catatan-selisih"
                className="min-w-0 flex-1 bg-transparent text-base font-medium text-tinta-900 placeholder:text-tinta-500 focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-tinta-500">Dihitung aplikasi</span>
              <span className="text-[15px] font-bold text-tinta-900">{rp(totalNilaiSesi)}</span>
            </div>
            <div id="catatan-selisih" role="status">
              {selisihKertas === 0 ? (
                <div className="flex items-center gap-2 rounded-r1-16 bg-daun-100 p-3 text-sm font-semibold text-hutan-700">
                  <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
                  Cocok dengan hitungan aplikasi
                </div>
              ) : selisihKertas !== null ? (
                <div className="flex items-start gap-2 rounded-r1-16 bg-kuning-100 p-3 text-kuning-900">
                  <TriangleAlert className="mt-px h-5 w-5 shrink-0" aria-hidden="true" />
                  <div className="flex flex-col gap-0.5">
                    <p className="text-[15px] font-bold">Selisih {rp(Math.abs(selisihKertas))}</p>
                    <p className="text-sm">Cek lagi angka di kertas. Anda tetap bisa mengirim.</p>
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        <h3 className="text-base font-semibold text-hutan-900">Per nasabah (sesuai nomor di buku)</h3>
        {terisiList.length === 0 ? (
          <Banner1 varian="info">Belum ada nasabah yang diisi. Kembali ke daftar lalu isi timbangan.</Banner1>
        ) : null}
        <ul className="flex flex-col gap-3">
          {tampilDaftar.map(({ baris: b, hitung }) => (
            <li key={b.membershipId} className="flex flex-col gap-2.5 rounded-r1-20 border border-krem-200 bg-kartu p-4">
              <div className="flex items-center gap-2.5">
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-hutan-100 text-sm font-bold text-hutan-700">
                  {b.nomor}
                </span>
                <p className="min-w-0 flex-1 truncate text-base font-bold text-tinta-900">{b.nama}</p>
              </div>
              {hitung.rincian.map((r) => (
                <div key={r.item.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <LencanaKode1 kode={r.item.sku} />
                    <span className="truncate text-tinta-900">
                      {r.item.name} · {r.item.uom === 'KG' ? kg2(r.qty) : formatQty(r.qty, r.item.uom)} {r.item.uom.toLowerCase()}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end">
                    {tampilRupiah ? <span className="text-[15px] font-bold text-tinta-900">{rp(r.nilai)}</span> : null}
                    {tampilPoin && r.item.uom === 'KG' ? (
                      <span className={cn(tampilRupiah ? 'text-xs text-tinta-500' : 'text-[15px] font-bold text-tinta-900')}>{pts(pointsForWeight(r.qty, pointsPerKg), pratinjauPoin.poin(hitung.totalKg).pasti)}</span>
                    ) : null}
                  </span>
                </div>
              ))}
              {/* R-4: bonus keaktifan dihitung BE sekali per nasabah; ditampilkan sebagai baris terpisah supaya jumlah baris = total nasabah = header. */}
              {tampilPoin && bonusKeaktifan(hitung) !== 0 ? (
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate text-tinta-900">Bonus keaktifan</span>
                  <span className={cn(tampilRupiah ? 'text-xs text-tinta-500' : 'text-[15px] font-bold text-tinta-900')}>
                    {pts(bonusKeaktifan(hitung), pratinjauPoin.poin(hitung.totalKg).pasti)}
                  </span>
                </div>
              ) : null}
              {hitung.rincian.length > 1 || (tampilPoin && bonusKeaktifan(hitung) !== 0) ? (
                <div className="flex items-center justify-between gap-2 border-t border-pasir-200 pt-2 text-sm">
                  <span className="font-bold text-tinta-900">
                    Total {b.nama.split(' ').slice(0, 2).join(' ')} · {kg2(hitung.totalKg)} kg
                  </span>
                  <span className="flex flex-col items-end">
                    {tampilRupiah ? <span className="text-[15px] font-bold text-tinta-900">{rp(hitung.totalNilai)}</span> : null}
                    {tampilPoin ? <span className={cn(tampilRupiah ? 'text-xs text-tinta-500' : 'text-[15px] font-bold text-tinta-900')}>{pts(poinBaris(hitung.totalKg), pratinjauPoin.poin(hitung.totalKg).pasti)}</span> : null}
                  </span>
                </div>
              ) : null}
              {b.status === 'gagal' && b.galat ? <p className="text-sm font-semibold text-bahaya-600">{b.galat}</p> : null}
              {b.status === 'terkirim' ? <Lencana1 varian="terverifikasi" className="w-fit">Sudah terkirim</Lencana1> : null}
              {b.status === 'dilewati' ? <Lencana1 varian="menunggu" className="w-fit">Dilewati (sudah tercatat)</Lencana1> : null}
            </li>
          ))}
        </ul>
        {!semuaNasabah && sisa.length > 0 ? (
          <button
            type="button"
            aria-expanded={false}
            onClick={() => setSemuaNasabah(true)}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-r1-16 bg-krem-200 p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          >
            <span className="flex flex-col">
              <span className="text-[15px] font-bold text-tinta-900">dan {sisa.length.toLocaleString('id-ID')} nasabah lain</span>
              <span className="text-[13px] text-tinta-700">{kg2(kgSisa)} kg</span>
            </span>
            <span className="flex items-center gap-2">
              <span className="flex flex-col items-end text-sm font-bold text-tinta-900">
                {tampilRupiah ? <span>{rp(nilaiSisa)}</span> : null}
                {tampilPoin ? <span>{pts(poinSisa, poinSisaPasti)}</span> : null}
              </span>
              <ChevronDown className="h-5 w-5 text-tinta-700" aria-hidden="true" />
            </span>
          </button>
        ) : null}
      </Kerangka>
    );
  }

  // =============== Isi timbangan ===============
  if (layar === 'isi' && draf && nasabahAktif) {
    const n = nasabah.find((x) => x.membershipId === nasabahAktif);
    const b = baris(nasabahAktif);
    if (!n) {
      return (
        <Kerangka langkah={2} nama="Isi timbangan" onKembali={() => setLayar('daftar')}>
          <KeadaanKosong1 judul="Nasabah tidak ditemukan" keterangan="Nasabah ini tidak ada lagi di daftar komunitas." aksi={<Tombol1 onClick={() => setLayar('daftar')}>Kembali ke daftar</Tombol1>} />
        </Kerangka>
      );
    }
    const aktif = jenisAktif ? (draf.item[jenisAktif] ?? itemKatalog.find((i) => i.id === jenisAktif)) : undefined;
    const entries = aktif ? (b?.timbangan[aktif.id] ?? ['']) : [''];
    const idx = Math.min(idxAktif, entries.length - 1);
    const ev = aktif ? evaluateItemWeighings(entries, aktif.uom) : null;
    const uomKecil = aktif?.uom.toLowerCase() ?? 'kg';
    const hargaAktif = aktif ? Number(aktif.currentPrice) || 0 : 0;
    const qtyAktif = ev && !ev.itemError ? ev.sum : 0;
    const hitung = b ? hitungBaris(b, draf.item, ambangLazim) : null;
    const tidakLazi = !!aktif && aktif.uom === 'KG' && qtyAktif > ambangLazim && b?.dikonfirmasi[aktif.id] !== qtyAktif;
    const adaIsi = !!hitung?.ada;
    const bisaSimpan = adaIsi && !hitung.adaGalat && hitung.tidakLaziBelumDikonfirmasi.length === 0 && !(ev?.itemError);
    const berikutnya = berikutnyaSetelah(n.nomor);
    const lainnya = hitung ? hitung.rincian.filter((r) => r.item.id !== aktif?.id) : [];
    const jumlahIsiSekarang = jumlahIsi;
    const berantai = entries.length > 1;
    const galatBerat = aktif && ev ? pesanGalatBerat(entries[idx], aktif.uom, ev.errors[idx] ?? (entries.length === 1 ? ev.itemError : null)) : null;
    const judulGalat = aktif?.uom === 'PCS' ? 'Perbaiki angka dulu' : 'Perbaiki berat dulu';

    return (
      <Kerangka
        langkah={2}
        nama="Isi timbangan"
        onKembali={() => setLayar('daftar')}
        bawah={
          <>
            <Tombol1
              disabled={!bisaSimpan}
              aria-describedby={!bisaSimpan ? 'alasan-simpan' : undefined}
              onClick={() => {
                if (berikutnya) bukaNasabah(berikutnya.membershipId);
                else setLayar('ringkasan');
              }}
            >
              {berikutnya ? `Simpan dan lanjut ke nasabah ${berikutnya.nomor}` : 'Simpan dan cek ringkasan'}
            </Tombol1>
            {!bisaSimpan ? (
              <p id="alasan-simpan" className="sr-only">
                {tidakLazi ? 'Konfirmasi dulu bahwa berat ini benar.' : adaIsi ? hitung?.galatBerat ?? 'Perbaiki isian yang bertanda galat.' : 'Isi berat minimal satu jenis sampah.'}
              </p>
            ) : null}
          </>
        }
      >
        <KemajuanNasabah1 terisi={jumlahIsiSekarang} total={totalNasabah} />
        <KartuNasabahKertas1 nomor={n.nomor} nama={n.nama} keterangan={`No. ${n.nomor} di buku${n.kode ? ` · ${n.kode}` : ''}`} />

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-tinta-500">Jenis sampah (satu jenis dulu)</p>
          {katalog.isLoading || !facilitiesLoaded ? <p role="status" className="text-sm text-tinta-500">Memuat jenis sampah...</p> : null}
          {katalog.isError ? (
            <Banner1 varian="galat">
              <span>Gagal memuat katalog jenis sampah. </span>
              <button type="button" onClick={() => void katalog.refetch()} className="min-h-11 font-bold underline">
                Coba lagi
              </button>
            </Banner1>
          ) : null}
          {facilitiesLoaded && jenisTersedia.length === 0 ? <Banner1 varian="info">Komunitas ini belum mengaktifkan fasilitas pengumpulan apa pun. Aktifkan dulu di Profil Komunitas.</Banner1> : null}
          <div className="flex flex-wrap gap-2">
            {itemKatalog.map((item) => {
              const bisa = bisaDipilih(item);
              return (
                <ChipJenis1
                  key={item.id}
                  kode={item.sku}
                  nama={item.name}
                  aktif={item.id === aktif?.id}
                  nonaktif={!bisa}
                  terisi={!!lainnya.find((r) => r.item.id === item.id)}
                  keterangan={bisa ? undefined : 'belum ada harga'}
                  onPilih={() => {
                    setJenisAktif(item.id);
                    setIdxAktif(0);
                    setMengubah(false);
                  }}
                />
              );
            })}
          </div>
          {aktif ? (
            <p className="text-sm font-medium text-hutan-700">
              {aktif.name}:{' '}
              {[tampilRupiah ? `${rp(hargaAktif)}/${uomKecil}` : null, tampilPoin && aktif.uom === 'KG' ? `${pointsPerKg.toLocaleString('id-ID')} pts/kg` : null].filter(Boolean).join(' · ')}
            </p>
          ) : null}
        </div>

        {aktif && ev ? (
          <>
            {berantai ? (
              <div className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4">
                <p className="text-sm font-bold text-tinta-900">
                  {aktif.name} ({uomKecil})
                </p>
                <p className="text-[13px] text-tinta-500">Ketuk angka untuk mengubah atau menghapus.</p>
                <div className="flex flex-wrap items-center gap-2">
                  {entries.map((raw, i) => (
                    <span key={i} className="flex items-center gap-2">
                      {i > 0 ? (
                        <span aria-hidden="true" className="text-base font-bold text-tinta-500">
                          +
                        </span>
                      ) : null}
                      <button
                        type="button"
                        aria-pressed={mengubah && i === idx}
                        aria-label={`Timbangan ${i + 1}: ${raw.trim() === '' ? 'kosong' : raw}`}
                        onClick={() => {
                          setIdxAktif(i);
                          setMengubah(true);
                        }}
                        className={cn(
                          'inline-flex h-11 min-w-[64px] items-center justify-center rounded-full border-2 px-4 text-base font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                          ev.errors[i] ? 'border-bahaya-600 bg-bahaya-50 text-bahaya-600' : mengubah && i === idx ? 'border-daun-600 bg-daun-100 text-hutan-900' : 'border-daun-600 bg-kartu text-hutan-700'
                        )}
                      >
                        {raw.trim() === '' ? '...' : (angkaDariIsian(raw)?.toLocaleString('id-ID', { minimumFractionDigits: aktif.uom === 'PCS' ? 0 : 2, maximumFractionDigits: 2 }) ?? raw)}
                      </button>
                    </span>
                  ))}
                </div>
                {entries.length < MAX_WEIGHINGS_PER_ITEM ? (
                  <button
                    type="button"
                    onClick={() => tambahTimbangan(n.membershipId, aktif)}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-hutan-700 bg-kartu text-[15px] font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
                  >
                    <Plus className="h-5 w-5" aria-hidden="true" />
                    Tambah timbangan
                  </button>
                ) : null}
                <div className="flex items-end justify-between gap-3 border-t border-pasir-200 pt-3">
                  <span className="text-sm font-medium text-tinta-500">Total {aktif.name.split(' ')[0]}</span>
                  <span className="text-[32px] font-bold leading-[39px] text-hutan-700">
                    {qtyAktif.toLocaleString('id-ID', { minimumFractionDigits: aktif.uom === 'PCS' ? 0 : 2, maximumFractionDigits: 2 })} {uomKecil}
                  </span>
                </div>
                {ev.values.length > 1 ? <p className="text-[13px] text-tinta-500">{formatWeighingsBreakdown(ev.values, aktif.uom)}</p> : null}
              </div>
            ) : null}

            {!berantai || mengubah ? (
              <InputBerat1
                key={`${n.membershipId}-${aktif.id}-${idx}`}
                label={aktif.uom === 'PCS' ? `Jumlah ${aktif.name} (pcs)` : berantai ? `Timbangan ${idx + 1} ${aktif.name} (${uomKecil})` : `Berat ${aktif.name} (${uomKecil})`}
                satuan={uomKecil}
                nilai={angkaDariIsian(entries[idx])}
                langkah={aktif.uom === 'PCS' ? 1 : 0.5}
                bantuan={aktif.uom === 'PCS' ? 'Isi bilangan bulat, mis. 3.' : 'Boleh 2 angka di belakang koma, mis. 5,25.'}
                galat={galatBerat ?? hitung?.galatBerat ?? null}
                onUbah={(v) => ubahTimbangan(n.membershipId, aktif, idx, v === null ? '' : String(v))}
              />
            ) : null}

            <div className="flex flex-wrap items-center gap-x-4">
              {!berantai && entries.length < MAX_WEIGHINGS_PER_ITEM ? (
                <button
                  type="button"
                  onClick={() => tambahTimbangan(n.membershipId, aktif)}
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Tambah timbangan
                </button>
              ) : null}
              {berantai && mengubah ? (
                <button
                  type="button"
                  onClick={() => hapusTimbangan(n.membershipId, aktif, idx)}
                  className="inline-flex min-h-11 items-center text-sm font-bold text-bahaya-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                >
                  Hapus timbangan {idx + 1}
                </button>
              ) : null}
            </div>

            {tidakLazi ? (
              <PeringatanKertas1
                aksi={
                  <button
                    type="button"
                    onClick={() => ubahBaris(n.membershipId, (x) => ({ ...x, dikonfirmasi: { ...x.dikonfirmasi, [aktif.id]: qtyAktif } }))}
                    className="flex h-12 w-full items-center justify-center rounded-full border-2 border-hutan-700 bg-kartu text-[15px] font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
                  >
                    Ya, berat ini benar
                  </button>
                }
              >
                Berat {qtyTeks(qtyAktif)} kg tidak lazim untuk satu nasabah. Pastikan angkanya benar, lalu ketuk tombol di bawah ini.
              </PeringatanKertas1>
            ) : null}

            {ev.itemError ? (
              <KartuHitung1 galat={{ judul: judulGalat, catatan: tampilPoin ? 'Poin juga dihitung setelah angka benar' : null }} />
            ) : qtyAktif > 0 ? (
              <KartuHitung1
                rupiah={tampilRupiah ? `${qtyTeks(qtyAktif)} ${uomKecil} × ${rp(hargaAktif)} = ${rp(qtyAktif * hargaAktif)}` : null}
                poin={tampilPoin && aktif.uom === 'KG' ? `${qtyTeks(qtyAktif)} kg × ${pointsPerKg.toLocaleString('id-ID')} pts = ${pts(pointsForWeight(qtyAktif, pointsPerKg), hitung ? pratinjauPoin.poin(hitung.totalKg).pasti : false)}` : null}
              />
            ) : null}
          </>
        ) : null}

        {lainnya.length > 0 && hitung ? (
          <section aria-label={`Sudah diisi untuk ${n.nama}`} className="flex flex-col gap-2 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
            <p className="text-sm font-medium text-tinta-500">Sudah diisi untuk {n.nama.split(' ').slice(0, 2).join(' ')}</p>
            {lainnya.map((r) => (
              <div key={r.item.id} className="flex items-center justify-between gap-2 text-[15px] font-semibold text-tinta-900">
                <span>
                  {r.item.name} {formatQty(r.qty, r.item.uom)} {r.item.uom.toLowerCase()}
                </span>
                {tampilRupiah ? <span>{rp(r.nilai)}</span> : tampilPoin && r.item.uom === 'KG' ? <span>{pts(pointsForWeight(r.qty, pointsPerKg), pratinjauPoin.poin(hitung.totalKg).pasti)}</span> : null}
              </div>
            ))}
            <p className="border-t border-pasir-200 pt-2 text-[15px] font-bold text-tinta-900">
              Total {n.nama.split(' ').slice(0, 2).join(' ')}:{' '}
              {[tampilRupiah ? rp(hitung.totalNilai) : null, tampilPoin ? pts(poinBaris(hitung.totalKg), pratinjauPoin.poin(hitung.totalKg).pasti) : null].filter(Boolean).join(' · ')}
            </p>
          </section>
        ) : null}
      </Kerangka>
    );
  }

  // =============== Daftar nasabah ===============
  if (layar === 'daftar' && draf) {
    const memuat = anggota.isLoading || sessionStatus === 'loading';
    if (anggota.isError && !anggota.data) {
      return (
        <Kerangka langkah={2} nama="Isi timbangan" onKembali={() => setLayar('pilih')}>
          <div className="mt-16">
            <KeadaanGagal1 judul="Daftar nasabah belum bisa dimuat" keterangan="Periksa koneksi internet Anda. Draf yang sudah terisi tetap aman di HP ini." onCobaLagi={() => void anggota.refetch()} />
          </div>
        </Kerangka>
      );
    }
    if (!memuat && nasabah.length === 0) {
      return (
        <Kerangka langkah={2} nama="Isi timbangan" onKembali={() => setLayar('pilih')}>
          <div className="mt-16 flex flex-col gap-3">
            <KeadaanKosong1
              judul="Belum ada nasabah di komunitas ini"
              keterangan={`Nasabah akan muncul setelah ${KOMUNITAS_ROLE_LABEL.PENGURUS} menambahkan anggota. Hubungi ${KOMUNITAS_ROLE_LABEL.PENGURUS} ${membership.komunitasName ?? ''}.`.replace(/\s+\./, '.')}
            />
            <Tombol1 varian="garis" className={kelasGaris} onClick={() => router.push('/app')}>
              Kembali ke Home
            </Tombol1>
          </div>
        </Kerangka>
      );
    }
    const kata = kataCari.trim().toLowerCase();
    const cocok = nasabah.filter((x) => {
      const isi = !!hitungDari(baris(x.membershipId))?.ada;
      if (saring === 'belum' && isi) return false;
      if (saring === 'selesai' && !isi) return false;
      return !kata || x.nama.toLowerCase().includes(kata) || (x.kode ?? '').toLowerCase().includes(kata) || String(x.nomor) === kata;
    });
    const berikutnya = berikutnyaSetelah(
      terisiList.length > 0 ? [...terisiList].sort((a, b) => b.baris.diubah - a.baris.diubah)[0].baris.nomor : null
    );
    const jumlahBelum = Math.max(0, totalNasabah - jumlahIsi);
    return (
      <Kerangka
        langkah={2}
        nama="Isi timbangan"
        onKembali={() => setLayar('pilih')}
        bawah={
          memuat ? undefined : (
            <>
              {berikutnya ? (
                <Tombol1 onClick={() => bukaNasabah(berikutnya.membershipId)}>Lanjut ke nasabah berikutnya ({berikutnya.nomor})</Tombol1>
              ) : (
                <Tombol1 disabled={jumlahIsi === 0} onClick={() => setLayar('ringkasan')}>
                  Cek ringkasan sesi
                </Tombol1>
              )}
              {berikutnya && jumlahIsi > 0 ? (
                <Tombol1 varian="garis" className={kelasGaris} onClick={() => setLayar('ringkasan')}>
                  Cek ringkasan ({jumlahIsi.toLocaleString('id-ID')} nasabah)
                </Tombol1>
              ) : null}
            </>
          )
        }
      >
        {memuat ? null : <KemajuanNasabah1 terisi={jumlahIsi} total={totalNasabah} />}
        <BidangCariKertas1 id="cari-nasabah" nilai={kataCari} onUbah={setKataCari} placeholder="Cari nama atau nomor di buku" label="Cari nasabah" />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Saring daftar nasabah">
          <Chip1 aktif={saring === 'semua'} onClick={() => setSaring('semua')} className={saring === 'semua' ? '' : 'border-[1.5px] border-krem-200 text-tinta-900'}>
            Semua {totalNasabah.toLocaleString('id-ID')}
          </Chip1>
          <Chip1 aktif={saring === 'belum'} onClick={() => setSaring('belum')} className={saring === 'belum' ? '' : 'border-[1.5px] border-krem-200 text-tinta-900'}>
            Belum {jumlahBelum.toLocaleString('id-ID')}
          </Chip1>
          <Chip1 aktif={saring === 'selesai'} onClick={() => setSaring('selesai')} className={saring === 'selesai' ? '' : 'border-[1.5px] border-krem-200 text-tinta-900'}>
            Selesai {jumlahIsi.toLocaleString('id-ID')}
          </Chip1>
        </div>
        {memuat ? (
          <>
            <p role="status" className="text-sm text-tinta-500">
              Memuat daftar nasabah...
            </p>
            <MemuatNasabah1 />
          </>
        ) : cocok.length === 0 ? (
          <KeadaanKosong1 judul="Tidak ada nasabah yang cocok" keterangan="Coba kata lain, atau ganti penyaring di atas." />
        ) : (
          <ul className="flex flex-col gap-2" aria-label="Daftar nasabah bernomor">
            {cocok.map((x) => {
              const h = hitungDari(baris(x.membershipId));
              const isi = !!h?.ada;
              const sub = !h || !isi
                ? berikutnya?.membershipId === x.membershipId
                  ? 'Berikutnya, ketuk untuk mengisi'
                  : 'Belum ada timbangan'
                : h.rincian.length === 1
                  ? `${h.rincian[0].item.name} ${h.rincian[0].item.uom === 'KG' ? kg2(h.rincian[0].qty) : formatQty(h.rincian[0].qty, h.rincian[0].item.uom)} ${h.rincian[0].item.uom.toLowerCase()}`
                  : `${h.rincian.length} jenis · ${kg2(h.totalKg)} kg`;
              const nilai = !h || !isi ? null : tampilRupiah ? rp(h.totalNilai) : tampilPoin ? pts(poinBaris(h.totalKg), pratinjauPoin.poin(h.totalKg).pasti) : null;
              return (
                <li key={x.membershipId}>
                  <BarisNasabahKertas1 nomor={x.nomor} nama={x.nama} subteks={sub} nilai={nilai} terisi={isi} berikutnya={!isi && berikutnya?.membershipId === x.membershipId} onPilih={() => bukaNasabah(x.membershipId)} />
                </li>
              );
            })}
          </ul>
        )}
      </Kerangka>
    );
  }

  // =============== Pilih sesi ===============
  const drafPilihan = tersimpan.find((d) => d.tanggal === drafTerpilih) ?? null;
  const tanggalBaruGalat = !tanggalBaru || tanggalBaru > hariIni || tanggalBaru < tanggalTerlama;
  const adaDraf = tersimpan.length > 0;
  return (
    <>
      <Kerangka
        langkah={1}
        nama="Pilih sesi"
        onKembali={() => router.push('/app')}
        bawah={
          adaDraf && drafPilihan ? (
            <>
              <Tombol1 onClick={() => mulai(drafPilihan.tanggal)}>
                Lanjutkan draf ({jumlahTerisi(drafPilihan).toLocaleString('id-ID')} dari {drafPilihan.jumlahNasabah.toLocaleString('id-ID')})
              </Tombol1>
              <Tombol1 varian="garis" className={kelasGaris} disabled={tanggalBaruGalat} onClick={() => mulai(tanggalBaru)}>
                Mulai sesi baru
              </Tombol1>
            </>
          ) : (
            <Tombol1 disabled={tanggalBaruGalat} onClick={() => mulai(tanggalBaru)}>
              Mulai input
            </Tombol1>
          )
        }
      >
        <h2 className="text-[22px] font-bold leading-[27px] text-hutan-900">{adaDraf ? 'Ada draf yang belum selesai' : 'Kapan setoran ini ditimbang?'}</h2>

        {tersimpan.map((d) => {
          const terpilih = d.tanggal === drafTerpilih;
          const terisi = jumlahTerisi(d);
          return (
            <div key={d.tanggal} className={cn('flex flex-col gap-2.5 rounded-r1-24 bg-kartu p-[18px]', terpilih ? 'border-2 border-hutan-700' : 'border border-pasir-200')}>
              <button
                type="button"
                aria-pressed={terpilih}
                onClick={() => setDrafTerpilih(d.tanggal)}
                className="flex min-h-11 flex-col items-start gap-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
              >
                <span className="text-sm font-medium text-tinta-500">Draf sesi tersimpan</span>
                <span className="text-xl font-bold leading-6 text-hutan-900">{tanggalPanjangId(d.tanggal)}</span>
              </button>
              <KemajuanNasabah1 terisi={terisi} total={d.jumlahNasabah || terisi} />
              <button
                type="button"
                onClick={() => setBuangDraf(d)}
                className="flex h-12 w-full items-center justify-center rounded-full border-2 border-hutan-700 bg-kartu text-[15px] font-semibold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
              >
                Buang draf, mulai sesi baru
              </button>
            </div>
          );
        })}

        <div className="flex flex-col gap-2.5 rounded-r1-24 border border-pasir-200 bg-kartu p-[18px]">
          <p className="text-sm font-medium text-tinta-500">Tanggal sesi</p>
          <div className="flex items-center gap-3">
            <CalendarDays className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-[19px] font-bold leading-[23px] text-hutan-900">{tanggalBaru ? tanggalPanjangId(tanggalBaru) : 'Pilih tanggal'}</p>
            <button
              type="button"
              aria-expanded={ubahTanggal}
              onClick={() => setUbahTanggal((v) => !v)}
              className="inline-flex h-11 shrink-0 items-center rounded-full bg-hutan-100 px-3 text-[15px] font-semibold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
            >
              Ubah
            </button>
          </div>
          {ubahTanggal ? (
            <>
              <label htmlFor="tanggal-sesi" className="sr-only">
                Tanggal sesi
              </label>
              <BidangTanggal1 id="tanggal-sesi" nilai={tanggalBaru} min={tanggalTerlama} maks={hariIni} onUbah={setTanggalBaru} galat={tanggalBaruGalat} penanda={tanggalBaru === hariIni ? 'Hari ini' : null} />
            </>
          ) : null}
          <p className="text-sm text-tinta-500">Dipilih sekali. Semua nasabah di kertas ini memakai tanggal ini.</p>
        </div>

        {pengurusKertas ? (
          <div className="flex flex-col gap-2.5 rounded-r1-24 border border-pasir-200 bg-kartu p-[18px]">
            <p className="text-sm font-medium text-tinta-500">Dihitung oleh</p>
            <div className="flex items-center gap-3">
              <p className="min-w-0 flex-1 text-[19px] font-bold leading-[23px] text-hutan-900">
                {dihitungOleh
                  ? (() => {
                      const k = kandidatHitung.kandidat.find((x) => x.membershipId === dihitungOleh);
                      return k ? `${k.nama} (${KOMUNITAS_ROLE_LABEL[k.peran] ?? k.peran})` : 'Memuat…';
                    })()
                  : `${session?.user?.name ?? ''} (${KOMUNITAS_ROLE_LABEL.PENGURUS})`}
              </p>
              <button
                type="button"
                onClick={() => setSheetDihitung(true)}
                className="inline-flex h-11 shrink-0 items-center rounded-full bg-hutan-100 px-3 text-[15px] font-semibold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
              >
                Ubah
              </button>
            </div>
            <p className="text-sm text-tinta-500">Orang yang menghitung catatan kertas. Tampil di ringkasan dan riwayat sesi.</p>
          </div>
        ) : null}

        <div className="flex items-center gap-2.5 rounded-r1-16 bg-krem-200 px-3.5 py-3">
          <Lock className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />
          <p className="min-w-0 flex-1 text-sm font-medium text-tinta-900">{membership?.role === 'PENGURUS' ? 'Batas tanggal mundur diatur Anda di Pengaturan' : (teksBatas ?? 'Batas mundur 1 tahun (aturan sistem)')}</p>
        </div>

        {!adaDraf ? (
          <div className="flex flex-col gap-2 rounded-r1-24 border border-pasir-200 bg-kartu p-[18px]">
            <h3 className="text-base font-semibold text-hutan-900">Yang akan Anda lakukan</h3>
            <p className="whitespace-pre-line text-[15px] leading-[22px] text-tinta-900">
              {membership?.role === 'PENGURUS'
                ? '1. Pilih nasabah sesuai nomor di buku\n2. Isi timbangan dari kertas\n3. Cek total kertas dan aplikasi, lalu simpan draf atau kirim sesi'
                : '1. Pilih nasabah sesuai nomor di buku\n2. Isi timbangan dari kertas\n3. Cek ringkasan, lalu kirim sesi'}
            </p>
          </div>
        ) : null}
      </Kerangka>

      <DialogKonfirmasi1
        buka={buangDraf !== null}
        onTutup={() => setBuangDraf(null)}
        judul="Buang draf ini?"
        isi={buangDraf ? `Isian ${jumlahTerisi(buangDraf).toLocaleString('id-ID')} nasabah pada draf ${tanggalPanjangId(buangDraf.tanggal)} akan dihapus dari HP ini dan tidak bisa dikembalikan.` : ''}
        labelYa="Ya, buang"
        onYa={() => {
          if (buangDraf && komunitasId && userId) hapusDraf(komunitasId, userId, buangDraf.tanggal);
          setBuangDraf(null);
        }}
      />
      {pengurusKertas ? (
        <SheetDihitungOleh1
          buka={sheetDihitung}
          onTutup={() => setSheetDihitung(false)}
          kandidat={kandidatHitung.kandidat}
          memuat={kandidatHitung.memuat}
          gagal={kandidatHitung.gagal}
          onUlang={kandidatHitung.ulang}
          nilai={dihitungOleh ?? membership?.membershipId ?? null}
          bawaanId={membership?.membershipId ?? null}
          tanggal={draf ? tanggalPanjangId(draf.tanggal) : undefined}
          onPilih={(id) => {
            setDihitungOleh(id && id !== membership?.membershipId ? id : null);
            setSheetDihitung(false);
          }}
        />
      ) : null}
    </>
  );
}
