'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import {
  AksiBawah1,
  AppBarAntrean1,
  AppBarDetail1,
  AppBarTabUtama1,
  Banner1,
  DialogKonfirmasi1,
  KeadaanGagal1,
  KeadaanKosong1,
  Lencana1,
  MemuatBaris1,
  SheetBawah1,
  TabSub1,
  Tombol1
} from '@/components/pwa-1';
import { AngkaNaik1 } from '@/components/pwa-1/angka-naik';
import { GrafikBatang1 } from '@/components/pwa-1/grafik-batang';
import { idBarisJenis1, StripKomposisi1, useSorotJenis1 } from '@/components/pwa-1/strip-komposisi';
import { TarikSegarkan1 } from '@/components/pwa-1/tarik-segarkan';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { ApiError } from '@/lib/api-client';
import { downloadCsv } from '@/lib/csv';
import { formatDateTime, formatNumber, formatRupiah } from '@/lib/format';
import { TRANSACTION_STATUS_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { SheetDihitungOleh1, teksDihitung, useKandidatDihitung, type CountedBy } from './dihitung-oleh';

/*
 * Rekap staf 1.0. Petugas 1.0 section 7 "Rekap sesi" (frame 38032 dan varian): satu sesi timbang dengan daftar nasabah, hanya baca.
 * Pengurus 1.0 section 14 "Rekap" (frame 105551 dan varian): ringkasan periode (GET komunitas/:id/rekap, hanya PENGURUS), daftar sesi, detail sesi.
 * Sesi: GET komunitas/:id/weigh-sessions dan /:date; tanda dicek: POST/DELETE .../:date/check (hanya PENGURUS).
 * Petugas boleh POST/DELETE .../:date/check dengan aturan empat-mata di BE (ditolak bila semua setoran sesi dicatat dirinya sendiri; hanya boleh membatalkan tanda miliknya); pesan galat BE ditampilkan apa adanya.
 * "Dihitung oleh" dan "Menunggu verifikasi" dibuat sejak BE 59ecdf6 (Pengurus tahap 4). Dulu tidak dibuat (tidak ada di BE): "Dihitung oleh", "Total di kertas" dan selisihnya. Poin per sesi/anggota tidak ada di respons sesi, jadi tidak ditampilkan di daftar sesi.
 * Pembaruan BE 5889a26: items[]/summary/detail memuat points dan pendingPoints (detail members[].points); Kartu Sesi menampilkan "Rp ... · n pts" dan detail memberi sub poin pada "Nilai katalog" sesuai mode imbalan.
 */

interface SesiItem {
  date: string;
  memberCount: number;
  transactionCount: number;
  submittedCount: number;
  verifiedCount: number;
  totalWeightKg: number;
  totalPcs: number;
  totalValue: number;
  checked: boolean;
  checkedAt: string | null;
  checkedByName: string | null;
  changedAfterCheck: boolean;
  /** Angka utama (totalWeightKg/totalPcs/totalValue) hanya setoran terverifikasi; yang menunggu verifikasi dipisah di pending*. */
  pendingCount?: number;
  pendingWeightKg?: number;
  pendingPcs?: number;
  pendingValue?: number;
  /** BE (points per sesi): poin EARN setoran terverifikasi; pendingPoints = poin setoran yang masih menunggu. */
  points?: number;
  pendingPoints?: number;
  countedBy?: CountedBy | null;
  countedByIsDefault?: boolean;
}
interface SesiDaftar {
  from: string | null;
  to: string | null;
  summary: { sessionCount: number; transactionCount: number; totalWeightKg: number; totalPcs: number; totalValue: number };
  items: SesiItem[];
}
interface BarisKode {
  sku: string;
  material: string;
  uom: string;
  qty: number;
  value: number;
}
interface BarisAnggota {
  anggotaMembershipId: string | null;
  anggotaName: string;
  memberCode: string | null;
  rtRw: string | null;
  transactionCount: number;
  statuses: string[];
  totalWeightKg: number;
  totalPcs: number;
  totalValue: number;
  items: BarisKode[];
  /** BE 97f2341: poin EARN tercatat (hanya setoran terverifikasi); pointsEstimated = masih ada setoran menunggu. */
  totalPoints?: number;
  pointsEstimated?: boolean;
}
interface PaperTotal {
  amount: number;
  updatedByName: string | null;
  updatedAt: string;
}
interface SesiDetail {
  komunitasName: string;
  date: string;
  memberCount: number;
  transactionCount: number;
  submittedCount: number;
  verifiedCount: number;
  totalWeightKg: number;
  totalPcs: number;
  totalValue: number;
  /** Setoran menunggu verifikasi (SUBMITTED), terpisah dari angka utama di atas. */
  pending?: { count: number; weightKg: number; pcs: number; value: number; points?: number };
  points?: number;
  pendingPoints?: number;
  countedBy?: CountedBy | null;
  countedByIsDefault?: boolean;
  check: { checked: boolean; checkedAt: string | null; checkedByName: string | null; checkedById?: string | null; changedAfterCheck: boolean };
  paperTotal?: PaperTotal | null;
  recorders: string[];
  verifiers: string[];
  byCode: BarisKode[];
  members: BarisAnggota[];
  csvRows: Array<{ date: string; anggotaName: string; memberCode: string; status: string; sku: string; material: string; qty: number; uom: string; value: number; recordedByName: string; verifiedByName: string }>;
}

function hariIniWib(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}
function geser(ymd: string, hari: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + hari)).toISOString().slice(0, 10);
}
function awalBulan(ymd: string): string {
  return `${ymd.slice(0, 7)}-01`;
}
function tglSesi(ymd: string): string {
  return new Date(`${ymd}T12:00:00+07:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
}
function tglPendek(ymd: string): string {
  return new Date(`${ymd}T12:00:00+07:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' });
}
function tglPanjang(ymd: string): string {
  return new Date(`${ymd}T12:00:00+07:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
}
function kg2(n: number): string {
  return new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}
function rp(n: number): string {
  return `Rp ${formatRupiah(n)}`;
}

/** "n setoran · x kg · Rp y" untuk baris "Menunggu verifikasi" (BE: pending / pendingCount, pendingWeightKg, pendingPcs, pendingValue). */
function ringkasMenunggu(n: number, kg: number, pcs: number, nilai: number, adaRupiah: boolean): string {
  return [`${formatNumber(n)} setoran`, kg > 0 || pcs === 0 ? `${kg2(kg)} kg` : null, pcs > 0 ? `${formatNumber(pcs)} pcs` : null, adaRupiah ? rp(nilai) : null].filter(Boolean).join(' · ');
}

function LencanaSesi1({ s, petugas = false }: { s: { checked: boolean; changedAfterCheck: boolean }; petugas?: boolean }) {
  if (!s.checked) return <Lencana1 varian="menunggu">{petugas ? 'Menunggu cek' : 'Belum dicek'}</Lencana1>;
  if (s.changedAfterCheck) return <Lencana1 varian="ditolak">Berubah setelah dicek</Lencana1>;
  return <Lencana1 varian="terverifikasi">{petugas ? 'Sesi sudah dicek' : 'Sudah dicek'}</Lencana1>;
}

/** Hitungan mode imbalan komunitas aktif: menentukan apakah Rupiah dan poin tampil. */
function useModeImbalan() {
  const { membership } = useActiveMembership();
  const { data } = useKomunitasDetail(membership?.komunitasId);
  const mode = data?.rewardDisplay;
  return { adaRupiah: mode ? showsRupiah(mode) : true, adaPoin: mode ? showsPoints(mode) : true };
}

function KartuAngka1({ label, nilai, sub }: { label: string; nilai: string; sub?: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-r1-16 border border-pasir-200 bg-kartu px-2.5 py-3">
      <p className="text-sm text-tinta-500">{label}</p>
      <p className="text-lg font-bold leading-[22px] text-hutan-700">{nilai}</p>
      {sub ? <p className="text-sm text-tinta-500">{sub}</p> : null}
    </div>
  );
}

/** Kartu / Ringkasan Sesi (node 105625, 106686): tanggal 16/700 dan lencana, ringkasan 14, nilai 16/700; tanpa garis, bayangan kartu. */
function KartuSesi1({ s, adaRupiah, onKlik }: { s: SesiItem; adaRupiah: boolean; onKlik: () => void }) {
  const { adaPoin } = useModeImbalan();
  // Frame 105625/106686: "Rp 503.000 · 27.000 pts"; hanya bagian yang sesuai mode imbalan.
  const nilaiSesi = [adaRupiah ? rp(s.totalValue) : null, adaPoin && s.points !== undefined ? `${formatNumber(s.points)} pts` : null].filter(Boolean).join(' · ');
  return (
    <button
      type="button"
      onClick={onKlik}
      aria-label={`Sesi ${tglSesi(s.date)}`}
      className="flex w-full flex-col gap-1.5 rounded-r1-20 bg-kartu p-4 text-left shadow-r1-kartu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-base font-bold leading-5 text-hutan-900">{tglSesi(s.date)}</span>
        <LencanaSesi1 s={s} />
      </span>
      <span className="whitespace-pre-line text-sm text-tinta-500">
        {`${formatNumber(s.memberCount)} nasabah · ${formatNumber(s.verifiedCount)} setoran · ${kg2(s.totalWeightKg)} kg${s.totalPcs > 0 ? ` + ${s.totalPcs} pcs` : ''}${(s.pendingCount ?? s.submittedCount) > 0 ? `\nMenunggu verifikasi: ${ringkasMenunggu(s.pendingCount ?? s.submittedCount, s.pendingWeightKg ?? 0, s.pendingPcs ?? 0, s.pendingValue ?? 0, adaRupiah)}` : ''}`}
      </span>
      {nilaiSesi ? <span className="text-base font-bold text-hutan-900">{nilaiSesi}</span> : null}
    </button>
  );
}

function statusAnggota(st: string[]): { label: string; varian: 'menunggu' | 'terverifikasi' | 'ditolak' } {
  if (st.includes('SUBMITTED')) return { label: TRANSACTION_STATUS_LABEL.SUBMITTED, varian: 'menunggu' };
  if (st.includes('VERIFIED')) return { label: TRANSACTION_STATUS_LABEL.VERIFIED, varian: 'terverifikasi' };
  return { label: TRANSACTION_STATUS_LABEL.REJECTED, varian: 'ditolak' };
}

function rincianAnggota(m: BarisAnggota): string {
  const jenis = m.items.length === 1 ? `${m.items[0].material} ${kg2(m.totalWeightKg)} kg` : `${m.items.length} jenis, ${kg2(m.totalWeightKg)} kg`;
  return [m.memberCode, jenis].filter(Boolean).join(' · ');
}

const BATAS_ANGGOTA = 5;

/**
 * Kartu "Total di kertas (opsional)" (Petugas 1.0 frame 38032, 38184, 37575).
 * Riwayat: dulu hanya FE (localStorage); kini tersimpan di server (PUT komunitas/:id/weigh-sessions/:date/paper-total, null bila dikosongkan).
 * Simpan otomatis setelah jeda ketik (~600 ms), saat blur, dan saat kartu ditutup. Galat simpan: pesan kecil, nilai tetap di layar.
 * Pasang dengan key={tanggal} supaya nilai awal (detail.paperTotal) dibaca ulang tiap sesi.
 */
function KartuKertas1({ komunitasId, tanggal, awal, totalAplikasi }: { komunitasId: string; tanggal: string; awal: PaperTotal | null; totalAplikasi: number }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [teks, setTeks] = useState(awal ? String(awal.amount) : '');
  const [oleh, setOleh] = useState<string | null>(awal?.updatedByName ?? null);
  const [galat, setGalat] = useState<string | null>(null);
  const [menyimpan, setMenyimpan] = useState(false);
  const terakhirTersimpan = useRef(awal ? String(awal.amount) : '');
  const nilaiTerkini = useRef(teks);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const simpan = useCallback(
    async (angka: string) => {
      if (angka === terakhirTersimpan.current) return;
      setMenyimpan(true);
      try {
        const res = await api<{ date: string; paperTotal: PaperTotal | null }>(`/komunitas/${komunitasId}/weigh-sessions/${tanggal}/paper-total`, {
          method: 'PUT',
          body: { amount: angka === '' ? null : Number(angka) }
        });
        terakhirTersimpan.current = angka;
        setGalat(null);
        setOleh(res.paperTotal?.updatedByName ?? null);
        void queryClient.invalidateQueries({ queryKey: ['weigh-session-detail'] });
      } catch (e) {
        setGalat(e instanceof ApiError ? e.message : 'Total di kertas belum tersimpan. Coba lagi.');
      } finally {
        setMenyimpan(false);
      }
    },
    [api, komunitasId, tanggal, queryClient]
  );
  const simpanSekarang = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    void simpan(nilaiTerkini.current);
  };
  // Kartu ditutup saat ada ketikan yang belum terkirim: kirim dulu.
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
        void simpan(nilaiTerkini.current);
      }
    },
    [simpan]
  );
  const ubah = (mentah: string) => {
    const angka = mentah.replace(/\D/g, '').slice(0, 12);
    setTeks(angka);
    nilaiTerkini.current = angka;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(simpanSekarang, 600);
  };
  const nilai = teks === '' ? null : Number(teks);
  const selisih = nilai === null ? 0 : Math.abs(Math.round(nilai) - Math.round(totalAplikasi));
  return (
    <section aria-label="Total di kertas" className="flex flex-col gap-3 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
      <label htmlFor="total-kertas" className="text-[17px] font-bold leading-[21px] text-tinta-900">
        Total di kertas (opsional)
      </label>
      <div className="flex h-12 items-center gap-2 rounded-r1-14 border border-pasir-200 bg-kartu px-3 focus-within:ring-2 focus-within:ring-hutan-700">
        <span aria-hidden="true" className="text-[15px] font-bold text-tinta-500">
          Rp
        </span>
        <input
          id="total-kertas"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Belum diisi"
          value={nilai === null ? '' : formatRupiah(nilai)}
          onChange={(e) => ubah(e.target.value)}
          onBlur={simpanSekarang}
          aria-describedby="total-kertas-info"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] font-bold text-tinta-900 placeholder:font-normal placeholder:text-tinta-500 focus:outline-none"
        />
      </div>
      <div className="flex items-center justify-between gap-3 text-[15px]">
        <span className="text-tinta-500">Total aplikasi</span>
        <span className="font-bold text-hutan-900">{rp(totalAplikasi)}</span>
      </div>
      {galat ? (
        <p role="alert" className="text-[13px] text-bahaya-600">
          {galat}
        </p>
      ) : oleh && !menyimpan ? (
        <p className="text-[13px] text-tinta-500">Disimpan · {oleh}</p>
      ) : null}
      <div id="total-kertas-info">
        {nilai === null ? (
          <p className="text-[13px] text-tinta-500">Isi bila buku Anda mencatat total. Selisih tidak menghalangi kirim.</p>
        ) : selisih > 0 ? (
          <Banner1 varian="peringatan" judul={`Selisih ${rp(selisih)}`}>
            Cek lagi angka di kertas. Sesi tetap bisa ditandai sudah dicek.
          </Banner1>
        ) : (
          <Banner1 varian="sukses">Cocok dengan hitungan aplikasi</Banner1>
        )}
      </div>
    </section>
  );
}

/**
 * Baris "Dihitung oleh" pada kartu sesi. Pengurus boleh mengubah (PUT .../:date/counted-by, null = kembali ke bawaan pencatat sesi);
 * Petugas hanya membaca. Daftar kandidat dimuat hanya saat sheet dibuka.
 */
function BarisDihitungOleh1({ detail, komunitasId, bisaUbah }: { detail: SesiDetail; komunitasId?: string; bisaUbah: boolean }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [buka, setBuka] = useState(false);
  const kandidat = useKandidatDihitung(komunitasId, bisaUbah && buka);
  const simpan = useMutation({
    mutationFn: (membershipId: string | null) => api(`/komunitas/${komunitasId}/weigh-sessions/${detail.date}/counted-by`, { method: 'PUT', body: { membershipId } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['weigh-sessions'] });
      void queryClient.invalidateQueries({ queryKey: ['weigh-session-detail'] });
      setBuka(false);
      toast.success('Dihitung oleh diperbarui');
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Gagal menyimpan "Dihitung oleh"')
  });
  return (
    <>
      <div className="flex items-start justify-between gap-3 text-sm">
        <span className="pt-3 text-tinta-500">Dihitung oleh</span>
        <span className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 text-right font-semibold text-hutan-900">
            {teksDihitung(detail.countedBy)}
            {detail.countedBy && detail.countedByIsDefault ? <span className="block text-[13px] font-normal text-tinta-500">Bawaan: pencatat sesi</span> : null}
          </span>
          {bisaUbah && komunitasId ? (
            <button
              type="button"
              onClick={() => setBuka(true)}
              className="inline-flex h-11 shrink-0 items-center rounded-full bg-hutan-100 px-3 text-[15px] font-semibold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
            >
              Ubah
            </button>
          ) : null}
        </span>
      </div>
      {bisaUbah && komunitasId ? (
        <SheetDihitungOleh1
          buka={buka}
          onTutup={() => setBuka(false)}
          kandidat={kandidat.kandidat}
          memuat={kandidat.memuat}
          gagal={kandidat.gagal}
          onUlang={kandidat.ulang}
          nilai={detail.countedByIsDefault ? null : (detail.countedBy?.membershipId ?? null)}
          bawaanId={detail.countedByIsDefault ? (detail.countedBy?.membershipId ?? null) : null}
          tanggal={tglSesi(detail.date)}
          onPilih={(id) => simpan.mutate(id)}
          opsiBawaan
          sibuk={simpan.isPending}
        />
      ) : null}
    </>
  );
}

/** Isi detail satu sesi (Pengurus 1.0 frame 107984, 108126; Petugas 1.0 frame 38032): kartu status, angka, ringkasan per jenis, rincian per anggota. */
function IsiSesi1({ detail, petugas = false, komunitasId, bisaUbahDihitung = false, aksiEkspor }: { detail: SesiDetail; petugas?: boolean; komunitasId?: string; bisaUbahDihitung?: boolean; aksiEkspor?: ReactNode }) {
  const { adaRupiah, adaPoin } = useModeImbalan();
  const [semua, setSemua] = useState(false);
  const anggota = semua ? detail.members : detail.members.slice(0, BATAS_ANGGOTA);
  // BE 59ecdf6: angka utama sesi hanya setoran terverifikasi; yang menunggu (SUBMITTED) ada di `pending`.
  const pending = detail.pending ?? (detail.submittedCount > 0 ? { count: detail.submittedCount, weightKg: 0, pcs: 0, value: 0 } : undefined);
  return (
    <>
      {petugas ? (
        <div className="flex flex-col gap-2 rounded-r1-16 border border-pasir-200 bg-kartu p-4">
          <div className="flex items-start justify-between gap-3 text-[15px]">
            <span className="text-tinta-500">Dihitung oleh</span>
            <span className="min-w-0 text-right font-bold text-hutan-900">{detail.countedBy ? teksDihitung(detail.countedBy) : detail.recorders.length > 0 ? detail.recorders.join(', ') : '–'}</span>
          </div>
          <div className="flex items-start justify-between gap-3 text-[15px]">
            <span className="text-tinta-500">Dicek oleh</span>
            <span className={cn('min-w-0 text-right font-bold', detail.check.checked ? 'text-hutan-900' : 'text-tinta-500')}>
              {detail.check.checked ? (detail.check.checkedByName ?? 'Pengurus') : 'Belum dicek'}
            </span>
          </div>
          {pending && pending.count > 0 ? (
            <div className="flex items-start justify-between gap-3 text-[15px]">
              <span className="text-tinta-500">Menunggu verifikasi</span>
              <span className="min-w-0 text-right font-bold text-kuning-900">{ringkasMenunggu(pending.count, pending.weightKg, pending.pcs, pending.value, adaRupiah)}</span>
            </div>
          ) : null}
        </div>
      ) : (
        // Kartu status sesi (frame 108974, node 108983): tanpa garis, bayangan kartu, jarak 12, baris 14 (label 400, nilai 600).
        <div className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
          <div className="flex flex-wrap gap-1.5">
            <LencanaSesi1 s={detail.check} />
            {pending && pending.count > 0 ? <Lencana1 varian="menunggu">{formatNumber(pending.count)} menunggu verifikasi</Lencana1> : null}
          </div>
          <div className="flex items-start justify-between gap-3 text-sm">
            <span className="text-tinta-500">Pencatat</span>
            <span className="min-w-0 text-right font-semibold text-hutan-900">{detail.recorders.length > 0 ? detail.recorders.join(', ') : '–'}</span>
          </div>
          <BarisDihitungOleh1 detail={detail} komunitasId={komunitasId} bisaUbah={bisaUbahDihitung} />
          <div className="flex items-start justify-between gap-3 text-sm">
            <span className="text-tinta-500">Verifikator</span>
            <span className="min-w-0 text-right font-semibold text-hutan-900">{detail.verifiers.length > 0 ? detail.verifiers.join(', ') : '–'}</span>
          </div>
          {detail.check.checked && detail.check.checkedAt ? (
            <div className="flex items-start justify-between gap-3 text-sm">
              <span className="text-tinta-500">Dicek oleh</span>
              <span className="min-w-0 text-right font-semibold text-hutan-900">
                {detail.check.checkedByName ?? 'Pengurus'}, {formatDateTime(detail.check.checkedAt)}
              </span>
            </div>
          ) : null}
          {pending && pending.count > 0 ? (
            <div className="flex items-start justify-between gap-3 text-sm">
              <span className="text-tinta-500">Menunggu verifikasi</span>
              <span className="min-w-0 text-right font-semibold text-kuning-900">{ringkasMenunggu(pending.count, pending.weightKg, pending.pcs, pending.value, adaRupiah)}</span>
            </div>
          ) : null}
        </div>
      )}
      {/* Pengurus 1.0 frame 108449 (node 108636): banner kuning/100 untuk setoran menunggu; kalimat diperbarui: angka utama kini hanya terverifikasi (keputusan No. 8). */}
      {!petugas && pending && pending.count > 0 ? (
        <Banner1 varian="peringatan">
          {formatNumber(pending.count)} setoran di sesi ini masih menunggu verifikasi. Setoran itu belum ikut terhitung di total sesi dan belum bisa diselesaikan ke bank sampah.
        </Banner1>
      ) : null}
      {petugas && komunitasId && adaRupiah ? <KartuKertas1 key={detail.date} komunitasId={komunitasId} tanggal={detail.date} awal={detail.paperTotal ?? null} totalAplikasi={detail.totalValue} /> : null}
      {detail.check.changedAfterCheck ? <Banner1 varian="peringatan">Ada setoran baru atau perubahan setelah sesi ditandai dicek. Periksa ulang lalu tandai kembali bila cocok.</Banner1> : null}

      {/* Frame Petugas 38032 tidak memuat kartu angka dan ringkasan per jenis: hanya untuk Pengurus. */}
      {petugas ? null : (
        <>
      <div className="flex gap-3">
        <KartuAngka1 label="Anggota" nilai={formatNumber(detail.memberCount)} sub="nasabah" />
        <KartuAngka1 label="Setoran" nilai={formatNumber(detail.verifiedCount)} sub={detail.submittedCount > 0 ? `${formatNumber(detail.submittedCount)} menunggu` : 'semua terverifikasi'} />
      </div>
      <div className="flex gap-3">
        <KartuAngka1 label="Berat" nilai={`${kg2(detail.totalWeightKg)} kg`} sub={detail.totalPcs > 0 ? `+ ${detail.totalPcs} pcs` : 'semua jenis'} />
        {adaRupiah ? <KartuAngka1 label="Nilai katalog" nilai={rp(detail.totalValue)} sub={adaPoin && detail.points !== undefined ? `${formatNumber(detail.points)} pts` : undefined} /> : adaPoin && detail.points !== undefined ? <KartuAngka1 label="Nilai katalog" nilai={`${formatNumber(detail.points)} pts`} /> : null}
      </div>
      {aksiEkspor}

      <section aria-label="Ringkasan per jenis" className="flex flex-col gap-2.5 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
        <h2 className="text-lg font-bold leading-[22px] text-tinta-900">Ringkasan per jenis</h2>
        {detail.byCode.length === 0 ? <p className="text-sm text-tinta-500">Belum ada setoran pada tanggal ini.</p> : null}
        {detail.byCode.map((r) => (
          <div key={`${r.sku}-${r.uom}`} className="flex flex-col gap-1">
            <span className="flex min-w-0 items-center gap-2">
              <span className="inline-flex shrink-0 items-center rounded-[8px] bg-krem-200 px-2.5 py-1 text-sm font-bold text-tinta-900">{r.sku}</span>
              <span className="truncate text-base font-semibold text-tinta-900">{r.material}</span>
            </span>
            <span className="text-sm text-tinta-900">
              {r.uom === 'KG' ? `${kg2(r.qty)} kg` : `${formatNumber(r.qty)} ${r.uom.toLowerCase()}`}
              {adaRupiah ? ` · ${rp(r.value)}` : ''}
            </span>
          </div>
        ))}
      </section>
        </>
      )}

      <section aria-label={petugas ? 'Daftar nasabah' : 'Rincian per anggota'} className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between">
          {/* Petugas 38032: judul "Daftar nasabah" hutan/700, jumlah "x nasabah", baris bernomor dengan garis kiri kuning. */}
          <h2 className={cn('text-[17px] font-bold leading-[21px]', petugas ? 'text-hutan-700' : 'text-tinta-900')}>{petugas ? 'Daftar nasabah' : 'Rincian per anggota'}</h2>
          <span className="text-sm text-tinta-500">
            {formatNumber(detail.members.length)} {petugas ? 'nasabah' : 'anggota'}
          </span>
        </div>
        {anggota.map((m, i) => {
          const st = statusAnggota(m.statuses);
          return (
            <div key={m.anggotaMembershipId ?? m.anggotaName} className={cn('flex flex-col gap-1 rounded-r1-16 bg-kartu p-3.5 shadow-r1-kartu', petugas && 'border-l-4 border-l-kuning-500 pl-3')}>
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0 truncate text-base font-bold leading-5 text-tinta-900">{petugas ? `${i + 1}. ${m.anggotaName}` : m.anggotaName}</span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  {adaRupiah ? <span className="text-base font-bold leading-5 text-tinta-900">{rp(m.totalValue)}</span> : null}
                  {/* Petugas 38032: pil poin kuning muda di kanan. Hanya poin yang sudah tercatat; setoran menunggu belum berpoin. */}
                  {petugas && adaPoin && (m.totalPoints ?? 0) > 0 ? (
                    <span className="rounded-full bg-kuning-100 px-2.5 py-0.5 text-[13px] font-bold text-kuning-900">
                      {m.pointsEstimated ? '≥ ' : ''}
                      {formatNumber(m.totalPoints ?? 0)} pts
                    </span>
                  ) : null}
                </span>
              </div>
              {petugas ? (
                // Petugas 38032: tiap jenis satu baris, lencana kode jenis kecil (krem) + nama jenis + jumlah; nilai per jenis hanya bila lebih dari satu jenis.
                // Pil poin per anggota ("700 pts") dilewati: respons sesi (BarisAnggota) tidak memuat poin per anggota. BUTUH BE.
                <div className="flex flex-col gap-1">
                  {m.items.map((it) => (
                    <p key={`${it.sku}-${it.uom}`} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-tinta-500">
                      {it.sku ? <span className="inline-flex shrink-0 items-center rounded-[8px] bg-krem-200 px-2.5 py-1 text-sm font-bold text-tinta-900">{it.sku}</span> : null}
                      <span>
                        {it.material} {it.uom === 'KG' ? `${kg2(it.qty)} kg` : `${formatNumber(it.qty)} ${it.uom.toLowerCase()}`}
                        {adaRupiah && m.items.length > 1 ? ` · ${rp(it.value)}` : ''}
                      </span>
                    </p>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-tinta-500">{rincianAnggota(m)}</p>
              )}
              <span className="pt-0.5">
                <Lencana1 varian={st.varian}>{st.label}</Lencana1>
              </span>
            </div>
          );
        })}
        {!semua && detail.members.length > BATAS_ANGGOTA ? (
          <Tombol1 varian="garis" onClick={() => setSemua(true)}>
            Tampilkan {formatNumber(detail.members.length - BATAS_ANGGOTA)} anggota lainnya
          </Tombol1>
        ) : null}
      </section>
    </>
  );
}

function unduhCsvSesi(detail: SesiDetail) {
  downloadCsv(`rekap-sesi-${detail.date}.csv`, detail.csvRows, [
    { header: 'Tanggal', value: (r) => r.date },
    { header: 'Anggota', value: (r) => r.anggotaName },
    { header: 'Kode Anggota', value: (r) => r.memberCode },
    { header: 'Status', value: (r) => TRANSACTION_STATUS_LABEL[r.status] ?? r.status },
    { header: 'Kode Jenis', value: (r) => r.sku },
    { header: 'Material', value: (r) => r.material },
    { header: 'Jumlah', value: (r) => r.qty },
    { header: 'Satuan', value: (r) => r.uom },
    { header: 'Nilai (Rp)', value: (r) => r.value },
    { header: 'Pencatat', value: (r) => r.recordedByName },
    { header: 'Verifikator', value: (r) => r.verifiedByName }
  ]);
}

function useSesiDetail(date: string | null) {
  const api = useApi();
  const { membership } = useActiveMembership();
  return useQuery({
    queryKey: ['weigh-session-detail', membership?.komunitasId, date],
    queryFn: () => api<SesiDetail>(`/komunitas/${membership!.komunitasId}/weigh-sessions/${date}`),
    // Rute BE khusus staf; Anggota yang membuka tautan ini melihat layar akses ditolak tanpa permintaan 403.
    enabled: !!membership?.komunitasId && membership.role !== 'ANGGOTA' && !!date
  });
}

/** Detail sesi Pengurus (rute /app/rekap/[date]): bilah aksi bawah "Tandai sesi sudah dicek", batal cek lewat dialog, unduh CSV dan cetak. */
export function DetailSesiPengurus1() {
  const params = useParams<{ date: string }>();
  const date = params?.date ?? null;
  const router = useRouter();
  const api = useApi();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const pengurus = membership?.role === 'PENGURUS';
  const q = useSesiDetail(date);
  const [dialogBatal, setDialogBatal] = useState(false);
  const detail = q.data;
  const kembali = () => router.push('/app/rekap');

  const segarkan = () => {
    void queryClient.invalidateQueries({ queryKey: ['weigh-sessions'] });
    void queryClient.invalidateQueries({ queryKey: ['weigh-session-detail'] });
  };
  const tandai = useMutation({
    mutationFn: () => api(`/komunitas/${membership!.komunitasId}/weigh-sessions/${date}/check`, { method: 'POST' }),
    onSuccess: () => {
      segarkan();
      toast.success('Sesi ditandai sudah dicek');
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Gagal menandai sesi')
  });
  const batal = useMutation({
    mutationFn: () => api(`/komunitas/${membership!.komunitasId}/weigh-sessions/${date}/check`, { method: 'DELETE' }),
    onSuccess: () => {
      segarkan();
      setDialogBatal(false);
      toast.success('Tanda pengecekan sesi dibatalkan');
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Gagal membatalkan tanda cek')
  });

  const perluTandai = !!detail && (!detail.check.checked || detail.check.changedAfterCheck);
  return (
    <div className="print-full">
      <div className="no-print">
        <AppBarDetail1 judul={date ? tglSesi(date) : 'Detail sesi'} onKembali={kembali} />
      </div>
      <div className={cn('flex flex-col gap-4 px-4 pt-1', pengurus && detail ? 'pb-28' : 'pb-8')}>
        {q.isLoading ? <MemuatBaris1 jumlah={4} tinggi={110} label="Memuat rincian sesi" /> : null}
        {q.isError && !detail ? (
          q.error instanceof ApiError && q.error.status === 403 ? (
            <KeadaanKosong1 judul="Anda tidak punya akses" keterangan="Rekap sesi hanya untuk Petugas dan Pengurus komunitas ini." aksi={<Tombol1 varian="garis" onClick={kembali}>Kembali ke Rekap</Tombol1>} />
          ) : (
            <KeadaanGagal1 judul="Rincian sesi belum bisa dimuat" keterangan="Periksa sambungan internet Anda, lalu coba lagi." onCobaLagi={() => void q.refetch()} />
          )
        ) : null}
        {detail ? (
          <>
            <IsiSesi1
              detail={detail}
              komunitasId={membership?.komunitasId}
              bisaUbahDihitung={pengurus}
              aksiEkspor={
                // Frame 108974 (node 109027): dua tombol garis daun/600 sejajar tepat di bawah kartu angka, tanpa ikon.
                <div className="no-print flex gap-3">
                  <Tombol1 varian="garis" disabled={detail.csvRows.length === 0} onClick={() => unduhCsvSesi(detail)} className="flex-1 border-daun-600 px-4 text-daun-600">
                    Unduh CSV
                  </Tombol1>
                  <Tombol1 varian="garis" onClick={() => window.print()} className="flex-1 border-daun-600 px-4 text-daun-600">
                    Cetak / PDF
                  </Tombol1>
                </div>
              }
            />
          </>
        ) : null}
      </div>
      {pengurus && detail ? (
        <div className="no-print">
          <AksiBawah1>
            {perluTandai ? (
              <Tombol1 disabled={tandai.isPending} onClick={() => tandai.mutate()}>
                {tandai.isPending ? 'Menyimpan…' : detail.check.changedAfterCheck ? 'Tandai dicek ulang' : 'Tandai sesi sudah dicek'}
              </Tombol1>
            ) : (
              <Tombol1 varian="bahaya" onClick={() => setDialogBatal(true)}>
                Batalkan cek
              </Tombol1>
            )}
          </AksiBawah1>
        </div>
      ) : null}
      <DialogKonfirmasi1
        buka={dialogBatal}
        onTutup={() => setDialogBatal(false)}
        judul="Batalkan tanda sudah dicek?"
        isi={`Sesi ${date ? tglSesi(date) : ''} kembali berstatus Belum dicek. Setoran dan totalnya tidak berubah.`}
        labelBatal="Batal"
        labelYa="Ya, batalkan cek"
        sejajar
        aksiBahaya
        onYa={() => batal.mutate()}
        sibuk={batal.isPending}
      />
    </div>
  );
}

/**
 * Rekap sesi Petugas (Petugas 1.0 frame 38032, 38184, 37575): satu sesi timbang yang dipilih, daftar anggota; hanya baca.
 * Ditambah bilah aksi bawah "Tandai sesi sudah dicek" (aturan empat-mata ditegakkan BE) dan batal tanda milik sendiri.
 */
export function RekapPetugas1() {
  const router = useRouter();
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: sesiLogin } = useSession();
  const [dialogBatal, setDialogBatal] = useState(false);
  const { membership } = useActiveMembership();
  const staf = membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS';
  const [dipilih, setDipilih] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const hariIni = useMemo(() => hariIniWib(), []);
  const daftar = useQuery({
    queryKey: ['weigh-sessions', membership?.komunitasId, geser(hariIni, -30), hariIni],
    queryFn: () => api<SesiDaftar>(`/komunitas/${membership!.komunitasId}/weigh-sessions`, { query: { from: geser(hariIni, -30), to: hariIni } }),
    enabled: !!membership?.komunitasId && membership.role !== 'ANGGOTA'
  });
  const items = useMemo(() => [...(daftar.data?.items ?? [])].sort((a, b) => b.date.localeCompare(a.date)), [daftar.data]);
  const tanggal = dipilih ?? items[0]?.date ?? null;
  const detail = useSesiDetail(tanggal);
  const { adaRupiah } = useModeImbalan();
  const sesi = items.find((s) => s.date === tanggal);

  const segarkan = () => {
    void queryClient.invalidateQueries({ queryKey: ['weigh-sessions'] });
    void queryClient.invalidateQueries({ queryKey: ['weigh-session-detail'] });
  };
  const tandai = useMutation({
    mutationFn: () => api(`/komunitas/${membership!.komunitasId}/weigh-sessions/${tanggal}/check`, { method: 'POST' }),
    onSuccess: () => {
      segarkan();
      toast.success('Sesi ditandai sudah dicek');
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Gagal menandai sesi')
  });
  const batal = useMutation({
    mutationFn: () => api(`/komunitas/${membership!.komunitasId}/weigh-sessions/${tanggal}/check`, { method: 'DELETE' }),
    onSuccess: () => {
      segarkan();
      setDialogBatal(false);
      toast.success('Tanda pengecekan sesi dibatalkan');
    },
    onError: (e) => {
      setDialogBatal(false);
      toast.error(e instanceof ApiError ? e.message : 'Gagal membatalkan tanda cek');
    }
  });

  const d = detail.data;
  const perluTandai = !!d && (!d.check.checked || d.check.changedAfterCheck);
  // Kepemilikan tanda dicek: check.checkedById dari BE dibandingkan dengan id pengguna sesi login.
  // Hanya penentu tampil tombol batal; BE tetap menolak pembatalan tanda milik orang lain.
  const idSaya = sesiLogin?.user?.id;
  const tandaMilikSaya = !!d && d.check.checked && !!idSaya && d.check.checkedById === idSaya;
  const adaBilah = !!d && !!tanggal;

  return (
    <div>
      <TarikSegarkan1 onSegarkan={() => Promise.all([queryClient.invalidateQueries({ queryKey: ['weigh-sessions'] }), queryClient.invalidateQueries({ queryKey: ['weigh-session-detail'] })])} />
      <AppBarTabUtama1 judul="Rekap sesi" subjudul={membership?.komunitasName} />
      <div className={cn('flex flex-col gap-3 px-4 pt-1', adaBilah ? 'pb-[calc(9rem+env(safe-area-inset-bottom))]' : 'pb-8')}>
        {daftar.isLoading || (!membership && !daftar.data) ? (
          <MemuatBaris1 jumlah={4} tinggi={110} label="Memuat rekap sesi" />
        ) : daftar.isError && !daftar.data ? (
          <KeadaanGagal1 judul="Rekap belum bisa dimuat" keterangan="Periksa sambungan internet Anda, lalu coba lagi." onCobaLagi={() => void daftar.refetch()} />
        ) : items.length === 0 ? (
          <KeadaanKosong1
            judul="Belum ada setoran di sesi ini"
            keterangan={staf ? 'Pilih tanggal sesi lain, atau pakai Input dari kertas bila setoran dicatat di buku.' : 'Rekap terisi setelah ada setoran di komunitas Anda.'}
            aksi={
              staf ? (
                <Tombol1 varian="garis" onClick={() => router.push('/app/pendataan/kertas')}>
                  Input dari kertas
                </Tombol1>
              ) : undefined
            }
          />
        ) : (
          <>
            <button
              type="button"
              onClick={() => setSheet(true)}
              aria-label="Ganti sesi"
              className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-r1-20 border border-pasir-200 bg-kartu p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
            >
              <span className="min-w-0">
                <span className="block text-sm text-tinta-500">Sesi tanggal</span>
                <span className="block text-base font-bold leading-5 text-hutan-900">{tanggal ? tglSesi(tanggal) : '–'}</span>
              </span>
              {sesi ? <LencanaSesi1 s={sesi} petugas /> : null}
            </button>
            {detail.isLoading ? <MemuatBaris1 jumlah={3} tinggi={110} label="Memuat rincian sesi" /> : null}
            {detail.isError && !detail.data ? <KeadaanGagal1 judul="Rincian sesi belum bisa dimuat" keterangan="Periksa sambungan internet Anda, lalu coba lagi." onCobaLagi={() => void detail.refetch()} /> : null}
            {detail.data ? (
              <>
                <div className="flex flex-col gap-1.5 rounded-r1-20 bg-hutan-100 p-4">
                  <p className="text-[13px] font-medium leading-4 text-tinta-500">Total sesi (hanya terverifikasi)</p>
                  <p className="text-[36px] font-bold leading-[44px] text-hutan-900">{adaRupiah ? rp(detail.data.totalValue) : `${kg2(detail.data.totalWeightKg)} kg`}</p>
                  <p className="text-sm font-semibold text-hutan-700">
                    {[adaRupiah ? `${kg2(detail.data.totalWeightKg)} kg` : null, `${formatNumber(detail.data.memberCount)} nasabah`].filter(Boolean).join(' · ')}
                  </p>
                  {/* L16: yang masih menunggu verifikasi tidak masuk total ini; barisnya terpisah di IsiSesi1 ("Menunggu verifikasi"). */}
                </div>
                <IsiSesi1 detail={detail.data} petugas komunitasId={membership?.komunitasId} />
              </>
            ) : null}
          </>
        )}
      </div>
      {adaBilah ? (
        // Bilah aksi bawah: duduk tepat di atas menu bawah (tinggi 84 + safe-area, lihat menu-bawah.tsx), z di bawah menu.
        <div className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-md flex-col gap-1 bg-kartu px-4 pb-[calc(84px+40px+env(safe-area-inset-bottom))] pt-3 shadow-r1-bilah">
          {perluTandai ? (
            <Tombol1 disabled={tandai.isPending} onClick={() => tandai.mutate()}>
              {tandai.isPending ? 'Menyimpan…' : d?.check.changedAfterCheck ? 'Tandai dicek ulang' : 'Tandai sesi sudah dicek'}
            </Tombol1>
          ) : (
            <>
              <Tombol1 disabled>Sesi sudah dicek</Tombol1>
              {tandaMilikSaya ? (
                <Tombol1 varian="teks" onClick={() => setDialogBatal(true)}>
                  Batalkan tanda sudah dicek
                </Tombol1>
              ) : null}
            </>
          )}
        </div>
      ) : null}
      <DialogKonfirmasi1
        buka={dialogBatal}
        onTutup={() => setDialogBatal(false)}
        judul="Batalkan tanda sudah dicek?"
        isi={`Sesi tanggal ${tanggal ? tglPanjang(tanggal) : ''} akan kembali berstatus belum dicek.`}
        labelYa="Batalkan tanda"
        onYa={() => batal.mutate()}
        sibuk={batal.isPending}
      />
      <SheetBawah1 buka={sheet} onTutup={() => setSheet(false)} judul="Pilih sesi">
        <div className="flex flex-col gap-2">
          {items.map((s) => (
            <KartuSesi1
              key={s.date}
              s={s}
              adaRupiah={adaRupiah}
              onKlik={() => {
                setDipilih(s.date);
                setSheet(false);
              }}
            />
          ))}
        </div>
      </SheetBawah1>
    </div>
  );
}

/* ---------- Pengurus: ringkasan periode ---------- */

type TabPeriode = 'hari' | 'minggu' | 'bulan' | 'rentang';

interface RekapBucket {
  kunci: string;
  mulai: string;
  akhir: string;
  penuh: boolean;
  kg: number;
  nilai: number;
  setoran: number;
}
interface RekapJenis {
  catalogItemId: string | null;
  sku: string | null;
  nama: string;
  kg: number;
  pcs: number;
  nilai: number;
  porsiBerat: number;
}
interface RekapRespons {
  dari: string;
  sampai: string;
  granularitas: 'harian' | 'mingguan' | 'bulanan';
  kpi: { totalKg: number; setoranTerverifikasi: number; nilaiRupiah: number; poinDiberikan: number; anggotaMenyetor: number; rataKgPerSetoran: number; sesiTimbang: number; sesiTerakhir: string | null };
  menunggu: { setoran: number; kg: number; nilaiRupiah: number };
  periodeSebelumnya: { dari: string; sampai: string; totalKg: number; setoranTerverifikasi: number; nilaiRupiah: number; poinDiberikan: number };
  tren: RekapBucket[];
  perJenis: RekapJenis[];
}

const PILIHAN_PERIODE: { id: TabPeriode; label: string }[] = [
  { id: 'hari', label: 'Hari ini' },
  { id: 'minggu', label: '7 hari' },
  { id: 'bulan', label: 'Bulan ini' },
  { id: 'rentang', label: 'Rentang' }
];
const LABEL_HERO: Record<TabPeriode, string> = { hari: 'HARI INI', minggu: '7 HARI TERAKHIR', bulan: 'BULAN INI', rentang: 'RENTANG' };
// Warna strip jenis: token Warna 1.0 saja, berulang bila jenis lebih dari enam.
const WARNA_JENIS = ['bg-limau-400', 'bg-tanah-500', 'bg-grafik-kertas-daun', 'bg-langit-700', 'bg-kuning-500', 'bg-daun-600'];

function granularitasUntuk(dari: string, sampai: string): 'harian' | 'mingguan' | 'bulanan' {
  const hari = Math.round((Date.parse(sampai) - Date.parse(dari)) / 86_400_000) + 1;
  return hari <= 14 ? 'harian' : hari <= 92 ? 'mingguan' : 'bulanan';
}

function labelBucket(b: RekapBucket, g: RekapRespons['granularitas']): string {
  if (g === 'harian') return tglPendek(b.mulai);
  if (g === 'bulanan') return new Date(`${b.mulai}T12:00:00+07:00`).toLocaleDateString('id-ID', { month: 'short', year: '2-digit', timeZone: 'Asia/Jakarta' });
  return b.mulai === b.akhir ? tglPendek(b.mulai) : `${tglPendek(b.mulai)}–${tglPendek(b.akhir)}`;
}

const ANGKA_KATA = ['Nol', 'Satu', 'Dua', 'Tiga', 'Empat'];

/** Kartu tren (Pengurus 1.0 frame 106759, node 106820): judul 18/700, kalimat 14, batang kapsul 44 px (maks 120), garis rata-rata putus-putus, lencana "baru sampai <hari>". */
function KartuTren1({ data, adaRupiah }: { data: RekapRespons; adaRupiah: boolean }) {
  const satuan = data.granularitas === 'harian' ? 'hari' : data.granularitas === 'mingguan' ? 'minggu' : 'bulan';
  const tren = data.tren;
  const penuh = tren.filter((b) => b.penuh);
  const rata = penuh.length > 0 ? penuh.reduce((s, b) => s + b.kg, 0) / penuh.length : 0;
  // Bucket pertama juga bisa tidak penuh (rentang mulai di tengah minggu), jadi yang berjalan selalu bucket terakhir.
  const terakhir = tren[tren.length - 1];
  const berjalan = terakhir && !terakhir.penuh ? terakhir : undefined;
  const hariIniNama = new Date().toLocaleDateString('id-ID', { weekday: 'long', timeZone: 'Asia/Jakarta' });
  const baruSampai = data.granularitas === 'mingguan' ? `baru sampai ${hariIniNama}` : null;
  const jumlahPenuh = penuh.length < ANGKA_KATA.length ? ANGKA_KATA[penuh.length] : String(penuh.length);
  const kalimat = [
    berjalan ? (baruSampai ? `${satuan[0].toUpperCase()}${satuan.slice(1)} ini ${baruSampai}: ${kg2(berjalan.kg)} kg.` : `Ini ${satuan} yang masih berjalan: ${kg2(berjalan.kg)} kg.`) : null,
    penuh.length > 0 ? `${jumlahPenuh} ${satuan} penuh: ${penuh.map((b) => `${kg2(b.kg)} kg`).join(' lalu ')}.` : null
  ]
    .filter(Boolean)
    .join(' ');
  const puncakBucket = tren.reduce<RekapBucket | null>((m, b) => (b.kg > 0 && (!m || b.kg > m.kg) ? b : m), null);
  const labelPuncak = puncakBucket ? labelBucket(puncakBucket, data.granularitas) : '';
  const ringkas = [penuh.length > 0 ? `Rata-rata ${satuan} penuh ${kg2(rata)} kg` : null, puncakBucket ? `Puncak ${labelPuncak} ${kg2(puncakBucket.kg)} kg` : null].filter(Boolean).join(' · ');
  const bulanSingkat = (ymd: string) => tglPendek(ymd).replace(/^\d+\s*/, '');
  const dataBatang = tren.map((b, i) => {
    let label: string;
    if (data.granularitas === 'harian') {
      const hariKe = String(Number(b.mulai.slice(8, 10)));
      label = i === 0 || b.mulai.slice(5, 7) !== tren[i - 1].mulai.slice(5, 7) ? `${hariKe} ${bulanSingkat(b.mulai)}` : hariKe;
    } else if (data.granularitas === 'mingguan') {
      label = tglPendek(b.mulai);
    } else {
      label = labelBucket(b, 'bulanan');
    }
    // Tooltip ketuk: "n setoran" dan "Rp ..." dari bucket BE; tautan "Lihat sesi" hanya untuk bucket harian yang punya setoran (rute detail sesi /app/rekap/[date]).
    const detail = [`${formatNumber(b.setoran)} setoran`, adaRupiah ? rp(b.nilai) : null].filter((x): x is string => !!x);
    const href = data.granularitas === 'harian' && b.setoran > 0 ? `/app/rekap/${b.mulai}` : undefined;
    return { label, nilai: b.kg, labelSr: `${labelBucket(b, data.granularitas)}${b.penuh ? '' : ' (belum penuh)'}`, detail, href };
  });
  return (
    <section aria-label={`Tren per ${satuan}`} className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
      <h2 className="text-lg font-bold leading-[22px] text-tinta-900">Tren per {satuan}</h2>
      {ringkas ? <p className="text-sm text-tinta-500">{ringkas}</p> : null}
      {kalimat ? <p className="sr-only">{kalimat}</p> : null}
      {berjalan && baruSampai ? <span className="self-start rounded-r1-12 border border-hutan-900 bg-krem-50 px-2 py-[3px] text-sm text-hutan-900">{baruSampai}</span> : null}
      <GrafikBatang1
        data={dataBatang}
        sorot="puncak"
        satuan="kg"
        tinggi={140}
        tampilkanNilaiSorot
        formatNilai={kg2}
        garisRataRata={penuh.length > 0 ? { nilai: rata, keterangan: `Garis putus: rata-rata ${satuan} penuh` } : undefined}
        ariaLabel={`Diagram batang berat per ${satuan}`}
        interaktif
      />
    </section>
  );
}

/** Kartu rincian per jenis (frame 107071, node 107128): gap 18, baris gap 6, judul 18/700, nama 16/700, batang 8 px daun/600, total 16/700. */
function KartuPerJenis1({ data, adaRupiah, judulRentang, kelasKedip }: { data: RekapRespons; adaRupiah: boolean; judulRentang: string; kelasKedip: (indeks: number) => string }) {
  const total = data.perJenis.reduce((s, j) => s + j.kg, 0);
  const totalNilai = data.perJenis.reduce((s, j) => s + j.nilai, 0);
  return (
    <section aria-label="Rincian per jenis" className="flex flex-col gap-[18px] rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
      <h2 className="text-lg font-bold leading-[22px] text-tinta-900">Rincian per jenis, {judulRentang}</h2>
      {data.perJenis.length === 0 ? <p className="text-sm text-tinta-500">Belum ada setoran terverifikasi pada periode ini.</p> : null}
      {data.perJenis.map((j, i) => (
        <div key={j.catalogItemId ?? j.nama} id={idBarisJenis1(i)} className={cn('flex flex-col gap-1.5', kelasKedip(i))}>
          <div className="flex min-h-[25px] items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <span aria-hidden="true" className={cn('h-3 w-3 shrink-0 rounded-full', WARNA_JENIS[i % WARNA_JENIS.length])} />
              {j.sku ? <span className="inline-flex shrink-0 items-center rounded-[8px] bg-krem-200 px-2.5 py-1 text-sm font-bold text-tinta-900">{j.sku}</span> : null}
              <span className="truncate text-base font-bold text-tinta-900">{j.nama}</span>
            </span>
            <span className="shrink-0 text-base font-bold text-tinta-900">{j.kg > 0 || j.pcs === 0 ? `${kg2(j.kg)} kg` : `${formatNumber(j.pcs)} pcs`}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-[4px] bg-krem-200" aria-hidden="true">
            <div className="h-full bg-daun-600" style={{ width: `${Math.min(100, j.porsiBerat)}%` }} />
          </div>
          <div className="flex items-center justify-between text-sm text-tinta-500">
            <span>{adaRupiah ? rp(j.nilai) : ''}</span>
            <span>{String(j.porsiBerat).replace('.', ',')}% berat</span>
          </div>
        </div>
      ))}
      {data.perJenis.length > 0 ? (
        <>
          <div aria-hidden="true" className="h-px bg-pasir-200" />
          <div className="flex items-center justify-between text-base font-bold">
            <span className="text-tinta-900">Total</span>
            <span className="flex flex-col items-end">
              <span className="text-tinta-900">{kg2(total)} kg</span>
              {adaRupiah ? <span className="text-hutan-700">{rp(totalNilai)}</span> : null}
            </span>
          </div>
        </>
      ) : null}
    </section>
  );
}

/** Rekap Pengurus (Pengurus 1.0 frame 105551, 106538, 106759, 107071 dan varian). */
export function RekapPengurus1() {
  const api = useApi();
  const router = useRouter();
  const { membership } = useActiveMembership();
  const { adaRupiah, adaPoin } = useModeImbalan();
  const kurangiGerak = useReducedMotion();
  const sorotJenis = useSorotJenis1();
  const queryClient = useQueryClient();
  const hariIni = useMemo(() => hariIniWib(), []);
  const [tab, setTab] = useState<TabPeriode>('bulan');
  const [dariSendiri, setDariSendiri] = useState(() => awalBulan(hariIni));
  const [sampaiSendiri, setSampaiSendiri] = useState(hariIni);

  const rentang = useMemo(() => {
    if (tab === 'hari') return { dari: hariIni, sampai: hariIni };
    if (tab === 'minggu') return { dari: geser(hariIni, -6), sampai: hariIni };
    if (tab === 'bulan') return { dari: awalBulan(hariIni), sampai: hariIni };
    return { dari: dariSendiri, sampai: sampaiSendiri };
  }, [tab, hariIni, dariSendiri, sampaiSendiri]);
  const galatRentang =
    tab !== 'rentang' ? null : !rentang.dari || !rentang.sampai ? 'Isi tanggal awal dan tanggal akhir.' : rentang.dari > rentang.sampai ? 'Tanggal awal tidak boleh melewati tanggal akhir. Ubah salah satu tanggal.' : Date.parse(rentang.sampai) - Date.parse(rentang.dari) > 365 * 86_400_000 ? 'Rentang maksimal 12 bulan.' : null;
  const g = granularitasUntuk(rentang.dari, rentang.sampai);

  const rekap = useQuery({
    queryKey: ['rekap', membership?.komunitasId, rentang.dari, rentang.sampai, g],
    queryFn: () => api<RekapRespons>(`/komunitas/${membership!.komunitasId}/rekap`, { query: { dari: rentang.dari, sampai: rentang.sampai, granularitas: g } }),
    enabled: !!membership?.komunitasId && !galatRentang
  });
  const sesi = useQuery({
    queryKey: ['weigh-sessions', membership?.komunitasId, rentang.dari, rentang.sampai],
    queryFn: () => api<SesiDaftar>(`/komunitas/${membership!.komunitasId}/weigh-sessions`, { query: { from: rentang.dari, to: rentang.sampai } }),
    enabled: !!membership?.komunitasId && !galatRentang
  });

  const d = rekap.data;
  const items = useMemo(() => [...(sesi.data?.items ?? [])].sort((a, b) => b.date.localeCompare(a.date)), [sesi.data]);
  const judulRentang = `${tglPendek(rentang.dari)}–${tglPanjang(rentang.sampai)}`;
  const totalPorsi = d?.perJenis.reduce((s, j) => s + j.kg, 0) ?? 0;
  const memuat = rekap.isLoading || sesi.isLoading || (!membership && !d);
  const gagal = (rekap.isError && !d) || (sesi.isError && !sesi.data);
  const selisih = d && d.periodeSebelumnya.totalKg > 0 ? ((d.kpi.totalKg - d.periodeSebelumnya.totalKg) / d.periodeSebelumnya.totalKg) * 100 : null;

  return (
    <div>
      <TarikSegarkan1 onSegarkan={() => Promise.all([queryClient.invalidateQueries({ queryKey: ['rekap'] }), queryClient.invalidateQueries({ queryKey: ['weigh-sessions'] })])} />
      <AppBarAntrean1 judul="Rekap" />
      <div className="flex flex-col gap-4 px-4 pb-8 pt-1">
        <TabSub1 label="Periode rekap" nilai={tab} pilihan={PILIHAN_PERIODE} onUbah={setTab} besar />
        {tab === 'rentang' ? (
          <div className="flex gap-3">
            {[
              { label: 'Dari', nilai: dariSendiri, ubah: setDariSendiri },
              { label: 'Sampai', nilai: sampaiSendiri, ubah: setSampaiSendiri }
            ].map((f) => (
              <label key={f.label} className={cn('flex min-w-0 flex-1 flex-col gap-0.5 rounded-r1-16 border bg-kartu px-3.5 py-2.5 text-sm text-tinta-500 focus-within:ring-2 focus-within:ring-hutan-700', galatRentang ? 'border-bahaya-600' : 'border-pasir-200')}>
                {f.label}
                <input type="date" value={f.nilai} max={hariIni} onChange={(e) => f.ubah(e.target.value)} aria-invalid={!!galatRentang || undefined} className="min-w-0 bg-transparent text-base font-bold text-tinta-900 focus:outline-none" />
              </label>
            ))}
          </div>
        ) : null}
        {galatRentang ? (
          <p role="alert" className="text-sm font-medium text-bahaya-600">
            {galatRentang}
          </p>
        ) : null}

        {galatRentang ? null : memuat ? (
          <MemuatBaris1 jumlah={4} tinggi={120} label="Memuat rekap" />
        ) : gagal ? (
          <KeadaanGagal1
            judul="Rekap belum bisa dimuat"
            keterangan={rekap.error instanceof ApiError && rekap.error.status === 403 ? 'Rekap ringkasan hanya untuk Pengurus komunitas ini.' : 'Periksa sambungan internet Anda, lalu coba lagi.'}
            onCobaLagi={() => {
              void rekap.refetch();
              void sesi.refetch();
            }}
          />
        ) : d ? (
          <>
            {d.kpi.setoranTerverifikasi === 0 && d.menunggu.setoran === 0 && items.length === 0 ? (
              <KeadaanKosong1 judul="Belum ada setoran pada periode ini" keterangan="Ubah periode untuk melihat rekap tanggal lainnya." />
            ) : (
              <>
                <motion.section
                  aria-label="Total berat"
                  className="flex flex-col gap-1.5 rounded-r1-24 bg-gradient-to-br from-hutan-900 to-hutan-700 p-5 text-krem-50"
                  initial={kurangiGerak ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: 'easeOut' }}
                >
                  <p className="text-sm font-semibold uppercase text-hutan-100">Total berat, {LABEL_HERO[tab]}</p>
                  <p className="text-[40px] font-bold leading-[48px]">
                    <AngkaNaik1 kunci="rekap-kg" nilai={d.kpi.totalKg} format="kg" />
                  </p>
                  {adaRupiah || adaPoin ? (
                    <p className="text-lg font-bold leading-[22px]">
                      {adaRupiah ? <AngkaNaik1 kunci="rekap-rp" nilai={d.kpi.nilaiRupiah} format="rupiah" /> : null}
                      {adaRupiah && adaPoin ? ' · ' : null}
                      {adaPoin ? <AngkaNaik1 kunci="rekap-pts" nilai={d.kpi.poinDiberikan} format="pts" /> : null}
                    </p>
                  ) : null}
                  <p className="text-sm text-hutan-100">
                    {formatNumber(d.kpi.sesiTimbang)} sesi · {formatNumber(d.kpi.setoranTerverifikasi)} setoran · {judulRentang}
                  </p>
                  {d.perJenis.length > 0 && totalPorsi > 0 ? (
                    <>
                      <StripKomposisi1
                        ariaLabel="Porsi berat per jenis"
                        aktif={sorotJenis.aktif}
                        onPilih={sorotJenis.pilih}
                        jumlahLegenda={4}
                        kelasLegenda="gap-y-0"
                        jenis={d.perJenis.map((j, i) => ({
                          indeks: i,
                          warna: WARNA_JENIS[i % WARNA_JENIS.length],
                          lebar: (j.kg / totalPorsi) * 100,
                          teks: `${j.sku ? `${j.sku} ` : ''}${j.nama} ${String(j.porsiBerat).replace('.', ',')}%`
                        }))}
                      />
                    </>
                  ) : null}
                  {d.menunggu.setoran > 0 ? <p className="text-sm font-semibold text-krem-50">Menunggu verifikasi (belum termasuk): {ringkasMenunggu(d.menunggu.setoran, d.menunggu.kg, 0, d.menunggu.nilaiRupiah, adaRupiah)}</p> : null}
                </motion.section>

                <div className="flex gap-3">
                  <KartuAngka1 label="Setoran terverifikasi" nilai={formatNumber(d.kpi.setoranTerverifikasi)} sub={d.menunggu.setoran > 0 ? `${formatNumber(d.menunggu.setoran)} menunggu` : undefined} />
                  <KartuAngka1 label="Sesi timbang" nilai={formatNumber(d.kpi.sesiTimbang)} sub={d.kpi.sesiTerakhir ? `terakhir ${tglPendek(d.kpi.sesiTerakhir)}` : undefined} />
                </div>
                <div className="flex gap-3">
                  <KartuAngka1 label="Rata-rata per setoran" nilai={`${kg2(d.kpi.rataKgPerSetoran)} kg`} sub={d.kpi.setoranTerverifikasi > 0 ? `${kg2(d.kpi.totalKg)} kg dibagi ${formatNumber(d.kpi.setoranTerverifikasi)}` : undefined} />
                  {adaRupiah ? (
                    <KartuAngka1 label="Nilai katalog" nilai={rp(d.kpi.nilaiRupiah)} sub={adaPoin ? `${formatNumber(d.kpi.poinDiberikan)} pts` : undefined} />
                  ) : (
                    <KartuAngka1 label="Poin diberikan" nilai={`${formatNumber(d.kpi.poinDiberikan)} pts`} />
                  )}
                </div>
                {selisih !== null ? (
                  <p className="text-sm text-tinta-500">
                    {selisih >= 0 ? 'Naik' : 'Turun'} {String(Math.abs(Math.round(selisih * 10) / 10)).replace('.', ',')}% dibanding periode sebelumnya ({tglPendek(d.periodeSebelumnya.dari)}–{tglPendek(d.periodeSebelumnya.sampai)}: {kg2(d.periodeSebelumnya.totalKg)} kg).
                  </p>
                ) : null}

                {d.tren.length >= 2 ? <KartuTren1 data={d} adaRupiah={adaRupiah} /> : null}
                <KartuPerJenis1 data={d} adaRupiah={adaRupiah} judulRentang={judulRentang} kelasKedip={sorotJenis.kelasKedip} />
              </>
            )}

            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-bold leading-[22px] text-tinta-900">Sesi timbang</h2>
              <span className="text-sm text-tinta-500">{formatNumber(items.length)} sesi</span>
            </div>
            {items.length === 0 ? (
              <KeadaanKosong1 judul="Belum ada sesi timbang" keterangan="Ubah periode untuk melihat tanggal penimbangan lainnya." />
            ) : (
              items.map((s) => <KartuSesi1 key={s.date} s={s} adaRupiah={adaRupiah} onKlik={() => router.push(`/app/rekap/${s.date}`)} />)
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
