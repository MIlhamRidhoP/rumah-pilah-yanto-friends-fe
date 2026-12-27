'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import { AppBarDetail1, Banner1, Chip1, KeadaanGagal1, KeadaanKosong1, Lencana1, MemuatBaris1, SheetBawah1, Tombol1, type VarianLencana1 } from '@/components/pwa-1';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { usePointRules } from '@/hooks/use-point-rules';
import { ApiError } from '@/lib/api-client';
import { depositDate } from '@/lib/contribution';
import { formatKg, formatNumber, formatQty, formatRupiah } from '@/lib/format';
import { wasteTypeLabel } from '@/lib/labels';
import { depositPointsEstimate, rincianPoinSetoran } from '@/lib/points';
import { HIDDEN_WASTE_FACILITY_TYPES } from '@/lib/waste-types';
import { cn } from '@/lib/utils';
import type { PaginatedData, WasteTransactionLogEntry, WasteTransactionSummary } from '@green-community/types';
import { tanggalLokal1 } from './umum';

/*
 * Riwayat dan Detail setoran staf 1.0: Petugas 1.0 section 5 (frame "Riwayat" 40874, "Detail setoran" 43972) dan padanannya di Pengurus.
 * Endpoint: GET /waste-transactions?komunitasId&pageSize, GET /waste-transactions/:id, GET /waste-transactions/:id/logs (semua sudah ada).
 * Rentang tanggal disaring di FE memakai tanggal timbang (depositDate): filter dateFrom/dateTo di BE memakai createdAt, bukan tanggal timbang.
 * Verifikasi dan tolak ada di layar Verifikasi (/app/verifikasi), bukan di sini; koreksi lewat /app/pendataan/koreksi/:id.
 */

const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function tanggalHari1(d: Date): string {
  return `${NAMA_HARI[d.getDay()]}, ${d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

function tanggalHariJam1(iso: string): string {
  const d = new Date(iso);
  const jam = `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
  return `${tanggalHari1(d)} · ${jam}`;
}

function rupiah1(n: number): string {
  return `Rp ${formatRupiah(n)}`;
}

type FilterStatus = 'ALL' | 'SUBMITTED' | 'VERIFIED' | 'REJECTED';
type PilihanRentang = '7' | '14' | 'bulan' | 'sendiri' | 'semua';

interface Rentang {
  dari: Date | null;
  sampai: Date | null;
}

function awalHari(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function hitungRentang(pilihan: PilihanRentang, dariSendiri: string, sampaiSendiri: string): Rentang {
  const sekarang = new Date();
  const hariIni = awalHari(sekarang);
  if (pilihan === 'semua') return { dari: null, sampai: null };
  if (pilihan === 'bulan') return { dari: new Date(sekarang.getFullYear(), sekarang.getMonth(), 1), sampai: null };
  if (pilihan === 'sendiri') {
    const dari = dariSendiri ? new Date(`${dariSendiri}T00:00:00`) : null;
    const sampai = sampaiSendiri ? new Date(`${sampaiSendiri}T23:59:59.999`) : null;
    return { dari, sampai };
  }
  const hari = Number(pilihan);
  const dari = new Date(hariIni);
  dari.setDate(dari.getDate() - (hari - 1));
  return { dari, sampai: null };
}

function labelRentang(r: Rentang): string {
  const fmt = (d: Date) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  if (!r.dari && !r.sampai) return 'Semua tanggal';
  if (r.dari && r.sampai) return `${fmt(r.dari)} – ${fmt(r.sampai)}`;
  if (r.dari) return `Sejak ${fmt(r.dari)}`;
  return `Sampai ${fmt(r.sampai!)}`;
}

function tanpaTersembunyi(items: WasteTransactionSummary[]): WasteTransactionSummary[] {
  return items.filter((t) => !HIDDEN_WASTE_FACILITY_TYPES.has(t.wasteType));
}

/** Penanda status dan lencana: Menunggu = kuning, Terverifikasi = daun, Ditolak = bahaya, Dikoreksi = langit (Baris daftar / Biasa, node 40879). */
function tampilStatus1(tx: WasteTransactionSummary): { penanda: string; lencana: string; varian: VarianLencana1 } {
  if (tx.status === 'SUBMITTED') return { penanda: 'bg-kuning-500', lencana: 'Menunggu verifikasi', varian: 'menunggu' };
  if (tx.status === 'REJECTED') return { penanda: 'bg-bahaya-600', lencana: 'Ditolak', varian: 'ditolak' };
  if (tx.isCorrected) return { penanda: 'bg-langit-700', lencana: 'Dikoreksi', varian: 'netral' };
  return { penanda: 'bg-daun-600', lencana: 'Terverifikasi', varian: 'terverifikasi' };
}

function BarisRiwayat1({ tx }: { tx: WasteTransactionSummary }) {
  const adaRupiah = showsRupiah(tx.rewardDisplay);
  const adaPoin = showsPoints(tx.rewardDisplay);
  const s = tampilStatus1(tx);
  const nama = tx.anggotaName ?? 'Tanpa anggota';
  const sub = [wasteTypeLabel(tx), `${formatKg(tx.totalWeightKg)} kg`, adaPoin && tx.status !== 'SUBMITTED' ? `${formatNumber(tx.pointsAwarded)} pts` : null].filter(Boolean).join(' · ');
  const nilai = adaRupiah ? rupiah1(tx.status === 'VERIFIED' ? (tx.rupiahValue ?? tx.totalValue) : tx.totalValue) : adaPoin && tx.status !== 'SUBMITTED' ? `${formatNumber(tx.pointsAwarded)} pts` : null;
  return (
    <Link
      href={`/app/riwayat/${tx.id}`}
      aria-label={`${nama}, ${s.lencana}, ${formatKg(tx.totalWeightKg)} kg`}
      className="flex min-h-[71px] items-center gap-3 rounded-r1-16 bg-kartu py-3 pl-3 pr-4 shadow-r1-kartu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      <span aria-hidden="true" className={cn('h-11 w-1.5 shrink-0 rounded-[3px]', s.penanda)} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[15px] font-bold leading-[18px] text-tinta-900">{nama}</span>
        <span className="truncate text-[13px] text-tinta-500">{sub}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        {nilai ? <span className="text-[15px] font-bold leading-[18px] text-tinta-900">{nilai}</span> : null}
        <Lencana1 varian={s.varian} className="min-h-[25px] px-3 text-xs">
          {s.lencana}
        </Lencana1>
      </span>
    </Link>
  );
}

const PILIHAN_RENTANG: { id: PilihanRentang; label: string }[] = [
  { id: '7', label: '7 hari terakhir' },
  { id: '14', label: '14 hari terakhir' },
  { id: 'bulan', label: 'Bulan ini' },
  { id: 'semua', label: 'Semua tanggal' },
  { id: 'sendiri', label: 'Pilih tanggal sendiri' }
];

function SheetTanggal1({
  buka,
  onTutup,
  pilihan,
  dariSendiri,
  sampaiSendiri,
  onTerapkan
}: {
  buka: boolean;
  onTutup: () => void;
  pilihan: PilihanRentang;
  dariSendiri: string;
  sampaiSendiri: string;
  onTerapkan: (p: PilihanRentang, dari: string, sampai: string) => void;
}) {
  const [p, setP] = useState(pilihan);
  const [dari, setDari] = useState(dariSendiri);
  const [sampai, setSampai] = useState(sampaiSendiri);
  const galat = p === 'sendiri' && ((!dari && !sampai) || (dari && sampai && dari > sampai)) ? (dari && sampai ? 'Tanggal awal tidak boleh setelah tanggal akhir.' : 'Isi paling tidak satu tanggal.') : null;
  return (
    <SheetBawah1 buka={buka} onTutup={onTutup} judul="Pilih tanggal">
      <div role="radiogroup" aria-label="Rentang tanggal" className="flex flex-col">
        {PILIHAN_RENTANG.map((o) => {
          const terpilih = p === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={terpilih}
              onClick={() => setP(o.id)}
              className="flex min-h-[48px] items-center gap-3 rounded-r1-12 px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
            >
              <span aria-hidden="true" className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2', terpilih ? 'border-daun-600 bg-daun-600 text-white' : 'border-tinta-500 bg-kartu')}>
                {terpilih ? <Check className="h-4 w-4" strokeWidth={3} /> : null}
              </span>
              <span className="text-[15px] font-bold text-tinta-900">{o.label}</span>
            </button>
          );
        })}
      </div>
      {p === 'sendiri' ? (
        <div className="flex gap-3">
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] font-bold text-tinta-900">
            Dari
            <input type="date" value={dari} max={tanggalLokal1()} onChange={(e) => setDari(e.target.value)} className="h-12 rounded-r1-14 border border-pasir-200 bg-kartu px-3 text-sm text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700" />
          </label>
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] font-bold text-tinta-900">
            Sampai
            <input type="date" value={sampai} max={tanggalLokal1()} onChange={(e) => setSampai(e.target.value)} className="h-12 rounded-r1-14 border border-pasir-200 bg-kartu px-3 text-sm text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700" />
          </label>
        </div>
      ) : null}
      {galat ? (
        <p role="alert" className="text-sm font-semibold text-bahaya-600">
          {galat}
        </p>
      ) : null}
      <Tombol1 disabled={!!galat} onClick={() => onTerapkan(p, dari, sampai)} className="mt-2">
        Terapkan
      </Tombol1>
    </SheetBawah1>
  );
}

/** Riwayat setoran staf (Petugas 1.0 frame 40874 dan varian; Pengurus memakai tata letak yang sama). */
export function RiwayatStaf1() {
  const api = useApi();
  const router = useRouter();
  const sp = useSearchParams();
  const { membership } = useActiveMembership();
  const petugas = membership?.role === 'PETUGAS';
  const awalMenunggu = sp.get('status') === 'SUBMITTED';
  const [status, setStatus] = useState<FilterStatus>(awalMenunggu ? 'SUBMITTED' : 'ALL');
  // Dibuka dari kartu "Menunggu verifikasi": jangan menyembunyikan setoran menunggu yang lebih tua dari 7 hari.
  const [pilihan, setPilihan] = useState<PilihanRentang>(awalMenunggu ? 'semua' : '7');
  const [dariSendiri, setDariSendiri] = useState('');
  const [sampaiSendiri, setSampaiSendiri] = useState('');
  const [sheet, setSheet] = useState(false);

  const query = useQuery({
    queryKey: ['riwayat-setoran', membership?.membershipId, 'staf-1'],
    queryFn: () => api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', { query: { komunitasId: membership?.komunitasId, pageSize: 200 } }),
    enabled: !!membership?.komunitasId,
    retry: 1
  });

  const rentang = hitungRentang(pilihan, dariSendiri, sampaiSendiri);
  const semua = useMemo(() => tanpaTersembunyi(query.data?.items ?? []).sort((a, b) => depositDate(b).getTime() - depositDate(a).getTime()), [query.data]);
  const dalamRentang = semua.filter((t) => {
    const d = depositDate(t);
    return (!rentang.dari || d >= rentang.dari) && (!rentang.sampai || d <= rentang.sampai);
  });
  const hitung = {
    ALL: dalamRentang.length,
    SUBMITTED: dalamRentang.filter((t) => t.status === 'SUBMITTED').length,
    VERIFIED: dalamRentang.filter((t) => t.status === 'VERIFIED').length,
    REJECTED: dalamRentang.filter((t) => t.status === 'REJECTED').length
  };
  const daftar = status === 'ALL' ? dalamRentang : dalamRentang.filter((t) => t.status === status);
  const grup = new Map<string, WasteTransactionSummary[]>();
  for (const t of daftar) {
    const k = tanggalHari1(depositDate(t));
    grup.set(k, [...(grup.get(k) ?? []), t]);
  }
  const memuat = query.isLoading || (!membership && !query.data);
  const gagal = query.isError && !query.data;
  const chip: { id: FilterStatus; label: string }[] = [
    { id: 'ALL', label: `Semua ${hitung.ALL}` },
    { id: 'SUBMITTED', label: `Menunggu ${hitung.SUBMITTED}` },
    { id: 'VERIFIED', label: `Selesai ${hitung.VERIFIED}` },
    { id: 'REJECTED', label: `Ditolak ${hitung.REJECTED}` }
  ];

  return (
    <div>
      <AppBarDetail1 judul="Riwayat setoran" onKembali={() => router.push('/app')} />
      <div className="flex flex-col gap-3 px-4 pb-8 pt-1">
        {memuat ? (
          <MemuatBaris1 jumlah={5} tinggi={71} label="Memuat riwayat setoran" />
        ) : gagal ? (
          <KeadaanGagal1 judul="Riwayat belum bisa dimuat" keterangan={petugas ? 'Periksa koneksi internet Anda, lalu coba lagi.' : 'Periksa sambungan internet Anda, lalu coba lagi.'} onCobaLagi={() => void query.refetch()} />
        ) : (
          <>
            <div role="group" aria-label="Filter status" className="-mx-4 flex gap-1.5 overflow-x-auto px-4">
              {chip.map((c) => (
                <Chip1 key={c.id} aktif={status === c.id} onClick={() => setStatus(c.id)} className={status === c.id ? undefined : 'border border-pasir-200'}>
                  {c.label}
                </Chip1>
              ))}
            </div>
            <Chip1 onClick={() => setSheet(true)} className="w-fit border border-pasir-200" aria-label={`Ubah rentang tanggal: ${labelRentang(rentang)}`}>
              Tanggal: {labelRentang(rentang)}
            </Chip1>
            {semua.length === 0 ? (
              <KeadaanKosong1 judul="Belum ada setoran" keterangan="Setoran yang dicatat di komunitas ini akan muncul di sini." />
            ) : daftar.length === 0 ? (
              petugas && (status !== 'ALL' || pilihan !== 'semua') ? (
                <KeadaanKosong1
                  judul="Tidak ada setoran yang cocok"
                  keterangan={pilihan !== 'semua' ? `Tidak ada setoran ${rentang.dari && rentang.sampai ? 'pada ' : ''}${rentang.dari && rentang.sampai ? labelRentang(rentang) : labelRentang(rentang).replace(/^S/, 's')}. Coba ubah tanggal.` : 'Tidak ada setoran pada filter ini. Ubah filter untuk melihat yang lain.'}
                  aksi={
                    <Tombol1
                      varian="garis"
                      onClick={() => {
                        setStatus('ALL');
                        setPilihan('semua');
                        setDariSendiri('');
                        setSampaiSendiri('');
                      }}
                    >
                      Hapus filter
                    </Tombol1>
                  }
                />
              ) : (
                <KeadaanKosong1 judul="Tidak ada setoran" keterangan="Tidak ada setoran pada filter dan tanggal ini. Ubah filter untuk melihat yang lain." />
              )
            ) : (
              Array.from(grup.entries()).map(([tgl, isi]) => (
                <section key={tgl} aria-label={tgl} className="flex flex-col gap-2.5">
                  <h2 className="text-[15px] font-bold leading-[18px] text-hutan-900">{tgl}</h2>
                  {isi.map((t) => (
                    <BarisRiwayat1 key={t.id} tx={t} />
                  ))}
                </section>
              ))
            )}
          </>
        )}
      </div>
      {sheet ? (
        <SheetTanggal1
          buka={sheet}
          onTutup={() => setSheet(false)}
          pilihan={pilihan}
          dariSendiri={dariSendiri}
          sampaiSendiri={sampaiSendiri}
          onTerapkan={(p, d, s) => {
            setPilihan(p);
            setDariSendiri(d);
            setSampaiSendiri(s);
            setSheet(false);
          }}
        />
      ) : null}
    </div>
  );
}

interface BarisDetail {
  id: string;
  material: string;
  qty: number | string;
  uom: string;
  unitPrice: number | string;
  subtotal: number | string;
  catalogItem?: { sku?: string | null } | null;
}
interface DetailSetoran extends WasteTransactionSummary {
  anggotaUserId?: string | null;
  notes: string | null;
  lines: BarisDetail[];
}

const KartuDetail = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex flex-col gap-2 rounded-r1-20 border border-pasir-200 bg-kartu p-4', className)} {...props} />
);

function BarisKartu({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm font-medium text-tinta-500">{label}</span>
      <span className="min-w-0 text-right text-[15px] font-semibold text-hutan-900">{children}</span>
    </div>
  );
}

function selisihHari(a: Date, b: Date): number {
  return Math.round((awalHari(b).getTime() - awalHari(a).getTime()) / 86_400_000);
}

/** Detail setoran staf (Petugas 1.0 frame 43972 dan varian; Pengurus sama). */
export function DetailSetoranStaf1() {
  const api = useApi();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { data: session } = useSession();
  const { membership } = useActiveMembership();
  const { pointsPerKg, keaktifanPoints } = usePointRules();
  const detail = useQuery({ queryKey: ['waste-transaction-detail', id], queryFn: () => api<DetailSetoran>(`/waste-transactions/${id}`), enabled: !!id && !!session, retry: false });
  const logs = useQuery({ queryKey: ['waste-transaction-logs', id], queryFn: () => api<WasteTransactionLogEntry[]>(`/waste-transactions/${id}/logs`), enabled: !!id && !!detail.data, retry: false });
  const tx = detail.data;
  const peran = membership?.role;
  const kembali = () => router.push('/app/riwayat');

  const log = logs.data ?? [];
  const logVerifikasi = log.find((l) => l.action === 'WASTE_TRANSACTION_STATUS_CHANGED' && (l.diff as { to?: string } | null)?.to === (tx?.status === 'REJECTED' ? 'REJECTED' : 'VERIFIED'));
  const koreksi = log.filter((l) => l.action === 'WASTE_TRANSACTION_CORRECTED');
  const koreksiTerakhir = koreksi[koreksi.length - 1] ?? koreksi[0];

  const adaRupiah = tx ? showsRupiah(tx.rewardDisplay) : false;
  const adaPoin = tx ? showsPoints(tx.rewardDisplay) : false;
  const milikSendiri = !!tx && (tx.selfRecorded || (!!session?.user?.id && tx.anggotaUserId === session.user.id));
  // Aturan sama dengan layar lama: koreksi setoran menunggu oleh Petugas/Pengurus, setoran terverifikasi hanya Pengurus; tidak untuk setoran atas nama sendiri.
  const bisaKoreksi = !!tx && !milikSendiri && ((tx.status === 'SUBMITTED' && (peran === 'PENGURUS' || peran === 'PETUGAS')) || (tx.status === 'VERIFIED' && peran === 'PENGURUS'));
  // T3: Petugas atas setoran terverifikasi tidak boleh koreksi langsung; alur yang sama (/app/pendataan/koreksi/:id) mengirim pengajuan koreksi untuk disetujui Pengurus.
  const bisaAjukanKoreksi = !!tx && !milikSendiri && tx.status === 'VERIFIED' && peran === 'PETUGAS';
  // Rumus server: poin = round(kg × pts/kg) + bonus keaktifan. Tarif = aturan poin; JANGAN membagi total poin dengan berat (bonus ikut terhitung).
  const ratePoin = tx ? pointsPerKg : 0;
  const totalPoin = tx ? (tx.status === 'VERIFIED' ? Number(tx.pointsAwarded) : depositPointsEstimate(Number(tx.totalWeightKg), pointsPerKg, keaktifanPoints)) : 0;
  const totalRupiah = tx ? (tx.status === 'VERIFIED' ? (tx.rupiahValue ?? tx.totalValue) : tx.totalValue) : 0;
  const alasanTolak = tx ? ((tx.metadata?.rejection as { reason?: string } | undefined)?.reason ?? tx.rejectionReason ?? undefined) : undefined;
  const alasanKoreksi = tx ? (tx.metadata?.correctionReason as string | undefined) : undefined;
  const dKoreksi = (koreksiTerakhir?.diff ?? {}) as { before?: { totalWeightKg?: number; totalValue?: number; pointsAwarded?: number }; after?: { totalWeightKg?: number; totalValue?: number; pointsAwarded?: number } };
  const terlambat = tx ? selisihHari(depositDate(tx), new Date(tx.createdAt)) : 0;
  const tidakAda = detail.error instanceof ApiError && detail.error.status === 404;
  const tanpaAkses = detail.error instanceof ApiError && detail.error.status === 403;
  const hrefCatatUlang = peran === 'PENGURUS' ? '/app/pendataan' : '/app/scan-qr';

  const lencana = tx ? tampilStatus1(tx) : null;
  const baris: string[] = [];
  if (tx && koreksiTerakhir) {
    if (dKoreksi.before?.totalWeightKg != null && dKoreksi.after?.totalWeightKg != null) baris.push(`Berat: ${formatKg(Number(dKoreksi.before.totalWeightKg))} kg menjadi ${formatKg(Number(dKoreksi.after.totalWeightKg))} kg`);
    if (adaRupiah && dKoreksi.before?.totalValue != null && dKoreksi.after?.totalValue != null) baris.push(`Rupiah: ${rupiah1(Number(dKoreksi.before.totalValue))} menjadi ${rupiah1(Number(dKoreksi.after.totalValue))}`);
    if (adaPoin && dKoreksi.before?.pointsAwarded != null && dKoreksi.after?.pointsAwarded != null) baris.push(`Poin: ${formatNumber(Number(dKoreksi.before.pointsAwarded))} pts menjadi ${formatNumber(Number(dKoreksi.after.pointsAwarded))} pts`);
  }

  return (
    <div>
      <AppBarDetail1 judul="Detail setoran" onKembali={kembali} />
      <div className="flex flex-col gap-3 px-4 pb-8 pt-1">
        {detail.isLoading ? <MemuatBaris1 jumlah={3} tinggi={130} label="Memuat detail setoran" /> : null}
        {detail.isError && !tx ? (
          tidakAda || tanpaAkses ? (
            <KeadaanKosong1
              judul={tidakAda ? 'Setoran tidak ditemukan' : 'Anda tidak punya akses'}
              keterangan={tidakAda ? 'Setoran ini mungkin sudah dihapus.' : 'Setoran ini bukan dari komunitas yang Anda kelola.'}
              aksi={<Tombol1 varian="garis" onClick={kembali}>Kembali ke Riwayat</Tombol1>}
            />
          ) : (
            <KeadaanGagal1 judul="Detail setoran belum bisa dimuat" keterangan={peran === 'PETUGAS' ? 'Periksa koneksi internet Anda, lalu coba lagi.' : 'Periksa sambungan internet Anda, lalu coba lagi.'} onCobaLagi={() => void detail.refetch()} />
          )
        ) : null}
        {tx && lencana ? (
          <>
            <KartuDetail className="gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="flex flex-wrap items-center gap-1.5">
                  <Lencana1 varian={tx.status === 'VERIFIED' ? 'terverifikasi' : lencana.varian} className="min-h-[25px] px-3 text-xs">
                    {tx.status === 'VERIFIED' ? 'Terverifikasi' : lencana.lencana}
                  </Lencana1>
                  {tx.status === 'VERIFIED' && tx.isCorrected ? (
                    <Lencana1 className="min-h-[25px] px-3 text-xs">Dikoreksi</Lencana1>
                  ) : null}
                </span>
                <span className="text-[13px] font-medium text-tinta-500">{tanggalHari1(depositDate(tx))}</span>
              </div>
              <p className="text-[22px] font-bold leading-[27px] text-hutan-900">{tx.anggotaName ?? 'Tanpa anggota'}</p>
              <p className="text-[13px] text-tinta-500">{[tx.memberCode, tx.komunitasName].filter(Boolean).join(' · ')}</p>
            </KartuDetail>

            <KartuDetail>
              <h2 className="text-sm font-semibold text-hutan-700">Rincian timbangan</h2>
              {tx.lines.map((l) => {
                const kg = Number(l.qty);
                const satuan = l.uom.toLowerCase();
                return (
                  <div key={l.id} className="flex flex-col gap-1.5 pt-1">
                    {l.catalogItem?.sku ? <span className="inline-flex w-fit items-center rounded-lg bg-krem-200 px-2.5 py-1 text-sm font-bold text-tinta-900">{l.catalogItem.sku}</span> : null}
                    <p className="text-[15px] font-semibold text-hutan-900">
                      {l.material} · {formatQty(l.qty, l.uom)} {satuan}
                    </p>
                    {adaRupiah ? (
                      <p className="text-sm text-hutan-900">
                        {Number(l.unitPrice) > 0 ? `${rupiah1(Number(l.unitPrice))}/${satuan} × ${formatQty(l.qty, l.uom)} ${satuan} = ${rupiah1(Number(l.subtotal))}` : 'Belum bisa dinilai (harga belum ada di katalog)'}
                      </p>
                    ) : null}
                    {adaPoin && ratePoin > 0 && tx.lines.length === 1 && l.uom.toUpperCase() === 'KG' ? (
                      <p className="text-sm text-hutan-900">
                        {rincianPoinSetoran(kg, ratePoin, keaktifanPoints, tx.status === 'VERIFIED' ? Number(tx.pointsAwarded) : null).teks(formatQty(l.qty, l.uom), formatNumber)}
                      </p>
                    ) : null}
                  </div>
                );
              })}
              {tx.lines.length === 0 ? <p className="text-sm text-tinta-500">Tidak ada rincian item.</p> : null}
              <div aria-hidden="true" className="my-1 h-px bg-pasir-200" />
              {adaRupiah ? (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-tinta-500">Total Rupiah</span>
                  <span className="text-[22px] font-bold leading-[27px] text-hutan-900">{tx.hasUnpricedLines && Number(totalRupiah) === 0 ? 'Belum bisa dinilai' : rupiah1(Number(totalRupiah))}</span>
                </div>
              ) : null}
              {adaPoin && ratePoin > 0 && tx.lines.length > 1 && Number(tx.totalWeightKg) > 0 ? (
                // Banyak jenis: poin dihitung server dari berat total, jadi rinciannya satu baris untuk seluruh setoran.
                <p className="text-sm text-hutan-900">
                  {rincianPoinSetoran(Number(tx.totalWeightKg), ratePoin, keaktifanPoints, tx.status === 'VERIFIED' ? Number(tx.pointsAwarded) : null).teks(formatQty(tx.totalWeightKg, 'KG'), formatNumber)}
                </p>
              ) : null}
              {adaPoin ? (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-tinta-500">{tx.status === 'VERIFIED' ? 'Total poin' : 'Perkiraan poin'}</span>
                  <span className="text-[22px] font-bold leading-[27px] text-hutan-900">{formatNumber(totalPoin)} pts</span>
                </div>
              ) : null}
            </KartuDetail>

            <KartuDetail className="gap-1">
              <BarisKartu label="Dicatat oleh">{tx.selfReported ? 'Lapor mandiri' : (tx.recordedByName ?? tx.petugasName ?? 'Tidak tercatat')}</BarisKartu>
              <p className="text-[13px] text-tinta-500">{tanggalHariJam1(tx.createdAt)}</p>
              <div className="pt-1">
                <BarisKartu label={tx.status === 'REJECTED' ? 'Ditolak oleh' : 'Diverifikasi oleh'}>
                  {tx.status === 'SUBMITTED' ? 'Belum diverifikasi' : (tx.verifiedByName ?? logVerifikasi?.actorName ?? (logs.isLoading ? 'Memuat…' : 'Tidak tercatat'))}
                </BarisKartu>
              </div>
              {tx.status === 'SUBMITTED' ? (
                milikSendiri ? <p className="text-[13px] text-tinta-500">Menunggu petugas lain</p> : null
              ) : logVerifikasi ? (
                <p className="text-[13px] text-tinta-500">{tanggalHariJam1(logVerifikasi.createdAt)}</p>
              ) : null}
            </KartuDetail>

            {tx.status === 'REJECTED' ? (
              <Banner1 varian="galat">Alasan ditolak: {alasanTolak || 'tidak dicatat'}. Setoran ini tidak masuk tabungan dan poin.</Banner1>
            ) : null}
            {tx.status === 'VERIFIED' && tx.isCorrected ? (
              <div role="status" className="flex flex-col gap-1.5 rounded-r1-20 bg-kuning-100 p-4 text-kuning-900">
                <p className="text-[15px] font-bold">Koreksi: nilai lama menjadi nilai baru</p>
                {baris.map((b) => (
                  <p key={b} className="text-sm font-semibold">
                    {b}
                  </p>
                ))}
                {alasanKoreksi ? (
                  <p className="text-sm">
                    Alasan: {alasanKoreksi}.{koreksiTerakhir ? ` Dikoreksi ${koreksiTerakhir.actorName ?? 'staf'} · ${new Date(koreksiTerakhir.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}.` : ''}
                  </p>
                ) : null}
              </div>
            ) : null}
            {terlambat >= 1 ? (
              <Banner1 varian="peringatan">
                Diinput terlambat: ditimbang {tanggalHari1(depositDate(tx))}, baru dicatat {tanggalHari1(new Date(tx.createdAt))} ({terlambat} hari kemudian).
              </Banner1>
            ) : null}
            {tx.status === 'SUBMITTED' && milikSendiri ? <Banner1 varian="info">Setoran yang Anda catat harus dicek petugas lain.</Banner1> : null}
            {tx.notes ? (
              <KartuDetail>
                <p className="text-sm text-tinta-500">Catatan</p>
                <p className="text-[15px] text-hutan-900">{tx.notes}</p>
              </KartuDetail>
            ) : null}

            {bisaKoreksi ? (
              <Link
                href={`/app/pendataan/koreksi/${tx.id}`}
                className="inline-flex h-12 w-full items-center justify-center rounded-full border-[1.5px] border-daun-600 bg-kartu px-7 text-[15px] font-bold text-daun-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
              >
                Koreksi setoran
              </Link>
            ) : null}
            {bisaAjukanKoreksi ? (
              <Link
                href={`/app/pendataan/koreksi/${tx.id}`}
                className="inline-flex h-12 w-full items-center justify-center rounded-full border-[1.5px] border-daun-600 bg-kartu px-7 text-[15px] font-bold text-daun-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
              >
                Ajukan koreksi
              </Link>
            ) : null}
            {tx.status === 'REJECTED' ? (
              <Link
                href={hrefCatatUlang}
                className="inline-flex h-12 w-full items-center justify-center rounded-full border-[1.5px] border-daun-600 bg-kartu px-7 text-[15px] font-bold text-daun-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
              >
                Catat ulang setoran ini
              </Link>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
