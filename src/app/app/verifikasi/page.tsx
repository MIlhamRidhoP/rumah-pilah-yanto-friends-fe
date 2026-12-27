'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ChevronRight, Search, X } from 'lucide-react';
import {
  AppBarAntrean1,
  AppBarTabUtama1,
  Banner1,
  BarisRincian1,
  BarisSetoran1,
  Chip1,
  DialogAlasan1,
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
import { picuCentangSukses1 } from '@/components/pwa-1/centang-sukses';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { usePointRules } from '@/hooks/use-point-rules';
import { useSetelanPengurus } from '@/hooks/use-setelan-pengurus';
import { ApiError } from '@/lib/api-client';
import { formatDate, formatKg, formatQty, formatRupiah } from '@/lib/format';
import { depositDate, sumKg } from '@/lib/contribution';
import { depositPointsEstimate } from '@/lib/points';
import { invalidateDomains, WAITING_POLL_MS } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import { KOMUNITAS_ROLE_LABEL, TRANSACTION_STATUS_LABEL, WASTE_FACILITY_LABEL, wasteTypeLabel, wasteTypesOf } from '@/lib/labels';
import { HIDDEN_WASTE_FACILITY_TYPES } from '@/lib/waste-types';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import { recorderLabel, recorderName } from '@/components/payout/self-recorded-notice';
import type { CashSettlementEntry, PaginatedData, WasteTransactionSummary } from '@green-community/types';
import { useStatusSesiStabil } from '@/hooks/use-sesi-siap';

/*
 * Verifikasi setoran PWA 1.0: Petugas 1.0 section 4 (frame "Verifikasi", peran enum PETUGAS) dan Pengurus 1.0 section 3
 * (frame "Setoran", peran enum PENGURUS). Endpoint dan aturan sama dengan dialog verifikasi di Riwayat:
 * GET /waste-transactions?komunitasId&status&page&pageSize, GET /waste-transactions/:id, PATCH /waste-transactions/:id/status.
 * Verifikasi massal ("Pilih banyak" Petugas 36183 / Pengurus 84386, "Per sesi" 36067 / 83042, konfirmasi 84665, hasil 84936 dan 92476):
 * POST /waste-transactions/bulk-status { ids (1-100 unik), status: 'VERIFIED' } -> { results: [{ id, ok } | { id, ok: false, status, message }], verified, failed }.
 * Sesi = kelompok tanggal timbang (tidak ada tabel sesi). "Tandai sesi sudah dicek" tidak dibuat: tidak ada penandanya di BE.
 */

interface RincianBaris {
  id: string;
  material: string;
  qty: number | string;
  uom: string;
  unitPrice: number | string;
}

interface RincianSetoran extends WasteTransactionSummary {
  anggotaUserId?: string | null;
  pengurusOnly?: boolean;
  petugasOnly?: boolean;
  notes: string | null;
  lines: RincianBaris[];
}

/** GET komunitas/:id/weigh-sessions (item per tanggal timbang; tanda dicek dipakai "Tandai sesi sudah dicek" Pengurus 1.0 83042/89610). */
interface SesiRingkas {
  date: string;
  memberCount: number;
  submittedCount: number;
  totalWeightKg: number;
  checked: boolean;
  changedAfterCheck: boolean;
}
interface DaftarSesiRingkas {
  items: SesiRingkas[];
}

type TabId = 'menunggu' | 'terverifikasi';

/** Hasil POST /waste-transactions/bulk-status (BE bulkVerify). */
interface HasilBulk {
  results: ({ id: string; ok: true } | { id: string; ok: false; status: number; message: string })[];
  verified: number;
  failed: number;
}

/** Batas ids sekali panggil di BE (BulkStatusDto). */
const BATAS_MASSAL = 100;

interface BarisHasilMassal {
  id: string;
  nama: string;
  ringkas: string;
  /** Pengurus 1.0 (84936/92476): "Rp 27.500 · 2.750 pts" (poin berlabel "pts", bukan "poin" seperti Petugas). */
  ringkasPts: string;
  ok: boolean;
  pesan?: string;
}

/**
 * Chip "Baru" (Petugas 1.0 frame 39837): penanda dari BE, `isNew` = SUBMITTED dan belum pernah dibuka rinciannya oleh staf ini.
 * Membuka rincian (GET /waste-transactions/:id) mencatat "sudah dilihat", jadi daftar diambil ulang setelah rincian terbuka.
 */
const adalahBaru = (t: { isNew?: boolean }) => t.isNew === true;

const UKURAN_HALAMAN = 50;
const ALASAN_MAKS = 300;

const kunciTanggal = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
/** "17 Nov" (Pengurus 1.0 baris Antrean: tanggal tanpa tahun). */
const tanggalPendek = (d: Date) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }).format(d);
/** "Selasa, 17 Nov 2026" (rincian setoran Pengurus 1.0). */
const tanggalHari = (d: Date) =>
  new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(d);
const kg2 = (n: number | string) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n));
/** Chip kode jenis (Lencana / Kode Jenis 110661): krem/200, radius 8, huruf 14/700. */
const ChipKode = ({ kode }: { kode: string }) => (
  <span className="shrink-0 rounded-lg bg-krem-200 px-2.5 py-1 text-sm font-bold leading-[17px] text-tinta-900">{kode}</span>
);

export default function VerifikasiPage() {
  const { membership } = useActiveMembership();
  const status = useStatusSesiStabil();
  const peran = membership?.role;

  if (peran !== 'PETUGAS' && peran !== 'PENGURUS') {
    if (status === 'loading' || (!membership && status !== 'unauthenticated')) return <MemuatBaris1 label="Memuat" jumlah={3} />;
    return (
      <div className="flex flex-col gap-4 p-5">
        <Banner1 varian="info">Halaman verifikasi hanya untuk staf komunitas.</Banner1>
        <Link href="/app" className="flex h-11 items-center justify-center text-sm font-bold text-hutan-700">
          Kembali ke Home
        </Link>
      </div>
    );
  }
  return <Verifikasi peran={peran} />;
}

function Verifikasi({ peran }: { peran: 'PETUGAS' | 'PENGURUS' }) {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { membership } = useActiveMembership();
  const { pointsPerKg, keaktifanPoints } = usePointRules();
  const { pengurusCanDeleteDeposits } = useSetelanPengurus(membership?.komunitasId);
  const pengurus = peran === 'PENGURUS';
  const labelPengurus = KOMUNITAS_ROLE_LABEL.PENGURUS;
  const labelPetugas = KOMUNITAS_ROLE_LABEL.PETUGAS;

  const [tab, setTab] = useState<TabId>('menunggu');
  const [cari, setCari] = useState('');
  const [pakaiTanggal, setPakaiTanggal] = useState(false);
  const [tanggal, setTanggal] = useState('');
  const [terpilih, setTerpilih] = useState<string | null>(null);
  const [persesi, setPersesi] = useState(false);
  const [baru, setBaru] = useState(false);
  // Tolak dibuka dari bilah bawah Petugas (satu setoran terpilih): dialog alasan langsung, tanpa lewat sheet rincian.
  const [tolakLangsung, setTolakLangsung] = useState(false);
  // Keputusan pemilik 10 Des 2026 (mengalahkan frame 82584/84386): daftar Menunggu Pengurus bergaya sama dengan Petugas. Kotak centang selalu
  // tampil, tanpa tombol/mode "Pilih banyak"; bilah pilih, Tolak (1 dipilih), "Verifikasi n", dan "Verifikasi semua dalam sesi ini" sama dengan Petugas.
  const [dipilih, setDipilih] = useState<string[]>([]);
  const [konfirmMassal, setKonfirmMassal] = useState<string[] | null>(null);
  const [hasilMassal, setHasilMassal] = useState<{ baris: BarisHasilMassal[]; verified: number; failed: number; ringkasBerhasil: string; rincianPetugas: string; kgBerhasil: string; imbalanBerhasil: string; totalBerhasil: string; modeBerhasil: { rupiah: boolean; poin: boolean } } | null>(null);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [tolak, setTolak] = useState(false);
  const [hasil, setHasil] = useState<{
    jenis: 'terverifikasi' | 'ditolak';
    nama: string;
    ringkas: string;
    alasan?: string;
    rincianTolak?: string;
    /** Pengurus 1.0 (87416/88173): chip kode, nama jenis + berat, dan imbalan yang masuk (dengan tanda "+"). */
    kode?: string;
    jenisTeks?: string;
    tabungan?: string | null;
    poin?: string | null;
  } | null>(null);
  // Bagian imbalan yang tidak diterima anggota bila setoran ditolak, mengikuti mode imbalan setoran (Tabungan = rupiah, Poin).
  const tidakMasuk = (t: WasteTransactionSummary) =>
    [showsRupiah(t.rewardDisplay) ? 'tabungan' : null, showsPoints(t.rewardDisplay) ? 'poin' : null].filter(Boolean).join(' dan ');

  const statusTab = tab === 'menunggu' ? 'SUBMITTED' : 'VERIFIED';
  const daftar = useInfiniteQuery({
    queryKey: ['riwayat-setoran', membership?.membershipId, 'verifikasi', statusTab],
    queryFn: ({ pageParam }) =>
      api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', {
        query: { komunitasId: membership?.komunitasId, status: statusTab, page: pageParam, pageSize: UKURAN_HALAMAN }
      }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
    enabled: !!membership?.komunitasId,
    // UI02: antrean menunggu setoran dari peran lain.
    refetchInterval: tab === 'menunggu' ? WAITING_POLL_MS : false
  });

  const semua = useMemo(
    () =>
      (daftar.data?.pages.flatMap((p) => p.items) ?? [])
        .filter((t) => !HIDDEN_WASTE_FACILITY_TYPES.has(t.wasteType))
        .sort((a, b) => depositDate(b).getTime() - depositDate(a).getTime()),
    [daftar.data]
  );
  const kata = cari.trim().toLowerCase();
  const items = semua.filter(
    (t) =>
      (!kata || (t.anggotaName ?? '').toLowerCase().includes(kata) || (t.memberCode ?? '').toLowerCase().includes(kata)) &&
      (!pakaiTanggal || !tanggal || kunciTanggal(depositDate(t)) === tanggal) &&
      (!baru || adalahBaru(t))
  );
  const disaring = !!kata || (pakaiTanggal && !!tanggal) || baru;
  const jumlahBaru = semua.filter(adalahBaru).length;

  // Setoran yang tidak bisa Anda proses (aturan BE assertCanVerify), terbaca dari daftar: pencatat = anggotanya sendiri.
  // Petugas mencatat untuk dirinya -> hanya PENGURUS; Pengurus mencatat untuk dirinya -> hanya PETUGAS. Aturan sebenarnya tetap dari detail dan BE.
  // BE (pemisahan tugas) kini mengirim `verifikasiOleh` dan `bisaSayaVerifikasi` per baris; tebakan di bawah hanya cadangan bila BE lama.
  const hanyaPeran = (t: WasteTransactionSummary): 'PENGURUS' | 'PETUGAS' | null =>
    t.verifikasiOleh !== undefined
      ? t.status !== 'SUBMITTED'
        ? null
        : t.verifikasiOleh === 'PETUGAS_SAJA'
          ? 'PETUGAS'
          : t.verifikasiOleh === 'PENGURUS_SAJA'
            ? 'PENGURUS'
            : null
      : t.status === 'SUBMITTED' && t.selfRecorded
      ? t.recordedByRole === 'PETUGAS'
        ? 'PENGURUS'
        : t.recordedByRole === 'PENGURUS'
          ? 'PETUGAS'
          : null
      : null;

  const poinTeks = (t: WasteTransactionSummary) => {
    if (!showsPoints(t.rewardDisplay)) return '';
    if (t.status === 'VERIFIED' && t.pointsAwarded) return ` · ${formatRupiah(t.pointsAwarded)} poin`;
    const taksiran =
      t.status === 'SUBMITTED' && t.anggotaName ? depositPointsEstimate(Number(t.totalWeightKg), pointsPerKg, keaktifanPoints) : 0;
    return taksiran ? ` · ± ${formatRupiah(taksiran)} poin` : '';
  };

  // Poin setoran: yang tercatat bila terverifikasi, selain itu taksiran dari aturan poin komunitas (hanya bila ada anggota).
  const poinItem = (t: WasteTransactionSummary) =>
    !showsPoints(t.rewardDisplay)
      ? 0
      : t.status === 'VERIFIED' && t.pointsAwarded
        ? t.pointsAwarded
        : t.anggotaName
          ? depositPointsEstimate(Number(t.totalWeightKg), pointsPerKg, keaktifanPoints)
          : 0;
  const ptsTeks = (n: number) => `${formatRupiah(n)} pts`;
  // Kode jenis tunggal (lineCodes dari BE): chip hanya bila setoran punya tepat satu kode.
  const kodeTunggal = (t: { lineCodes?: string[] }) => (t.lineCodes?.length === 1 ? t.lineCodes[0] : undefined);
  const jenisBerat = (t: WasteTransactionSummary) => `${wasteTypeLabel(t)} ${formatKg(t.totalWeightKg)} kg`;
  // Kalimat imbalan Pengurus 1.0 (87217, 84665): mengikuti mode imbalan setoran (Tabungan = rupiah, Poin).
  const kalimatMasuk = (rpTotal: number, poinTotal: number, rupiahAda: boolean, poinAda: boolean) =>
    rupiahAda && poinAda
      ? `Rp ${formatRupiah(rpTotal)} masuk tabungan dan ${ptsTeks(poinTotal)} masuk poin anggota.`
      : rupiahAda
        ? `Rp ${formatRupiah(rpTotal)} masuk tabungan anggota.`
        : poinAda
          ? `${ptsTeks(poinTotal)} masuk poin anggota.`
          : '';

  const rinci = useQuery({
    queryKey: ['waste-transaction-detail', terpilih],
    queryFn: () => api<RincianSetoran>(`/waste-transactions/${terpilih}`),
    enabled: !!terpilih
  });
  const tx = rinci.data;
  // Rincian terbuka = BE mencatat "sudah dilihat": ambil ulang daftar agar chip dan hitungan Baru turun.
  const idRinciTerbuka = rinci.isSuccess ? tx?.id : undefined;
  useEffect(() => {
    if (idRinciTerbuka) void queryClient.invalidateQueries({ queryKey: ['riwayat-setoran', membership?.membershipId, 'verifikasi'] });
  }, [idRinciTerbuka, queryClient, membership?.membershipId]);

  const milikSendiri = !!tx && !!session?.user?.id && tx.anggotaUserId === session.user.id;
  // Aturan sama dengan Riwayat: PENGURUS memproses selain yang petugasOnly; PETUGAS memproses selain yang pengurusOnly.
  const bisaVerifikasi = !!tx && ((pengurus && !tx.petugasOnly) || (!pengurus && !tx.pengurusOnly)) && tx.bisaSayaVerifikasi !== false && !milikSendiri;
  const bisaEdit = !!tx && !milikSendiri && (tx.status === 'SUBMITTED' || (tx.status === 'VERIFIED' && pengurus));
  const pengurusTerverifikasi = pengurus && tx?.status === 'VERIFIED';
  // Setoran terkunci (masuk Setoran Bank CONFIRMED; `locked` hanya ada di daftar): koreksi/hapus menuju layar Terkunci (86817) tanpa memanggil BE.
  // Rincian dari GET /waste-transactions/:id sekarang juga memuat `locked` dan `settlement` (id + waktu penyelesaian pengunci); daftar tetap jadi cadangan.
  const barisDaftar = semua.find((x) => x.id === tx?.id);
  const penyelesaianKunci = tx?.settlement ?? barisDaftar?.settlement ?? null;
  const setoranTerkunci = pengurusTerverifikasi && !!(tx?.locked ?? barisDaftar?.locked);
  // "Uang dibagikan dari bank sampah" (107966): finalAmount setoran ini di penyelesaian pengunci, dari GET cash-settlements/:id (kunci cache sama dengan layar Setoran Bank).
  const idPenyelesaianKunci = setoranTerkunci ? penyelesaianKunci?.id : undefined;
  const rincianKunci = useQuery({
    queryKey: ['cash-settlements', membership?.komunitasId, 'rincian', idPenyelesaianKunci],
    queryFn: () => api<CashSettlementEntry>(`/komunitas/${membership?.komunitasId}/cash-settlements/${idPenyelesaianKunci}`),
    enabled: !!membership?.komunitasId && !!idPenyelesaianKunci
  });
  const uangDibagikan = rincianKunci.data?.items.find((i) => i.transactionId === tx?.id)?.finalAmount;
  // Chip kode untuk rincian satu jenis: lineCodes dari rincian, atau dari baris daftar yang sama.
  const kodeSheet = tx ? kodeTunggal(tx) ?? kodeTunggal(semua.find((x) => x.id === tx.id) ?? {}) : undefined;
  // Pengurus 1.0 (86592, 86933): setoran yang dicatat anggotanya sendiri tampil "Nama (Petugas)" atau "Nama (Anda)" dengan subjudul "Setoran atas nama {peran}".
  const peranPencatat = tx?.recordedByRole ? KOMUNITAS_ROLE_LABEL[tx.recordedByRole] : null;
  const judulSheet = tx
    ? pengurus && tx.selfRecorded && peranPencatat
      ? `${tx.anggotaName ?? 'Tanpa nama anggota'} (${milikSendiri ? 'Anda' : peranPencatat})`
      : (tx.anggotaName ?? 'Tanpa nama anggota')
    : 'Rincian setoran';
  const deskripsiSheet = tx
    ? pengurus
      ? tx.selfRecorded && peranPencatat
        ? `Setoran atas nama ${peranPencatat}`
        : (tx.memberCode ?? undefined)
      : `Setoran ${wasteTypeLabel(tx)}`
    : undefined;

  const ubahStatus = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: 'VERIFIED' | 'REJECTED'; reason?: string }) =>
      api(`/waste-transactions/${id}/status`, { method: 'PATCH', body: { status, reason } }),
    onSuccess: (_d, v) => {
      if (tx) {
        const efek = [
          showsPoints(tx.rewardDisplay) ? 'poin anggota masuk' : null,
          showsRupiah(tx.rewardDisplay) ? 'nilai rupiahnya tercatat' : null
        ]
          .filter(Boolean)
          .join(' dan ');
        setHasil({
          jenis: v.status === 'VERIFIED' ? 'terverifikasi' : 'ditolak',
          nama: tx.anggotaName ?? 'Tanpa nama anggota',
          ringkas: `${wasteTypeLabel(tx)} · ${formatKg(tx.totalWeightKg)} kg${efek && v.status === 'VERIFIED' ? `. ${efek[0].toUpperCase()}${efek.slice(1)}.` : ''}`,
          alasan: v.reason,
          kode: kodeTunggal(tx) ?? kodeTunggal(semua.find((x) => x.id === tx.id) ?? {}),
          jenisTeks: jenisBerat(tx),
          tabungan: showsRupiah(tx.rewardDisplay) ? `+ Rp ${formatRupiah(Number(tx.totalValue))}` : null,
          poin: showsPoints(tx.rewardDisplay) && poinItem(tx) > 0 ? `+ ${ptsTeks(poinItem(tx))}` : null,
          // Petugas 1.0 "Berhasil ditolak" (36763). BE mengirim pemberitahuan penolakan beserta alasan ke anggota setoran (bukan selalu ke pencatat), jadi kalimatnya menyebut anggota.
          rincianTolak: [
            tx.anggotaName ? `Alasan sudah dikirim ke ${tx.anggotaName}.` : null,
            tidakMasuk(tx) ? `Setoran ini tidak masuk ${tidakMasuk(tx)}.` : null
          ]
            .filter(Boolean)
            .join(' ')
        });
      }
      void invalidateDomains(queryClient, 'setoran');
      if (v.status === 'VERIFIED') picuCentangSukses1();
      setKonfirmasi(false);
      setTolak(false);
      setTolakLangsung(false);
      setTerpilih(null);
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal memperbarui status setoran')
  });

  // ---- Verifikasi massal ----
  const dapatDiproses = (t: WasteTransactionSummary) => {
    const hanya = hanyaPeran(t);
    return t.status === 'SUBMITTED' && t.bisaSayaVerifikasi !== false && !(hanya !== null && hanya !== peran);
  };
  const idDipilih = dipilih.filter((id) => items.some((t) => t.id === id));
  const txDipilih = items.filter((t) => idDipilih.includes(t.id));
  const nilaiRingkas = (list: WasteTransactionSummary[], denganKg = true) => {
    const rp = list.reduce((s, t) => s + (showsRupiah(t.rewardDisplay) ? t.totalValue : 0), 0);
    const pts = list.reduce(
      (s, t) => s + (showsPoints(t.rewardDisplay) && t.anggotaName ? depositPointsEstimate(Number(t.totalWeightKg), pointsPerKg, keaktifanPoints) : 0),
      0
    );
    return [
      denganKg ? `${formatKg(sumKg(list))} kg` : null,
      list.some((t) => showsRupiah(t.rewardDisplay)) ? `Rp ${formatRupiah(rp)}` : null,
      list.some((t) => showsPoints(t.rewardDisplay)) ? `${formatRupiah(pts)} pts` : null
    ]
      .filter(Boolean)
      .join(' · ');
  };

  // Petugas 1.0 (frame 36299, 36647): kalimat nama anggota dan imbalan; angka dari data, bukan tulisan tetap.
  const namaGabung = (list: WasteTransactionSummary[]) => {
    const nama = Array.from(new Set(list.map((t) => t.anggotaName ?? 'Tanpa nama anggota')));
    return nama.length <= 2 ? nama.join(' dan ') : `${nama[0]}, ${nama[1]}, dan ${nama.length - 2} lainnya`;
  };
  const kalimatImbalan = (list: WasteTransactionSummary[]) => {
    const rpTotal = list.reduce((s, t) => s + (showsRupiah(t.rewardDisplay) ? t.totalValue : 0), 0);
    const poinTotal = list.reduce(
      (s, t) => s + (showsPoints(t.rewardDisplay) && t.anggotaName ? depositPointsEstimate(Number(t.totalWeightKg), pointsPerKg, keaktifanPoints) : 0),
      0
    );
    return [
      list.some((t) => showsRupiah(t.rewardDisplay)) ? `Rp ${formatRupiah(rpTotal)} dicatat untuk anggota` : null,
      list.some((t) => showsPoints(t.rewardDisplay)) ? `${formatRupiah(poinTotal)} pts masuk poin anggota` : null
    ]
      .filter(Boolean)
      .join(' dan ');
  };

  const massal = useMutation({
    mutationFn: async (ids: string[]): Promise<HasilBulk> => {
      // BE menerima paling banyak 100 id sekali proses: daftar lebih panjang dikirim bertahap, hasilnya digabung.
      const hasil: HasilBulk = { results: [], verified: 0, failed: 0 };
      for (let i = 0; i < ids.length; i += BATAS_MASSAL) {
        const bagian = await api<HasilBulk>('/waste-transactions/bulk-status', {
          method: 'POST',
          body: { ids: ids.slice(i, i + BATAS_MASSAL), status: 'VERIFIED' }
        });
        hasil.results.push(...bagian.results);
        hasil.verified += bagian.verified;
        hasil.failed += bagian.failed;
      }
      return hasil;
    },
    onSuccess: (h) => {
      const byId = new Map(semua.map((t) => [t.id, t]));
      const baris = h.results.map((r): BarisHasilMassal => {
        const t = byId.get(r.id);
        const rp = t && showsRupiah(t.rewardDisplay) && t.totalValue > 0 ? `Rp ${formatRupiah(t.totalValue)}` : null;
        const poin = t ? poinTeks(t).replace(/^ · /, '') : '';
        const pts = t && poinItem(t) > 0 ? ptsTeks(poinItem(t)) : null;
        return {
          id: r.id,
          nama: t?.anggotaName ?? 'Tanpa nama anggota',
          ringkas: [rp, poin].filter(Boolean).join(' · '),
          ringkasPts: [rp, pts].filter(Boolean).join(' · '),
          ok: r.ok,
          pesan: r.ok ? undefined : r.message
        };
      });
      const berhasil = h.results.flatMap((r) => (r.ok && byId.get(r.id) ? [byId.get(r.id)!] : []));
      // Petugas 1.0 (36647): nama anggota, imbalan, lalu catatan aturan cek. Disimpan sekarang karena daftar menunggu segera dimuat ulang.
      const imbalanBerhasil = kalimatImbalan(berhasil);
      const rincianPetugas = [`${namaGabung(berhasil)}.`, imbalanBerhasil ? `${imbalanBerhasil}.` : null, 'Setoran dicek oleh petugas lain (diatur Pengurus).']
        .filter(Boolean)
        .join(' ');
      const rupiahB = berhasil.some((t) => showsRupiah(t.rewardDisplay));
      const poinB = berhasil.some((t) => showsPoints(t.rewardDisplay));
      const rpB = berhasil.reduce((s2, t) => s2 + (showsRupiah(t.rewardDisplay) ? t.totalValue : 0), 0);
      const poinTotalB = berhasil.reduce((s2, t) => s2 + poinItem(t), 0);
      setHasilMassal({
        baris,
        verified: h.verified,
        failed: h.failed,
        ringkasBerhasil: nilaiRingkas(berhasil),
        rincianPetugas,
        kgBerhasil: `${formatKg(sumKg(berhasil))} kg`,
        imbalanBerhasil: [rupiahB ? `Rp ${formatRupiah(rpB)}` : null, poinB ? ptsTeks(poinTotalB) : null].filter(Boolean).join(rupiahB && poinB ? ' dan ' : ''),
        totalBerhasil: nilaiRingkas(berhasil, false),
        modeBerhasil: { rupiah: rupiahB, poin: poinB }
      });
      void invalidateDomains(queryClient, 'setoran');
      if (h.verified > 0) picuCentangSukses1();
      setKonfirmMassal(null);
      setDipilih([]);
    },
    onError: (err) => {
      setKonfirmMassal(null);
      toast.error(err instanceof ApiError ? err.message : 'Gagal memverifikasi setoran');
    }
  });

  const buka = (id: string) => {
    setHasil(null);
    setTerpilih(id);
  };
  const dimuat = daftar.isLoading || (!membership && !daftar.data);
  const gagal = daftar.isError && !daftar.data;

  const alasanNonaktif = !tx
    ? null
    : milikSendiri
      ? pengurus
        ? `Setoran atas nama Anda hanya bisa diverifikasi ${labelPetugas}.`
        : 'Tidak bisa memverifikasi setoran sendiri. Setoran yang Anda catat harus dicek staf lain.'
      : pengurus && tx.petugasOnly
        ? `Setoran atas nama ${labelPengurus} hanya bisa diverifikasi oleh ${labelPetugas}.`
        : !pengurus && tx.pengurusOnly
          ? `Setoran atas nama ${labelPetugas} hanya bisa diverifikasi oleh ${labelPengurus}.`
          : null;

  // Setoran milik Pengurus hanya bisa diverifikasi Petugas; tanpa Petugas di komunitas, setoran itu tertahan selamanya.
  const hanyaPetugas = pengurus && !!tx && tx.status === 'SUBMITTED' && !!alasanNonaktif;
  const { data: detailKomunitas } = useKomunitasDetail(membership?.komunitasId, { enabled: hanyaPetugas });
  const perluPetugas = hanyaPetugas && detailKomunitas?.petugasCount === 0;

  const jumlahTotal = daftar.data?.pages[0]?.total ?? 0;
  const ringkasanKg = sumKg(items);
  const ringkasanRp = items.reduce((s, t) => s + (showsRupiah(t.rewardDisplay) ? t.totalValue : 0), 0);
  const adaRupiah = items.some((t) => showsRupiah(t.rewardDisplay));
  const adaPoin = items.some((t) => showsPoints(t.rewardDisplay));
  const ringkasanPoin = items.reduce((s2, t) => s2 + poinItem(t), 0);

  const ubahPilihan = (id: string) => setDipilih((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
  // Tolak dari bilah baru tampil bila rincian sudah termuat dan Anda memang boleh memproses (sama dengan tombol di sheet rincian).
  const tolakTampil = tolak && (!tolakLangsung || (!!tx && bisaVerifikasi));
  const batalTolak = () => {
    setTolak(false);
    if (tolakLangsung) {
      setTolakLangsung(false);
      setTerpilih(null);
    }
  };

  // Pengurus 1.0 (82584 dan varian): baris Antrean. `denganTanggal` = false di dalam kelompok sesi (tanggal sudah di judul sesi).
  const renderBaris = (t: WasteTransactionSummary, denganTanggal = true) => {
    // Keputusan pemilik 10 Des 2026: baris Menunggu (juga milik Pengurus) bergaya Petugas; tab Terverifikasi Pengurus tetap gaya Antrean Pengurus.
    const gayaPet = !pengurus || t.status === 'SUBMITTED';
    const hanya = hanyaPeran(t);
    const terkunci = t.status === 'SUBMITTED' && (t.bisaSayaVerifikasi === false || (hanya !== null && hanya !== peran));
    const namaDasar = t.anggotaName ?? 'Tanpa nama anggota';
    // Setoran yang dicatat anggotanya sendiri tampil dengan peran pencatat: "Dedi Suryana (Petugas)".
    const nama = pengurus && hanya && t.recordedByRole ? `${namaDasar} (${KOMUNITAS_ROLE_LABEL[t.recordedByRole]})` : namaDasar;
    const kodeP = kodeTunggal(t);
    const banyakJenis = (t.lineCodes?.length ?? 0) > 1 || wasteTypesOf(t).length > 1;
    const modeRupiah = showsRupiah(t.rewardDisplay);
    const modePoin = showsPoints(t.rewardDisplay);
    const poinP = poinItem(t);
    const subPengurus = [
      denganTanggal ? tanggalPendek(depositDate(t)) : null,
      // Setoran beberapa jenis: tidak ada baris jenis, jadi total berat masuk ke baris ini.
      banyakJenis ? `${formatKg(t.totalWeightKg)} kg` : null,
      modeRupiah && modePoin && poinP > 0 ? ptsTeks(poinP) : null
    ]
      .filter(Boolean)
      .join(' · ');
    // Nilai kanan: Rupiah bila ada; mode Poin saja memindahkan poin ke kanan (88522).
    const nilaiPengurus =
      modeRupiah && t.totalValue > 0 ? `Rp ${formatRupiah(t.totalValue)}` : !modeRupiah && modePoin && poinP > 0 ? ptsTeks(poinP) : null;
    // Pengurus 1.0 (94189): setoran masuk Setoran Bank CONFIRMED (`locked` dari BE) tampil lencana "Terkunci" dengan latar krem.
    const kunciBank = pengurus && t.status === 'VERIFIED' && !!t.locked;
    const lencana = kunciBank
      ? { label: 'Terkunci', varian: 'netral' as const }
      : t.status === 'VERIFIED'
        ? { label: TRANSACTION_STATUS_LABEL.VERIFIED, varian: 'terverifikasi' as const }
        : terkunci && hanya
          ? { label: `Diverifikasi ${KOMUNITAS_ROLE_LABEL[hanya]}`, varian: 'netral' as const }
          : hanya
          ? { label: `Menunggu ${KOMUNITAS_ROLE_LABEL[hanya]}`, varian: 'netral' as const }
          : { label: 'Menunggu verifikasi', varian: 'menunggu' as const };
    // Petugas 1.0 (frame 34020): sub "{jenis} {kg} kg · {poin} pts" dan nilai "Rp ..." tanpa tanda perkiraan; status jadi teks kecil di kanan.
    // Kode jenis (sku) tidak ada di ringkasan setoran (hanya wasteTypeBreakdown), jadi dipakai label jenis pertama + "+n" untuk banyak jenis.
    // BE 97f2341 mengirim lineCodes (sku katalog per baris): dipakai bila ada, misalnya "P-11 2,4 kg".
    const jenisPetugas = (() => {
      const kode = t.lineCodes ?? [];
      if (kode.length > 0) return kode.length > 1 ? `${kode[0]} +${kode.length - 1}` : kode[0];
      const jenisSetoran = wasteTypesOf(t);
      const pertama = WASTE_FACILITY_LABEL[jenisSetoran[0]] ?? jenisSetoran[0];
      return jenisSetoran.length > 1 ? `${pertama} +${jenisSetoran.length - 1}` : pertama;
    })();
    const poinPetugas = (() => {
      if (!showsPoints(t.rewardDisplay)) return '';
      const n =
        t.status === 'VERIFIED' && t.pointsAwarded
          ? t.pointsAwarded
          : t.anggotaName
            ? depositPointsEstimate(Number(t.totalWeightKg), pointsPerKg, keaktifanPoints)
            : 0;
      return n ? ` · ${formatRupiah(n)} pts` : '';
    })();
    return (
      <li key={t.id}>
        <BarisSetoran1
          nama={nama}
          sub={!gayaPet ? subPengurus : `${jenisPetugas} ${formatKg(t.totalWeightKg)} kg${poinPetugas}`}
          gayaPengurus={!gayaPet}
          kodeJenis={!gayaPet && !banyakJenis && kodeP ? { kode: kodeP, teks: jenisBerat(t) } : undefined}
          jenis={!gayaPet && !banyakJenis && !kodeP ? jenisBerat(t) : undefined}
          nilai={!gayaPet ? nilaiPengurus : showsRupiah(t.rewardDisplay) && t.totalValue > 0 ? `Rp ${formatRupiah(t.totalValue)}` : null}
          lencana={lencana}
          terkunci={terkunci || kunciBank}
          catatan={
            kunciBank
              ? 'Sudah masuk setoran ke bank sampah: tidak bisa dikoreksi'
              : terkunci && hanya
              ? // Pemisahan tugas: setoran yang tidak boleh Anda proses tetap tampil, dengan alasan singkat.
                hanya === 'PETUGAS'
                ? 'Setoran milik Pengurus — pemisahan tugas'
                : 'Setoran pribadi Petugas — pemisahan tugas'
              : hanya
              ? pengurus
                ? // Pengurus 1.0: "Atas nama Petugas Dedi: hanya Pengurus yang bisa memproses" (peran lalu nama depan).
                  `Atas nama ${KOMUNITAS_ROLE_LABEL[t.recordedByRole ?? 'PETUGAS']}${recorderName(t) ? ` ${recorderName(t)!.split(' ')[0]}` : ''}: hanya ${KOMUNITAS_ROLE_LABEL[hanya]} yang bisa memproses`
                : `Atas nama ${recorderName(t) ?? KOMUNITAS_ROLE_LABEL[t.recordedByRole ?? 'PETUGAS']}: hanya ${KOMUNITAS_ROLE_LABEL[hanya]} yang bisa memproses`
              : undefined
          }
          pilih={
            // Kotak centang selalu tampil (Petugas dan Pengurus, setoran menunggu); ketuk kotak = pilih, ketuk baris = rincian.
            t.status === 'SUBMITTED'
              ? {
                  terpilih: dipilih.includes(t.id),
                  nonaktif: !dapatDiproses(t),
                  onUbah: () => ubahPilihan(t.id),
                  ariaLabelPilih: `Pilih setoran ${nama}, ${formatKg(t.totalWeightKg)} kg${dapatDiproses(t) ? '' : ', tidak bisa Anda proses'}`
                }
              : undefined
          }
          onKlik={() => buka(t.id)}
          ariaLabel={`Rincian setoran ${wasteTypeLabel(t)}, ${nama}, ${formatKg(t.totalWeightKg)} kg, ${TRANSACTION_STATUS_LABEL[t.status] ?? t.status}`}
        />
      </li>
    );
  };

  // Sesi = kelompok tanggal timbang (zona Jakarta), terbaru dulu.
  const kelompokSesi = useMemo(() => {
    const peta = new Map<string, WasteTransactionSummary[]>();
    for (const t of items) {
      const k = kunciTanggal(depositDate(t));
      peta.set(k, [...(peta.get(k) ?? []), t]);
    }
    return [...peta.entries()]
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .map(([kunci, list]) => ({
        kunci,
        judul: tanggalHari(depositDate(list[0])),
        items: list
      }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  const sesiTerbaru = kelompokSesi[0];
  const dapatSesiTerbaru = sesiTerbaru ? sesiTerbaru.items.filter(dapatDiproses) : [];

  // Pengurus 1.0 "Per sesi" (83042, 89610): status cek sesi dari GET komunitas/:id/weigh-sessions; "Tandai sesi sudah dicek" = POST .../:date/check
  // (hanya penanda, tidak mengubah saldo atau poin).
  const komunitasIdSesi = membership?.komunitasId;
  const kunciSesi = kelompokSesi.map((g) => g.kunci);
  const dariSesi = kunciSesi.length ? kunciSesi[kunciSesi.length - 1] : undefined;
  const sampaiSesi = kunciSesi[0];
  const sesiQuery = useQuery({
    queryKey: ['weigh-sessions', komunitasIdSesi, 'antrean', dariSesi, sampaiSesi],
    queryFn: () => api<DaftarSesiRingkas>(`/komunitas/${komunitasIdSesi}/weigh-sessions`, { query: { from: dariSesi, to: sampaiSesi } }),
    enabled: pengurus && persesi && !!komunitasIdSesi && kunciSesi.length > 0
  });
  const tandaiSesi = useMutation({
    mutationFn: (tanggal: string) => api(`/komunitas/${komunitasIdSesi}/weigh-sessions/${tanggal}/check`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['weigh-sessions'] });
      void queryClient.invalidateQueries({ queryKey: ['weigh-session-detail'] });
      toast.success('Sesi ditandai sudah dicek');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menandai sesi')
  });

  if (hasilMassal) {
    const sebagian = hasilMassal.failed > 0;
    const total = hasilMassal.verified + hasilMassal.failed;
    const gagalIds = hasilMassal.baris.filter((b) => !b.ok).map((b) => b.id);
    const pesanGagal = Array.from(new Set(hasilMassal.baris.flatMap((b) => (b.pesan ? [b.pesan.replace(/[.\s]+$/, '')] : []))));
    const masukKe = hasilMassal.modeBerhasil.rupiah && hasilMassal.modeBerhasil.poin ? 'tabungan dan poin anggota' : hasilMassal.modeBerhasil.rupiah ? 'tabungan anggota' : 'poin anggota';
    // Pengurus 1.0: baris berhasil dulu, baris gagal di akhir (92476).
    const barisUrut = pengurus ? [...hasilMassal.baris.filter((b) => b.ok), ...hasilMassal.baris.filter((b) => !b.ok)] : hasilMassal.baris;
    return (
      <>
        {pengurus ? <AppBarAntrean1 judul="Antrean" /> : <AppBarTabUtama1 judul="Verifikasi" subjudul={`Setoran dari petugas lain · ${membership?.komunitasName ?? ''}`} />}
        <div className="px-4 pt-2">
          <KartuHasil1
            varian={sebagian ? 'sebagian' : 'sukses'}
            judul={sebagian ? `${hasilMassal.verified} dari ${total} setoran berhasil` : `${hasilMassal.verified} setoran terverifikasi`}
            keterangan={
              sebagian
                ? pengurus
                  ? // 92476: imbalan yang masuk, alasan dari server, lalu nasib setoran yang gagal.
                    [
                      hasilMassal.verified > 0 && hasilMassal.imbalanBerhasil ? `${hasilMassal.imbalanBerhasil} masuk ke anggota.` : null,
                      `${hasilMassal.failed} setoran gagal${pesanGagal.length ? `: ${pesanGagal.join('; ')}` : ''}.`,
                      'Setoran itu tetap menunggu verifikasi dan saldo serta poinnya tidak berubah.'
                    ]
                      .filter(Boolean)
                      .join(' ')
                  : 'Setoran yang gagal tetap menunggu verifikasi dan saldo serta poinnya tidak berubah. Alasan dari server ada di baris yang gagal.'
                : pengurus
                  ? `${hasilMassal.kgBerhasil} sudah masuk ke ${masukKe}.`
                  : hasilMassal.rincianPetugas
            }
            aksi={
              <div className="flex flex-col gap-2.5">
                {sebagian ? (
                  <Tombol1
                    disabled={massal.isPending}
                    onClick={() => {
                      setHasilMassal(null);
                      massal.mutate(gagalIds);
                    }}
                  >
                    {massal.isPending ? 'Memproses...' : `Coba lagi yang gagal (${hasilMassal.failed})`}
                  </Tombol1>
                ) : null}
                <Tombol1 varian={sebagian ? 'garis' : 'primer'} onClick={() => setHasilMassal(null)}>
                  {pengurus ? 'Kembali ke Antrean' : 'Kembali ke Verifikasi'}
                </Tombol1>
              </div>
            }
          >
            <ul className="flex flex-col gap-2.5">
              {barisUrut.map((b) => (
                <li key={b.id} className="flex flex-col gap-0.5">
                  {pengurus ? (
                    <BarisRincian1 label={b.nama}>{b.ok ? b.ringkasPts || 'Terverifikasi' : 'Gagal diverifikasi'}</BarisRincian1>
                  ) : (
                    <>
                      <BarisRincian1 label={b.nama}>{b.ok ? b.ringkas || 'Terverifikasi' : <span className="text-bahaya-600">Gagal diverifikasi</span>}</BarisRincian1>
                      {b.pesan ? <p className="text-sm text-bahaya-600">{b.pesan}</p> : null}
                    </>
                  )}
                </li>
              ))}
              {pengurus && !sebagian && hasilMassal.totalBerhasil ? (
                <li>
                  <BarisRincian1 label="Total">{hasilMassal.totalBerhasil}</BarisRincian1>
                </li>
              ) : null}
            </ul>
            {!pengurus && sebagian && hasilMassal.ringkasBerhasil ? <p className="mt-2 text-sm text-tinta-500">Berhasil: {hasilMassal.ringkasBerhasil}</p> : null}
          </KartuHasil1>
        </div>
      </>
    );
  }

  if (pengurus && hasil) {
    return (
      <>
        <AppBarAntrean1 judul="Antrean" />
        <div className="px-4 pt-2">
          <KartuHasil1
            varian={hasil.jenis === 'terverifikasi' ? 'sukses' : 'ditolak'}
            judul={hasil.jenis === 'terverifikasi' ? 'Setoran terverifikasi' : 'Setoran ditolak'}
            keterangan={
              hasil.jenis === 'terverifikasi'
                ? [hasil.tabungan && hasil.poin ? 'Nilai sudah masuk ke tabungan dan poin anggota.' : hasil.tabungan ? 'Nilai sudah masuk ke tabungan anggota.' : hasil.poin ? 'Poin sudah masuk ke saldo poin anggota.' : null]
                    .filter(Boolean)
                    .join(' ') || undefined
                : `Alasan: ${(hasil.alasan ?? '').replace(/[.\s]+$/, '')}. Anggota menerima pemberitahuan beserta alasannya.`
            }
            aksi={<Tombol1 onClick={() => setHasil(null)}>Kembali ke Antrean</Tombol1>}
          >
            {/* 87416 dan 88173: nama anggota dengan chip kode dan jenis; lalu imbalan yang masuk (Terverifikasi) atau "Tidak berubah" (Ditolak). */}
            <div className="flex flex-col gap-2">
              <BarisRincian1 label={hasil.nama}>
                <span className="inline-flex items-center gap-2">
                  {hasil.kode ? <ChipKode kode={hasil.kode} /> : null}
                  {hasil.jenisTeks}
                </span>
              </BarisRincian1>
              {hasil.jenis === 'terverifikasi' ? (
                <>
                  {hasil.tabungan ? <BarisRincian1 label="Tabungan anggota">{hasil.tabungan}</BarisRincian1> : null}
                  {hasil.poin ? <BarisRincian1 label="Poin anggota">{hasil.poin}</BarisRincian1> : null}
                </>
              ) : (
                <BarisRincian1 label="Saldo dan poin">Tidak berubah</BarisRincian1>
              )}
            </div>
          </KartuHasil1>
        </div>
      </>
    );
  }

  return (
    <>
      {pengurus ? (
        <AppBarAntrean1 judul="Antrean" />
      ) : (
        <AppBarTabUtama1 judul="Verifikasi" subjudul={`Setoran dari petugas lain · ${membership?.komunitasName ?? ''}`} />
      )}

      <div className={`flex flex-col gap-3 px-4 pt-1 ${idDipilih.length > 0 ? 'pb-64' : 'pb-4'}`}>
        {pengurus ? (
          <TabSub1<TabId>
            label="Status setoran"
            nilai={tab}
            onUbah={(t) => {
              setTab(t);
              setCari('');
              setPakaiTanggal(false);
              setTanggal('');
            }}
            pilihan={[
              { id: 'menunggu', label: 'Menunggu' },
              { id: 'terverifikasi', label: 'Terverifikasi' }
            ]}
          />
        ) : null}

        {!pengurus && hasil ? (
          <Banner1 varian="sukses" judul={hasil.jenis === 'terverifikasi' ? 'Setoran terverifikasi' : `Setoran ${hasil.nama} ditolak`}>
            <p className="font-normal">
              {hasil.jenis === 'ditolak' && hasil.rincianTolak ? hasil.rincianTolak : `${hasil.nama}. ${hasil.ringkas}`}
            </p>
          </Banner1>
        ) : !pengurus ? (
          <Banner1 varian="info">
            Setoran dicek oleh petugas lain (diatur Pengurus). Setoran dari petugas lain perlu Anda cek.
          </Banner1>
        ) : null}

        {pengurus && !persesi && !dimuat && !gagal && semua.length > 0 ? (
          // Kartu ringkasan Antrean (82707): hitungan, kg, nilai. Tombol "Pilih banyak" dihapus (keputusan pemilik 10 Des 2026): kotak centang selalu tampil.
          <div className="flex items-center justify-between gap-3 rounded-r1-20 bg-kartu p-3 pl-4 shadow-r1-kartu">
            <div className="min-w-0">
              <p className="text-xl font-bold leading-6 text-tinta-900">
                {daftar.hasNextPage && !disaring ? `${jumlahTotal} setoran` : `${disaring ? items.length : jumlahTotal} setoran · ${formatKg(ringkasanKg)} kg`}
              </p>
              <p className="text-sm text-tinta-500">
                {daftar.hasNextPage && !disaring
                  ? `${semua.length} pertama sudah dimuat`
                  : adaRupiah && adaPoin
                    ? `Rp ${formatRupiah(ringkasanRp)} · ${ptsTeks(ringkasanPoin)}`
                    : adaRupiah
                      ? `Rp ${formatRupiah(ringkasanRp)} · hanya rupiah`
                      : adaPoin
                        ? `${ptsTeks(ringkasanPoin)} · hanya poin`
                        : 'Menurut data yang tampil'}
              </p>
            </div>
          </div>
        ) : null}

        {/* Bilah filter dan pencarian (node 37240): jarak kolom cari ke baris chip 10 (gap-2.5), bukan 12 seperti jarak antarbagian halaman. */}
        <div className={cn('flex flex-col', pengurus ? 'gap-2' : 'gap-2.5')}>
          <div className={cn('flex items-center gap-2.5 rounded-[18px] border border-pasir-200 bg-kartu px-[15px] focus-within:ring-2 focus-within:ring-hutan-700', pengurus ? 'h-11' : 'h-[52px]')}>
            {/* Ikon cari (node 37242) berada 1,5 px di kanan padding kolom. */}
            <Search className="relative left-[1.5px] h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />
            <label htmlFor="cari-setoran" className="sr-only">
              Cari nama atau nomor anggota
            </label>
            <input
              id="cari-setoran"
              type="search"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari nama atau nomor anggota"
              className="min-w-0 flex-1 bg-transparent text-base text-tinta-900 placeholder:text-tinta-500 focus:outline-none"
            />
            {cari ? (
              <button
                type="button"
                onClick={() => setCari('')}
                aria-label="Hapus pencarian"
                className="-mr-3 flex h-11 w-11 items-center justify-center text-tinta-500"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Chip1
              aktif={!pakaiTanggal && !persesi && !baru}
              onClick={() => {
                setPakaiTanggal(false);
                setPersesi(false);
                setBaru(false);
              }}
            >
              {pengurus ? 'Semua setoran' : `Semua ${dimuat || gagal ? '' : (daftar.data?.pages[0]?.total ?? 0)}`.trim()}
            </Chip1>
            {!pengurus ? (
              // "Baru" dari isNew BE. Hitungannya hanya dari setoran yang sudah dimuat.
              <Chip1
                aktif={baru}
                onClick={() => {
                  setBaru((v) => !v);
                  setPakaiTanggal(false);
                }}
              >
                {`Baru ${dimuat || gagal ? '' : jumlahBaru}`.trim()}
              </Chip1>
            ) : null}
            {/* Petugas: "Per sesi" tercakup oleh tombol "Verifikasi semua dalam sesi ini" di bawah daftar. */}
            {pengurus && tab === 'menunggu' ? (
              <Chip1
                aktif={persesi}
                onClick={() => {
                  setPersesi((v) => !v);
                  setPakaiTanggal(false);
                }}
              >
                Per sesi
              </Chip1>
            ) : null}
            <Chip1
              aktif={pakaiTanggal}
              onClick={() => {
                setPakaiTanggal((v) => !v);
                setPersesi(false);
                setBaru(false);
              }}
            >
              {pengurus ? 'Tanggal' : 'Per tanggal'}
            </Chip1>
            {pakaiTanggal ? (
              <>
                <label htmlFor="filter-tanggal" className="sr-only">
                  Tanggal timbang
                </label>
                <input
                  id="filter-tanggal"
                  type="date"
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="h-11 rounded-full bg-kartu px-4 text-sm font-bold text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                />
              </>
            ) : null}
          </div>
        </div>

        {dimuat ? <MemuatBaris1 label="Memuat setoran" jumlah={pengurus ? 6 : 5} tinggi={pengurus ? 84 : 68} /> : null}
        {gagal ? (
          <KeadaanGagal1
            judul={pengurus ? 'Antrean setoran gagal dimuat' : 'Daftar setoran belum bisa dimuat'}
            keterangan={pengurus ? 'Data setoran tidak hilang. Ini masalah koneksi, coba lagi sebentar lagi.' : 'Periksa koneksi internet, lalu coba lagi. Pilihan Anda tidak hilang.'}
            onCobaLagi={() => void daftar.refetch()}
          />
        ) : null}

        {!dimuat && !gagal && items.length === 0 ? (
          disaring ? (
            <KeadaanKosong1
              judul="Tidak ada setoran yang cocok"
              keterangan="Ubah kata pencarian atau tanggal."
              aksi={
                <Tombol1
                  varian="garis"
                  onClick={() => {
                    setCari('');
                    setPakaiTanggal(false);
                    setTanggal('');
                    setBaru(false);
                  }}
                >
                  Hapus pencarian
                </Tombol1>
              }
            />
          ) : tab === 'menunggu' ? (
            <>
              <KeadaanKosong1
                judul={pengurus ? 'Semua beres' : 'Tidak ada setoran yang perlu dicek'}
                keterangan={pengurus ? 'Tidak ada setoran yang menunggu verifikasi.' : 'Semua setoran dari petugas lain sudah dicek. Terima kasih.'}
              />
              {/* Pengurus 1.0 (89010): tombol di luar kartu. */}
              {pengurus ? (
                <Tombol1 varian="garis" onClick={() => setTab('terverifikasi')}>
                  Lihat riwayat setoran
                </Tombol1>
              ) : null}
            </>
          ) : (
            <>
              <KeadaanKosong1 judul="Belum ada setoran terverifikasi" keterangan="Setoran yang sudah terverifikasi akan tampil di sini." />
              {/* Pengurus 1.0 (94538): tombol di luar kartu. */}
              <Tombol1 varian="garis" onClick={() => setTab('menunggu')}>
                Lihat setoran menunggu
              </Tombol1>
            </>
          )
        ) : null}

        {!dimuat && !gagal && !persesi ? <ul className="flex flex-col gap-3">{items.map((t) => renderBaris(t))}</ul> : null}

        {!dimuat && !gagal && persesi
          ? kelompokSesi.map((g) => {
              const dapat = g.items.filter(dapatDiproses);
              const sesi = sesiQuery.data?.items.find((x) => x.date === g.kunci);
              const berubah = !!sesi?.checked && sesi.changedAfterCheck;
              const sudahDicek = !!sesi?.checked && !sesi.changedAfterCheck;
              return (
                <section key={g.kunci} aria-label={`Sesi ${g.judul}`} className="flex flex-col gap-3">
                  {/* Kartu sesi (83042, 89610): tanggal, status cek sesi, hitungan, lalu nilai kelompok ini. */}
                  <div className="rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-lg font-bold leading-6 text-tinta-900">{g.judul}</p>
                      <Lencana1 varian={sudahDicek ? 'terverifikasi' : 'menunggu'} className="shrink-0">
                        {sudahDicek ? 'Sudah dicek' : berubah ? 'Berubah setelah dicek' : 'Belum dicek'}
                      </Lencana1>
                    </div>
                    <p className="pt-1 text-sm text-tinta-500">
                      {sesi
                        ? `${sesi.submittedCount} menunggu · ${sesi.memberCount} nasabah · ${kg2(sesi.totalWeightKg)} kg`
                        : `${g.items.length} menunggu · ${kg2(sumKg(g.items))} kg`}
                    </p>
                    <p className="pt-0.5 text-base font-bold text-tinta-900">{nilaiRingkas(g.items, false)}</p>
                  </div>
                  {berubah ? (
                    <Banner1 varian="info">Ada setoran baru atau perubahan setelah sesi ditandai dicek. Periksa ulang lalu tandai kembali bila cocok.</Banner1>
                  ) : null}
                  <ul className="flex flex-col gap-3">{g.items.map((t) => renderBaris(t, false))}</ul>
                  <Tombol1 disabled={dapat.length === 0 || massal.isPending} onClick={() => setKonfirmMassal(dapat.map((t) => t.id))}>
                    Verifikasi semua di sesi ini ({dapat.length})
                  </Tombol1>
                  {!sudahDicek ? (
                    <>
                      <Tombol1 varian="teks" disabled={tandaiSesi.isPending} onClick={() => tandaiSesi.mutate(g.kunci)}>
                        {berubah ? 'Tandai dicek ulang' : 'Tandai sesi sudah dicek'}
                      </Tombol1>
                      <p className="text-center text-xs text-tinta-500">Hanya penanda, tidak mengubah saldo atau poin.</p>
                    </>
                  ) : null}
                </section>
              );
            })
          : null}

        {/* Petugas 1.0 (34020): "Verifikasi semua dalam sesi ini" = alur "Per sesi" yang sama (kelompok tanggal timbang, konfirmasi massal yang sama) untuk sesi terbaru pada daftar. */}
        {(!pengurus || (tab === 'menunggu' && !persesi)) && !dimuat && !gagal && idDipilih.length === 0 && sesiTerbaru ? (
          <Tombol1 varian="garis" disabled={dapatSesiTerbaru.length === 0 || massal.isPending} onClick={() => setKonfirmMassal(dapatSesiTerbaru.map((t) => t.id))}>
            Verifikasi semua dalam sesi ini<span className="sr-only"> ({sesiTerbaru.judul}, {dapatSesiTerbaru.length} setoran)</span>
          </Tombol1>
        ) : null}

        {pengurus && daftar.hasNextPage && !dimuat && !gagal && !persesi ? (
          <p className="text-center text-sm text-tinta-500">
            Menampilkan {semua.length} dari {jumlahTotal} setoran
          </p>
        ) : null}
        {daftar.hasNextPage && !dimuat && !gagal ? (
          <Tombol1 varian="garis" disabled={daftar.isFetchingNextPage} onClick={() => void daftar.fetchNextPage()}>
            {daftar.isFetchingNextPage ? 'Memuat...' : 'Muat lebih banyak'}
          </Tombol1>
        ) : null}
        {daftar.isError && daftar.data ? <Banner1 varian="galat">Sebagian data gagal dimuat. Coba lagi sebentar lagi.</Banner1> : null}
      </div>

      {/* Bilah pilih Petugas 1.0 (36183), dipakai juga Pengurus di tab Menunggu (keputusan pemilik 10 Des 2026): sticky di atas menu bawah, hanya saat ada yang dipilih. */}
      {!hasilMassal && !dimuat && !gagal && idDipilih.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-md flex-col gap-2 rounded-t-r1-28 bg-kartu px-4 pb-[calc(84px+36px+env(safe-area-inset-bottom))] pt-3 shadow-r1-bilah">
          {/* Latar bilah menerus ke belakang menu bawah (sudut bulat menu tidak menyisakan celah); padding bawah = tinggi menu + 36 px tonjolan tombol Catat (umpan balik pemilik 10 Des). */}
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-base font-bold text-tinta-900">{idDipilih.length} dipilih</p>
            <p className="text-sm text-tinta-500">{nilaiRingkas(txDipilih, false)}</p>
          </div>
          <div className="flex gap-2.5">
            {/*
              Tolak massal tidak ada: POST /waste-transactions/bulk-status hanya menerima status VERIFIED.
              Tolak aktif hanya bila tepat 1 setoran dipilih (memakai alur tolak satu setoran: PATCH /waste-transactions/:id/status dengan alasan).
            */}
            <Tombol1
              varian="garis"
              className="flex-1 px-4"
              disabled={idDipilih.length !== 1 || ubahStatus.isPending}
              aria-describedby={idDipilih.length > 1 ? 'bantuan-tolak-massal' : undefined}
              onClick={() => {
                setTolakLangsung(true);
                setTolak(true);
                buka(idDipilih[0]);
              }}
            >
              Tolak
            </Tombol1>
            <Tombol1 className="flex-1 px-4" disabled={massal.isPending} onClick={() => setKonfirmMassal(idDipilih)}>
              Verifikasi {idDipilih.length}
            </Tombol1>
          </div>
          {idDipilih.length > 1 ? (
            <p id="bantuan-tolak-massal" className="text-xs text-tinta-500">
              Tolak hanya untuk satu setoran. Pilih satu setoran untuk menolak.
            </p>
          ) : null}
          <button
            type="button"
            disabled={dapatSesiTerbaru.length === 0 || massal.isPending}
            onClick={() => setKonfirmMassal(dapatSesiTerbaru.map((t) => t.id))}
            className="flex h-11 items-center justify-center text-sm font-bold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:opacity-50"
          >
            Verifikasi semua dalam sesi ini
          </button>
        </div>
      ) : null}

      <DialogKonfirmasi1
        buka={konfirmMassal !== null}
        onTutup={() => setKonfirmMassal(null)}
        judul={`Verifikasi ${konfirmMassal?.length ?? 0} setoran?`}
        isi={(() => {
          const daftarKonfirm = semua.filter((t) => konfirmMassal?.includes(t.id));
          const poinAda = daftarKonfirm.some((t) => showsPoints(t.rewardDisplay));
          const rupiahAda = daftarKonfirm.some((t) => showsRupiah(t.rewardDisplay));
          if (!pengurus) {
            const imbalan = kalimatImbalan(daftarKonfirm);
            return [`${namaGabung(daftarKonfirm)}.`, imbalan ? `${imbalan}.` : null, 'Setoran yang tidak lolos tetap menunggu dan alasannya ditampilkan.'].filter(Boolean).join(' ');
          }
          // 84665: total kg, imbalan yang masuk, lalu catatan hitung server.
          return [
            `Total ${formatKg(sumKg(daftarKonfirm))} kg.`,
            kalimatMasuk(
              daftarKonfirm.reduce((s2, t) => s2 + (showsRupiah(t.rewardDisplay) ? t.totalValue : 0), 0),
              daftarKonfirm.reduce((s2, t) => s2 + poinItem(t), 0),
              rupiahAda,
              poinAda
            ) || null,
            'Nilai dihitung server dari katalog pada tanggal timbang.'
          ]
            .filter(Boolean)
            .join(' ');
        })()}
        labelYa="Ya, verifikasi"
        labelBatal="Batal"
        sibuk={massal.isPending}
        onYa={() => konfirmMassal && massal.mutate(konfirmMassal)}
      />

      <SheetBawah1
        buka={!!terpilih && !konfirmasi && !tolakTampil}
        onTutup={() => {
          setTerpilih(null);
          setTolak(false);
          setTolakLangsung(false);
        }}
        judul={tx ? judulSheet : 'Rincian setoran'}
        judulTersembunyi={pengurusTerverifikasi}
        deskripsi={tx ? deskripsiSheet : undefined}
      >
        {rinci.isLoading ? (
          pengurus ? (
            // Memuat (87930): kerangka kartu rincian dan teks "Memuat rincian setoran...".
            <>
              <MemuatBaris1 label="Memuat rincian setoran" jumlah={2} tinggi={110} />
              <p aria-hidden="true" className="text-center text-sm text-tinta-500">
                Memuat rincian setoran...
              </p>
            </>
          ) : (
            <MemuatBaris1 label="Memuat rincian" jumlah={3} tinggi={24} />
          )
        ) : null}
        {rinci.isError ? (
          <KeadaanGagal1
            judul={pengurus ? 'Rincian setoran belum bisa dimuat' : 'Rincian gagal dimuat'}
            keterangan={pengurus ? 'Data setoran tidak hilang. Ini masalah koneksi, coba lagi sebentar lagi.' : 'Coba lagi sebentar lagi.'}
            onCobaLagi={() => void rinci.refetch()}
          />
        ) : null}
        {!tx && pengurus ? (
          <Tombol1 varian="teks" onClick={() => setTerpilih(null)}>
            Tutup
          </Tombol1>
        ) : null}
        {tx ? (
          <>
            {pengurusTerverifikasi ? (
              // Rincian setoran terverifikasi (82680): kartu nama + status, kode anggota dan komunitas, lalu baris rincian.
              <div className="flex flex-col gap-3 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 text-lg font-bold leading-6 text-tinta-900">{tx.anggotaName ?? 'Tanpa nama anggota'}</p>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <Lencana1 varian="terverifikasi" className="shrink-0">
                      {TRANSACTION_STATUS_LABEL.VERIFIED}
                    </Lencana1>
                    {/* Setoran terkunci (107947): lencana netral di bawah status. */}
                    {setoranTerkunci ? <Lencana1 varian="netral" className="shrink-0">Sudah masuk penyelesaian</Lencana1> : null}
                  </div>
                </div>
                {tx.memberCode || tx.komunitasName ? (
                  <p className="border-b border-pasir-200 pb-3 text-sm text-tinta-500">{[tx.memberCode, tx.komunitasName].filter(Boolean).join(' · ')}</p>
                ) : null}
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      {kodeSheet ? <ChipKode kode={kodeSheet} /> : null}
                      <span className="min-w-0 text-tinta-900">{tx.lines.length === 1 ? tx.lines[0].material : wasteTypeLabel(tx)}</span>
                    </span>
                    <span className="shrink-0 font-bold text-tinta-900">{kg2(tx.totalWeightKg)} kg</span>
                  </div>
                  {showsRupiah(tx.rewardDisplay) ? <BarisRincian1 label="Nilai setoran">{`Rp ${formatRupiah(Number(tx.totalValue))}`}</BarisRincian1> : null}
                  {setoranTerkunci && typeof uangDibagikan === 'number' ? (
                    <BarisRincian1 label="Uang dibagikan dari bank sampah">
                      <span className="text-hutan-700">{`Rp ${formatRupiah(uangDibagikan)}`}</span>
                    </BarisRincian1>
                  ) : null}
                  {showsPoints(tx.rewardDisplay) && tx.pointsAwarded ? <BarisRincian1 label="Poin anggota">{ptsTeks(tx.pointsAwarded)}</BarisRincian1> : null}
                  <BarisRincian1 label="Ditimbang">{tanggalHari(depositDate(tx))}</BarisRincian1>
                  <BarisRincian1 label="Dicatat oleh">{recorderName(tx) ? `${recorderName(tx)}${tx.recordedByRole ? ` · ${KOMUNITAS_ROLE_LABEL[tx.recordedByRole]}` : ''}` : tx.selfReported ? 'Lapor mandiri' : 'Tidak tercatat'}</BarisRincian1>
                  {tx.verifiedByName ? <BarisRincian1 label="Diverifikasi oleh">{tx.verifiedByName}</BarisRincian1> : null}
                </div>
              </div>
            ) : (
              <>
                <div className="flex justify-center">
                  <Lencana1 varian={tx.status === 'VERIFIED' ? 'terverifikasi' : tx.status === 'REJECTED' ? 'ditolak' : 'menunggu'}>
                    {TRANSACTION_STATUS_LABEL[tx.status] ?? tx.status}
                  </Lencana1>
                </div>
                <div className="flex flex-col gap-2.5">
                  <BarisRincian1 label="Dicatat oleh">
                    {recorderLabel(tx) ?? (tx.selfReported ? 'Lapor mandiri' : 'Tidak tercatat')}
                  </BarisRincian1>
                  <BarisRincian1 label="Tanggal timbang">{pengurus ? tanggalHari(depositDate(tx)) : formatDate(depositDate(tx))}</BarisRincian1>
                  {pengurus && tx.lines.length === 1 ? (
                    // Satu jenis (85357): chip kode + nama jenis, berat, harga satuan yang disalin saat simpan.
                    <>
                      <BarisRincian1 label="Jenis">
                        <span className="inline-flex items-center gap-2">
                          {kodeSheet ? <ChipKode kode={kodeSheet} /> : null}
                          {tx.lines[0].material}
                        </span>
                      </BarisRincian1>
                      <BarisRincian1 label="Berat">{formatKg(tx.totalWeightKg)} kg</BarisRincian1>
                      {showsRupiah(tx.rewardDisplay) ? (
                        <BarisRincian1 label="Harga (disalin saat simpan)">
                          {Number(tx.lines[0].unitPrice) <= 0
                            ? 'Belum bisa dinilai'
                            : `Rp ${formatRupiah(Number(tx.lines[0].unitPrice))}/${tx.lines[0].uom.toLowerCase()}`}
                        </BarisRincian1>
                      ) : null}
                    </>
                  ) : (
                    <>
                      {tx.lines.map((l) => (
                        <BarisRincian1 key={l.id} label={l.material}>
                          {formatQty(l.qty, l.uom)} {l.uom}
                          {showsRupiah(tx.rewardDisplay)
                            ? Number(l.unitPrice) <= 0
                              ? ' · belum bisa dinilai'
                              : ` × Rp ${formatRupiah(Number(l.unitPrice))}`
                            : ''}
                        </BarisRincian1>
                      ))}
                      <BarisRincian1 label="Berat">{formatKg(tx.totalWeightKg)} kg</BarisRincian1>
                    </>
                  )}
                  <BarisRincian1 label="Nilai">
                    {[
                      showsRupiah(tx.rewardDisplay)
                        ? tx.hasUnpricedLines && Number(tx.totalValue) === 0
                          ? 'Belum bisa dinilai'
                          : `Rp ${formatRupiah(Number(tx.totalValue))}`
                        : null,
                      showsPoints(tx.rewardDisplay) && (tx.pointsAwarded || (tx.status === 'SUBMITTED' && tx.anggotaName))
                        ? `${tx.status === 'VERIFIED' || pengurus ? '' : '± '}${formatRupiah(tx.pointsAwarded || depositPointsEstimate(Number(tx.totalWeightKg), pointsPerKg, keaktifanPoints))} ${pengurus ? 'pts' : 'poin'}`
                        : null
                    ]
                      .filter(Boolean)
                      .join(' · ') || '-'}
                  </BarisRincian1>
                  {tx.notes ? <BarisRincian1 label="Catatan">{tx.notes}</BarisRincian1> : null}
                  {tx.status === 'REJECTED' ? (
                    <BarisRincian1 label="Alasan ditolak">
                      {tx.rejectionReason ?? (tx.metadata?.rejection as { reason?: string } | undefined)?.reason ?? '-'}
                    </BarisRincian1>
                  ) : null}
                </div>
              </>
            )}

            {tx.status === 'SUBMITTED' && alasanNonaktif ? (
              <Banner1 varian="info">
                <span id="alasan-nonaktif-1">{alasanNonaktif}</span>
                {perluPetugas ? (
                  <>
                    <span className="mt-1 block">Komunitas Anda belum punya {labelPetugas}, jadi setoran ini akan terus menunggu.</span>
                    <Link href="/app/anggota?peran=petugas" className="mt-2 inline-flex min-h-11 items-center font-bold text-hutan-700 underline underline-offset-2">
                      Tambah {labelPetugas}
                    </Link>
                  </>
                ) : null}
              </Banner1>
            ) : null}
            {tx.status === 'SUBMITTED' && !alasanNonaktif && tx.selfRecorded ? (
              <Banner1 varian="info">
                {pengurus
                  ? // 86592: pencatat memverifikasi dirinya tidak boleh; yang lain yang memproses.
                    `Setoran ini dicatat ${tx.recordedByRole ? KOMUNITAS_ROLE_LABEL[tx.recordedByRole] : 'staf'} untuk dirinya sendiri; hanya ${labelPengurus} yang bisa memverifikasinya.`
                  : `Setoran ini dicatat ${recorderName(tx) ? `oleh ${recorderName(tx)} ` : ''}untuk dirinya sendiri; Anda yang bisa memverifikasinya. Periksa berat dan nilainya dengan teliti.`}
              </Banner1>
            ) : null}
            {setoranTerkunci ? (
              <>
                <Banner1 varian="info">Setoran ini sudah masuk penyelesaian bank sampah. Batalkan penyelesaiannya dulu.</Banner1>
                {penyelesaianKunci ? (
                  <Link
                    href={`/app/pendataan/setoran-bank?penyelesaian=${penyelesaianKunci.id}`}
                    className="flex min-h-12 items-center justify-between gap-2 rounded-r1-16 border border-pasir-200 bg-kartu px-4 text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                  >
                    <span>Lihat penyelesaian {tanggalHari(new Date(penyelesaianKunci.confirmedAt))}</span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-tinta-500" aria-hidden="true" />
                  </Link>
                ) : null}
              </>
            ) : null}
            {pengurusTerverifikasi && bisaEdit && !setoranTerkunci ? (
              <Banner1 varian="info">
                Koreksi dan hapus setoran terverifikasi hanya bisa dilakukan {labelPengurus}. {tx.isCorrected ? 'Setoran ini pernah dikoreksi.' : 'Setoran ini belum pernah dikoreksi.'}
              </Banner1>
            ) : null}

            <div className="sticky -bottom-8 -mx-6 -mb-8 flex flex-col gap-2 bg-kartu px-6 pb-8 pt-2">
              {/* Staf selain Pengurus: tombol nonaktif disembunyikan karena alasannya sudah di Banner1. Pengurus 1.0 (86933): tombol tetap tampil, nonaktif. */}
              {tx.status === 'SUBMITTED' && (!alasanNonaktif || pengurus) ? (
                <>
                  <Tombol1
                    disabled={!bisaVerifikasi || ubahStatus.isPending}
                    aria-describedby={alasanNonaktif ? 'alasan-nonaktif-1' : undefined}
                    onClick={() => setKonfirmasi(true)}
                  >
                    Verifikasi setoran ini
                  </Tombol1>
                  <Tombol1
                    varian="bahaya"
                    disabled={!bisaVerifikasi || ubahStatus.isPending}
                    aria-describedby={alasanNonaktif ? 'alasan-nonaktif-1' : undefined}
                    onClick={() => setTolak(true)}
                  >
                    {pengurus ? 'Tolak' : 'Tolak setoran'}
                  </Tombol1>
                </>
              ) : null}
              {bisaEdit && tx.status === 'VERIFIED' ? (
                <>
                  {/* Rincian setoran terverifikasi (node 82680): Hapus (hanya PENGURUS, aturan BE) dan Koreksi berdampingan. Hapus disembunyikan bila setelan komunitas melarang. */}
                  {!pengurusTerverifikasi ? <Banner1 varian="info">Koreksi dan hapus setoran terverifikasi hanya bisa dilakukan {labelPengurus}.</Banner1> : null}
                  <div className="flex gap-2.5">
                    {pengurusCanDeleteDeposits ? (
                      <Tombol1
                        varian="bahaya"
                        className={cn('flex-1 px-2', setoranTerkunci && 'aria-disabled:border-krem-200 aria-disabled:text-tinta-500')}
                        disabled={setoranTerkunci}
                        onClick={() => router.push(`/app/pendataan/koreksi/${tx.id}?aksi=hapus`)}
                      >
                        Hapus setoran
                      </Tombol1>
                    ) : null}
                    <Tombol1 className={cn('flex-1 px-2', setoranTerkunci && 'aria-disabled:text-tinta-500')} disabled={setoranTerkunci} onClick={() => router.push(`/app/pendataan/koreksi/${tx.id}`)}>
                      Koreksi setoran
                    </Tombol1>
                  </div>
                </>
              ) : bisaEdit ? (
                <Tombol1 varian="garis" onClick={() => router.push(`/app/pendataan/koreksi/${tx.id}`)}>
                  Edit setoran
                </Tombol1>
              ) : null}
              <Tombol1 varian="teks" onClick={() => setTerpilih(null)}>
                Tutup
              </Tombol1>
            </div>
          </>
        ) : null}
      </SheetBawah1>

      {tx ? (
        <>
          <DialogKonfirmasi1
            buka={konfirmasi}
            onTutup={() => setKonfirmasi(false)}
            judul={pengurus ? 'Verifikasi setoran ini?' : 'Verifikasi setoran?'}
            isi={
              pengurus
                ? // 87217: "{nama}, {jenis} {kg} kg. Rp ... masuk tabungan dan ... pts masuk poin anggota."
                  [
                    `${tx.anggotaName ?? 'Tanpa nama anggota'}, ${jenisBerat(tx)}.`,
                    kalimatMasuk(Number(tx.totalValue), poinItem(tx), showsRupiah(tx.rewardDisplay), showsPoints(tx.rewardDisplay)) || null
                  ]
                    .filter(Boolean)
                    .join(' ')
                : [
                    showsPoints(tx.rewardDisplay) ? 'Poin dicairkan ke anggota.' : null,
                    // UL05: nilai dihitung dari harga item (Daftar Harga), bukan kurs.
                    showsRupiah(tx.rewardDisplay)
                      ? `Nilai kira-kira Rp ${formatRupiah(Number(tx.totalValue))} (dari harga item) dicatat untuk anggota.`
                      : null
                  ]
                    .filter(Boolean)
                    .join(' ') || 'Setoran ini akan ditandai terverifikasi.'
            }
            labelYa="Ya, verifikasi"
            sibuk={ubahStatus.isPending}
            onYa={() => ubahStatus.mutate({ id: tx.id, status: 'VERIFIED' })}
          />
          <DialogAlasan1
            buka={tolakTampil}
            onTutup={batalTolak}
            judul={tx.selfReported ? 'Tolak laporan setoran?' : `Tolak setoran ${tx.anggotaName ?? ''}?`.replace(' ?', '?')}
            isi={tx.selfReported ? 'Tulis alasan agar anggota yang melapor tahu apa yang perlu diperbaiki.' : pengurus ? 'Tulis alasan agar petugas yang mencatat tahu apa yang perlu diperbaiki.' : 'Tulis alasan agar yang mencatat tahu apa yang perlu diperbaiki.'}
            labelField="Alasan penolakan"
            keteranganLabel={pengurus ? `(wajib, maks ${ALASAN_MAKS})` : undefined}
            placeholder="Mis. berat tidak sesuai catatan kertas"
            maksimum={ALASAN_MAKS}
            labelAksi={pengurus ? 'Tolak' : 'Tolak setoran'}
            aksiPadat={pengurus}
            sibuk={ubahStatus.isPending}
            onKirim={(alasan) => ubahStatus.mutate({ id: tx.id, status: 'REJECTED', reason: alasan })}
          />
        </>
      ) : null}
    </>
  );
}
