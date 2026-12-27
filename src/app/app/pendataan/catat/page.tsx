'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Plus } from 'lucide-react';
import {
  AksiBawah1,
  AppBarDetail1,
  Banner1,
  BarisRincian1,
  BidangAlasan1,
  BidangTanggal1,
  DialogKonfirmasi1,
  InputBerat1,
  KartuAnggotaCatat1,
  KartuJenis1,
  KartuHasil1,
  KeadaanKosong1,
  LangkahCatat1,
  LayarDuplikat1,
  Lencana1,
  LencanaKode1,
  MemuatBaris1,
  NilaiOtomatis1,
  PeringatanKertas1,
  JudulLangkah1,
  Tombol1
} from '@/components/pwa-1';
import { picuCentangSukses1 } from '@/components/pwa-1/centang-sukses';
import { SortingGuideDialog } from '@/components/pengetahuan/sorting-guide-dialog';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { usePointRules } from '@/hooks/use-point-rules';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { useGuideCodes } from '@/hooks/use-knowledge';
import { ApiError } from '@/lib/api-client';
import { BERAT_TIDAK_LAZIM_KG } from '@/lib/kertas-draf';
import { bacaDrafKerja, hapusDrafKerja, hapusSalinan, simpanSalinan, tulisDrafKerja, type CatatDraft } from '@/lib/catat-draf';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { consumeScannedMember, type ScannedMember } from '@/lib/scan-handoff';
import { invalidateDomains } from '@/lib/query-keys';
import { depositPointsEstimate, pointsForWeight } from '@/lib/points';
import {
  activeWasteTypesForKomunitas,
  catalogCategoriesFor,
  COLLECTION_WASTE_TYPES,
  fetchCatalogItemsForCategories
} from '@/lib/waste-types';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import { formatDateTime, formatKg, formatQty, formatRupiah } from '@/lib/format';
import {
  angkaDariIsian as angka,
  buatBarisSetoran,
  buatKunciIdempoten as buatKunci,
  localDateString,
  tanggalPanjangId as tanggalPanjang,
  tanggalTimbangTerlamaHari,
  petunjukBatasMundur,
  cekDuplikat,
  labelStatusDuplikat,
  tanggalPendekId,
  tanggalTimbangPanjangId,
  weighedAtDariTanggal
} from '@/lib/catat-setoran';
import { bulatkanKg, evaluateItemWeighings, formatWeighingsBreakdown, galatBeratSetoran, MAX_WEIGHINGS_PER_ITEM, MAX_WEIGHING_QTY } from '@/lib/weighings';
import type { CreateWasteTransactionInput, PaginatedData, WasteCatalogItemSummary, WasteTransactionDuplicate, WasteTransactionSummary } from '@green-community/types';

/*
 * Catat setoran PWA 1.0, langkah 2-4 dari 4: Petugas 1.0 section 3 "Catat langsung" (Isi timbangan 34724/48010/47931/39132/38910/38799,
 * Konfirmasi 35065/40217/40133, Hasil 35218/41140/35371) dan Pengurus 1.0 section 8 "Catat setoran" (95710/97634/97555, 96622, 96702,
 * 96754/96803, 96852, 97007). Perilaku dan endpoint sama dengan sebelumnya: POST /waste-transactions, draf sessionStorage, katalog per
 * komunitas, mode imbalan, tanggal timbang mundur maksimal 1 tahun. Baru: kunci idempoten clientRequestId per draf.
 */

/**
 * UP12: draf Catat Setoran (anggota terpilih + isian) supaya F5, Back, atau menutup aplikasi tidak menghapus isian (lihat lib/catat-draf).
 * Dihapus setelah setoran tersimpan atau saat anggota diganti.
 * `clientRequestId` disimpan bersama draf: kirim ulang, klik ganda, dan F5 memakai kunci yang sama sehingga BE tidak menggandakan setoran.
 */
/** D02: sama dengan @Max di DTO BE (qty per baris dan totalWeightKg). */
const MAX_QTY = MAX_WEIGHING_QTY;
function initialWeighingsFromDraft(draft: CatatDraft | null): Record<string, string[]> {
  if (!draft) return {};
  if (draft.weighingsByItem) return draft.weighingsByItem;
  const converted: Record<string, string[]> = {};
  for (const [id, qty] of Object.entries(draft.qtyByItem ?? {})) {
    if (qty !== 0) converted[id] = [String(qty)];
  }
  return converted;
}
/** Anggota dari hasil scan (baru) atau dari draf; draf anggota lain dibuang saat anggota baru dipindai. */
function initialState(): { anggota: ScannedMember | null; draft: CatatDraft | null } {
  const scanned = consumeScannedMember();
  const draft = bacaDrafKerja();
  if (scanned) {
    if (draft && draft.anggota.membershipId === scanned.membershipId) return { anggota: scanned, draft };
    hapusDrafKerja();
    return { anggota: scanned, draft: null };
  }
  return { anggota: draft?.anggota ?? null, draft };
}

/** Batas menunggu jawaban BE saat mengirim setoran; lewat batas dianggap koneksi terputus (kirim ulang memakai kunci idempoten yang sama). */
const BATAS_KIRIM_MS = 20_000;

type SetoranTersimpan = WasteTransactionSummary & { nilaiKonflik?: unknown };

interface BarisRingkas {
  item: WasteCatalogItemSummary;
  qty: number;
}

type Tahap = 'isi' | 'konfirmasi' | 'hasil';
type Hasil =
  | { jenis: 'sukses'; data: SetoranTersimpan; baris: BarisRingkas[]; tanggal: string; sendiri: boolean }
  | { jenis: 'jaringan' }
  /** Kiriman pertama ternyata sampai, lalu isian diubah: BE menolak perubahan (409 SETORAN_SUDAH_TERCATAT). */
  | { jenis: 'sudah-tercatat'; id: string; kg: number };

export default function CatatSetoranAnggotaPage() {
  const { status: sessionStatus, data: session } = useSession();
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { membership, memberships } = useActiveMembership();
  const pengurus = membership?.role === 'PENGURUS';
  const judulApp = pengurus ? 'Catat setoran' : 'Catat langsung';

  const [initial] = useState(initialState);
  const anggota = initial.anggota;
  // A deposit credited to the recorder themselves can't be self-verified: it stays SUBMITTED for the other staff role.
  const isOwnDeposit = !!anggota && memberships.some((m) => m.membershipId === anggota.membershipId);
  const peranPemverifikasi = KOMUNITAS_ROLE_LABEL[membership?.role === 'PETUGAS' ? 'PENGURUS' : 'PETUGAS'];

  const komunitasDetail = useKomunitasDetail(membership?.komunitasId);
  // Setelan komunitas (Pengurus tahap 4, keputusan No. 9): ambang peringatan berat tidak lazim; bawaan 50 kg bila belum terbaca.
  const ambangLazim = komunitasDetail.data?.unusualWeightKg ?? BERAT_TIDAK_LAZIM_KG;
  const [tahap, setTahap] = useState<Tahap>(() => (initial.draft?.tahap === 'konfirmasi' && initial.draft.anggota ? 'konfirmasi' : 'isi'));
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [galatKirim, setGalatKirim] = useState<string | null>(null);
  // Setoran serupa dari duplicate-check: tidak memblokir, hanya meminta konfirmasi "Tetap kirim".
  const [duplikat, setDuplikat] = useState<WasteTransactionDuplicate[]>([]);
  const [mengecek, setMengecek] = useState(false);
  const [konfirmasiGanti, setKonfirmasiGanti] = useState<string | null>(null);
  const [kunci, setKunci] = useState<string>(() => initial.draft?.clientRequestId ?? buatKunci());

  const [aktifId, setAktifId] = useState<string | undefined>(initial.draft?.aktifItemId);
  const [idxAktif, setIdxAktif] = useState(0);
  const [weighingsByItem, setWeighingsByItem] = useState<Record<string, string[]>>(() => initialWeighingsFromDraft(initial.draft));
  const [notes, setNotes] = useState(initial.draft?.notes ?? '');
  // Berat tidak lazim (> 50 kg, frame 39021): peringatan dengan satu ketukan "Ya, berat ini benar"; konfirmasi berlaku untuk angka yang sama.
  const [lazimDikonfirmasi, setLazimDikonfirmasi] = useState<Record<string, number>>({});
  // Tanggal timbang: bawaan hari ini, boleh mundur, tidak boleh ke depan (BE juga memeriksa).
  const today = localDateString();
  // UP13: batas bawah sama dengan aturan BE (paling lama 1 tahun ke belakang); lihat tanggalTimbangTerlama.
  // Sejak batas per komunitas (diatur Pengurus, default BE 14 hari): hari ini dikurangi backdateLimitDays.
  const batasMundur = komunitasDetail.data?.backdateLimitDays;
  const minWeighedDate = tanggalTimbangTerlamaHari(batasMundur);
  const [weighedDate, setWeighedDate] = useState(() => {
    const d = initial.draft?.weighedDate;
    return d && d >= minWeighedDate && d <= today ? d : today;
  });
  const weighedDateTooOld = !!weighedDate && weighedDate < minWeighedDate;
  const weighedDateInvalid = !weighedDate || weighedDate > today || weighedDateTooOld;
  const [itemsById, setItemsById] = useState<Record<string, WasteCatalogItemSummary>>(initial.draft?.itemsById ?? {});
  const { data: guideCodesData } = useGuideCodes();
  const guideCodeSet = useMemo(() => new Set(guideCodesData?.codes ?? []), [guideCodesData]);
  const [guideTarget, setGuideTarget] = useState<{ code: string; name: string } | null>(null);

  // "Jenis sampah" memuat katalog semua fasilitas pengumpulan yang aktif di komunitas (Profil Komunitas -> Fasilitas Aktif), sama dengan
  // gerbang yang dipakai /app/pendataan dan Lapor Mandiri. Sebelum detail komunitas terbaca, semua jenis dipakai agar tidak ada kedipan kosong.
  const facilitiesLoaded = komunitasDetail.data !== undefined;
  const availableTypes = useMemo(
    () =>
      [...activeWasteTypesForKomunitas(komunitasDetail.data?.facilities, COLLECTION_WASTE_TYPES)].sort((a, b) =>
        a.name.localeCompare(b.name, 'id')
      ),
    [komunitasDetail.data]
  );
  // UP02: satu jenis bisa memuat beberapa kategori katalog.
  const catalogCategories = useMemo(
    () => availableTypes.flatMap((wt) => catalogCategoriesFor(wt, komunitasDetail.data?.facilities)),
    [availableTypes, komunitasDetail.data]
  );
  const { data, isLoading: catalogLoading, isError: catalogError, refetch: refetchCatalog } = useQuery({
    queryKey: ['waste-catalog', membership?.komunitasId, catalogCategories.join(',')],
    queryFn: () =>
      fetchCatalogItemsForCategories(
        (category) =>
          api<PaginatedData<WasteCatalogItemSummary>>('/waste-catalog', {
            query: { komunitasId: membership?.komunitasId, category, pageSize: 50 }
          }),
        catalogCategories
      ),
    enabled: catalogCategories.length > 0 && !!membership?.komunitasId && sessionStatus === 'authenticated' && availableTypes.length > 0
  });
  const items = useMemo(() => data?.items ?? [], [data]);
  const bisaDipilih = (item: WasteCatalogItemSummary) => item.status !== 'PENDING' && item.currentPrice != null;
  const itemNonaktif = items.filter((i) => !bisaDipilih(i));

  // Jenis pertama yang berharga dipilih otomatis bila belum ada pilihan (atau pilihan dari draf tidak ada lagi di katalog).
  useEffect(() => {
    if (items.length === 0) return;
    setItemsById((prev) => ({ ...prev, ...Object.fromEntries(items.map((item) => [item.id, item])) }));
    if (!aktifId || !items.some((i) => i.id === aktifId)) {
      const pertama = items.find(bisaDipilih);
      if (pertama) setAktifId(pertama.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const aktif = aktifId ? (itemsById[aktifId] ?? items.find((i) => i.id === aktifId)) : undefined;

  // PDF Ilham 6.1 (F5): evaluasi setiap angka timbangan per item dan hitung jumlah otomatis tanpa pembulatan diam-diam.
  const evaluatedByItem = useMemo(() => {
    const out: Record<string, ReturnType<typeof evaluateItemWeighings>> = {};
    for (const [itemId, entries] of Object.entries(weighingsByItem)) {
      const uom = itemsById[itemId]?.uom ?? 'KG';
      out[itemId] = evaluateItemWeighings(entries, uom);
    }
    return out;
  }, [weighingsByItem, itemsById]);

  const qtyByItem = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [itemId, ev] of Object.entries(evaluatedByItem)) {
      if (ev.sum > 0) out[itemId] = ev.sum;
    }
    return out;
  }, [evaluatedByItem]);

  const rows = useMemo(
    () =>
      Object.entries(qtyByItem)
        .map(([itemId, qty]) => ({ item: itemsById[itemId], qty, weighings: evaluatedByItem[itemId]?.values ?? [] }))
        .filter((r): r is { item: WasteCatalogItemSummary; qty: number; weighings: number[] } => !!r.item && r.qty > 0),
    [itemsById, qtyByItem, evaluatedByItem]
  );
  // UP01: hanya item bersatuan KG yang masuk "Total berat" (dan dasar poin); item PCS (galon, biji) dihitung terpisah.
  const totalWeight = rows.reduce((sum, r) => sum + (r.item.uom === 'KG' ? r.qty : 0), 0);
  const totalPcs = rows.reduce((sum, r) => sum + (r.item.uom === 'KG' ? 0 : r.qty), 0);
  const weightLabel = `${formatKg(totalWeight)} kg${totalPcs > 0 ? ` + ${totalPcs.toLocaleString('id-ID')} pcs` : ''}`;
  const isBackdated = weighedDate !== today;
  // UY01: server menilai baris dengan harga katalog pada tanggal timbang; angka di layar memakai harga hari ini, jadi berlabel perkiraan.
  const totalValue = rows.reduce((sum, r) => sum + r.qty * (Number(r.item.currentPrice) || 0), 0);
  const { pointsPerKg, keaktifanPoints } = usePointRules();
  const imbalan = komunitasDetail.data?.rewardDisplay;
  const tampilRupiah = showsRupiah(imbalan);
  const tampilPoin = showsPoints(imbalan);
  const totalPoin = depositPointsEstimate(totalWeight, pointsPerKg, keaktifanPoints);
  const hasDeposit = rows.length > 0;
  // UP14 + F5: angka negatif, desimal berlebih KG, pecahan PCS, atau melebihi batas menandai kolom dan menahan Lanjut.
  const hasWeighingError = Object.values(evaluatedByItem).some((ev) => ev.itemError !== null);
  const hasOverLimit = Object.values(qtyByItem).some((q) => q > MAX_QTY) || totalWeight > MAX_QTY;
  // BE menolak total berat 0 (termasuk hanya PCS) dan > 5.000 kg per setoran; tahan di klien dengan pesan yang sama.
  const galatBeratTotal = hasDeposit ? galatBeratSetoran(totalWeight) : null;
  const lazimBelum = rows.filter((r) => r.item.uom === 'KG' && r.qty > ambangLazim && lazimDikonfirmasi[r.item.id] !== r.qty);
  const bisaLanjut = hasDeposit && !weighedDateInvalid && !hasWeighingError && !hasOverLimit && !galatBeratTotal && lazimBelum.length === 0;

  const combinedLines = useMemo(() => buatBarisSetoran(rows, komunitasDetail.data?.facilities), [rows, komunitasDetail.data?.facilities]);

  function updateWeighing(itemId: string, index: number, raw: string) {
    setWeighingsByItem((prev) => {
      const current = prev[itemId] ? [...prev[itemId]] : [''];
      current[index] = raw;
      const allEmpty = current.every((v) => v.trim() === '');
      if (allEmpty && current.length === 1) {
        const { [itemId]: _omit, ...rest } = prev;
        return rest;
      }
      return { ...prev, [itemId]: current };
    });
  }

  function addWeighing(itemId: string) {
    const panjang = weighingsByItem[itemId]?.length ?? 1;
    if (panjang >= MAX_WEIGHINGS_PER_ITEM) return;
    setWeighingsByItem((prev) => {
      const current = prev[itemId] ? [...prev[itemId]] : [''];
      return { ...prev, [itemId]: [...current, ''] };
    });
    setIdxAktif(panjang);
  }

  function removeWeighing(itemId: string, index: number) {
    setWeighingsByItem((prev) => {
      const current = prev[itemId] ? [...prev[itemId]] : [''];
      if (current.length <= 1) {
        const { [itemId]: _omit, ...rest } = prev;
        return rest;
      }
      const next = current.filter((_, i) => i !== index);
      if (next.length === 1 && next[0].trim() === '') {
        const { [itemId]: _omit, ...rest } = prev;
        return rest;
      }
      return { ...prev, [itemId]: next };
    });
    setIdxAktif(Math.max(0, index - 1));
  }

  function pilihItem(id: string) {
    setAktifId(id);
    setIdxAktif(0);
  }

  // Draf (termasuk kunci idempoten) ditulis selama setoran belum tersimpan; setelah berhasil draf dihapus dan tidak ditulis ulang.
  const tersimpan = hasil?.jenis === 'sukses' || hasil?.jenis === 'sudah-tercatat';
  const userId = session?.user?.id;
  const komunitasId = membership?.komunitasId;

  function clearDraft() {
    hapusDrafKerja();
    if (userId && anggota) hapusSalinan(userId, anggota.membershipId);
  }

  useEffect(() => {
    if (!anggota || tersimpan) return;
    // Hanya item yang sudah diisi (supaya total tetap benar untuk item dari kategori lain setelah dimuat ulang).
    const filled = Object.fromEntries(Object.keys(weighingsByItem).flatMap((id) => (itemsById[id] ? [[id, itemsById[id]]] : [])));
    const draf: CatatDraft = { anggota, qtyByItem, weighingsByItem, notes, weighedDate, aktifItemId: aktifId, itemsById: filled, clientRequestId: kunci, tahap: tahap === 'konfirmasi' ? 'konfirmasi' : 'isi' };
    tulisDrafKerja(draf);
    if (userId && komunitasId) simpanSalinan(userId, komunitasId, draf);
  }, [anggota, qtyByItem, weighingsByItem, notes, weighedDate, aktifId, itemsById, kunci, tersimpan, tahap, userId, komunitasId]);

  const kirim = useMutation({
    mutationFn: (input: CreateWasteTransactionInput) => api<SetoranTersimpan>('/waste-transactions', { method: 'POST', body: input, timeoutMs: BATAS_KIRIM_MS }),
    onSuccess: (data) => {
      clearDraft();
      // Setoran berikutnya memakai kunci baru.
      setKunci(buatKunci());
      void invalidateDomains(queryClient, 'setoran');
      setGalatKirim(null);
      setHasil({ jenis: 'sukses', data, baris: rows.map((r) => ({ item: r.item, qty: r.qty })), tanggal: weighedDate, sendiri: isOwnDeposit });
      setTahap('hasil');
      picuCentangSukses1();
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 0) {
        // Jaringan putus: draf dan kunci tetap, "Kirim ulang" memakai kunci yang sama sehingga tidak ada setoran ganda.
        setHasil({ jenis: 'jaringan' });
        setTahap('hasil');
        return;
      }
      if (err instanceof ApiError && err.code === 'SETORAN_SUDAH_TERCATAT') {
        const d = err.data as { transactionId: string; totalWeightKg: number };
        clearDraft();
        setKunci(buatKunci());
        void invalidateDomains(queryClient, 'setoran');
        setHasil({ jenis: 'sudah-tercatat', id: d.transactionId, kg: d.totalWeightKg });
        setTahap('hasil');
        return;
      }
      if (err instanceof ApiError && err.status === 409) {
        // Setoran dengan kunci ini sudah dihapus: pesan BE ditampilkan dan kunci diganti supaya kirim berikutnya jadi setoran baru.
        setKunci(buatKunci());
      }
      setGalatKirim(err instanceof ApiError ? err.message : 'Gagal menyimpan setoran');
    }
  });

  // UP12 (diubah, audit M4): isian sudah tersimpan sebagai draf di perangkat, jadi menutup atau memuat ulang tab AMAN dan dialog bawaan peramban
  // (teksnya tidak bisa diubah, hanya "Muat ulang situs?") tidak perlu. Peringatan hanya saat setoran SEDANG dikirim: hasilnya belum diketahui,
  // dan kunci idempoten pada draf mencegah setoran ganda bila dikirim ulang.
  useEffect(() => {
    if (!(kirim.isPending || mengecek) || tersimpan) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [kirim.isPending, mengecek, tersimpan]);

  /**
   * Audit M4: bila peramban melaporkan offline, jangan kirim (tombol tidak berputar "Mengirim..." puluhan detik tanpa pesan): pesan langsung,
   * draf dan kunci idempoten tetap. Mengembalikan true bila pengiriman dicegah.
   */
  function tanpaJaringan(): boolean {
    if (typeof navigator === 'undefined' || navigator.onLine !== false) return false;
    setDuplikat([]);
    setGalatKirim('Tidak ada koneksi internet. Setoran belum dikirim dan isian Anda tetap tersimpan. Sambungkan internet, lalu tekan Kirim lagi.');
    return true;
  }

  /** Langkah konfirmasi: cek setoran serupa dulu; bila ada, tahan sampai "Tetap kirim". Galat pengecekan tidak menghalangi. */
  async function periksaLaluKirim() {
    if (!anggota || !membership?.komunitasId || kirim.isPending || mengecek) return;
    if (tanpaJaringan()) return;
    setGalatKirim(null);
    setMengecek(true);
    const hasilCek = await cekDuplikat(api, {
      komunitasId: membership.komunitasId,
      anggotaMembershipId: anggota.membershipId,
      weighedAt: weighedAtDariTanggal(weighedDate, today),
      totalWeightKg: bulatkanKg(totalWeight),
      lines: combinedLines
    });
    setMengecek(false);
    if (hasilCek.length > 0) {
      setDuplikat(hasilCek);
      return;
    }
    kirimSetoran();
  }

  function kirimSetoran() {
    if (!anggota || !membership?.komunitasId || kirim.isPending) return;
    if (tanpaJaringan()) return;
    setGalatKirim(null);
    setDuplikat([]);
    kirim.mutate({
      komunitasId: membership.komunitasId,
      anggotaMembershipId: anggota.membershipId,
      recordedByMembershipId: membership.membershipId,
      notes: notes || undefined,
      totalWeightKg: bulatkanKg(totalWeight),
      // Hari ini: biarkan kosong supaya BE memakai waktu sekarang. Tanggal lampau: pukul 12.00 waktu perangkat.
      weighedAt: weighedAtDariTanggal(weighedDate, today),
      clientRequestId: kunci,
      lines: combinedLines
    });
  }

  function keDaftarAnggota() {
    clearDraft();
    router.push('/app/scan-qr');
  }

  function kembali() {
    if (tahap === 'konfirmasi') return setTahap('isi');
    if (tahap === 'hasil') return tersimpan ? router.push('/app') : setTahap('konfirmasi');
    if (hasDeposit) return setKonfirmasiGanti('/app/scan-qr');
    keDaftarAnggota();
  }

  if (!anggota) {
    return (
      <>
        <AppBarDetail1 judul={judulApp} onKembali={() => router.push('/app/scan-qr')} />
        <div className="px-4 pt-3">
          <KeadaanKosong1
            judul="Belum ada anggota dipilih"
            keterangan="Pindai QR anggota atau pilih anggota dari daftar sebelum mencatat setoran."
            aksi={
              <Link href="/app/scan-qr" className="flex h-[52px] w-full items-center justify-center rounded-full bg-daun-600 text-[15px] font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2">
                Pilih anggota
              </Link>
            }
          />
        </div>
      </>
    );
  }

  const kodeAnggota = `${anggota.memberCode ?? '-'}${anggota.komunitasName ? ` · ${anggota.komunitasName}` : ''}`;
  const pencatat = `${session?.user?.name ?? '-'}${membership?.role ? ` (${KOMUNITAS_ROLE_LABEL[membership.role]})` : ''}`;

  // ---------------- Langkah 4: hasil ----------------
  if (tahap === 'hasil' && hasil) {
    if (hasil.jenis === 'jaringan') {
      return (
        <>
          <AppBarDetail1 judul={judulApp} onKembali={kembali} />
          <LangkahCatat1 no={3} nama="Hasil" />
          <div className="flex flex-col gap-3 px-4 pb-44 pt-3">
            <KartuHasil1
              varian="ditolak"
              judul="Setoran belum terkirim"
              keterangan="Koneksi terputus sebelum ada jawaban server, jadi belum pasti setoran ini sudah tercatat. Isian aman tersimpan di HP ini sebagai draf. Jangan catat ulang dari awal: tekan Kirim ulang, setoran yang sama tidak akan tercatat dua kali."
              aksi={null}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-base font-bold text-tinta-900">{anggota.name}</p>
                  <Lencana1>Draf di HP</Lencana1>
                </div>
                {rows.map((r) => (
                  <p key={r.item.id} className="text-sm text-tinta-900">
                    {r.item.sku} · {r.item.name} · {formatQty(r.qty, r.item.uom)} {r.item.uom.toLowerCase()}
                  </p>
                ))}
                <p className="text-sm text-tinta-500">{tanggalPanjang(weighedDate)}</p>
                {tampilRupiah ? <p className="text-base font-bold text-hutan-700">Rp {formatRupiah(totalValue)}</p> : null}
              </div>
            </KartuHasil1>
            {galatKirim ? <Banner1 varian="galat">{galatKirim}</Banner1> : null}
          </div>
          <AksiBawah1>
            <div className="flex w-full flex-col gap-2.5">
              <Tombol1 disabled={kirim.isPending} onClick={kirimSetoran}>
                {kirim.isPending ? 'Mengirim...' : 'Kirim ulang'}
              </Tombol1>
              <Tombol1 varian="garis" onClick={() => router.push('/app')}>
                Kembali ke Home
              </Tombol1>
            </div>
          </AksiBawah1>
        </>
      );
    }

    if (hasil.jenis === 'sudah-tercatat') {
      return (
        <>
          <AppBarDetail1 judul={judulApp} onKembali={kembali} />
          <LangkahCatat1 no={4} nama="Hasil" />
          <div className="flex flex-col gap-3 px-4 pb-44 pt-3">
            <KartuHasil1
              varian="ditolak"
              judul="Perubahan belum tersimpan"
              keterangan={`Setoran ${anggota.name} ternyata sudah tercatat ${formatKg(hasil.kg)} kg dari kiriman sebelumnya. Isian yang baru saja diubah tidak disimpan. Bila data itu salah, perbaiki lewat Koreksi.`}
              aksi={null}
            />
          </div>
          <AksiBawah1>
            <div className="flex w-full flex-col gap-2.5">
              <Tombol1 onClick={() => router.push(`/app/pendataan/koreksi/${hasil.id}`)}>Koreksi setoran ini</Tombol1>
              <Tombol1 varian="garis" onClick={() => router.push('/app')}>
                Kembali ke Home
              </Tombol1>
            </div>
          </AksiBawah1>
        </>
      );
    }

    const s = hasil.data;
    const terverifikasi = s.status === 'VERIFIED';
    const adaKonflik = !!s.nilaiKonflik;
    const rupiahServer = Number(s.totalValue);
    return (
      <>
        <AppBarDetail1 judul={judulApp} onKembali={kembali} />
        <LangkahCatat1 no={4} nama="Hasil" />
        <div className="flex flex-col gap-3 px-4 pb-44 pt-3">
          <KartuHasil1
            varian="sukses"
            judul={terverifikasi ? 'Setoran tercatat dan terverifikasi' : adaKonflik ? 'Setoran tersimpan' : 'Setoran terkirim'}
            keterangan={
              terverifikasi
                ? 'Setoran tercatat dan terverifikasi; nilai dan poin mengikuti pengaturan komunitas.'
                : adaKonflik
                  ? `Nilai berbeda dari perkiraan, jadi perlu dicek dulu.${tampilRupiah ? ` Perkiraan Rp ${formatRupiah(totalValue)}, nilai server Rp ${formatRupiah(rupiahServer)}.` : ''}`
                  : hasil.sendiri
                    ? `Menunggu verifikasi ${peranPemverifikasi}. Anda tidak bisa memverifikasi setoran sendiri.`
                    : 'Menunggu verifikasi.'
            }
            aksi={null}
          >
            <div className="flex flex-col gap-2.5">
              <BarisRincian1 label="Anggota">{anggota.name}</BarisRincian1>
              {hasil.baris.map((b) => (
                <div key={b.item.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <LencanaKode1 kode={b.item.sku} />
                    <span className="truncate text-tinta-500">{b.item.name}</span>
                  </span>
                  <span className="shrink-0 font-bold text-tinta-900">
                    {formatQty(b.qty, b.item.uom)} {b.item.uom.toLowerCase()}
                  </span>
                </div>
              ))}
              {tampilRupiah ? <BarisRincian1 label={terverifikasi ? 'Rupiah' : 'Rupiah (nilai server)'}>Rp {formatRupiah(rupiahServer)}</BarisRincian1> : null}
              {tampilPoin ? (
                <BarisRincian1 label={terverifikasi ? 'Poin' : 'Poin (masuk setelah terverifikasi)'}>
                  +{formatRupiah(terverifikasi ? s.pointsAwarded : totalPoin)} pts
                </BarisRincian1>
              ) : null}
              <BarisRincian1 label="Tanggal timbang">{tanggalPanjang(hasil.tanggal)}</BarisRincian1>
              <BarisRincian1 label="Dicatat oleh">{pencatat}</BarisRincian1>
              <BarisRincian1 label="Status">
                <Lencana1 varian={terverifikasi ? 'terverifikasi' : 'menunggu'}>{terverifikasi ? 'Terverifikasi' : 'Menunggu verifikasi'}</Lencana1>
              </BarisRincian1>
            </div>
          </KartuHasil1>
          {!terverifikasi ? (
            <Link href="/app/verifikasi" className="flex min-h-11 items-center text-sm font-bold text-hutan-700 underline">
              Buka di {pengurus ? 'Antrean' : 'Verifikasi'}
            </Link>
          ) : null}
        </div>
        <AksiBawah1>
          <div className="flex w-full flex-col gap-2.5">
            <Tombol1 onClick={keDaftarAnggota}>Catat anggota berikutnya</Tombol1>
            <Tombol1 varian="garis" onClick={() => router.push('/app')}>
              Selesai
            </Tombol1>
          </div>
        </AksiBawah1>
      </>
    );
  }

  // ---------------- Langkah 3: konfirmasi ----------------
  if (tahap === 'konfirmasi' && duplikat.length > 0) {
    // Duplikat terdeteksi (Petugas 1.0 node 35320): layar penuh; "Jangan kirim" kembali ke langkah isi tanpa mengirim, "Tetap kirim" memakai clientRequestId yang sama.
    return (
      <>
        <AppBarDetail1 judul={judulApp} onKembali={() => setDuplikat([])} />
        <LangkahCatat1 no={3} nama="Hasil" />
        <LayarDuplikat1
          pesan={`Setoran ${anggota.name}${duplikat[0].weighedAt ? ` tanggal ${tanggalPendekId(duplikat[0].weighedAt)}` : ''} dengan jenis dan berat yang sama sudah ada. Cek dulu agar tidak tercatat dua kali.${duplikat.length > 1 ? ` Ada ${duplikat.length} setoran serupa.` : ''}`}
          tercatat={duplikat.map((d) => ({
            id: d.id,
            waktu: formatDateTime(d.createdAt),
            pencatat: d.recordedByName ?? 'petugas lain',
            berat: `${formatKg(Number(d.totalWeightKg))} kg`,
            // R-6: komunitas poin saja tidak menampilkan rupiah (kosong = baris nilai tidak digambar).
            nilai: tampilRupiah ? `Rp ${formatRupiah(Number(d.totalValue))}` : '',
            tanggalTimbang: d.weighedAt ? tanggalTimbangPanjangId(d.weighedAt) : undefined,
            status: labelStatusDuplikat(d.status)
          }))}
          akanDikirim={{
            ringkasan: `${rows.map((r) => r.item.name).join(', ')} · ${weightLabel}`,
            nilai: `${tampilRupiah ? `Rp ${formatRupiah(totalValue)}` : ''}${tampilRupiah && tampilPoin ? ' ' : ''}${tampilPoin ? `+${formatRupiah(totalPoin)} pts` : ''}`,
            keterangan: `Tanggal timbang ${tanggalPanjang(weighedDate)}`
          }}
          sibuk={kirim.isPending}
          onJanganKirim={() => {
            setDuplikat([]);
            setTahap('isi');
          }}
          onTetapKirim={kirimSetoran}
        />
      </>
    );
  }
  if (tahap === 'konfirmasi') {
    const subjudul = `Imbalan komunitas: ${tampilPoin && tampilRupiah ? 'Poin dan Rupiah' : tampilRupiah ? 'Rupiah saja' : 'Poin saja'} (diatur ${KOMUNITAS_ROLE_LABEL.PENGURUS}). Angka di bawah adalah perkiraan; nilai akhir dihitung saat setoran tersimpan.`;
    return (
      <>
        <AppBarDetail1 judul={judulApp} onKembali={kembali} />
        <LangkahCatat1 no={3} nama="Konfirmasi" />
        <div className="flex flex-col gap-3 px-4 pb-44 pt-3">
          <JudulLangkah1 judul="Periksa dulu, lalu kirim" petunjuk={undefined} />
          <p className="-mt-1 text-sm text-tinta-500">{subjudul}</p>
          <div className="flex flex-col gap-3 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
            <div className="flex flex-col gap-1">
              <p className="text-sm text-tinta-500">Anggota</p>
              <p className="text-base font-bold text-tinta-900">{anggota.name}</p>
              <p className="text-sm text-tinta-500">{anggota.memberCode ?? '-'}</p>
            </div>
            <div className="flex flex-col gap-3 border-t border-pasir-200 pt-3">
              {rows.map((r) => (
                <div key={r.item.id} className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <LencanaKode1 kode={r.item.sku} />
                    <p className="text-base font-bold text-tinta-900">{r.item.name}</p>
                    <p className="text-sm text-tinta-500">
                      {formatQty(r.qty, r.item.uom)} {r.item.uom.toLowerCase()}
                      {tampilRupiah ? ` × Rp ${formatRupiah(Number(r.item.currentPrice))}/${r.item.uom.toLowerCase()}` : ''}
                    </p>
                  </div>
                  {tampilRupiah ? <p className="shrink-0 text-base font-bold text-tinta-900">Rp {formatRupiah(r.qty * (Number(r.item.currentPrice) || 0))}</p> : null}
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-2 border-t border-pasir-200 pt-3">
              {tampilRupiah ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base text-tinta-900">Perkiraan rupiah</span>
                  <span className="text-2xl font-bold text-hutan-700">Rp {formatRupiah(totalValue)}</span>
                </div>
              ) : null}
              {tampilPoin ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base text-tinta-900">Perkiraan poin</span>
                  <span className="text-2xl font-bold text-hutan-700">+{formatRupiah(totalPoin)} pts</span>
                </div>
              ) : null}
            </div>
            <div className="flex flex-col gap-2 border-t border-pasir-200 pt-3">
              <BarisRincian1 label="Total berat">{weightLabel}</BarisRincian1>
              <BarisRincian1 label="Tanggal timbang">{tanggalPanjang(weighedDate)}</BarisRincian1>
              <BarisRincian1 label="Dicatat oleh">{pencatat}</BarisRincian1>
              {notes.trim() ? <BarisRincian1 label="Catatan">{notes.trim()}</BarisRincian1> : null}
            </div>
          </div>
          {isBackdated && tampilRupiah ? (
            <Banner1 varian="info">Nilai rupiah akhir dihitung dengan harga katalog pada tanggal timbang; angka di layar ini memakai harga hari ini.</Banner1>
          ) : null}
          {isOwnDeposit ? <Banner1 varian="info">Setoran atas nama Anda sendiri menunggu verifikasi {peranPemverifikasi}.</Banner1> : null}
          {galatKirim ? <Banner1 varian="galat">{galatKirim}</Banner1> : null}
        </div>
        <AksiBawah1>
          <div className="flex w-full flex-col gap-2.5">
            <Tombol1 disabled={kirim.isPending || mengecek} onClick={() => void periksaLaluKirim()}>
              {kirim.isPending ? 'Mengirim...' : mengecek ? 'Memeriksa...' : 'Kirim setoran'}
            </Tombol1>
            <Tombol1
              varian="garis"
              disabled={kirim.isPending || mengecek}
              onClick={() => {
                setDuplikat([]);
                setTahap('isi');
              }}
            >
              Ubah
            </Tombol1>
          </div>
        </AksiBawah1>
      </>
    );
  }

  // ---------------- Langkah 2: isi timbangan ----------------
  const entriesAktif = aktif ? (weighingsByItem[aktif.id] ?? ['']) : [''];
  const idx = Math.min(idxAktif, entriesAktif.length - 1);
  const evAktif = aktif ? (evaluatedByItem[aktif.id] ?? evaluateItemWeighings(entriesAktif, aktif.uom)) : null;
  const uomKecil = aktif?.uom.toLowerCase() ?? 'kg';
  const qtyAktif = aktif ? (qtyByItem[aktif.id] ?? 0) : 0;
  const hargaAktif = aktif ? Number(aktif.currentPrice) || 0 : 0;
  const bantuanBerat = aktif?.uom === 'PCS' ? 'Isi bilangan bulat, mis. 3.' : 'Boleh 2 angka di belakang koma, mis. 5,25.';

  return (
    <>
      <AppBarDetail1 judul={judulApp} onKembali={kembali} />
      <LangkahCatat1 no={2} nama="Isi timbangan" />

      <div className="flex flex-col gap-3 px-4 pb-44 pt-3">
        <KartuAnggotaCatat1 nama={anggota.name} kode={kodeAnggota} />
        {initial.draft?.dipulihkan ? <Banner1 varian="info">Isian setoran yang belum terkirim dipulihkan. Periksa berat dan tanggalnya sebelum mengirim.</Banner1> : null}

        {isOwnDeposit ? <Banner1 varian="info">Setoran atas nama Anda sendiri menunggu verifikasi {peranPemverifikasi}.</Banner1> : null}

        <h2 className="text-base font-semibold text-tinta-900">Jenis sampah</h2>
        {catalogLoading || (!facilitiesLoaded && membership) ? <MemuatBaris1 label="Memuat jenis sampah" jumlah={2} tinggi={98} /> : null}
        {catalogError ? (
          <Banner1 varian="galat">
            <span>Gagal memuat katalog jenis sampah. </span>
            <button type="button" onClick={() => void refetchCatalog()} className="min-h-11 font-bold underline">
              Coba lagi
            </button>
          </Banner1>
        ) : null}
        {facilitiesLoaded && availableTypes.length === 0 ? (
          <Banner1 varian="info">Komunitas ini belum mengaktifkan fasilitas pengumpulan apa pun. Aktifkan dulu di Profil Komunitas.</Banner1>
        ) : null}
        {!catalogLoading && !catalogError && availableTypes.length > 0 && items.length === 0 ? (
          <Banner1 varian="info">Katalog komunitas ini masih kosong. Atur jenis dan harga di Daftar Harga.</Banner1>
        ) : null}

        {items.length > 0 ? <p className="text-sm text-tinta-500">Bisa pilih lebih dari satu jenis.{tampilPoin && keaktifanPoints > 0 ? ` Setiap setoran juga mendapat bonus ${keaktifanPoints.toLocaleString('id-ID')} pts.` : ''}</p> : null}
        {items.length > 0 ? (
          <div className="grid grid-cols-2 gap-2">
            {items.map((item) => {
              const bisa = bisaDipilih(item);
              const terisi = qtyByItem[item.id];
              return (
                <KartuJenis1
                  key={item.id}
                  kode={item.sku}
                  nama={item.name}
                  harga={bisa ? `Rp ${formatRupiah(Number(item.currentPrice))}/${item.uom.toLowerCase()}` : 'Belum ada harga'}
                  poin={bisa && tampilPoin && item.uom === 'KG' ? `${pointsPerKg.toLocaleString('id-ID')} pts/kg` : null}
                  terpilih={item.id === aktifId}
                  nonaktif={!bisa}
                  terisi={terisi ? `${formatQty(terisi, item.uom)} ${item.uom.toLowerCase()}` : null}
                  onPilih={() => pilihItem(item.id)}
                />
              );
            })}
          </div>
        ) : null}
        {itemNonaktif.length > 0 ? (
          <p className="text-sm text-tinta-500">
            {itemNonaktif.map((i) => i.name).join(', ')} belum bisa dipilih: harganya belum diatur di Daftar Harga.
          </p>
        ) : null}

        {aktif && evAktif ? (
          <>
            {entriesAktif.length > 1 ? (
              <div className="flex flex-col gap-2 rounded-r1-20 bg-kartu p-4">
                <p className="text-sm font-bold text-tinta-900">
                  {aktif.name} ({uomKecil})
                </p>
                <p className="text-sm text-tinta-500">Ketuk angka untuk mengubah atau menghapus.</p>
                <div className="flex flex-wrap gap-2">
                  {entriesAktif.map((raw, i) => (
                    <button
                      key={i}
                      type="button"
                      aria-pressed={i === idx}
                      aria-label={`Timbangan ${i + 1}: ${raw.trim() === '' ? 'kosong' : raw}`}
                      onClick={() => setIdxAktif(i)}
                      className={`inline-flex h-11 min-w-[64px] items-center justify-center rounded-full border-2 px-4 text-base font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 ${
                        evAktif.errors[i]
                          ? 'border-bahaya-600 bg-bahaya-50 text-bahaya-600'
                          : i === idx
                            ? 'border-daun-600 bg-daun-100 text-hutan-900'
                            : 'border-pasir-200 bg-kartu text-tinta-900'
                      }`}
                    >
                      {raw.trim() === '' ? '...' : (angka(raw)?.toLocaleString('id-ID', { minimumFractionDigits: aktif.uom === 'PCS' ? 0 : 2, maximumFractionDigits: 2 }) ?? raw)}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <InputBerat1
              key={`${aktif.id}-${idx}`}
              label={entriesAktif.length > 1 ? `Timbangan ${idx + 1} ${aktif.name} (${uomKecil})` : `Berat ${aktif.name} (${uomKecil})`}
              satuan={uomKecil}
              nilai={angka(entriesAktif[idx])}
              langkah={aktif.uom === 'PCS' ? 1 : 0.5}
              bantuan={bantuanBerat}
              galat={evAktif.errors[idx] ?? (entriesAktif.length === 1 ? evAktif.itemError : null)}
              onUbah={(n) => updateWeighing(aktif.id, idx, n === null ? '' : String(n))}
            />

            <div className="flex flex-wrap items-center gap-x-4">
              {entriesAktif.length < MAX_WEIGHINGS_PER_ITEM ? (
                <button
                  type="button"
                  onClick={() => addWeighing(aktif.id)}
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Tambah timbangan
                </button>
              ) : null}
              {entriesAktif.length > 1 ? (
                <button
                  type="button"
                  onClick={() => removeWeighing(aktif.id, idx)}
                  className="inline-flex min-h-11 items-center text-sm font-bold text-bahaya-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                >
                  Hapus timbangan {idx + 1}
                </button>
              ) : null}
              {aktif.sku && guideCodeSet.has(aktif.sku) ? (
                <button
                  type="button"
                  onClick={() => setGuideTarget({ code: aktif.sku, name: aktif.name })}
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  Cara memilah
                </button>
              ) : null}
            </div>

            {evAktif.values.length > 1 ? (
              <div className="flex flex-col gap-1 rounded-r1-20 bg-kartu p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-bold text-tinta-900">Total {aktif.name}</span>
                  <span className="text-2xl font-bold text-hutan-700">
                    {qtyAktif.toLocaleString('id-ID', { maximumFractionDigits: 2 })} {uomKecil}
                  </span>
                </div>
                <p className="text-sm text-tinta-500">{formatWeighingsBreakdown(evAktif.values, aktif.uom)}</p>
              </div>
            ) : null}

            {aktif.uom === 'KG' && qtyAktif > ambangLazim && lazimDikonfirmasi[aktif.id] !== qtyAktif ? (
              <PeringatanKertas1
                aksi={
                  <button
                    type="button"
                    onClick={() => setLazimDikonfirmasi((d) => ({ ...d, [aktif.id]: qtyAktif }))}
                    className="flex h-12 w-full items-center justify-center rounded-full border-2 border-hutan-700 bg-kartu text-[15px] font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
                  >
                    Ya, berat ini benar
                  </button>
                }
              >
                Berat {qtyAktif.toLocaleString('id-ID', { maximumFractionDigits: 2 })} kg tidak lazim untuk satu nasabah. Pastikan angkanya benar, lalu ketuk tombol di bawah ini.
              </PeringatanKertas1>
            ) : null}

            {qtyAktif > 0 && !evAktif.itemError ? (
              <NilaiOtomatis1
                rumus={`Nilai dihitung otomatis: ${qtyAktif.toLocaleString('id-ID', { maximumFractionDigits: 2 })} ${uomKecil} × Rp ${formatRupiah(hargaAktif)}/${uomKecil}${tampilPoin && aktif.uom === 'KG' ? ` · ${pointsPerKg.toLocaleString('id-ID')} pts/kg` : ''}`}
                rupiah={tampilRupiah ? `Rp ${formatRupiah(qtyAktif * hargaAktif)}` : null}
                poin={tampilPoin && aktif.uom === 'KG' ? `${pointsForWeight(qtyAktif, pointsPerKg).toLocaleString('id-ID')} pts` : null}
                catatan={tampilPoin && aktif.uom === 'KG' && keaktifanPoints > 0 ? `Total di bawah sudah termasuk bonus keaktifan ${keaktifanPoints.toLocaleString('id-ID')} pts per setoran.` : null}
              />
            ) : null}
          </>
        ) : null}

        <h2 className="text-base font-semibold text-tinta-900">
          <label htmlFor="tanggal-timbang">Tanggal timbang</label>
        </h2>
        <BidangTanggal1
          id="tanggal-timbang"
          nilai={weighedDate}
          min={minWeighedDate}
          maks={today}
          onUbah={setWeighedDate}
          penanda={weighedDateTooOld ? 'Terlalu lama' : weighedDate === today ? 'Hari ini' : null}
          galat={weighedDateInvalid}
        />
        {weighedDateInvalid ? (
          <>
            <Banner1 varian="galat">
              {weighedDateTooOld
                ? pengurus
                  ? 'Tanggal timbang melewati batas yang diatur untuk komunitas Anda. Pilih tanggal yang lebih baru.'
                  : `Tanggal timbang tidak boleh lebih dari ${batasMundur ? `${batasMundur} hari` : '1 tahun'} ke belakang. Pilih tanggal yang lebih baru.`
                : 'Tanggal timbang tidak boleh kosong atau di masa depan.'}
            </Banner1>
            {/* Pengurus 1.0 frame 96622 (node 96698): keterangan batas tetap tampil di bawah banner. */}
            {pengurus && weighedDateTooOld ? <p className="text-sm text-tinta-500">Batas diatur di Pengaturan. Harga yang berlaku mengikuti tanggal timbang.</p> : null}
          </>
        ) : (
          <p className="text-sm text-tinta-500">
            Isi tanggal lain bila sampah ditimbang di hari sebelumnya. {petunjukBatasMundur(batasMundur) ?? 'Paling lama 1 tahun ke belakang.'}
            {isBackdated && tampilRupiah ? ' Harga yang berlaku mengikuti tanggal timbang.' : ''}
          </p>
        )}

        <BidangAlasan1
          id="catatan-setoran"
          label="Catatan (opsional)"
          nilai={notes}
          onUbah={setNotes}
          placeholder="Catatan tambahan"
          maksimum={500}
          galat={false}
          pesanGalat=""
        />

        {hasOverLimit ? (
          <Banner1 varian="galat">
            Jumlah per item dan berat total maksimal {MAX_QTY.toLocaleString('id-ID')}. Periksa kembali angka timbangan.
          </Banner1>
        ) : galatBeratTotal ? (
          <Banner1 varian="galat">{galatBeratTotal}. Periksa kembali angka timbangan.</Banner1>
        ) : null}
      </div>

      <AksiBawah1>
        <div className="flex w-full flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-bold text-tinta-900">Total {weightLabel}</span>
            <span className="text-right font-bold text-hutan-700">
              {[tampilRupiah ? `Rp ${formatRupiah(totalValue)}` : null, tampilPoin && totalWeight > 0 ? `${formatRupiah(totalPoin)} pts` : null].filter(Boolean).join(' · ')}
            </span>
          </div>
          <Tombol1 disabled={!bisaLanjut} aria-describedby={!bisaLanjut ? 'alasan-lanjut' : undefined} onClick={() => setTahap('konfirmasi')}>
            Lanjut ke konfirmasi
          </Tombol1>
          {!bisaLanjut ? (
            <p id="alasan-lanjut" className="sr-only">
              {!hasDeposit ? 'Isi berat minimal satu jenis sampah.' : lazimBelum.length > 0 ? 'Konfirmasi berat yang tidak lazim dulu.' : 'Perbaiki isian yang bertanda galat.'}
            </p>
          ) : null}
        </div>
      </AksiBawah1>

      <DialogKonfirmasi1
        buka={konfirmasiGanti !== null}
        onTutup={() => setKonfirmasiGanti(null)}
        judul="Ganti anggota?"
        isi="Berat yang sudah diisi untuk transaksi ini akan hilang."
        labelYa="Ya, ganti"
        onYa={() => {
          setKonfirmasiGanti(null);
          keDaftarAnggota();
        }}
      />
      <SortingGuideDialog code={guideTarget?.code ?? null} itemName={guideTarget?.name} onClose={() => setGuideTarget(null)} />
    </>
  );
}
