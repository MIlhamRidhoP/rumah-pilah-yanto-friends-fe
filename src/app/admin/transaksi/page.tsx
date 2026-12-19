'use client';

import { Suspense, useState, type ReactNode } from 'react';
import { useSession } from 'next-auth/react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { usePointRules } from '@/hooks/use-point-rules';
import { pointsForWeight } from '@/lib/points';
import { ApiError } from '@/lib/api-client';
import { formatKg, formatNumber, formatRupiah } from '@/lib/format';
import { labelPeriode } from '@/lib/periode';
import { TRANSACTION_STATUS_LABEL, WASTE_FACILITY_LABEL, wasteTypeLabel as typeLabel } from '@/lib/labels';
import { COLLECTION_WASTE_TYPES } from '@/lib/waste-types';
import { invalidateDomains, invalidateNavCount } from '@/lib/query-keys';
import {
  BarFilter,
  DialogEkspor,
  JudulHalaman,
  KartuRingkasan,
  Lencana,
  MemuatRingkasan,
  PilihanBercari,
  SelUtama,
  TabelInteraktif,
  Tombol,
  tampilkanToastBerhasil,
  useStateTabelUrl,
  type FilterAktif,
  type KolomInteraktif
} from '@/components/admin-1';
import { isSuperAdminUser, type KomunitasSummary, type PaginatedData, type WasteTransactionLogEntry, type WasteTransactionSummary } from '@green-community/types';
import { usePeriode } from '@/components/admin-shell-1/pemilih-periode';
import { PanelSetoran, type StatusPengingat } from './panel-setoran';
import { KartuMenungguKomunitas } from './kartu-menunggu-komunitas';
import { DialogVerifikasiMassal } from './dialog-massal';
import { DialogBayarTunai, DialogHapus, DialogIngatkan, DialogJejak, DialogKoreksi, DialogNilaiBerbeda, DialogTolak, DialogVerifikasi } from './dialog-setoran';
import {
  alasanTolak,
  bacaNilaiBerbeda,
  keteranganAnggota,
  labelUmur,
  labelVerifikasiOleh,
  nilaiNol,
  STATUS_LENCANA,
  terlambat,
  umurHari,
  type DetailSetoran,
  type NilaiBerbeda,
  type RingkasanSetoran
} from './helpers';

const SEMUA = 'ALL';
const UKURAN_HALAMAN = 8;
/** Batas baris ekspor di BE (EXPORT_MAX_ROWS). */
const BATAS_BARIS_EKSPOR = 10000;

type TabStatus = 'SUBMITTED' | 'VERIFIED' | 'REJECTED' | 'ALL';
type JenisDialog = 'verifikasi' | 'tolak' | 'koreksi' | 'hapus' | 'jejak' | 'bayar' | 'nilai' | 'ingatkan';

const OPSI_UMUR = [
  { value: SEMUA, label: 'Semua' },
  { value: '3', label: 'Lebih dari 2 hari' },
  { value: '7', label: '7 hari atau lebih' },
  { value: '14', label: '14 hari atau lebih' }
];
const OPSI_SUMBER = [
  { value: SEMUA, label: 'Semua' },
  { value: 'mandiri', label: 'Lapor mandiri' },
  { value: 'staf', label: 'Dicatat staf' }
];

const pesanGalat = (err: unknown, cadangan: string) => (err instanceof ApiError && err.message ? err.message : cadangan);

interface FilterDasar {
  komunitasId?: string;
  wasteType?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  ageMinDays?: number;
  selfReported?: 'true' | 'false';
}

/**
 * Satu panggilan GET /waste-transactions/summary: hitungan per status, berat, jumlah komunitas, yang menunggu lebih dari 2 hari, dan rincian per komunitas.
 * Mengikuti filter lain (termasuk umur dan lapor mandiri) dan rentang tanggal; tidak terpengaruh tab status atau paginasi (BE mengabaikan status).
 */
function useRingkasanSetoran(f: FilterDasar, enabled: boolean) {
  const api = useApi();
  return useQuery({
    queryKey: ['admin-waste-transactions-summary', f.komunitasId, f.wasteType, f.search ?? '', f.dateFrom, f.dateTo, f.ageMinDays, f.selfReported],
    queryFn: () => api<RingkasanSetoran>('/waste-transactions/summary', { query: { ...f } }),
    enabled,
    placeholderData: keepPreviousData
  });
}

const angka = (n: number | undefined) => (n === undefined ? '—' : formatNumber(n));
const dalamKurung = (n: number | undefined) => (n === undefined ? '' : ` (${formatNumber(n)})`);

/*
 * Setoran Admin 1.0 (section 150471): Normal 159137, ekspor 172177, panel samping 273897, massal 274342, dialog 409 274787, verifikasi
 * beralasan 275232, koreksi 168497, hapus 170710, tolak 246273, tablet 275816. Tabel interaktif (cari, chip Komunitas/Jenis/Umur/Sumber,
 * Atur kolom, Ekspor CSV/Excel/PDF, centang); state di URL (`status`, `komunitas`, `jenis`, `umur`, `sumber`, `q`, `urut`, `hal`).
 */
export default function TransaksiAdminPage() {
  // useSearchParams (state tabel dan periode di URL) perlu batas Suspense agar build tidak gagal.
  return (
    <Suspense fallback={null}>
      <TransaksiAdmin />
    </Suspense>
  );
}

function TransaksiAdmin() {
  const { data: session, status } = useSession();
  const api = useApi();
  const queryClient = useQueryClient();
  const enabled = status === 'authenticated';

  const tabel = useStateTabelUrl({ ukuranHalaman: UKURAN_HALAMAN });
  const tab = (['SUBMITTED', 'VERIFIED', 'REJECTED', 'ALL'].includes(tabel.param('status') ?? '') ? tabel.param('status') : 'SUBMITTED') as TabStatus;
  const komunitasFilter = tabel.param('komunitas') ?? SEMUA;
  const typeFilter = tabel.param('jenis') ?? SEMUA;
  const umurFilter = tabel.param('umur') ?? SEMUA;
  const sumberFilter = tabel.param('sumber') ?? SEMUA;
  // Periode dari query URL (`?dari=&sampai=`), diatur lewat Filter periode di header shell 1.0.
  const { dari: dateFrom, sampai: dateTo } = usePeriode();
  // Menunggu verifikasi: terlama dulu; tab lain: terbaru dulu. Dibalik lewat kepala kolom Anggota.
  const sortOrder: 'asc' | 'desc' = tabel.urut?.kolom === 'createdAt' ? tabel.urut.arah : tab === 'SUBMITTED' ? 'asc' : 'desc';

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [idTerhapus, setIdTerhapus] = useState<string | null>(null);
  // Dialog 1.0 (frame 166606, 246273, 168497, 170710, 171684, 274787). Galat BE ditampilkan di dalam dialog yang sedang terbuka.
  const [dialog, setDialog] = useState<JenisDialog | null>(null);
  const [galatDialog, setGalatDialog] = useState<string | undefined>();
  const [alasanTolakTeks, setAlasanTolakTeks] = useState('');
  const [alasanHapusTeks, setAlasanHapusTeks] = useState('');
  const [alasanVerifikasi, setAlasanVerifikasi] = useState('');
  const [nilaiBerbeda, setNilaiBerbeda] = useState<NilaiBerbeda | null>(null);
  const [pengingat, setPengingat] = useState<Record<string, StatusPengingat>>({});
  const [eksporBuka, setEksporBuka] = useState(false);
  const [massal, setMassal] = useState<{ terpilih: WasteTransactionSummary[]; bersihkan: () => void } | null>(null);

  const komunitasId = komunitasFilter === SEMUA ? undefined : komunitasFilter;
  const wasteType = typeFilter === SEMUA ? undefined : typeFilter;
  const txStatus = tab === 'ALL' ? undefined : tab;
  const ageMinDays = umurFilter === SEMUA ? undefined : Number(umurFilter);
  const selfReported: 'true' | 'false' | undefined = sumberFilter === 'mandiri' ? 'true' : sumberFilter === 'staf' ? 'false' : undefined;
  const baseFilters: FilterDasar = {
    komunitasId,
    wasteType,
    search: tabel.cari || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    ageMinDays,
    selfReported
  };

  const { data: komunitasList } = useQuery({
    queryKey: ['komunitas-scope-options'],
    queryFn: () => api<PaginatedData<KomunitasSummary>>('/komunitas', { query: { page: 1, pageSize: 500 } }),
    enabled
  });
  // UD30: transaksi komunitas yang sudah dihapus tetap tampil di "Semua Komunitas" dan Laporan, jadi bisa difilter juga (ditandai).
  // GET /komunitas/deleted khusus Super Admin (Admin Wilayah 403), jadi hanya dimuat untuk Super Admin.
  const { data: deletedKomunitasList } = useQuery({
    queryKey: ['komunitas-scope-options', 'deleted'],
    queryFn: () => api<PaginatedData<{ id: string; name: string }>>('/komunitas/deleted', { query: { page: 1, pageSize: 500 } }),
    enabled: enabled && isSuperAdminUser(session?.user)
  });

  const listQuery = useQuery({
    queryKey: ['admin-waste-transactions', baseFilters, txStatus, tabel.halaman, sortOrder],
    queryFn: () =>
      api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', {
        query: { ...baseFilters, status: txStatus, page: tabel.halaman, pageSize: UKURAN_HALAMAN, sortBy: 'createdAt', sortOrder }
      }),
    enabled,
    placeholderData: keepPreviousData
  });
  const data = listQuery.data;
  // Setoran yang baru dihapus tidak boleh terpilih lagi selama daftar belum dimuat ulang (detailnya sudah 404).
  const items = (data?.items ?? []).filter((r) => r.id !== idTerhapus);
  const indeksPilihan = selectedId ? items.findIndex((r) => r.id === selectedId) : -1;

  const summaryQuery = useRingkasanSetoran(baseFilters, enabled);
  const ringkasan = summaryQuery.data;

  const detailQuery = useQuery({
    queryKey: ['admin-waste-transaction-detail', selectedId],
    queryFn: () => api<DetailSetoran>(`/waste-transactions/${selectedId}`),
    enabled: !!selectedId
  });

  const { pointsPerKg, keaktifanPoints } = usePointRules();
  // E01: estimasi poin dengan rumus server (depositPoints): round(kg x poin/kg) + poin keaktifan. Nilai ini TIDAK dikirim.
  const defaultVerifyPoints = detailQuery.data ? pointsForWeight(Number(detailQuery.data.totalWeightKg), pointsPerKg) + keaktifanPoints : 0;
  const logsQuery = useQuery({
    queryKey: ['admin-waste-transaction-logs', selectedId],
    queryFn: () => api<WasteTransactionLogEntry[]>(`/waste-transactions/${selectedId}/logs`),
    enabled: !!selectedId
  });

  function invalidateLists(id?: string) {
    // E04/UD08: semua kunci setoran (termasuk dashboard) dan badge Transaksi di sidebar.
    void invalidateDomains(queryClient, 'setoran');
    void invalidateNavCount(queryClient, 'transaksi');
    if (id) {
      queryClient.invalidateQueries({ queryKey: ['admin-waste-transaction-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['admin-waste-transaction-logs', id] });
    }
  }

  function bukaDialog(jenis: JenisDialog) {
    setGalatDialog(undefined);
    setAlasanTolakTeks('');
    setAlasanHapusTeks('');
    setAlasanVerifikasi('');
    setDialog(jenis);
  }

  function tutupDialog() {
    setDialog(null);
    setGalatDialog(undefined);
    setAlasanTolakTeks('');
    setAlasanHapusTeks('');
    setAlasanVerifikasi('');
    setNilaiBerbeda(null);
  }

  // PATCH /waste-transactions/:id/status. 409 NILAI_BERBEDA membuka dialog 274787; galat BE lain tampil apa adanya di dialog.
  const verifyMutation = useMutation({
    mutationFn: ({ id, status: nextStatus, reason, keputusanNilai }: { id: string; status: 'VERIFIED' | 'REJECTED'; reason?: string; keputusanNilai?: 'PAKAI_KATALOG' }) =>
      api(`/waste-transactions/${id}/status`, { method: 'PATCH', body: { status: nextStatus, reason, keputusanNilai } }),
    onSuccess: (_data, variables) => {
      tampilkanToastBerhasil(variables.status === 'VERIFIED' ? 'Setoran diverifikasi' : 'Setoran ditolak', 'Pengurus komunitas diberi tahu. Tercatat di jejak audit.');
      invalidateLists(variables.id);
      setSelectedId(null);
      tutupDialog();
    },
    onError: (err, variables) => {
      const beda = err instanceof ApiError && err.status === 409 ? bacaNilaiBerbeda(err.data) : null;
      if (beda && variables.status === 'VERIFIED') {
        setNilaiBerbeda(beda);
        setGalatDialog(undefined);
        setDialog('nilai');
        return;
      }
      setGalatDialog(pesanGalat(err, 'Gagal memperbarui status setoran.'));
    }
  });

  const cashPaidMutation = useMutation({
    mutationFn: ({ id, paid }: { id: string; paid: boolean }) => api(`/waste-transactions/${id}/cash-paid`, { method: 'PATCH', body: { paid } }),
    onSuccess: (_data, variables) => {
      tampilkanToastBerhasil(variables.paid ? 'Uang ditandai sudah dibayar' : 'Penanda pembayaran dibatalkan', 'Tercatat di jejak audit.');
      invalidateLists(variables.id);
      tutupDialog();
    },
    onError: (err) => setGalatDialog(pesanGalat(err, 'Gagal memperbarui status pembayaran.'))
  });

  const correctMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: unknown }) => api(`/waste-transactions/${id}/correct`, { method: 'PATCH', body }),
    onSuccess: (_data, variables) => {
      tampilkanToastBerhasil('Setoran dikoreksi', 'Pengurus komunitas diberi tahu. Tercatat di jejak audit.');
      invalidateLists(variables.id);
      tutupDialog();
    },
    onError: (err) => setGalatDialog(pesanGalat(err, 'Gagal mengoreksi setoran.'))
  });

  // DELETE /waste-transactions/:id dengan body { reason } (wajib di UI, maks 300; disimpan BE).
  const deleteMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api(`/waste-transactions/${id}`, { method: 'DELETE', body: { reason } }),
    onSuccess: (_data, variables) => {
      tampilkanToastBerhasil('Setoran dihapus', 'Pengurus komunitas diberi tahu. Tercatat di jejak audit.');
      setIdTerhapus(variables.id);
      queryClient.removeQueries({ queryKey: ['admin-waste-transaction-detail', variables.id] });
      queryClient.removeQueries({ queryKey: ['admin-waste-transaction-logs', variables.id] });
      invalidateLists();
      setSelectedId(null);
      tutupDialog();
    },
    onError: (err) => setGalatDialog(pesanGalat(err, 'Gagal menghapus setoran.'))
  });

  // POST /waste-transactions/remind { transactionId, note? }: sekali per 24 jam per setoran. 429 REMIND_THROTTLED menonaktifkan tombol.
  const ingatkanMutation = useMutation({
    mutationFn: ({ id, catatan }: { id: string; catatan: string }) =>
      api<{ sent: number; pending: number; nextAllowedAt: string }>('/waste-transactions/remind', { method: 'POST', body: { transactionId: id, ...(catatan ? { note: catatan } : {}) } }),
    onSuccess: (hasil, variables) => {
      setPengingat((p) => ({ ...p, [variables.id]: { terakhir: new Date().toISOString(), bisaLagiPada: hasil.nextAllowedAt } }));
      tampilkanToastBerhasil('Pengingat terkirim', `${formatNumber(hasil.sent)} penerima diberi tahu. Tercatat di jejak audit.`);
      invalidateLists(variables.id);
      tutupDialog();
    },
    onError: (err, variables) => {
      const d = err instanceof ApiError && err.status === 429 ? (err.data as { code?: string; lastSentAt?: string; nextAllowedAt?: string } | undefined) : undefined;
      if (d?.code === 'REMIND_THROTTLED' && d.nextAllowedAt) {
        setPengingat((p) => ({ ...p, [variables.id]: { terakhir: d.lastSentAt ?? null, bisaLagiPada: d.nextAllowedAt } }));
        tutupDialog();
        return;
      }
      setGalatDialog(pesanGalat(err, 'Gagal mengirim pengingat.'));
    }
  });

  // Admin correction only applies while the deposit hasn't been rejected/left as a draft — the
  // backend rejects a correction on REJECTED/DRAFT transactions (see correctByStaff on the BE).
  const canCorrect = (tx: WasteTransactionSummary) => tx.status === 'SUBMITTED' || tx.status === 'VERIFIED';

  function muatUlang() {
    void listQuery.refetch();
    void summaryQuery.refetch();
  }

  function pindahPilihan(arah: -1 | 1) {
    const target = items[indeksPilihan + arah];
    if (target) setSelectedId(target.id);
  }

  const total = data?.total ?? 0;
  const sepenuhnyaKosong = tabel.cari === '' && !komunitasId && !wasteType && !dateFrom && !dateTo && !ageMinDays && !selfReported && ringkasan?.total === 0;

  const komunitasOpsi = [
    { value: SEMUA, label: 'Semua' },
    ...(komunitasList?.items ?? []).map((k) => ({ value: k.id, label: k.name })),
    ...(deletedKomunitasList?.items ?? []).map((k) => ({ value: k.id, label: `${k.name} (dihapus)` }))
  ];
  const jenisOpsi = [
    { value: SEMUA, label: 'Semua' },
    ...COLLECTION_WASTE_TYPES.map((wt) => ({ value: wt.wasteType, label: WASTE_FACILITY_LABEL[wt.wasteType] ?? wt.wasteType }))
  ];

  const komunitasTerlambat = (ringkasan?.pendingByKomunitas ?? []).filter((k) => k.pendingOlderThan2Days > 0).length;
  // Ringkasan filter di dialog Ekspor (frame 172177): sama dengan filter aktif di halaman, termasuk status tab.
  const jumlahEkspor = ringkasan ? (tab === 'ALL' ? ringkasan.total : ringkasan.byStatus[tab]) : undefined;
  const filterAktif: FilterAktif[] = [
    ...(komunitasFilter !== SEMUA ? [{ kunci: 'komunitas', label: `Komunitas: ${komunitasOpsi.find((o) => o.value === komunitasFilter)?.label ?? komunitasFilter}` }] : []),
    ...(typeFilter !== SEMUA ? [{ kunci: 'jenis', label: `Jenis: ${jenisOpsi.find((o) => o.value === typeFilter)?.label ?? typeFilter}` }] : []),
    ...(umurFilter !== SEMUA ? [{ kunci: 'umur', label: `Umur: ${OPSI_UMUR.find((o) => o.value === umurFilter)?.label ?? umurFilter}` }] : []),
    ...(sumberFilter !== SEMUA ? [{ kunci: 'sumber', label: `Sumber: ${OPSI_SUMBER.find((o) => o.value === sumberFilter)?.label ?? sumberFilter}` }] : [])
  ];
  const barisEkspor = [
    { label: 'Status', nilai: tab === 'ALL' ? 'Semua' : (TRANSACTION_STATUS_LABEL[tab] ?? tab) },
    { label: 'Komunitas', nilai: komunitasOpsi.find((o) => o.value === komunitasFilter)?.label ?? 'Semua' },
    { label: 'Jenis', nilai: jenisOpsi.find((o) => o.value === typeFilter)?.label ?? 'Semua' },
    ...(umurFilter !== SEMUA ? [{ label: 'Umur', nilai: OPSI_UMUR.find((o) => o.value === umurFilter)?.label ?? umurFilter }] : []),
    ...(sumberFilter !== SEMUA ? [{ label: 'Sumber', nilai: OPSI_SUMBER.find((o) => o.value === sumberFilter)?.label ?? sumberFilter }] : []),
    { label: 'Periode', nilai: labelPeriode(dateFrom, dateTo) },
    ...(tabel.cari ? [{ label: 'Pencarian', nilai: tabel.cari }] : []),
    { label: 'Jumlah', nilai: jumlahEkspor === undefined ? '—' : `${formatNumber(jumlahEkspor)} setoran` }
  ];

  const namaAnggota = (r: WasteTransactionSummary) => r.anggotaName ?? (r.selfReported ? 'Lapor mandiri' : 'Tanpa anggota');
  const urutLabel = sortOrder === 'asc' ? 'terlama dulu' : 'terbaru dulu';
  const kolom: KolomInteraktif<WasteTransactionSummary>[] = [
    {
      id: 'createdAt',
      label: 'Anggota',
      lebar: 'flex-[2] min-w-[180px]',
      sortable: true,
      render: (r) => {
        const pemisahan = labelVerifikasiOleh(r.verifikasiOleh);
        return (
          <div className="flex flex-col gap-1">
            <SelUtama judul={namaAnggota(r)} keterangan={keteranganAnggota(r)} />
            <div className="flex flex-wrap gap-1">
              {pemisahan ? <Lencana varian="netral">{pemisahan}</Lencana> : null}
              {r.selfReported ? <Lencana varian="daun">Lapor mandiri</Lencana> : null}
              {nilaiNol(r) ? <Lencana varian="peringatan">Nilai Rp 0 (tanpa harga)</Lencana> : null}
              {r.locked ? <Lencana varian="hutan">Masuk Setoran Bank</Lencana> : null}
            </div>
          </div>
        );
      }
    },
    {
      id: 'komunitas',
      label: 'Komunitas · Petugas',
      lebar: 'flex-[1.5] min-w-[140px]',
      render: (r) => <SelUtama judul={r.komunitasName} keterangan={r.selfReported ? 'Lapor mandiri' : (r.recordedByName ?? r.petugasName ?? undefined)} />
    },
    {
      id: 'isi',
      label: 'Isi',
      lebar: 'w-[116px] shrink-0',
      render: (r) => <SelUtama judul={`${formatKg(r.totalWeightKg)} kg`} keterangan={typeLabel(r)} />
    },
    {
      id: 'nilai',
      label: 'Nilai',
      lebar: 'w-[96px] shrink-0',
      render: (r) => <p className="text-sm font-semibold text-tinta-900">Rp {formatRupiah(r.totalValue)}</p>
    },
    {
      id: 'umur',
      label: 'Umur',
      lebar: 'w-[84px] shrink-0',
      defaultVisible: tab === 'SUBMITTED',
      render: (r) => {
        const umur = umurHari(r.createdAt);
        return (
          <Lencana varian={terlambat(umur) ? 'bahaya' : 'netral'} className={terlambat(umur) ? undefined : 'text-tinta-700'}>
            {labelUmur(umur)}
          </Lencana>
        );
      }
    },
    {
      id: 'status',
      label: 'Status',
      lebar: 'w-[120px] shrink-0',
      defaultVisible: tab !== 'SUBMITTED',
      render: (r) => <Lencana varian={STATUS_LENCANA[r.status] ?? 'netral'}>{TRANSACTION_STATUS_LABEL[r.status] ?? r.status}</Lencana>
    },
    {
      id: 'alasan',
      label: 'Alasan penolakan',
      lebar: 'flex-1 min-w-[120px]',
      defaultVisible: tab === 'REJECTED',
      render: (r) => <p className="text-sm text-tinta-900">{alasanTolak(r) ?? '—'}</p>
    },
    {
      id: 'aksi',
      label: 'Aksi',
      lebar: 'w-[92px] shrink-0',
      tetap: false,
      render: (r) => (
        <Tombol
          varian="sekunder"
          aria-label={`Detail setoran ${namaAnggota(r)}`}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedId(r.id);
          }}
        >
          Detail
        </Tombol>
      )
    }
  ];

  const buatJudul = (aksi?: ReactNode) => (
    <JudulHalaman
      remahRoti={
        <nav aria-label="Remah roti">
          Admin <span aria-hidden="true">/</span> Setoran
        </nav>
      }
      judul="Setoran"
      subjudul={`Pantau setoran ${isSuperAdminUser(session?.user) ? 'semua komunitas' : 'komunitas di wilayah Anda'} dan yang menunggu terlalu lama.`}
      aksi={aksi}
    />
  );

  if (listQuery.isPending && !data) {
    return (
      <>
        {buatJudul()}
        <p className="sr-only" role="status">
          Memuat setoran…
        </p>
        <MemuatRingkasan jumlah={4} />
      </>
    );
  }

  if (sepenuhnyaKosong) {
    return (
      <>
        {buatJudul()}
        <div className="rounded-r1-20 bg-kartu p-8 text-center">
          <p className="text-lg font-bold text-hutan-900">Belum ada setoran</p>
          <p className="mt-1 text-sm text-tinta-700">Setoran yang dicatat Petugas dan Pengurus akan tampil di sini.</p>
        </div>
      </>
    );
  }

  const detail = detailQuery.data && detailQuery.data.id === selectedId ? detailQuery.data : undefined;
  const posisiPanel =
    indeksPilihan >= 0 ? `${formatNumber((tabel.halaman - 1) * UKURAN_HALAMAN + indeksPilihan + 1)} dari ${formatNumber(total)} ${tab === 'SUBMITTED' ? 'menunggu' : 'setoran'}` : '';

  return (
    <>
      {buatJudul()}

      <div className="flex flex-wrap items-start gap-6">
        <KartuRingkasan
          nada="gelap"
          judul="Setoran periode"
          nilai={angka(ringkasan?.total)}
          keterangan={`${angka(ringkasan?.byStatus.VERIFIED)} terverifikasi, ${angka(ringkasan?.byStatus.SUBMITTED)} menunggu, ${angka(ringkasan?.byStatus.REJECTED)} ditolak`}
        />
        <KartuRingkasan
          judul="Berat tercatat"
          nilai={ringkasan ? `${formatKg(ringkasan.totalWeightKg)} kg` : '—'}
          keterangan={ringkasan ? `${formatNumber(ringkasan.komunitasCount)} komunitas` : undefined}
        />
        <KartuRingkasan judul="Menunggu verifikasi" nilai={angka(ringkasan?.byStatus.SUBMITTED)} keterangan="belum diverifikasi" />
        <KartuRingkasan
          judul="Lebih dari 2 hari"
          nilai={angka(ringkasan?.pendingOlderThan.count)}
          keterangan={
            ringkasan
              ? ringkasan.pendingOlderThan.count > 0
                ? `di ${formatNumber(komunitasTerlambat)} komunitas`
                : 'tidak ada yang tertunda lama'
              : undefined
          }
        />
      </div>

      <KartuMenungguKomunitas data={ringkasan?.pendingByKomunitas ?? []} />

      <BarFilter
        segmen={[
          { id: 'SUBMITTED', label: `Menunggu verifikasi${dalamKurung(ringkasan?.byStatus.SUBMITTED)}` },
          { id: 'VERIFIED', label: `Terverifikasi${dalamKurung(ringkasan?.byStatus.VERIFIED)}` },
          { id: 'REJECTED', label: `Ditolak${dalamKurung(ringkasan?.byStatus.REJECTED)}` },
          { id: 'ALL', label: `Semua${dalamKurung(ringkasan?.total)}` }
        ]}
        segmenAktif={tab}
        onSegmen={(id) => {
          setSelectedId(null);
          tabel.aturParam({ status: id === 'SUBMITTED' ? undefined : id, urut: undefined });
        }}
        labelSegmen="Status setoran"
      />

      <TabelInteraktif
        key={tab}
        idTabel={`admin-setoran-${tab.toLowerCase()}`}
        labelTabel="Daftar setoran"
        kolom={kolom}
        baris={items}
        kunci={(r) => r.id}
        labelBaris={(r) => `Setoran ${namaAnggota(r)}, ${r.komunitasName}`}
        state={tabel}
        total={total}
        memuat={listQuery.isPending}
        galat={
          listQuery.isError && !data
            ? pesanGalat(listQuery.error, 'Server tidak merespons. Periksa koneksi lalu coba lagi. Filter yang dipilih tetap tersimpan.')
            : undefined
        }
        onCobaLagi={muatUlang}
        kosong={{ judul: 'Tidak ada setoran', keterangan: 'Belum ada setoran dengan status ini.' }}
        cari={{ label: 'Cari anggota, Petugas, atau komunitas', placeholder: 'Cari anggota, Petugas, atau komunitas' }}
        filter={
          <>
            <PilihanBercari
              label="Komunitas"
              opsi={komunitasOpsi}
              nilai={komunitasFilter}
              onUbah={(v) => tabel.aturParam({ komunitas: v === SEMUA ? undefined : v })}
              placeholderCari="Ketik nama komunitas…"
              teksKosong="Komunitas tidak ditemukan"
            />
            <PilihanBercari label="Jenis" opsi={jenisOpsi} nilai={typeFilter} onUbah={(v) => tabel.aturParam({ jenis: v === SEMUA ? undefined : v })} placeholderCari="Cari jenis sampah…" />
            <PilihanBercari label="Umur" opsi={OPSI_UMUR} nilai={umurFilter} onUbah={(v) => tabel.aturParam({ umur: v === SEMUA ? undefined : v })} />
            <PilihanBercari label="Sumber" opsi={OPSI_SUMBER} nilai={sumberFilter} onUbah={(v) => tabel.aturParam({ sumber: v === SEMUA ? undefined : v })} />
          </>
        }
        filterAktif={filterAktif}
        onHapusFilter={(k) => tabel.aturParam({ [k]: undefined })}
        onHapusSemuaFilter={() => tabel.aturUlang(['komunitas', 'jenis', 'umur', 'sumber'])}
        aksiBar={
          <Tombol varian="sekunder" onClick={() => setEksporBuka(true)}>
            Ekspor
          </Tombol>
        }
        aksiMassal={({ terpilih, bersihkan }) => {
          const menunggu = terpilih.filter((t) => t.status === 'SUBMITTED');
          return (
            <Tombol disabled={menunggu.length === 0} onClick={() => setMassal({ terpilih, bersihkan })}>
              Verifikasi {formatNumber(menunggu.length)}
            </Tombol>
          );
        }}
        kunciDipilih={selectedId}
        onPilih={(r) => setSelectedId(r.id)}
        pintasan={{ buka: (r) => setSelectedId(r.id) }}
        satuan={`setoran, ${urutLabel}`}
      />

      <PanelSetoran
        buka={Boolean(selectedId)}
        onTutup={() => {
          setSelectedId(null);
          tutupDialog();
        }}
        detail={detail}
        memuat={detailQuery.isPending}
        galat={detailQuery.isError}
        onCobaLagi={() => void detailQuery.refetch()}
        logs={logsQuery.data}
        sibuk={verifyMutation.isPending || deleteMutation.isPending}
        bisaKoreksi={detail ? canCorrect(detail) : false}
        pengingat={selectedId ? (pengingat[selectedId] ?? {}) : {}}
        navigasi={{
          posisi: posisiPanel,
          onSebelumnya: indeksPilihan > 0 ? () => pindahPilihan(-1) : undefined,
          onBerikutnya: indeksPilihan >= 0 && indeksPilihan < items.length - 1 ? () => pindahPilihan(1) : undefined
        }}
        onVerifikasi={() => bukaDialog('verifikasi')}
        onKoreksi={() => bukaDialog('koreksi')}
        onJejak={() => bukaDialog('jejak')}
        onBayar={() => bukaDialog('bayar')}
        onTolak={() => bukaDialog('tolak')}
        onHapus={() => bukaDialog('hapus')}
        onIngatkan={() => bukaDialog('ingatkan')}
      />

      <DialogEkspor
        buka={eksporBuka}
        onBukaBerubah={setEksporBuka}
        judul="Ekspor setoran"
        objek="Setoran sesuai filter yang sedang aktif"
        url="/waste-transactions/export"
        params={{ ...baseFilters, status: txStatus }}
        selaluKirimFormat
        ringkasan={barisEkspor}
        jumlah={jumlahEkspor}
        batas={BATAS_BARIS_EKSPOR}
        satuan="setoran"
        catatan={
          <p className="rounded-r1-12 bg-krem-50 p-3 text-xs text-tinta-900">
            Isi berkas: tanggal catat dan timbang, status, komunitas, kecamatan, anggota beserta kode, pencatat, jenis, berat, nilai, dan alasan penolakan.
          </p>
        }
        onSelesai={(h) => tampilkanToastBerhasil('Ekspor setoran selesai', h.jumlah != null ? `${formatNumber(h.jumlah)} setoran. Tercatat di Jejak audit.` : 'Tercatat di Jejak audit.')}
      />

      {massal ? (
        <DialogVerifikasiMassal
          buka
          onBukaBerubah={(b) => !b && setMassal(null)}
          terpilih={massal.terpilih}
          onSelesai={(h) => {
            invalidateLists();
            massal.bersihkan();
            tampilkanToastBerhasil(
              `${formatNumber(h.ringkasan.berhasil)} setoran diverifikasi`,
              h.ringkasan.dilewati.length > 0 ? `${formatNumber(h.ringkasan.dilewati.length)} dilewati. Tercatat di Jejak audit.` : 'Tercatat di Jejak audit.'
            );
          }}
        />
      ) : null}

      {detail ? (
        <>
          <DialogVerifikasi
            buka={dialog === 'verifikasi'}
            onBukaBerubah={(b) => (b ? undefined : tutupDialog())}
            detail={detail}
            estimasiPoin={defaultVerifyPoints}
            alasan={alasanVerifikasi}
            onAlasanBerubah={setAlasanVerifikasi}
            sedangMemproses={verifyMutation.isPending}
            galat={galatDialog}
            onKonfirmasi={() => verifyMutation.mutate({ id: detail.id, status: 'VERIFIED', reason: detail.verifikasiOleh ? alasanVerifikasi.trim() : undefined })}
          />
          {nilaiBerbeda ? (
            <DialogNilaiBerbeda
              buka={dialog === 'nilai'}
              onBukaBerubah={(b) => (b ? undefined : tutupDialog())}
              detail={detail}
              nilai={nilaiBerbeda}
              sedangMemproses={verifyMutation.isPending}
              galat={galatDialog}
              onPakaiKatalog={() =>
                verifyMutation.mutate({ id: detail.id, status: 'VERIFIED', reason: detail.verifikasiOleh ? alasanVerifikasi.trim() : undefined, keputusanNilai: 'PAKAI_KATALOG' })
              }
            />
          ) : null}
          <DialogTolak
            buka={dialog === 'tolak'}
            onBukaBerubah={(b) => (b ? undefined : tutupDialog())}
            detail={detail}
            alasan={alasanTolakTeks}
            onAlasanBerubah={setAlasanTolakTeks}
            sedangMemproses={verifyMutation.isPending}
            galat={galatDialog}
            onKonfirmasi={() => verifyMutation.mutate({ id: detail.id, status: 'REJECTED', reason: alasanTolakTeks.trim() })}
          />
          {dialog === 'koreksi' ? (
            <DialogKoreksi
              buka
              onBukaBerubah={(b) => (b ? undefined : tutupDialog())}
              detail={detail}
              sedangMemproses={correctMutation.isPending}
              galat={galatDialog}
              onSimpan={(body) => correctMutation.mutate({ id: detail.id, body })}
            />
          ) : null}
          <DialogHapus
            buka={dialog === 'hapus'}
            onBukaBerubah={(b) => (b ? undefined : tutupDialog())}
            detail={detail}
            sedangMemproses={deleteMutation.isPending}
            galat={galatDialog}
            alasan={alasanHapusTeks}
            onAlasanBerubah={setAlasanHapusTeks}
            onKonfirmasi={() => deleteMutation.mutate({ id: detail.id, reason: alasanHapusTeks.trim() })}
          />
          <DialogJejak
            buka={dialog === 'jejak'}
            onBukaBerubah={(b) => (b ? undefined : tutupDialog())}
            detail={detail}
            logs={logsQuery.data}
            memuat={logsQuery.isPending}
            galat={logsQuery.isError ? pesanGalat(logsQuery.error, 'Gagal memuat jejak setoran.') : undefined}
          />
          {dialog === 'ingatkan' ? (
            <DialogIngatkan
              buka
              onBukaBerubah={(b) => (b ? undefined : tutupDialog())}
              detail={detail}
              sedangMemproses={ingatkanMutation.isPending}
              galat={galatDialog}
              onKirim={(catatan) => ingatkanMutation.mutate({ id: detail.id, catatan })}
            />
          ) : null}
          {dialog === 'bayar' && detail.rupiahValue !== null ? (
            <DialogBayarTunai
              buka
              onBukaBerubah={(b) => (b ? undefined : tutupDialog())}
              detail={detail}
              jumlah={`Rp ${formatRupiah(detail.rupiahValue)}`}
              sedangMemproses={cashPaidMutation.isPending}
              galat={galatDialog}
              onKonfirmasi={() => cashPaidMutation.mutate({ id: detail.id, paid: !detail.cashPaidAt })}
            />
          ) : null}
        </>
      ) : null}
    </>
  );
}
