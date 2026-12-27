'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, ChevronDown, Package } from 'lucide-react';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import { KeadaanGagal1, KeadaanKosong1, Lencana1, MemuatBaris1, type VarianLencana1 } from '@/components/pwa-1/elemen';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { usePointRules } from '@/hooks/use-point-rules';
import { ApiError } from '@/lib/api-client';
import { depositDate, sumKg, weighedThisMonth } from '@/lib/contribution';
import { formatKg } from '@/lib/format';
import { KOMUNITAS_ROLE_LABEL, TRANSACTION_STATUS_LABEL, WASTE_FACILITY_LABEL, wasteTypeLabel, wasteTypesOf } from '@/lib/labels';
import { rincianPoinSetoran } from '@/lib/points';
import { HIDDEN_WASTE_FACILITY_TYPES } from '@/lib/waste-types';
import { cn } from '@/lib/utils';
import type { PaginatedData, WasteTransactionLogEntry, WasteTransactionSummary } from '@green-community/types';
import { DaftarPesanan1 } from './pesanan';
import { AppBarDetail1, tanggalPendek1, rupiah1 } from './umum';

const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const VARIAN_STATUS: Record<string, VarianLencana1> = { SUBMITTED: 'menunggu', VERIFIED: 'terverifikasi', REJECTED: 'ditolak', DRAFT: 'netral' };
type TabRiwayat = 'setoran' | 'pesanan';
type FilterStatus = 'ALL' | 'SUBMITTED' | 'VERIFIED' | 'REJECTED';
const PILIHAN_STATUS: { id: Exclude<FilterStatus, 'ALL'>; label: string }[] = [
  { id: 'SUBMITTED', label: 'Menunggu verifikasi' },
  { id: 'VERIFIED', label: 'Terverifikasi' },
  { id: 'REJECTED', label: 'Ditolak' }
];

/**
 * Filter Riwayat Pola A (keputusan pemilik 8 Des, menyimpang dari 19243/30134; referensi Pinterest "Transaction History UI
 * Redesign"): dua tombol sama lebar "Jenis: ... ▾" dan "Status: ... ▾". Pilihan muncul sebagai menu kecil tepat di bawah
 * tombol (bukan lembar bawah, permintaan pemilik): baris 48 px dengan jumlah dan centang.
 */
function FilterDropdown1<T extends string>({
  label,
  judul,
  nilai,
  pilihan,
  onPilih
}: {
  label: string;
  judul: string;
  nilai: T;
  pilihan: { id: T; label: string; ringkas: string; jumlah: number }[];
  onPilih: (id: T) => void;
}) {
  const terpilih = pilihan.find((p) => p.id === nilai) ?? pilihan[0];
  const aktif = nilai !== pilihan[0]?.id;
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        className={cn(
          'group flex h-12 min-w-0 flex-1 items-center justify-between gap-1.5 rounded-full border px-4 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
          aktif ? 'border-transparent bg-hutan-900 text-white' : 'border-krem-200 bg-kartu text-tinta-900'
        )}
        aria-label={`${judul}: ${terpilih?.ringkas ?? ''}`}
      >
        <span className="min-w-0 truncate">
          <span className={aktif ? 'text-krem-200' : 'text-tinta-500'}>{label}: </span>
          <span className="font-bold">{terpilih?.ringkas}</span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="z-50 min-w-[var(--radix-dropdown-menu-trigger-width)] rounded-r1-16 border border-krem-200 bg-kartu p-1.5 font-r1 shadow-r1-dialog"
        >
          <DropdownMenu.RadioGroup value={nilai} onValueChange={(v) => onPilih(v as T)}>
            {pilihan.map((p) => (
              <DropdownMenu.RadioItem
                key={p.id}
                value={p.id}
                className="flex min-h-12 cursor-pointer select-none items-center gap-2.5 rounded-r1-12 px-3 text-base text-tinta-900 outline-none data-[highlighted]:bg-krem-50 data-[state=checked]:font-bold data-[state=checked]:text-hutan-900"
              >
                <span className="min-w-0 flex-1">{p.label}</span>
                <span className="text-sm font-normal text-tinta-500">{p.jumlah}</span>
                <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                  <DropdownMenu.ItemIndicator>
                    <Check className="h-5 w-5 text-hutan-700" aria-hidden="true" />
                  </DropdownMenu.ItemIndicator>
                </span>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function latarIkonJenis1(tx: WasteTransactionSummary): string {
  const t = wasteTypesOf(tx)[0];
  return t === 'PLASTIK' || t === 'BIJIH_PLASTIK' ? 'bg-langit-100' : t === 'KERTAS' ? 'bg-pasir-200' : 'bg-krem-200';
}

/** Baris setoran (node 19274): nilai kanan = rupiah + "menunggu" bila menunggu, kg + poin/rupiah bila terverifikasi, kg + "tidak dihitung" bila ditolak. */
function BarisSetoranAnggota1({ tx }: { tx: WasteTransactionSummary }) {
  const jenis = wasteTypeLabel(tx);
  const rupiah = showsRupiah(tx.rewardDisplay);
  const poin = showsPoints(tx.rewardDisplay);
  const besar = tx.status === 'SUBMITTED' && rupiah ? rupiah1(tx.totalValue) : `${formatKg(tx.totalWeightKg)} kg`;
  const kecil: string[] =
    tx.status === 'VERIFIED'
      ? [poin ? `+${tx.pointsAwarded.toLocaleString('id-ID')} pts` : '', rupiah ? `${poin ? '' : '+'}${rupiah1(tx.rupiahValue ?? tx.totalValue)}` : ''].filter(Boolean)
      : tx.status === 'SUBMITTED'
        ? ['menunggu']
        : tx.status === 'REJECTED'
          ? ['tidak dihitung']
          : [];
  return (
    <Link
      href={`/app/riwayat/${tx.id}`}
      aria-label={`${jenis}, ${TRANSACTION_STATUS_LABEL[tx.status] ?? tx.status}, ${besar}`}
      className="flex min-h-[94px] items-center gap-3 rounded-r1-20 border border-krem-200 bg-kartu p-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      <span aria-hidden="true" className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-r1-16 text-tinta-900', latarIkonJenis1(tx))}>
        <Package className="h-6 w-6" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="text-[15px] font-bold leading-[18px] text-tinta-900">{jenis}</span>
        <span className="text-xs leading-[15px] text-tinta-500">Timbang {tanggalPendek1(depositDate(tx).toISOString())}</span>
        <Lencana1 varian={VARIAN_STATUS[tx.status] ?? 'netral'} className="min-h-[23px] px-2.5 py-1 text-xs leading-[15px]">
          {TRANSACTION_STATUS_LABEL[tx.status] ?? tx.status}
        </Lencana1>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0.5">
        <span className="text-base font-bold leading-[19px] text-tinta-900">{besar}</span>
        {kecil.map((k) => (
          <span key={k} className={cn('text-xs leading-[15px]', tx.status === 'VERIFIED' ? 'font-bold text-hutan-700' : 'text-tinta-500')}>
            {k}
          </span>
        ))}
      </span>
    </Link>
  );
}

/** Riwayat / Memuat (frame 19588): tiga baris kerangka putih bergaris krem/200 (ikon 48, dua garis, pil). */
function MemuatRiwayat1() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3.5">
      <span className="sr-only">Memuat riwayat setoran</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex h-[77px] items-center gap-3 rounded-r1-20 border border-krem-200 bg-kartu px-3.5 motion-safe:animate-pulse">
          <span className="h-12 w-12 shrink-0 rounded-r1-16 bg-krem-200" />
          <span className="flex min-w-0 flex-1 flex-col gap-2.5">
            <span className="h-3 w-[120px] rounded-full bg-krem-200" />
            <span className="h-3 w-[180px] max-w-full rounded-full bg-krem-200" />
          </span>
          <span className="h-3.5 w-[58px] shrink-0 rounded-full bg-krem-200" />
        </div>
      ))}
    </div>
  );
}

/** Riwayat / Normal, Filter status, Memuat, Gagal, Kosong (frame 19243, 30134, 19588, 19473, 19358) untuk Anggota. */
export function RiwayatAnggota1() {
  const api = useApi();
  const router = useRouter();
  const sp = useSearchParams();
  const { membership } = useActiveMembership();
  const [tab, setTabState] = useState<TabRiwayat>(sp.get('tab') === 'pesanan' ? 'pesanan' : 'setoran');
  const [status, setStatus] = useState<FilterStatus>(sp.get('status') === 'SUBMITTED' ? 'SUBMITTED' : 'ALL');
  const [jenis, setJenis] = useState('ALL');
  const setTab = (t: TabRiwayat) => {
    setTabState(t);
    router.replace(t === 'pesanan' ? '/app/riwayat?tab=pesanan' : '/app/riwayat', { scroll: false });
  };

  const query = useQuery({
    queryKey: ['riwayat-setoran', membership?.membershipId],
    queryFn: () => api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', { query: { anggotaMembershipId: membership!.membershipId, pageSize: 50 } }),
    enabled: !!membership,
    retry: 1
  });

  const semua = (query.data?.items ?? []).filter((t) => !HIDDEN_WASTE_FACILITY_TYPES.has(t.wasteType)).sort((a, b) => depositDate(b).getTime() - depositDate(a).getTime());
  const bulanIni = semua.filter((t) => weighedThisMonth(t, new Date()));
  const poinBulanIni = bulanIni.filter((t) => t.status === 'VERIFIED' && showsPoints(t.rewardDisplay)).reduce((s, t) => s + Number(t.pointsAwarded), 0);
  const adaPoin = bulanIni.length === 0 || bulanIni.some((t) => showsPoints(t.rewardDisplay));
  const rupiahBulanIni = bulanIni.filter((t) => t.status === 'VERIFIED' && showsRupiah(t.rewardDisplay)).reduce((s, t) => s + Number(t.rupiahValue ?? 0), 0);
  const menunggu = bulanIni.filter((t) => t.status === 'SUBMITTED').length;

  const sumber = status === 'ALL' ? semua : semua.filter((t) => t.status === status);
  const jenisAda = Array.from(new Set(semua.flatMap(wasteTypesOf)));
  const daftar = jenis === 'ALL' ? sumber : sumber.filter((t) => wasteTypesOf(t).includes(jenis as WasteTransactionSummary['wasteType']));
  const grup = new Map<string, WasteTransactionSummary[]>();
  for (const t of daftar) {
    const d = depositDate(t);
    const k = `${NAMA_BULAN[d.getMonth()].toUpperCase()} ${d.getFullYear()}`;
    grup.set(k, [...(grup.get(k) ?? []), t]);
  }

  return (
    <div>
      <header className="flex items-center justify-between bg-krem-50 px-5 pb-3 pt-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="text-[22px] font-bold leading-[27px] text-tinta-900">Riwayat Setoran</h1>
          <p className="truncate text-xs leading-[15px] text-tinta-500">{membership?.komunitasName}</p>
        </div>
      </header>
      <div className="flex flex-col gap-3.5 px-5 pb-8 pt-1">
        <div role="tablist" aria-label="Jenis riwayat" className="flex gap-2">
          {(['setoran', 'pesanan'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn('h-11 flex-1 rounded-full text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', tab === t ? 'bg-daun-600 text-white' : 'border border-krem-200 bg-kartu text-tinta-900')}
            >
              {t === 'setoran' ? 'Setoran' : 'Pesanan'}
            </button>
          ))}
        </div>

        {tab === 'pesanan' ? (
          <DaftarPesanan1 />
        ) : query.isLoading || (!membership && !query.data) ? (
          <MemuatRiwayat1 />
        ) : query.isError && !query.data ? (
          <KeadaanGagal1 judul="Riwayat belum bisa dimuat" keterangan="Setoran Anda tidak hilang. Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void query.refetch()} />
        ) : semua.length === 0 ? (
          <KeadaanKosong1 judul="Belum ada setoran" keterangan={`Setoran pertama Anda akan muncul di sini. Tunjukkan kode QR Anda ke ${KOMUNITAS_ROLE_LABEL.PETUGAS ?? 'Petugas'} saat menimbang sampah.`} />
        ) : (
          <>
            <div className="flex gap-1.5">
              <div className="relative flex min-h-[84px] min-w-0 flex-auto flex-col justify-center gap-0.5 overflow-hidden rounded-r1-22 bg-hutan-900 p-3.5 text-white">
                <svg aria-hidden="true" viewBox="0 0 98 84" fill="none" className="absolute inset-0 h-full w-full">
                  <circle className="stroke-kartu" cx="93" cy="59" r="45" strokeOpacity="0.122" strokeWidth="1.2" />
                  <circle className="stroke-limau-400" cx="93" cy="59" r="27" strokeOpacity="0.2" strokeWidth="1.2" />
                </svg>
                <p className="relative text-xl font-bold leading-6">{formatKg(sumKg(bulanIni.filter((t) => t.status === 'VERIFIED')))} kg</p>
                <p className="relative text-xs leading-[15px] text-hutan-100">Bulan ini</p>
              </div>
              <div className="flex min-h-[84px] min-w-0 flex-auto flex-col justify-center gap-0.5 rounded-r1-22 bg-limau-100 p-3.5 text-hutan-900">
                <p className="text-xl font-bold leading-6">{adaPoin ? `+${poinBulanIni.toLocaleString('id-ID')}` : rupiah1(rupiahBulanIni)}</p>
                <p className="text-xs leading-[15px] text-limau-900">{adaPoin ? 'Poin diterima' : 'Saldo diterima'}</p>
              </div>
              <div className="flex min-h-[84px] min-w-0 flex-auto flex-col justify-center gap-0.5 rounded-r1-22 bg-kuning-100 p-3.5 text-kuning-900">
                <p className="text-xl font-bold leading-6">{menunggu}</p>
                <p className="max-w-[84px] text-xs leading-[15px]">Menunggu verifikasi</p>
              </div>
            </div>
            <div className="flex gap-2" role="group" aria-label="Filter riwayat">
              <FilterDropdown1
                label="Jenis"
                judul="Jenis sampah"
                nilai={jenis}
                onPilih={setJenis}
                pilihan={[
                  { id: 'ALL', label: 'Semua jenis', ringkas: 'Semua', jumlah: sumber.length },
                  ...jenisAda.map((j) => {
                    const nama = WASTE_FACILITY_LABEL[j] ?? j;
                    return { id: j as string, label: nama, ringkas: nama, jumlah: sumber.filter((t) => wasteTypesOf(t).includes(j)).length };
                  })
                ]}
              />
              <FilterDropdown1<FilterStatus>
                label="Status"
                judul="Status setoran"
                nilai={status}
                onPilih={setStatus}
                pilihan={[
                  { id: 'ALL', label: 'Semua status', ringkas: 'Semua', jumlah: semua.length },
                  ...PILIHAN_STATUS.map((p) => ({ id: p.id, label: p.label, ringkas: p.label, jumlah: semua.filter((t) => t.status === p.id).length }))
                ]}
              />
            </div>
            {daftar.length === 0 ? (
              <KeadaanKosong1 judul="Tidak ada setoran" keterangan="Tidak ada setoran dengan filter ini." />
            ) : (
              Array.from(grup.entries()).map(([bulan, isi]) => (
                <section key={bulan} className="flex flex-col gap-3.5">
                  <h2 className="text-xs font-bold leading-[15px] tracking-[0.08em] text-tinta-500">{bulan}</h2>
                  {isi.map((t) => (
                    <BarisSetoranAnggota1 key={t.id} tx={t} />
                  ))}
                </section>
              ))
            )}
          </>
        )}
      </div>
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
  notes: string | null;
  lines: BarisDetail[];
}

/** Detail Setoran (frame 20399, 31220, 31139, 29877, 29793, 29550, 20400) untuk Anggota. */
export function DetailSetoranAnggota1() {
  const api = useApi();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { data: session } = useSession();
  const detail = useQuery({ queryKey: ['waste-transaction-detail', id], queryFn: () => api<DetailSetoran>(`/waste-transactions/${id}`), enabled: !!id && !!session, retry: false });
  const logs = useQuery({ queryKey: ['waste-transaction-logs', id], queryFn: () => api<WasteTransactionLogEntry[]>(`/waste-transactions/${id}/logs`), enabled: !!id && !!detail.data, retry: false });
  const tx = detail.data;
  const verifikator = (logs.data ?? []).find((l) => l.action === 'WASTE_TRANSACTION_STATUS_CHANGED' && (l.diff as { to?: string } | null)?.to === 'VERIFIED');
  const penolak = (logs.data ?? []).find((l) => l.action === 'WASTE_TRANSACTION_STATUS_CHANGED' && (l.diff as { to?: string } | null)?.to === 'REJECTED');
  const koreksi = (logs.data ?? []).filter((l) => l.action === 'WASTE_TRANSACTION_CORRECTED');
  const alasanTolak = (tx?.metadata?.rejection as { reason?: string } | undefined)?.reason;
  const adaRupiah = tx ? showsRupiah(tx.rewardDisplay) : false;
  const adaPoin = tx ? showsPoints(tx.rewardDisplay) : false;
  const tidakAda = detail.error instanceof ApiError && detail.error.status === 404;
  const alasanKoreksi = (tx?.metadata?.correctionReason as string | undefined) ?? undefined;
  const koreksiTerakhir = koreksi[koreksi.length - 1] ?? koreksi[0];
  const dKoreksi = (koreksiTerakhir?.diff ?? {}) as { before?: { totalWeightKg?: number; totalValue?: number }; after?: { totalWeightKg?: number; totalValue?: number } };
  const aturanPoin = usePointRules();
  // Rumus server: poin = round(kg × pts/kg) + bonus keaktifan. Tarif dari aturan poin saat ini (GET /point-rules); JANGAN membagi total poin dengan berat (bonus keaktifan ikut terhitung).
  const ratePoin = aturanPoin.isLoaded ? aturanPoin.pointsPerKg : 0;

  /** Baris hero (node 20902): nilai di bawah berat bergantung status (frame 20399, 29550, 29793). */
  const barisNilai = (() => {
    if (!tx) return '';
    if (tx.status === 'REJECTED') return 'Tidak ada poin dan saldo';
    if (tx.status === 'SUBMITTED') return adaRupiah ? `${rupiah1(tx.totalValue)} · poin menyusul` : 'Poin menyusul';
    return [adaPoin ? `+${tx.pointsAwarded.toLocaleString('id-ID')} pts` : null, adaRupiah ? rupiah1(tx.rupiahValue ?? tx.totalValue) : null].filter(Boolean).join(' · ');
  })();

  return (
    <div>
      <AppBarDetail1 judul="Detail Setoran" onKembali={() => router.push('/app/riwayat')} />
      <div className="flex flex-col gap-3.5 px-5 pb-8 pt-1">
        {detail.isLoading ? <MemuatBaris1 jumlah={3} tinggi={120} label="Memuat detail setoran" /> : null}
        {detail.isError && !tx ? (
          tidakAda ? (
            <KeadaanKosong1 judul="Setoran tidak ditemukan" keterangan="Setoran ini tidak ada atau bukan milik Anda." />
          ) : (
            <KeadaanGagal1 judul="Tidak bisa terhubung ke server" keterangan="Periksa koneksi internet, lalu coba lagi atau kembali ke Riwayat." onCobaLagi={() => void detail.refetch()} />
          )
        ) : null}
        {tx ? (
          <>
            {/* hero setoran (node 20902): hutan/900, radius 28, berat 44/700, lencana status limau/400 bila terverifikasi */}
            <div className="relative flex flex-col gap-1.5 overflow-hidden rounded-r1-28 bg-hutan-900 p-5 text-white">
              {/* dekor gelombang (node 23512 sampai 23514) */}
              <svg aria-hidden="true" viewBox="0 0 350 141" fill="none" className="absolute inset-0 h-full w-full">
                <path className="stroke-kartu" transform="translate(150 73.5)" d="M0 12C18.333 -4 36.667 28 55 12C73.333 -4 91.667 -4 110 12C128.333 28 146.667 28 165 12C183.333 -4 201.667 -4 220 12" strokeOpacity="0.102" strokeWidth="1.4" />
                <path className="stroke-limau-400" transform="translate(150 97.5)" d="M0 12C18.333 -4 36.667 28 55 12C73.333 -4 91.667 -4 110 12C128.333 28 146.667 28 165 12C183.333 -4 201.667 -4 220 12" strokeOpacity="0.18" strokeWidth="1.4" />
                <path className="stroke-kartu" transform="translate(150 121.5)" d="M0 12C18.333 -4 36.667 28 55 12C73.333 -4 91.667 -4 110 12C128.333 28 146.667 28 165 12C183.333 -4 201.667 -4 220 12" strokeOpacity="0.078" strokeWidth="1.4" />
              </svg>
              <p className="relative text-xs font-bold leading-[15px] tracking-[0.08em] text-limau-400">TIMBANG {tanggalPendek1(depositDate(tx).toISOString()).toUpperCase()}</p>
              <div className="relative flex items-center justify-between gap-3">
                <p className="text-[44px] font-bold leading-[53px] tracking-[-0.02em]">{formatKg(tx.totalWeightKg)} kg</p>
                {tx.status === 'VERIFIED' && koreksi.length === 0 ? (
                  <Lencana1 className="min-h-[27px] bg-limau-400 px-3 py-1.5 text-xs leading-[15px] text-hutan-900">{TRANSACTION_STATUS_LABEL[tx.status] ?? tx.status}</Lencana1>
                ) : (
                  <Lencana1 varian={tx.status === 'VERIFIED' ? 'netral' : (VARIAN_STATUS[tx.status] ?? 'netral')} className="min-h-[27px] px-3 py-1.5 text-xs leading-[15px]">
                    {tx.status === 'VERIFIED' ? 'Dikoreksi' : (TRANSACTION_STATUS_LABEL[tx.status] ?? tx.status)}
                  </Lencana1>
                )}
              </div>
              <p className="relative text-[17px] font-bold leading-[21px] text-kuning-300">{barisNilai}</p>
            </div>
            {tx.status === 'REJECTED' ? (
              <div role="alert" className="flex flex-col gap-1 rounded-r1-20 border border-bahaya-300 bg-bahaya-50 p-4">
                <p className="text-[13px] font-bold text-bahaya-600">Alasan penolakan</p>
                <p className="text-[13px] text-tinta-900">{alasanTolak || 'Alasan penolakan tidak dicatat.'}</p>
              </div>
            ) : null}
            {koreksi.length > 0 ? (
              <div role="status" className="flex flex-col gap-1.5 rounded-r1-20 bg-kuning-100 p-4">
                <p className="text-[13px] font-bold text-kuning-900">Setoran ini dikoreksi</p>
                <div className="whitespace-pre-line text-[13px] font-bold text-tinta-900">
                  {[
                    dKoreksi.before?.totalWeightKg != null && dKoreksi.after?.totalWeightKg != null ? `Berat ${formatKg(Number(dKoreksi.before.totalWeightKg))} kg → ${formatKg(Number(dKoreksi.after.totalWeightKg))} kg` : null,
                    adaRupiah && dKoreksi.before?.totalValue != null && dKoreksi.after?.totalValue != null ? `Saldo ${rupiah1(Number(dKoreksi.before.totalValue))} → ${rupiah1(Number(dKoreksi.after.totalValue))}` : null
                  ]
                    .filter(Boolean)
                    .join('\n')}
                </div>
                {alasanKoreksi ? <p className="text-[13px] text-tinta-900">Alasan: {alasanKoreksi}</p> : null}
              </div>
            ) : null}

            <section aria-label="Rincian per kode" className="flex flex-col gap-2.5 rounded-r1-24 border border-krem-200 bg-kartu p-4">
              <h2 className="text-xs font-bold leading-[15px] tracking-[0.08em] text-tinta-500">RINCIAN PER KODE</h2>
              {tx.lines.map((l) => (
                <div key={l.id} className="flex items-center gap-3">
                  <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-r1-14 bg-langit-100 text-tinta-900">
                    <Package className="h-6 w-6" />
                  </span>
                  {l.catalogItem?.sku ? <span className="shrink-0 rounded-lg bg-krem-200 px-2.5 py-1 text-sm font-bold leading-[17px] text-tinta-900">{l.catalogItem.sku}</span> : null}
                  <p className="min-w-0 flex-1 text-[15px] font-bold text-tinta-900">{l.material}</p>
                  <p className="shrink-0 text-[15px] font-bold text-hutan-700">
                    {Number(l.qty).toLocaleString('id-ID')} {l.uom.toLowerCase()}
                  </p>
                </div>
              ))}
              {adaRupiah
                ? tx.lines.map((l) => (
                    <p key={`r-${l.id}`} className="text-[13px] text-tinta-500">
                      {rupiah1(Number(l.unitPrice))}/{l.uom.toLowerCase()} × {Number(l.qty).toLocaleString('id-ID')} {l.uom.toLowerCase()}
                      {tx.status === 'REJECTED' ? ' (tidak dihitung)' : ` = ${rupiah1(Number(l.subtotal))}`}
                    </p>
                  ))
                : null}
              {adaPoin && tx.lines.length > 1 && ratePoin > 0 && Number(tx.totalWeightKg) > 0 && tx.status !== 'REJECTED' ? (
                <p className="text-[13px] text-tinta-500">
                  {rincianPoinSetoran(Number(tx.totalWeightKg), ratePoin, aturanPoin.keaktifanPoints, tx.status === 'VERIFIED' ? Number(tx.pointsAwarded) : null).teks(Number(tx.totalWeightKg).toLocaleString('id-ID'), (n) => n.toLocaleString('id-ID'))}
                </p>
              ) : null}
              {adaPoin && tx.lines.length === 1 && ratePoin > 0 && tx.lines[0].uom.toUpperCase() === 'KG'
                ? tx.lines.map((l) => (
                    <p key={`p-${l.id}`} className="text-[13px] text-tinta-500">
                      {tx.status === 'REJECTED'
                        ? `${Number(l.qty).toLocaleString('id-ID')} kg × ${ratePoin.toLocaleString('id-ID')} pts/kg (tidak dihitung)`
                        : rincianPoinSetoran(Number(l.qty), ratePoin, aturanPoin.keaktifanPoints, tx.status === 'VERIFIED' ? Number(tx.pointsAwarded) : null).teks(Number(l.qty).toLocaleString('id-ID'), (n) => n.toLocaleString('id-ID'))}
                    </p>
                  ))
                : null}
            </section>

            <section aria-label="Pencatatan" className="flex flex-col gap-3 rounded-r1-24 border border-krem-200 bg-kartu p-4">
              <div className="flex justify-between gap-3 text-sm">
                <span className="text-[13px] text-tinta-500">Dicatat oleh</span>
                <span className="font-bold text-tinta-900">{tx.recordedByName ?? (tx.selfReported ? 'Lapor mandiri' : (tx.petugasName ?? '-'))}</span>
              </div>
              <div className="flex justify-between gap-3 text-sm">
                <span className="text-[13px] text-tinta-500">{tx.status === 'REJECTED' ? 'Ditolak oleh' : 'Diverifikasi oleh'}</span>
                <span className="font-bold text-tinta-900">{tx.status === 'VERIFIED' ? (tx.verifiedByName ?? verifikator?.actorName ?? '-') : tx.status === 'REJECTED' ? (penolak?.actorName ?? '-') : 'Belum diverifikasi'}</span>
              </div>
              <div className="flex justify-between gap-3 text-sm">
                <span className="text-[13px] text-tinta-500">Disetor di</span>
                <span className="font-bold text-tinta-900">{tx.komunitasName}</span>
              </div>
            </section>
          </>
        ) : null}
      </div>
    </div>
  );
}
