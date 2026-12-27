'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import {
  AksiBawah1,
  AppBarDetail1,
  Banner1,
  BarisRincian1,
  BidangAlasan1,
  Chip1,
  DialogKonfirmasi1,
  InputBerat1,
  KartuHasil1,
  KartuPerubahan1,
  KartuSetoranKoreksi1,
  KartuTeks1,
  KeadaanGagal1,
  Lencana1,
  MemuatBaris1,
  Tombol1,
  type BarisPerubahan
} from '@/components/pwa-1';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { usePointRules } from '@/hooks/use-point-rules';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { useSetelanPengurus } from '@/hooks/use-setelan-pengurus';
import { bulatkanKg, galatBeratSetoran } from '@/lib/weighings';
import { depositPointsEstimate } from '@/lib/points';
import { depositDate } from '@/lib/contribution';
import { formatDate, formatQty, formatRupiah } from '@/lib/format';
import { ApiError } from '@/lib/api-client';
import { invalidateDomains } from '@/lib/query-keys';
import { KOMUNITAS_ROLE_LABEL, wasteTypeLabel } from '@/lib/labels';
import {
  catalogCategoriesFor,
  COLLECTION_WASTE_TYPES,
  fetchCatalogItemsForCategories,
  WASTE_TYPES,
  wasteTypeForCatalogCategory
} from '@/lib/waste-types';
import type { CorrectionRequestView, PaginatedData, WasteCatalogItemSummary, WasteFacility, WasteTransactionSummary } from '@green-community/types';
import { HapusSetoran } from './hapus-setoran';
import { barisDampakKoreksi, galatLewatBatas, galatPerluPersetujuan, keteranganModeSetoran, kg2, pesanTerkunci, rp, tanggalHari, type PratinjauKoreksi } from './pratinjau';
import { useStatusSesiStabil } from '@/hooks/use-sesi-siap';

/*
 * Koreksi setoran PWA 1.0.
 * - Setoran menunggu (SUBMITTED): Petugas 1.0 section 33223 (satu layar: berat, kartu "Yang akan berubah", alasan wajib, konfirmasi, berhasil).
 * - Setoran terverifikasi (VERIFIED, hanya Pengurus): Pengurus 1.0 section 82303 (form, Lihat dampak, konfirmasi, berhasil).
 * - ?aksi=hapus: hapus setoran terverifikasi (hapus-setoran.tsx).
 * Endpoint: PATCH /waste-transactions/:id/correct, POST /waste-transactions/:id/correct/preview.
 * Koreksi bertingkat: PETUGAS atas setoran VERIFIED tidak boleh koreksi langsung (BE 403) dan pratinjau juga 403, jadi form yang sama
 * mengirim POST /waste-transactions/:id/correction-requests {payload (= body PATCH correct), reason} untuk disetujui Pengurus;
 * pratinjau dilewati dan diganti ringkasan perubahan berat. Daftar pengajuan: /app/pendataan/koreksi/pengajuan.
 * Alasan koreksi dikirim di metadata.correctionReason (BE menggabungkannya ke metadata setoran; belum ada kolom khusus).
 * Galat BE baru untuk PENGURUS (frame 86554 dan 86509; BE belum mengirimnya, jadi dikenali dari status dan pesan BE): 400 lewat batas koreksi
 * Pengurus -> keadaan "Lewat batas waktu koreksi" dengan pesan BE; 403 "perlu persetujuan Pengurus lain" -> banner + tombol "Ajukan koreksi"
 * (POST /waste-transactions/:id/correction-requests, alur Petugas); 403 hapus tidak diizinkan -> banner pesan BE (hapus-setoran.tsx).
 * Setelan komunitas opsional (use-setelan-pengurus.ts): pengurusCorrectionLimitDays (365), pengurusCorrectionNeedsApproval (false), pengurusCanDeleteDeposits (true).
 * Batas waktu koreksi Petugas (correctionLimitDays dari GET komunitas/:id, default BE 7 hari, diatur Pengurus): petunjuk di form, dan untuk
 * setoran SUBMITTED yang tanggal timbangnya lewat batas tampil "Lewat batas waktu" (node 34303) dengan tombol nonaktif. Untuk VERIFIED BE yang memutuskan.
 */

interface EditableTransaction extends WasteTransactionSummary {
  anggotaUserId?: string | null;
  notes: string | null;
  lines: {
    id: string;
    catalogItemId: string | null;
    material: string;
    wasteType: WasteFacility;
    qty: number | string;
    uom: string;
    unitPrice: number | string;
    direction: string;
  }[];
}

// Baris lama tanpa catalogItemId (setoran sebelum harga per item) diberi kunci sintetis agar tetap tampil dan bisa diubah;
// awalan dibuang lagi di combinedLines sehingga tidak pernah dikirim ke API.
const LEGACY_LINE_PREFIX = 'legacy-';
const ALASAN_MAKS = 300;

function useDitunda<T>(nilai: T, ms: number): T {
  const [v, setV] = useState(nilai);
  useEffect(() => {
    const t = setTimeout(() => setV(nilai), ms);
    return () => clearTimeout(t);
  }, [nilai, ms]);
  return v;
}

export default function KoreksiSetoranPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const searchParams = useSearchParams();
  const hapus = searchParams.get('aksi') === 'hapus';
  const { data: session } = useSession();
  const sessionStatus = useStatusSesiStabil();
  const api = useApi();
  const router = useRouter();
  const { membership } = useActiveMembership();

  // Setelah hapus sukses, detail setoran tidak diambil lagi (404): layar sukses dibangun dari data yang sudah ada (audit L2).
  const [terhapus, setTerhapus] = useState(false);
  const detailQuery = useQuery({
    queryKey: ['waste-transaction-detail', id],
    queryFn: () => api<EditableTransaction>(`/waste-transactions/${id}`),
    enabled: !!id && sessionStatus === 'authenticated' && !terhapus
  });
  const tx = detailQuery.data;
  const { data: komunitas } = useKomunitasDetail(membership?.komunitasId);
  const batasKoreksi = komunitas?.correctionLimitDays;
  const setelan = useSetelanPengurus(membership?.komunitasId);
  const kembali = () => router.push('/app/verifikasi');

  const isStaff = membership?.role === 'PENGURUS' || membership?.role === 'PETUGAS';
  const isOwnDeposit = !!session?.user?.id && tx?.anggotaUserId === session.user.id;
  const ownsKomunitas = !!tx && !!membership && tx.komunitasId === membership.komunitasId;
  const judul = hapus ? 'Hapus setoran' : 'Koreksi setoran';

  const pesan = (teks: string) => (
    <>
      <AppBarDetail1 judul={judul} onKembali={kembali} />
      <div className="flex flex-col gap-3 px-4 pt-2">
        <Banner1 varian="info">{teks}</Banner1>
      </div>
    </>
  );

  if (sessionStatus === 'loading' || detailQuery.isLoading) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={kembali} />
        <div className="px-4">
          <MemuatBaris1 label="Memuat setoran" jumlah={3} tinggi={110} />
        </div>
      </>
    );
  }
  if (detailQuery.isError || !tx) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={kembali} />
        <div className="px-4">
          <KeadaanGagal1
            judul="Rincian setoran belum bisa dimuat"
            keterangan={
              detailQuery.error instanceof ApiError && detailQuery.error.status === 404
                ? 'Setoran tidak ditemukan atau Anda tidak punya akses.'
                : 'Data setoran tidak hilang. Ini masalah koneksi, coba lagi sebentar lagi.'
            }
            onCobaLagi={() => void detailQuery.refetch()}
          />
        </div>
      </>
    );
  }
  if (!isStaff || !ownsKomunitas) return pesan('Hanya Pengurus atau Petugas tempat setoran ini dicatat yang dapat mengeditnya.');
  if (isOwnDeposit) return pesan('Staf tidak dapat mengoreksi setoran atas nama dirinya sendiri.');
  if (tx.status !== 'SUBMITTED' && tx.status !== 'VERIFIED') return pesan('Setoran yang sudah ditolak tidak bisa diedit lagi.');

  // Terkunci dari daftar Verifikasi (`?terkunci=1`, setoran masuk Setoran Bank CONFIRMED): langsung ke layar Terkunci (86817), tanpa pratinjau/BE.
  if (searchParams.get('terkunci') === '1' && membership?.role === 'PENGURUS') {
    return <TerkunciKoreksi tx={tx} pengurus onKembali={kembali} />;
  }

  if (hapus) {
    if (membership?.role !== 'PENGURUS') return pesan('Setoran hanya bisa dihapus oleh Pengurus komunitas.');
    if (!setelan.pengurusCanDeleteDeposits) return pesan('Hapus setoran terverifikasi tidak diizinkan di komunitas ini.');
    return <HapusSetoran tx={tx} peranLabel={KOMUNITAS_ROLE_LABEL.PENGURUS} onTerhapus={() => setTerhapus(true)} />;
  }

  // Lewat batas waktu (node 34303): hanya Petugas, setoran SUBMITTED, dihitung dari tanggal timbang. VERIFIED diputuskan BE.
  if (membership?.role === 'PETUGAS' && tx.status === 'SUBMITTED' && batasKoreksi && hariSejak(depositDate(tx)) > batasKoreksi) {
    return <LewatBatasKoreksi tx={tx} batas={batasKoreksi} onKembali={kembali} />;
  }

  // Lewat batas waktu koreksi Pengurus (node 86554): setoran terverifikasi lebih lama dari pengurusCorrectionLimitDays. BE tetap yang memutuskan (400).
  if (membership?.role === 'PENGURUS' && tx.status === 'VERIFIED' && hariSejak(depositDate(tx)) > setelan.pengurusCorrectionLimitDays) {
    return <LewatBatasPengurus tx={tx} onKembali={kembali} />;
  }

  // Terkunci (node 86817): uang sudah dibayar. Terkunci karena penyelesaian bank sampah terdeteksi dari galat pratinjau (lihat FormKoreksi).
  if (tx.cashPaidAt)
    return (
      <TerkunciKoreksi
        tx={tx}
        pesanBe={membership?.role === 'PENGURUS' ? undefined : 'Uang setoran ini sudah dibayarkan. Batalkan penanda "sudah dibayar" dulu sebelum mengoreksi.'}
        pengurus={membership?.role === 'PENGURUS'}
        onKembali={kembali}
      />
    );

  return <FormKoreksi tx={tx} peran={membership?.role as 'PENGURUS' | 'PETUGAS'} batasKoreksi={batasKoreksi} setelan={setelan} />;
}

/** "17 Nov" (baris Setoran pada layar Berhasil, node 84897). */
const tanggalPendek = (d: Date) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(d);

function ringkasTx(tx: EditableTransaction, pengurus = false) {
  const nama = tx.anggotaName ?? 'Tanpa nama anggota';
  const kode = tx.lineCodes?.length === 1 ? tx.lineCodes[0] : undefined;
  return {
    nama,
    namaKode: tx.memberCode ? `${nama} · ${tx.memberCode}` : nama,
    jenis: wasteTypeLabel(tx),
    // Pengurus 1.0 (83233): chip kode jenis, nama bahan, dan tanggal dengan hari ("Selasa, 17 Nov 2026").
    kode: pengurus ? kode : undefined,
    jenisKartu: pengurus && tx.lines.length === 1 ? tx.lines[0].material : wasteTypeLabel(tx),
    ringkas: `${kg2(tx.totalWeightKg)} kg · ${pengurus ? tanggalHari(depositDate(tx)) : formatDate(depositDate(tx))}`
  };
}

/** Chip kode jenis (Lencana / Kode Jenis 110661). */
const ChipKode = ({ kode }: { kode: string }) => (
  <span className="shrink-0 rounded-lg bg-krem-200 px-2.5 py-1 text-sm font-bold leading-[17px] text-tinta-900">{kode}</span>
);

/** Selisih hari kalender (zona perangkat) dari tanggal timbang sampai hari ini. */
function hariSejak(tanggal: Date): number {
  const a = new Date(tanggal.getFullYear(), tanggal.getMonth(), tanggal.getDate()).getTime();
  const n = new Date();
  const b = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
  return Math.round((b - a) / 86_400_000);
}

function LewatBatasKoreksi({ tx, batas, onKembali }: { tx: EditableTransaction; batas: number; onKembali: () => void }) {
  const r = ringkasTx(tx);
  return (
    <>
      <AppBarDetail1 judul="Koreksi setoran" onKembali={onKembali} />
      <div className="flex flex-col gap-3 px-4 pt-4">
        <KartuSetoranKoreksi1 keterangan="Setoran yang dikoreksi" nama={r.namaKode} jenis={r.jenis} ringkas={r.ringkas} />
        <Banner1 varian="peringatan">Setoran ini sudah lewat {batas} hari. Minta Pengurus untuk mengoreksi.</Banner1>
        <Banner1 varian="info">Batas koreksi {batas} hari (diatur Pengurus).</Banner1>
      </div>
      <AksiBawah1>
        <Tombol1 onClick={onKembali}>Kembali ke daftar setoran</Tombol1>
      </AksiBawah1>
    </>
  );
}

/** Lewat batas waktu koreksi Pengurus (node 86554). `pesanBe` = pesan 400 dari BE bila ada; tanpa itu teks desain. */
function LewatBatasPengurus({ tx, pesanBe, onKembali }: { tx: EditableTransaction; pesanBe?: string; onKembali: () => void }) {
  const r = ringkasTx(tx, true);
  return (
    <>
      <AppBarDetail1 judul="Koreksi setoran" onKembali={onKembali} />
      <div className="flex flex-col gap-3 px-4 pt-4">
        <KartuSetoranKoreksi1 keterangan="" nama={r.namaKode} jenis={r.jenisKartu} kode={r.kode} ringkas={r.ringkas} />
        <Banner1 varian="galat">{pesanBe ?? 'Setoran ini sudah melewati batas waktu koreksi komunitas, jadi tidak bisa dikoreksi di sini.'}</Banner1>
        <KartuTeks1 judul="Yang bisa dilakukan">
          <ol className="list-decimal pl-5">
            <li>Bila koreksi tetap perlu, hubungi admin.</li>
            <li>Batas waktu koreksi diatur per komunitas.</li>
          </ol>
        </KartuTeks1>
      </div>
      <AksiBawah1>
        <Tombol1 onClick={onKembali}>Kembali ke rincian</Tombol1>
      </AksiBawah1>
    </>
  );
}

function TerkunciKoreksi({ tx, pesanBe, onKembali, pengurus = false }: { tx: EditableTransaction; pesanBe?: string; onKembali: () => void; pengurus?: boolean }) {
  const r = ringkasTx(tx, pengurus);
  return (
    <>
      <AppBarDetail1 judul="Koreksi setoran" onKembali={onKembali} />
      <div className="flex flex-col gap-3 px-4 pt-4">
        <KartuSetoranKoreksi1 keterangan="" nama={r.namaKode} jenis={pengurus ? r.jenisKartu : r.jenis} kode={r.kode} ringkas={r.ringkas} />
        <Banner1 varian="galat">
          {pengurus ? (
            <>
              Setoran ini terkunci: sudah dibayar atau sudah masuk setoran ke bank sampah, jadi tidak bisa diubah.
              {pesanBe ? <span className="mt-1 block font-semibold">{pesanBe}</span> : null}
            </>
          ) : (
            pesanBe
          )}
        </Banner1>
        <KartuTeks1 judul="Setoran terkunci bila">
          <ol className="list-decimal pl-5">
            <li>Uang setoran sudah ditandai dibayar. Batalkan penanda dibayar dulu.</li>
            <li>{pengurus ? 'Setoran sudah masuk setoran ke bank sampah. Batalkan setoran itu dulu.' : 'Setoran sudah masuk penyelesaian bank sampah. Batalkan penyelesaiannya dulu.'}</li>
          </ol>
        </KartuTeks1>
      </div>
      <AksiBawah1>
        <Tombol1 onClick={onKembali}>Kembali ke rincian</Tombol1>
      </AksiBawah1>
    </>
  );
}

type Layar = 'form' | 'dampak' | 'berhasil' | 'diajukan';

function FormKoreksi({ tx, peran, batasKoreksi, setelan }: { tx: EditableTransaction; peran: 'PENGURUS' | 'PETUGAS'; batasKoreksi?: number; setelan: ReturnType<typeof useSetelanPengurus> }) {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { pointsPerKg, keaktifanPoints } = usePointRules();
  const id = tx.id;
  const komunitasId = tx.komunitasId;
  const isVerified = tx.status === 'VERIFIED';
  // Petugas atas setoran terverifikasi: mengajukan koreksi ke Pengurus (tanpa pratinjau dampak; BE 403 untuk Petugas).
  // Pengurus: bila setelan komunitas mewajibkan persetujuan Pengurus lain, alurnya sama dengan Petugas (pratinjau dilewati, diajukan).
  const ajukan = isVerified && (peran === 'PETUGAS' || (peran === 'PENGURUS' && setelan.pengurusCorrectionNeedsApproval));
  const pengurusPeran = peran === 'PENGURUS';
  const r = ringkasTx(tx, pengurusPeran);

  const [layar, setLayar] = useState<Layar>('form');
  const [selectedSlug, setSelectedSlug] = useState(
    () => WASTE_TYPES.find((w) => w.wasteType === tx.wasteType)?.slug ?? COLLECTION_WASTE_TYPES[0]?.slug
  );
  const [qtyByItem, setQtyByItem] = useState<Record<string, number | null>>({});
  const [notes, setNotes] = useState(tx.notes ?? '');
  // Keputusan tim No. 27: tanggal timbang (YYYY-MM-DD, WIB) boleh dikoreksi saat status SUBMITTED.
  const srcDate = new Date(tx.weighedAt ?? tx.createdAt);
  const awalTanggal = srcDate.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  const [weighedDate, setWeighedDate] = useState(awalTanggal);
  const [correctionReason, setCorrectionReason] = useState('');
  const [alasanDisentuh, setAlasanDisentuh] = useState(false);
  const [itemsById, setItemsById] = useState<Record<string, WasteCatalogItemSummary>>({});
  const [urutan, setUrutan] = useState<string[]>([]);
  const [tambahBuka, setTambahBuka] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [galatSimpan, setGalatSimpan] = useState<string | null>(null);
  // Status HTTP galat simpan terakhir: 403 "perlu persetujuan" dan 400 "lewat batas" dikenali dari status + pesan BE.
  const [statusGalatSimpan, setStatusGalatSimpan] = useState<number | undefined>(undefined);
  const [hasil, setHasil] = useState<{ pratinjau: PratinjauKoreksi | null; alasan: string } | null>(null);
  const savingRef = useRef(false);

  // Isi awal dari baris setoran, sekali.
  useEffect(() => {
    const nextItems: Record<string, WasteCatalogItemSummary> = {};
    const nextQty: Record<string, number | null> = {};
    const keys: string[] = [];
    for (const line of tx.lines) {
      const key = line.catalogItemId ?? `${LEGACY_LINE_PREFIX}${line.id}`;
      const lineWt = WASTE_TYPES.find((w) => w.wasteType === line.wasteType);
      nextItems[key] = {
        id: key,
        komunitasId: null,
        sku: '',
        name: line.material,
        category: (lineWt?.catalogCategory ?? 'LAIN') as WasteCatalogItemSummary['category'],
        uom: line.uom as WasteCatalogItemSummary['uom'],
        exampleHints: null,
        currentPrice: Number(line.unitPrice),
        status: 'ACTIVE' as WasteCatalogItemSummary['status'],
        priceTiers: null,
        updatedAt: new Date().toISOString()
      };
      nextQty[key] = Number(line.qty);
      keys.push(key);
    }
    setItemsById(nextItems);
    setQtyByItem(nextQty);
    setUrutan(keys);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tx.id]);

  const originalLineByKey = useMemo(() => new Map(tx.lines.map((l) => [l.catalogItemId ?? `${LEGACY_LINE_PREFIX}${l.id}`, l])), [tx.lines]);

  // Jenis yang ditawarkan: fasilitas aktif komunitas ditambah jenis yang sudah ada di setoran (koreksi tidak menjatuhkan baris jenis yang sudah dimatikan).
  const komunitasDetailQuery = useKomunitasDetail(komunitasId);
  const facilities = komunitasDetailQuery.data?.facilities;
  const facilitiesLoaded = komunitasDetailQuery.data !== undefined;
  const activeFacilities = useMemo(() => new Set(facilities ?? []), [facilities]);
  const editingTypes = useMemo(() => new Set(tx.lines.map((l) => l.wasteType)), [tx.lines]);
  const availableTypes = useMemo(
    () => COLLECTION_WASTE_TYPES.filter((wt) => !facilitiesLoaded || activeFacilities.has(wt.wasteType) || editingTypes.has(wt.wasteType)),
    [facilitiesLoaded, activeFacilities, editingTypes]
  );
  const config = COLLECTION_WASTE_TYPES.find((wt) => wt.slug === selectedSlug);
  // UP02: satu jenis bisa memuat beberapa kategori katalog.
  const catalogCategories = catalogCategoriesFor(config, facilities);
  const katalog = useQuery({
    queryKey: ['waste-catalog', komunitasId, catalogCategories.join(',')],
    queryFn: () =>
      fetchCatalogItemsForCategories(
        (category) => api<PaginatedData<WasteCatalogItemSummary>>('/waste-catalog', { query: { komunitasId, category, pageSize: 50 } }),
        catalogCategories
      ),
    enabled: tambahBuka && catalogCategories.length > 0 && !!komunitasId
  });
  const itemKatalog = useMemo(() => katalog.data?.items ?? [], [katalog.data]);
  useEffect(() => {
    if (itemKatalog.length === 0) return;
    setItemsById((prev) => ({ ...prev, ...Object.fromEntries(itemKatalog.map((item) => [item.id, item])) }));
  }, [itemKatalog]);

  const rows = useMemo(
    () =>
      urutan
        .map((itemId) => ({ item: itemsById[itemId], qty: qtyByItem[itemId] ?? 0 }))
        .filter((x): x is { item: WasteCatalogItemSummary; qty: number } => !!x.item && x.qty > 0),
    [urutan, itemsById, qtyByItem]
  );
  // UP01/UG13: hanya item bersatuan KG yang dihitung sebagai berat (dan dasar poin).
  const totalWeight = rows.reduce((sum, x) => sum + (x.item.uom === 'KG' ? x.qty : 0), 0);
  const hasDeposit = rows.length > 0;
  // BE menolak total berat 0 (termasuk hanya PCS) dan > 5.000 kg per setoran (bukan 100.000); tahan di klien dengan teks yang sama.
  const galatBeratTotal = hasDeposit ? galatBeratSetoran(totalWeight) : null;
  // Tanpa perubahan: baris dan berat sama dengan setoran asli (juga tanggal timbang dan catatan sama). BE menolak 400, jadi tombol kirim dinonaktifkan dengan keterangan.
  const catatanSama = (notes || '') === (tx.notes ?? '');
  const tanpaPerubahanLokal = (() => {
    if (!hasDeposit) return false;
    if (rows.length !== tx.lines.length) return false;
    const lama = new Map(tx.lines.map((l) => [l.catalogItemId ?? `${LEGACY_LINE_PREFIX}${l.id}`, Number(l.qty)]));
    const sama = rows.every((x) => {
      const q = lama.get(x.item.id);
      return q !== undefined && Math.abs(q - x.qty) < 0.0005;
    });
    return sama && weighedDate === awalTanggal && catatanSama;
  })();

  const combinedLines = useMemo(
    () =>
      rows
        .map((x) => {
          const original = originalLineByKey.get(x.item.id);
          const wasteType = original?.wasteType ?? wasteTypeForCatalogCategory(x.item.category, facilities, WASTE_TYPES);
          if (!wasteType) return null;
          return {
            ...(original?.direction ? { direction: original.direction } : {}),
            catalogItemId: x.item.id.startsWith(LEGACY_LINE_PREFIX) ? undefined : x.item.id,
            material: x.item.name,
            wasteType,
            qty: x.qty,
            uom: x.item.uom,
            unitPrice: Number(x.item.currentPrice) || 0
          };
        })
        .filter((l): l is NonNullable<typeof l> => !!l),
    [rows, originalLineByKey, facilities]
  );

  const weighedAtBaru = !isVerified && weighedDate && weighedDate !== awalTanggal ? { weighedAt: `${weighedDate}T12:00:00+07:00` } : {};
  // Body pratinjau = body simpan tanpa teks (alasan/catatan tidak memengaruhi dampak, jadi mengetik tidak memicu permintaan baru).
  const bodyPratinjau = useMemo(
    () => ({ totalWeightKg: bulatkanKg(totalWeight), lines: combinedLines, ...weighedAtBaru }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [totalWeight, combinedLines, weighedAtBaru.weighedAt]
  );
  const bodyDitunda = useDitunda(bodyPratinjau, 400);
  const sinkron = bodyDitunda === bodyPratinjau;
  const perlukanPratinjau = hasDeposit && !galatBeratTotal && combinedLines.length === rows.length && !ajukan && (!isVerified || layar === 'dampak');
  const pratinjau = useQuery({
    queryKey: ['koreksi-pratinjau', id, JSON.stringify(bodyDitunda)],
    queryFn: () => api<PratinjauKoreksi>(`/waste-transactions/${id}/correct/preview`, { method: 'POST', body: bodyDitunda }),
    // Sebelum baris termuat, isian yang ditunda masih kosong; BE menolak lines kosong (400).
    enabled: perlukanPratinjau && bodyDitunda.lines.length > 0,
    retry: false,
    staleTime: 0
  });
  const p = pratinjau.data && sinkron ? pratinjau.data : null;
  // BE (`previewCorrection.tanpaPerubahan`) adalah sumber kebenaran: baris, jenis, berat, dan tanggal timbang sama dengan setoran. Pratinjau
  // tidak membawa catatan, jadi perubahan catatan saja tetap dihitung sebagai perubahan di sini. Sebelum pratinjau ada, pakai hitungan lokal.
  const tanpaPerubahan = hasDeposit && (p ? p.tanpaPerubahan && catatanSama : tanpaPerubahanLokal);
  const galatPratinjau = pratinjau.isError
    ? pratinjau.error instanceof ApiError
      ? pratinjau.error.message
      : 'Dampak koreksi belum bisa dihitung. Coba lagi.'
    : null;
  const statusGalatPratinjau = pratinjau.error instanceof ApiError ? pratinjau.error.status : undefined;
  // 403 "perlu persetujuan Pengurus lain": koreksi diajukan lewat correction-requests, bukan disimpan langsung.
  const perluPersetujuan =
    pengurusPeran && isVerified && !ajukan && (galatPerluPersetujuan(statusGalatPratinjau, galatPratinjau ?? undefined) || galatPerluPersetujuan(statusGalatSimpan, galatSimpan ?? undefined));
  const ajukanKirim = ajukan || perluPersetujuan;
  // 400 lewat batas waktu koreksi Pengurus: pesan BE ditampilkan pada keadaan "Lewat batas waktu koreksi".
  const pesanLewatBatas = pengurusPeran
    ? galatLewatBatas(statusGalatPratinjau, galatPratinjau ?? undefined)
      ? galatPratinjau
      : galatLewatBatas(statusGalatSimpan, galatSimpan ?? undefined)
        ? galatSimpan
        : null
    : null;
  const ditolak = p?.wouldBeRejected ?? null;
  // Mode imbalan SETORAN saat dicatat (`tx.rewardDisplay`) dipakai konsisten di pratinjau, dialog konfirmasi, dan layar hasil, karena BE
  // menghitung dampak dengan mode itu. Bila beda dari mode komunitas kini, ada keterangan kecil.
  const modeKomunitasKini = komunitasDetailQuery.data?.rewardDisplay;
  const mode = tx.rewardDisplay ?? p?.rewardDisplay ?? modeKomunitasKini;
  const ketModeSetoran = keteranganModeSetoran(mode, modeKomunitasKini);

  const bodySimpan = {
    notes: notes || undefined,
    totalWeightKg: bulatkanKg(totalWeight),
    lines: combinedLines,
    ...weighedAtBaru,
    metadata: { correctionReason: correctionReason.trim() }
  };

  const simpan = useMutation({
    mutationFn: () => api<WasteTransactionSummary>(`/waste-transactions/${id}/correct`, { method: 'PATCH', body: bodySimpan }),
    onSuccess: () => {
      void invalidateDomains(queryClient, 'setoran');
      setHasil({ pratinjau: p, alasan: correctionReason.trim() });
      setKonfirmasi(false);
      setLayar('berhasil');
    },
    onError: (err) => {
      setKonfirmasi(false);
      setGalatSimpan(err instanceof ApiError ? err.message : 'Gagal menyimpan koreksi');
      setStatusGalatSimpan(err instanceof ApiError ? err.status : undefined);
      void pratinjau.refetch();
    },
    onSettled: () => {
      savingRef.current = false;
    }
  });

  const ajukanMut = useMutation({
    mutationFn: () =>
      api<CorrectionRequestView>(`/waste-transactions/${id}/correction-requests`, {
        method: 'POST',
        body: { payload: bodySimpan, reason: correctionReason.trim() }
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['correction-requests'] });
      setHasil({ pratinjau: null, alasan: correctionReason.trim() });
      setKonfirmasi(false);
      setLayar('diajukan');
    },
    onError: (err) => {
      setKonfirmasi(false);
      setGalatSimpan(err instanceof ApiError ? err.message : 'Gagal mengajukan koreksi');
      setStatusGalatSimpan(undefined);
    },
    onSettled: () => {
      savingRef.current = false;
    }
  });

  const alasanKosong = correctionReason.trim().length === 0;
  const galatAlasan = alasanDisentuh && alasanKosong;
  const kembaliDaftar = () => router.push('/app/verifikasi');

  function kirim() {
    if (savingRef.current || simpan.isPending || ajukanMut.isPending) return;
    savingRef.current = true;
    setGalatSimpan(null);
    setStatusGalatSimpan(undefined);
    if (ajukanKirim) ajukanMut.mutate();
    else simpan.mutate();
  }

  // Poin untuk setoran menunggu: BE hanya menghitung poin untuk setoran terverifikasi, jadi di sini taksiran dengan aturan poin komunitas.
  const taksiranPoin = (kg: number) => depositPointsEstimate(kg, pointsPerKg, keaktifanPoints);

  const barisInline = useMemo((): BarisPerubahan[] => {
    if (!p || isVerified) return [];
    const baris: BarisPerubahan[] = [];
    if (showsRupiah(mode)) baris.push({ label: 'Tabungan', sebelum: rp(p.before.totalValue), sesudah: rp(p.after.totalValue) });
    if (showsPoints(mode) && tx.anggotaName)
      baris.push({
        label: 'Poin',
        sebelum: `± ${taksiranPoin(p.before.totalWeightKg)} pts`,
        sesudah: `± ${taksiranPoin(p.after.totalWeightKg)} pts`
      });
    return baris;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, isVerified, mode, tx.anggotaName, pointsPerKg, keaktifanPoints]);
  const barisDampak = p && isVerified ? barisDampakKoreksi(p, mode, r.nama) : [];

  const stepper = (key: string) => {
    const item = itemsById[key];
    if (!item) return null;
    const kg = item.uom === 'KG';
    const lama = originalLineByKey.get(key);
    return (
      <InputBerat1
        key={key}
        label={`${kg ? 'Berat' : 'Jumlah'} baru ${item.name} (${item.uom.toLowerCase()})`}
        satuan={kg ? 'kg' : item.uom.toLowerCase()}
        nilai={qtyByItem[key] ?? null}
        langkah={kg ? 0.5 : 1}
        bantuan={
          lama
            ? `${kg ? 'Berat' : 'Jumlah'} lama ${formatQty(lama.qty, lama.uom)} ${kg ? 'kg' : lama.uom.toLowerCase()}. ${kg ? 'Boleh 2 angka di belakang koma. ' : ''}Isi 0 untuk menghapus baris ini.`
            : 'Item tambahan. Isi 0 untuk membatalkan.'
        }
        onUbah={(n) => setQtyByItem((prev) => ({ ...prev, [key]: n }))}
      />
    );
  };

  /* ---------- Koreksi diajukan (Petugas atas setoran terverifikasi) ---------- */
  if (layar === 'diajukan' && hasil) {
    return (
      <>
        <AppBarDetail1 judul="Koreksi diajukan" tanpaKembali />
        <div className="px-4 pt-2">
          <KartuHasil1
            varian="sebagian"
            judul="Koreksi diajukan"
            keterangan={
              pengurusPeran
                ? 'Koreksi Anda dikirim ke Pengurus lain. Setoran baru berubah setelah Pengurus lain menyetujui.'
                : 'Koreksi Anda dikirim ke Pengurus. Setoran baru berubah setelah Pengurus menyetujui.'
            }
            aksi={
              <div className="flex flex-col gap-2">
                <Tombol1 onClick={() => router.push('/app/pendataan/koreksi/pengajuan')}>Lihat pengajuan saya</Tombol1>
                <Tombol1 varian="garis" onClick={kembaliDaftar}>
                  Selesai
                </Tombol1>
              </div>
            }
          >
            <div className="flex flex-col gap-2">
              <BarisRincian1 label="Anggota">{r.nama}</BarisRincian1>
              <BarisRincian1 label="Setoran">{r.jenis}</BarisRincian1>
              <BarisRincian1 label="Berat">
                {kg2(tx.totalWeightKg)} kg &rarr; {kg2(totalWeight)} kg
              </BarisRincian1>
              <BarisRincian1 label="Alasan">{hasil.alasan}</BarisRincian1>
              <BarisRincian1 label="Status">
                <Lencana1 varian="menunggu">Menunggu Pengurus</Lencana1>
              </BarisRincian1>
            </div>
          </KartuHasil1>
        </div>
      </>
    );
  }

  /* ---------- Berhasil ---------- */
  if (layar === 'berhasil' && hasil) {
    const hp = hasil.pratinjau;
    const bar: BarisPerubahan[] = hp ? (isVerified ? barisDampakKoreksi(hp, mode, r.nama) : []) : [];
    const oleh = `Dikoreksi oleh ${session?.user?.name ?? 'Anda'} · ${KOMUNITAS_ROLE_LABEL[peran]} · ${formatDate(new Date())}`;
    if (!isVerified) {
      // Petugas 1.0 / Koreksi setoran / Berhasil (node 34385).
      return (
        <>
          <AppBarDetail1
            judul="Setoran sudah dikoreksi"
            ikon={
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-daun-100 text-hutan-900"
                aria-hidden="true"
              >
                <Check className="h-6 w-6" />
              </span>
            }
          />
          <div className="flex flex-col gap-3 px-4 pt-2" role="status">
            <div className="flex flex-col gap-1 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
              <p className="text-sm text-tinta-500">Setoran yang dikoreksi</p>
              <p className="text-base font-bold leading-5 text-tinta-900">{r.namaKode}</p>
              <p className="text-sm text-tinta-900">
                {r.jenis} {kg2(hp?.after.totalWeightKg ?? totalWeight)} kg · {formatDate(depositDate(tx))}
              </p>
              <span className="pt-1">
                <Lencana1 varian="menunggu">Dikoreksi</Lencana1>
              </span>
            </div>
            {hp ? (
              <KartuPerubahan1
                judul="Yang sudah berubah"
                baris={[
                  ...(showsRupiah(mode)
                    ? [{ label: 'Tabungan', sebelum: rp(hp.before.totalValue), sesudah: rp(hp.after.totalValue) }]
                    : []),
                  ...(showsPoints(mode) && tx.anggotaName
                    ? [
                        {
                          label: 'Poin',
                          sebelum: `± ${taksiranPoin(hp.before.totalWeightKg)} pts`,
                          sesudah: `± ${taksiranPoin(hp.after.totalWeightKg)} pts`
                        }
                      ]
                    : [])
                ]}
              />
            ) : null}
            <KartuTeks1 judul="Alasan koreksi">
              <p>{hasil.alasan}</p>
              <p className="mt-1 text-xs text-tinta-500">{oleh}</p>
            </KartuTeks1>
          </div>
          <AksiBawah1>
            <Tombol1 onClick={kembaliDaftar}>Selesai</Tombol1>
          </AksiBawah1>
        </>
      );
    }
    // Pengurus 1.0 / Koreksi / Berhasil (node 84897).
    return (
      <>
        <AppBarDetail1 judul="Koreksi setoran" tanpaKembali />
        <div className="px-4 pt-2">
          <KartuHasil1
            varian="sukses"
            judul="Setoran sudah dikoreksi"
            keterangan={`${oleh}. Alasan: ${hasil.alasan}`}
            aksi={<Tombol1 onClick={kembaliDaftar}>Selesai</Tombol1>}
          >
            <div className="flex flex-col gap-2">
              <BarisRincian1 label="Anggota">{r.nama}</BarisRincian1>
              {tx.memberCode ? <BarisRincian1 label="Kode">{tx.memberCode}</BarisRincian1> : null}
              <BarisRincian1 label="Setoran">
                <span className="inline-flex items-center gap-2">
                  {r.kode ? <ChipKode kode={r.kode} /> : null}
                  {`${r.jenisKartu} · ${tanggalPendek(depositDate(tx))}`}
                </span>
              </BarisRincian1>
              {hp ? (
                <BarisRincian1 label="Berat">
                  {kg2(hp.before.totalWeightKg)} kg &rarr; {kg2(hp.after.totalWeightKg)} kg
                </BarisRincian1>
              ) : null}
              {bar.filter((b) => !b.label.startsWith('Selisih')).map((b) => (
                <BarisRincian1 key={b.label} label={b.label}>
                  {b.sesudah !== undefined ? `${b.sebelum} → ${b.sesudah}` : b.nilai}
                </BarisRincian1>
              ))}
            </div>
          </KartuHasil1>
        </div>
      </>
    );
  }

  /* ---------- Terkunci karena penyelesaian bank sampah (galat pratinjau/simpan dari BE) ---------- */
  const pesanKunci = [galatPratinjau, galatSimpan].find((m) => pesanTerkunci(m ?? undefined));
  if (pesanKunci) return <TerkunciKoreksi tx={tx} pesanBe={pesanKunci} pengurus={pengurusPeran} onKembali={kembaliDaftar} />;
  // 400 lewat batas koreksi Pengurus dari BE (node 86554), dengan pesan BE.
  if (pesanLewatBatas) return <LewatBatasPengurus tx={tx} pesanBe={pesanLewatBatas} onKembali={kembaliDaftar} />;

  const tombolNonaktif = !hasDeposit || !!galatBeratTotal || tanpaPerubahan || simpan.isPending || ajukanMut.isPending;
  const alasanNonaktif = !hasDeposit ? 'Isi berat minimal satu baris.' : ditolak ? ditolak.message : galatPratinjau;

  /* ---------- Dampak koreksi (hanya setoran terverifikasi): node 84602, 85319 ---------- */
  if (layar === 'dampak') {
    return (
      <>
        <AppBarDetail1 judul="Dampak koreksi" onKembali={() => setLayar('form')} />
        <div className="flex flex-col gap-3 px-4 pb-4 pt-4">
          <KartuSetoranKoreksi1
            keterangan=""
            nama={r.namaKode}
            jenis={r.jenisKartu}
            kode={r.kode}
            ringkas={r.ringkas}
            perubahan={`Berat ${kg2(tx.totalWeightKg)} kg menjadi ${kg2(totalWeight)} kg`}
          />
          {ditolak ? <Banner1 varian="galat">{ditolak.message}</Banner1> : null}
          {/* 403 "perlu persetujuan Pengurus lain": pesan BE sebagai peringatan; tombol "Ajukan koreksi" di bawah. */}
          {galatPratinjau ? <Banner1 varian={perluPersetujuan ? 'peringatan' : 'galat'}>{galatPratinjau}</Banner1> : null}
          {galatSimpan && galatSimpan !== galatPratinjau ? <Banner1 varian={perluPersetujuan ? 'peringatan' : 'galat'}>{galatSimpan}</Banner1> : null}
          {!p && !galatPratinjau ? <MemuatBaris1 label="Menghitung dampak koreksi" jumlah={1} tinggi={160} /> : null}
          {p ? <KartuPerubahan1 judul={ditolak ? 'Yang akan berubah bila disimpan' : 'Yang akan berubah'} baris={barisDampak} /> : null}
          {p && ketModeSetoran ? <p className="px-1 text-xs text-tinta-500">{ketModeSetoran}</p> : null}
          {/* Mode satu imbalan (91991, 92034): hanya nilai atau hanya poin yang berubah. Mode keduanya: saldo tetap di atas Rp 0 (84602). */}
          {p && !ditolak && showsRupiah(mode) && !showsPoints(mode) ? (
            <Banner1 varian="info">Setoran ini dicatat dengan rupiah saja, jadi hanya nilai yang berubah.</Banner1>
          ) : null}
          {p && !ditolak && showsPoints(mode) && !showsRupiah(mode) ? (
            <Banner1 varian="info">Setoran ini dicatat dengan poin saja, jadi hanya poin yang berubah.</Banner1>
          ) : null}
          {p && !ditolak && p.savings.enabled && p.savings.balanceAfter !== null && showsRupiah(mode) && showsPoints(mode) ? (
            <Banner1 varian="info">{`Saldo ${r.nama} tetap di atas Rp 0, jadi koreksi ini boleh disimpan.`}</Banner1>
          ) : null}
          {ditolak ? (
            <KartuTeks1 judul="Cara memperbaiki">Ubah berat baru agar saldo anggota tidak minus, lalu lihat dampaknya lagi.</KartuTeks1>
          ) : null}
          {hasil === null && correctionReason.trim() ? (
            // Kartu alasan (84602): label biasa, isi tebal.
            <div className="flex flex-col gap-1 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
              <p className="text-sm text-tinta-500">Alasan koreksi</p>
              <p className="text-sm font-bold text-tinta-900">{correctionReason.trim()}</p>
            </div>
          ) : null}
        </div>
        {ditolak ? (
          // Ditolak saldo minus (85319): Batal dan Ubah berat (tidak ada tombol simpan).
          <AksiBawah1>
            <Tombol1 varian="garis" onClick={kembaliDaftar} className="flex-1 px-2">
              Batal
            </Tombol1>
            <Tombol1 onClick={() => setLayar('form')} className="flex-1 px-2">
              Ubah berat
            </Tombol1>
          </AksiBawah1>
        ) : (
          <AksiBawah1>
            <Tombol1 varian="garis" onClick={() => setLayar('form')} className="flex-1 px-2">
              Ubah lagi
            </Tombol1>
            {perluPersetujuan ? (
              <Tombol1 disabled={ajukanMut.isPending} onClick={() => setKonfirmasi(true)} className="flex-1 px-2">
                {ajukanMut.isPending ? 'Mengajukan...' : 'Ajukan koreksi'}
              </Tombol1>
            ) : (
              <Tombol1 disabled={!p || simpan.isPending} onClick={() => setKonfirmasi(true)} className="flex-1 px-2">
                Simpan koreksi
              </Tombol1>
            )}
          </AksiBawah1>
        )}
        {dialogKonfirmasi()}
      </>
    );
  }

  /* ---------- Form ---------- */
  function lanjut() {
    if (alasanKosong) {
      setAlasanDisentuh(true);
      return;
    }
    if (ajukan) {
      setKonfirmasi(true);
    } else if (isVerified) {
      setGalatSimpan(null);
      setLayar('dampak');
    } else {
      setKonfirmasi(true);
    }
  }

  function dialogKonfirmasi() {
    return (
      <DialogKonfirmasi1
        buka={konfirmasi}
        onTutup={() => setKonfirmasi(false)}
        judul={ajukanKirim ? 'Ajukan koreksi?' : pengurusPeran && isVerified ? 'Simpan koreksi ini?' : 'Simpan koreksi?'}
        isi={
          ajukanKirim
            ? `Berat ${r.nama} diajukan berubah dari ${kg2(tx.totalWeightKg)} kg ke ${kg2(totalWeight)} kg. Alasan: ${correctionReason.trim()}. Setoran baru berubah setelah ${pengurusPeran ? 'Pengurus lain' : 'Pengurus'} menyetujui.`
            : pengurusPeran && isVerified
              ? // 84825: "Berat ... Nilai Rp A jadi Rp B, poin A jadi B pts. Alasan: ..."
                [
                  `Berat ${r.nama} berubah dari ${kg2(tx.totalWeightKg)} kg ke ${kg2(totalWeight)} kg.`,
                  p
                    ? `${[
                        showsRupiah(mode) ? `Nilai ${rp(p.before.totalValue)} menjadi ${rp(p.after.totalValue)}` : null,
                        showsPoints(mode) && (p.before.points !== 0 || p.after.points !== 0) ? `poin ${formatRupiah(p.before.points)} pts menjadi ${formatRupiah(p.after.points)} pts` : null
                      ]
                        .filter(Boolean)
                        .join(', ')}.`.replace(/^\.$/, '').replace(/^poin/, 'Poin')
                    : null,
                  `Alasan: ${correctionReason.trim().replace(/[.\s]+$/, '')}.`
                ]
                  .filter(Boolean)
                  .join(' ')
              : [
          `Berat ${r.nama} berubah dari ${kg2(tx.totalWeightKg)} kg ke ${kg2(totalWeight)} kg.`,
          p && showsRupiah(mode) ? `Nilai ${rp(p.before.totalValue)} menjadi ${rp(p.after.totalValue)}.` : null,
          p && isVerified && showsPoints(mode) && (p.before.points !== 0 || p.after.points !== 0)
            ? `Poin ${formatRupiah(p.before.points)} pts menjadi ${formatRupiah(p.after.points)} pts.`
            : null,
          `Alasan: ${correctionReason.trim()}.`
        ]
          .filter(Boolean)
          .join(' ')
        }
        labelYa={ajukanKirim ? 'Ya, ajukan' : 'Ya, simpan'}
        labelBatal="Batal"
        sibuk={simpan.isPending || ajukanMut.isPending}
        onYa={kirim}
      />
    );
  }

  const nonaktifSimpanPetugas = tombolNonaktif || (!isVerified && (!!ditolak || galatAlasan || !!galatPratinjau));

  return (
    <>
      <AppBarDetail1 judul="Koreksi setoran" onKembali={kembaliDaftar} />
      <div className="flex flex-col gap-3 px-4 pb-4 pt-4">
        <KartuSetoranKoreksi1 nama={r.namaKode} jenis={r.jenisKartu} kode={r.kode} ringkas={r.ringkas} />

        {peran === 'PETUGAS' && batasKoreksi ? <Banner1 varian="info">Koreksi hanya dalam {batasKoreksi} hari (diatur Pengurus).</Banner1> : null}

        {ajukan ? (
          <Banner1 varian="info">
            {pengurusPeran
              ? 'Setoran ini sudah diverifikasi. Koreksi Anda dikirim ke Pengurus lain untuk disetujui.'
              : 'Setoran ini sudah diverifikasi. Koreksi Anda dikirim ke Pengurus untuk disetujui.'}
          </Banner1>
        ) : null}

        {urutan.map((key) => stepper(key))}

        <div className="flex flex-col gap-2">
          <Tombol1 varian="garis" aria-expanded={tambahBuka} onClick={() => setTambahBuka((v) => !v)}>
            {tambahBuka ? 'Tutup daftar item' : 'Tambah item lain'}
          </Tombol1>
          {tambahBuka ? (
            <div className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4">
              <div role="group" aria-label="Jenis sampah" className="flex flex-wrap gap-2">
                {availableTypes.map((wt) => (
                  <Chip1 key={wt.slug} aktif={wt.slug === selectedSlug} onClick={() => setSelectedSlug(wt.slug)}>
                    {wt.name}
                  </Chip1>
                ))}
              </div>
              {katalog.isLoading ? <MemuatBaris1 label="Memuat katalog" jumlah={2} tinggi={48} /> : null}
              {katalog.isError ? (
                <KeadaanGagal1
                  judul="Katalog item gagal dimuat"
                  keterangan="Coba lagi sebentar lagi."
                  onCobaLagi={() => void katalog.refetch()}
                />
              ) : null}
              <ul className="flex flex-col divide-y divide-pasir-200">
                {itemKatalog
                  .filter((it) => !urutan.includes(it.id))
                  .map((it) => (
                    <li key={it.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-tinta-900">{it.name}</span>
                        <span className="block truncate text-sm text-tinta-500">
                          {it.status === 'PENDING' ? 'Harga pending' : `Rp ${formatRupiah(Number(it.currentPrice))}/${it.uom}`}
                        </span>
                      </span>
                      <Tombol1
                        varian="garis"
                        className="!w-auto"
                        aria-label={`Tambah ${it.name}`}
                        onClick={() => {
                          setUrutan((u) => [...u, it.id]);
                          setQtyByItem((q) => ({ ...q, [it.id]: it.uom === 'KG' ? 0.5 : 1 }));
                        }}
                      >
                        Tambah
                      </Tombol1>
                    </li>
                  ))}
              </ul>
              {katalog.isSuccess && itemKatalog.length === 0 ? (
                <p className="text-sm text-tinta-500">Belum ada item katalog untuk jenis ini.</p>
              ) : null}
            </div>
          ) : null}
        </div>

        {isVerified ? (
          // Tanggal timbang terkunci (node 83259): hanya SUBMITTED yang boleh mengubah tanggal (aturan BE).
          <div className="flex flex-col gap-1 rounded-r1-16 bg-krem-200 p-3.5">
            <p className="text-sm font-bold text-tinta-500">Tanggal timbang (terkunci)</p>
            <p className="text-base text-tinta-500">{pengurusPeran ? tanggalHari(depositDate(tx)) : formatDate(depositDate(tx))}</p>
            <p className="text-sm text-tinta-500">Tanggal hanya bisa diubah selama setoran masih menunggu verifikasi.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 rounded-r1-16 bg-kartu p-3.5">
            <label htmlFor="koreksi-tanggal" className="text-sm font-bold text-tinta-900">
              Tanggal timbang
            </label>
            <input
              id="koreksi-tanggal"
              type="date"
              max={new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })}
              value={weighedDate}
              onChange={(e) => setWeighedDate(e.target.value)}
              className="h-11 w-full rounded-[14px] border border-pasir-200 bg-kartu px-3 text-sm text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
            />
            <p className="text-sm text-tinta-500">
              Bisa diubah selama setoran belum diverifikasi. Nilai dihitung ulang mengikuti harga katalog pada tanggal baru.
            </p>
          </div>
        )}

        {ajukan && hasDeposit ? (
          <KartuPerubahan1
            judul="Yang diajukan berubah"
            baris={[{ label: 'Berat', sebelum: `${kg2(tx.totalWeightKg)} kg`, sesudah: `${kg2(totalWeight)} kg` }]}
          />
        ) : null}
        {!isVerified && p && barisInline.length > 0 ? <KartuPerubahan1 judul="Yang akan berubah" baris={barisInline} /> : null}
        {!isVerified && ditolak ? <Banner1 varian="galat">{ditolak.message}</Banner1> : null}
        {galatPratinjau && !isVerified ? <Banner1 varian="galat">{galatPratinjau}</Banner1> : null}
        {galatSimpan ? <Banner1 varian="galat">{galatSimpan}</Banner1> : null}

        <BidangAlasan1
          id="koreksi-alasan"
          label="Alasan koreksi (wajib)"
          nilai={correctionReason}
          onUbah={setCorrectionReason}
          placeholder={isVerified ? 'Contoh: salah baca timbangan' : 'Tulis alasan koreksi (wajib)'}
          maksimum={ALASAN_MAKS}
          galat={galatAlasan}
          pesanGalat={isVerified ? 'Alasan wajib diisi. Tulis singkat apa yang salah.' : 'Alasan wajib diisi'}
        />

        <div className="flex flex-col gap-2">
          <label htmlFor="koreksi-catatan" className="text-sm font-bold text-tinta-900">
            Catatan setoran (opsional)
          </label>
          <textarea
            id="koreksi-catatan"
            value={notes}
            maxLength={500}
            rows={2}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ubah hanya bila isi catatan asli memang salah"
            className="w-full resize-none rounded-[14px] border border-pasir-200 bg-kartu p-3.5 text-sm text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          />
        </div>

        {!isVerified ? (
          <Banner1 varian="info">
            Setoran ini belum diverifikasi. Perubahan berlaku langsung tanpa memengaruhi poin maupun tabungan anggota.
          </Banner1>
        ) : null}
        {galatBeratTotal ? (
          <p role="alert" className="text-sm font-bold text-bahaya-600">
            {galatBeratTotal}. Periksa kembali berat tiap baris.
          </p>
        ) : null}
        {alasanNonaktif && !hasDeposit ? (
          <p id="alasan-simpan-nonaktif" className="text-sm text-tinta-500">
            {alasanNonaktif}
          </p>
        ) : tanpaPerubahan ? (
          <p id="alasan-simpan-nonaktif" className="text-sm text-tinta-500">
            Belum ada perubahan
          </p>
        ) : null}
      </div>

      {ajukan ? (
        <AksiBawah1>
          <Tombol1 varian="garis" onClick={kembaliDaftar} className="flex-1 px-2">
            Batal
          </Tombol1>
          <Tombol1
            disabled={tombolNonaktif}
            aria-describedby={!hasDeposit || tanpaPerubahan ? 'alasan-simpan-nonaktif' : undefined}
            onClick={lanjut}
            className="flex-1 px-2"
          >
            {ajukanMut.isPending ? 'Mengajukan...' : 'Ajukan koreksi'}
          </Tombol1>
        </AksiBawah1>
      ) : isVerified ? (
        <AksiBawah1>
          <Tombol1 varian="garis" onClick={kembaliDaftar} className="flex-1 px-2">
            Batal
          </Tombol1>
          <Tombol1
            disabled={!hasDeposit || !!galatBeratTotal || tanpaPerubahan}
            aria-describedby={!hasDeposit || tanpaPerubahan ? 'alasan-simpan-nonaktif' : undefined}
            onClick={lanjut}
            className="flex-1 px-2"
          >
            Lihat dampak
          </Tombol1>
        </AksiBawah1>
      ) : (
        <AksiBawah1>
          <Tombol1
            disabled={nonaktifSimpanPetugas}
            aria-describedby={!hasDeposit || tanpaPerubahan ? 'alasan-simpan-nonaktif' : undefined}
            onClick={lanjut}
            // Alasan kosong ditekan: tombol baru dinonaktifkan setelah galat muncul (frame "Alasan kosong (setelah ditekan)").
          >
            {simpan.isPending ? 'Menyimpan...' : 'Simpan koreksi'}
          </Tombol1>
        </AksiBawah1>
      )}
      {dialogKonfirmasi()}
    </>
  );
}
