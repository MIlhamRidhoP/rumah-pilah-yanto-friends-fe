'use client';

import { Suspense, useState } from 'react';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CloudOff, Coins, Hourglass, ListChecks, Recycle, Search, X } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { formatDate, formatDateTime, formatRupiah, formatKg, formatQty } from '@/lib/format';
import { formatWeighingsBreakdown, lineWeighingsOf } from '@/lib/weighings';
import { depositDate, sumKg, weighedThisMonth } from '@/lib/contribution';
import { depositPointsEstimate } from '@/lib/points';
import { invalidateDomains, WAITING_POLL_MS } from '@/lib/query-keys';
import { usePointRules } from '@/hooks/use-point-rules';
import {
  REWARD_DISPLAY_LABEL,
  WASTE_FACILITY_LABEL as WASTE_TYPE_LABEL,
  TRANSACTION_STATUS_LABEL,
  TRANSACTION_STATUS_VARIANT as STATUS_VARIANT,
  wasteTypeLabel as typeLabel,
  wasteTypesOf as typesOf
} from '@/lib/labels';
import { HIDDEN_WASTE_FACILITY_TYPES, WASTE_TYPES } from '@/lib/waste-types';
import { FACILITY_ICONS } from '@/components/icons/waste-facility-icons';
import { CashPayoutRow, isRupiahFinal, rupiahStatusLabel, showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import { BankSampahLink } from '@/components/payout/bank-sampah-link';
import { MyOrdersList } from '@/components/pasar/my-orders-list';
import { recorderLabel, SelfRecordedNotice } from '@/components/payout/self-recorded-notice';
import type { PaginatedData, WasteTransactionSummary } from '@green-community/types';
import { RiwayatAnggota1 } from '@/components/anggota-1/riwayat';
import { RiwayatStaf1 } from '@/components/staf-1/riwayat';

interface WasteTransactionLineDetail {
  id: string;
  catalogItemId?: string | null;
  material: string;
  qty: number | string;
  uom: string;
  unitPrice: number | string;
  subtotal: number | string;
}

interface WasteTransactionDetail extends WasteTransactionSummary {
  anggotaUserId?: string | null;
  pengurusOnly?: boolean;
  petugasOnly?: boolean;
  notes: string | null;
  photoUrl: string | null;
  lines: WasteTransactionLineDetail[];
}

function rejectionOf(tx: WasteTransactionSummary): { reason: string; at?: string } | null {
  const r = tx.metadata?.rejection as { reason?: string; at?: string } | undefined;
  return r?.reason ? { reason: r.reason, at: r.at } : null;
}

// Keadaan data khusus Anggota: memuat, gagal, dan kosong harus terlihat berbeda satu sama lain.
function RiwayatSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label="Memuat riwayat setoran">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="h-[68px] animate-pulse rounded-lg border border-border bg-surface" />
      ))}
    </div>
  );
}

function RiwayatError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-card px-4 py-10 text-center">
      <CloudOff className="h-8 w-8 text-muted" />
      <p className="text-sm font-semibold text-ink">Riwayat gagal dimuat</p>
      <p className="text-xs text-muted">Data setoran tidak hilang. Ini masalah koneksi, coba lagi sebentar lagi.</p>
      <Button size="sm" variant="outline" className="mt-1" onClick={onRetry}>
        Coba Lagi
      </Button>
    </div>
  );
}

function RiwayatEmptyAnggota() {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-card px-4 py-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-50 text-primary">
        <Recycle className="h-6 w-6" />
      </div>
      <p className="text-sm font-semibold text-ink">Belum ada setoran</p>
      <p className="max-w-xs text-xs text-muted">Setoran pertamamu akan muncul di sini. Tunjukkan kode QR-mu ke pencatat komunitas saat menyetor sampah.</p>
      <Button asChild size="sm" className="mt-1">
        <Link href="/app/setor">Buka QR Setor</Link>
      </Button>
    </div>
  );
}

/** UL11: alasan koreksi terakhir yang diisi staf di Edit Setoran (metadata.correctionReason); null bila tidak ada. */
function correctionReasonOf(tx: WasteTransactionSummary): string | null {
  const reason = (tx.metadata as { correctionReason?: unknown } | undefined)?.correctionReason;
  return typeof reason === 'string' && reason.trim() ? reason.trim() : null;
}

/** Peran aktif ANGGOTA memakai Riwayat Anggota 1.0; PETUGAS dan PENGURUS memakai Riwayat staf 1.0 (Petugas 1.0 section 5). Layar lama tetap ada sebagai RiwayatLama. */
function RiwayatPerPeran() {
  const { membership } = useActiveMembership();
  if (membership?.role === 'ANGGOTA') return <RiwayatAnggota1 />;
  if (membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') return <RiwayatStaf1 />;
  return <RiwayatLama />;
}

export default function RiwayatPage() {
  return (
    <Suspense fallback={null}>
      <RiwayatPerPeran />
    </Suspense>
  );
}

function RiwayatLama() {
  const { data: session } = useSession();
  const api = useApi();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { membership, memberships, setActiveMembershipId } = useActiveMembership();
  const isOwnDeposit = (tx: { anggotaUserId?: string | null }) => !!session?.user?.id && tx.anggotaUserId === session.user.id;
  // A petugas verifies deposits of regular anggota; a deposit credited to a petugas can only be verified by a pengurus
  // (the API enforces it, pengurusOnly just lets us hide the buttons instead of showing a 403).
  const canVerifyTx = (tx: { pengurusOnly?: boolean; petugasOnly?: boolean }) =>
    (membership?.role === 'PENGURUS' && !tx.petugasOnly) || (membership?.role === 'PETUGAS' && !tx.pengurusOnly);
  const canDelete = membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS';

  // Tab Setoran | Pesanan (hanya Anggota). `?tab=pesanan` membuka tab Pesanan (tautan "Pesanan saya" di Akun).
  const [tab, setTabState] = useState<'setoran' | 'pesanan'>(searchParams.get('tab') === 'pesanan' ? 'pesanan' : 'setoran');
  // UA06: tab ikut di URL (?tab=pesanan) supaya F5 dan Back kembali ke tab yang sama.
  const setTab = (next: 'setoran' | 'pesanan') => {
    setTabState(next);
    const params = new URLSearchParams(window.location.search);
    if (next === 'pesanan') params.set('tab', 'pesanan');
    else params.delete('tab');
    const qs = params.toString();
    router.replace(qs ? `/app/riwayat?${qs}` : '/app/riwayat', { scroll: false });
  };
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  // Opened from the pengurus home's "Menunggu Verifikasi" card via ?status=SUBMITTED.
  const [pendingOnly, setPendingOnly] = useState(searchParams.get('status') === 'SUBMITTED');
  // UP19: staf bisa mencari/menyaring daftar riwayat berdasarkan nama anggota.
  const [memberQuery, setMemberQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // D09: koreksi inline dialog (yang mengirim baris tanpa wasteType/catalogItemId/direction) dihapus; Petugas dan Pengurus
  // memakai halaman Edit Setoran /app/pendataan/koreksi/:id yang mengirim baris lengkap.

  // An anggota can deposit at any komunitas, not just their own, so their own history
  // is queried by anggotaMembershipId alone (no komunitasId) to include every komunitas.
  const isAnggota = membership?.role === 'ANGGOTA';
  const komunitasDetail = useKomunitasDetail(membership?.komunitasId);
  const otherAnggotaBooks = memberships.filter((m) => m.role === 'ANGGOTA' && m.membershipId !== membership?.membershipId);

  const query = useQuery({
    queryKey: ['riwayat-setoran', membership?.membershipId],
    queryFn: () =>
      api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', {
        query: isAnggota ? { anggotaMembershipId: membership!.membershipId, pageSize: 50 } : { komunitasId: membership?.komunitasId, pageSize: 50 }
      }),
    enabled: !!membership,
    // Anggota: cukup satu kali ulang (±1 dtk) sebelum pesan gagal tampil. Bawaan React Query 3 kali (±7 dtk) membuat layar
    // tampak macet pada skeleton saat BE tidak terjangkau.
    ...(isAnggota ? { retry: 1 } : {})
  });

  // Fetched separately (server-side status filter) so a pending deposit older than the latest 50 still shows up.
  const pendingQuery = useQuery({
    queryKey: ['riwayat-setoran', membership?.membershipId, 'pending'],
    queryFn: () =>
      api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', {
        query: { komunitasId: membership?.komunitasId, status: 'SUBMITTED', pageSize: 50 }
      }),
    enabled: !!membership && canDelete,
    // UI02: antrean verifikasi menunggu setoran dari Petugas/Pengurus lain.
    refetchInterval: WAITING_POLL_MS
  });
  const pendingItems = (pendingQuery.data?.items ?? []).filter((t) => !HIDDEN_WASTE_FACILITY_TYPES.has(t.wasteType));

  // D01/UY02/E05: semua peran memakai tanggal timbang (data lama: cadangan createdAt) untuk urutan, kelompok bulan, dan "bulan ini".
  const dateOf = (t: WasteTransactionSummary) => depositDate(t);
  const allItems = (query.data?.items ?? [])
    .filter((t) => !HIDDEN_WASTE_FACILITY_TYPES.has(t.wasteType))
    .sort((a, b) => dateOf(b).getTime() - dateOf(a).getTime());
  const now = new Date();
  // K6: kontribusi bulan ini = ditimbang bulan ini, menunggu + terverifikasi, tanpa ditolak (util bersama src/lib/contribution.ts).
  const thisMonth = allItems.filter((t) => weighedThisMonth(t, now));
  // "Diterima" reflects points actually credited — only verified deposits earn points, so
  // weight and points shown here are limited to VERIFIED to stay consistent with the ledger.
  const verifiedThisMonth = thisMonth.filter((t) => t.status === 'VERIFIED');
  // Each deposit follows its own komunitas's display setting (points, rupiah, or both).
  const monthPoints = verifiedThisMonth.filter((t) => showsPoints(t.rewardDisplay)).reduce((s, t) => s + Number(t.pointsAwarded), 0);
  // UQ02: angka dan labelnya memakai himpunan setoran yang SAMA (semua setoran terverifikasi bulan ini yang menampilkan rupiah).
  // Angka ini adalah nilai setoran; baru disebut "Diterima" bila semuanya sudah ditandai dibayar. Larik kosong bukan "sudah dibayar".
  const rupiahDeposits = verifiedThisMonth.filter((t) => showsRupiah(t.rewardDisplay));
  const monthRupiah = rupiahDeposits.reduce((s, t) => s + Number(t.rupiahValue ?? 0), 0);
  const rupiahHasEstimate = rupiahDeposits.some((t) => !isRupiahFinal(t));
  const rupiahAllPaid = rupiahDeposits.length > 0 && rupiahDeposits.every((t) => !!t.cashPaidAt);
  const showMonthPoints = thisMonth.length === 0 || thisMonth.some((t) => showsPoints(t.rewardDisplay));
  const showMonthRupiah = thisMonth.some((t) => showsRupiah(t.rewardDisplay));

  // Khusus Anggota: ringkasan harus jujur. Kg = semua yang sudah ditimbang bulan ini (termasuk yang masih menunggu
  // verifikasi, tidak termasuk yang ditolak). Poin/rupiah baru terhitung setelah diverifikasi, jadi setoran menunggu
  // ditampilkan terpisah dan dijelaskan, bukan membuat angka tampak 0 tanpa alasan.
  const pendingThisMonth = thisMonth.filter((t) => t.status === 'SUBMITTED');
  const pendingThisMonthKg = sumKg(pendingThisMonth);
  // UP09: kg dan jumlah setoran memakai himpunan yang SAMA (K6) untuk semua peran; poin/rupiah di tengah hanya yang terverifikasi.
  const summaryKg = sumKg(thisMonth);
  // UP18: keadaan memuat/gagal dibedakan dari kosong untuk SEMUA peran (staf dulu sekilas melihat "0.0 kg / Belum ada riwayat").
  const anggotaLoadFailed = query.isError && !query.data;
  const anggotaLoading = query.isLoading || (!membership && !query.data);
  // Selama memuat atau gagal, angka ringkasan belum ada: tampilkan "–", jangan 0 yang tampak seperti data sungguhan.
  const anggotaNoData = anggotaLoading || anggotaLoadFailed;

  // A transaction can span several waste types (e.g. a self-report covering Plastik +
  // Organik) — surface it under every type its lines actually contain, not just its
  // primary type, so filtering by any contained type still finds it.
  // UA11: Anggota juga bisa membuka Riwayat dengan ?status=SUBMITTED (banner "menunggu verifikasi" di Setor): disaring dari daftarnya sendiri.
  const ownPendingItems = allItems.filter((t) => t.status === 'SUBMITTED');
  const pendingCount = canDelete ? pendingItems.length : ownPendingItems.length;
  const listSource = pendingOnly ? (canDelete ? pendingItems : ownPendingItems) : allItems;
  const typesPresent = Array.from(new Set(listSource.flatMap(typesOf)));
  const byType = typeFilter === 'ALL' ? listSource : listSource.filter((t) => typesOf(t).includes(typeFilter as WasteTransactionSummary['wasteType']));
  const normalizedMemberQuery = canDelete ? memberQuery.trim().toLowerCase() : '';
  const items = normalizedMemberQuery
    ? byType.filter((t) => (t.anggotaName ?? '').toLowerCase().includes(normalizedMemberQuery))
    : byType;
  const groups = groupByMonth(items, dateOf);

  const detailQuery = useQuery({
    queryKey: ['waste-transaction-detail', selectedId],
    queryFn: () => api<WasteTransactionDetail>(`/waste-transactions/${selectedId}`),
    enabled: !!selectedId
  });

  const confirm = useConfirm();
  const { pointsPerKg, keaktifanPoints } = usePointRules();
  // UK13: setoran menunggu belum punya pointsAwarded; estimasi dengan rumus yang sama dengan pratinjau Catat Setoran (rewardPreview).
  const estimatedPoints = (tx: WasteTransactionSummary) =>
    tx.status === 'SUBMITTED' && !tx.pointsAwarded && tx.anggotaName
      ? depositPointsEstimate(Number(tx.totalWeightKg), pointsPerKg, keaktifanPoints)
      : 0;

  const verifyMutation = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: 'VERIFIED' | 'REJECTED'; reason?: string }) =>
      api(`/waste-transactions/${id}/status`, { method: 'PATCH', body: { status, reason } }),
    onSuccess: (_data, variables) => {
      // UP05: teks mengikuti efek nyata menurut mode komunitas setoran ini, dan memakai istilah "setoran".
      const display = detailQuery.data?.rewardDisplay;
      const effect = [showsPoints(display) ? 'poin anggota masuk' : null, showsRupiah(display) ? 'nilai rupiahnya tercatat' : null]
        .filter(Boolean)
        .join(' dan ');
      toast.success(variables.status === 'VERIFIED' ? `Setoran diverifikasi${effect ? `, ${effect}` : ''}` : 'Setoran ditolak');
      void invalidateDomains(queryClient, 'setoran');
      setSelectedId(null);
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal memperbarui status setoran')
  });

  const cashPaidMutation = useMutation({
    mutationFn: ({ id, paid }: { id: string; paid: boolean }) => api(`/waste-transactions/${id}/cash-paid`, { method: 'PATCH', body: { paid } }),
    onSuccess: (_data, variables) => {
      toast.success(variables.paid ? 'Uang ditandai sudah dibayar' : 'Penanda pembayaran dibatalkan');
      // UK08: termasuk ['cash-settlements', ...] (Setoran Bank Sampah) dan saldo tabungan.
      void invalidateDomains(queryClient, 'setoran');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal memperbarui status pembayaran')
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api(`/waste-transactions/${id}`, { method: 'DELETE' }),
    onSuccess: (_data, id) => {
      toast.success('Transaksi dihapus');
      setSelectedId(null);
      // RGS05: detail setoran yang sudah dihapus dibuang dari cache, bukan diminta ulang (404).
      queryClient.removeQueries({ queryKey: ['waste-transaction-detail', id] });
      void invalidateDomains(queryClient, 'setoran');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menghapus transaksi')
  });


  const canEditOwnReport = (tx: WasteTransactionSummary) => membership?.role === 'ANGGOTA' && tx.selfReported && tx.status === 'SUBMITTED';
  // Keputusan tim No. 11: koreksi dan hapus setoran VERIFIED hanya untuk Pengurus (bukan Petugas);
  // staf tidak boleh mengubah atau menghapus setoran atas namanya sendiri.
  const canFullEdit = (tx: WasteTransactionDetail) => {
    if (isOwnDeposit(tx)) return false;
    if (tx.status === 'SUBMITTED') return membership?.role === 'PENGURUS' || membership?.role === 'PETUGAS';
    if (tx.status === 'VERIFIED') return membership?.role === 'PENGURUS';
    return false;
  };
  const canDeleteTx = (tx: WasteTransactionDetail) => {
    if (isOwnDeposit(tx)) return false;
    if (tx.status === 'VERIFIED') return membership?.role === 'PENGURUS';
    return membership?.role === 'PENGURUS' || membership?.role === 'PETUGAS';
  };

  const tabSwitcher = isAnggota ? (
    <div className="mx-4 mt-4 flex gap-2" role="tablist" aria-label="Jenis riwayat">
      {(['setoran', 'pesanan'] as const).map((t) => (
        <button
          key={t}
          type="button"
          role="tab"
          aria-selected={tab === t}
          onClick={() => setTab(t)}
          className={`h-11 flex-1 rounded-full px-4 text-[13px] font-semibold ${tab === t ? 'bg-primary text-white' : 'bg-card text-muted'}`}
        >
          {t === 'setoran' ? 'Setoran' : 'Pesanan'}
        </button>
      ))}
    </div>
  ) : null;

  if (isAnggota && tab === 'pesanan') {
    return (
      <div>
        <AppBar title="Riwayat Pesanan" subtitle="Pesanan dari Pasar" />
        {tabSwitcher}
        <MyOrdersList />
      </div>
    );
  }

  return (
    <div>
      {/* UX15: daftar Anggota memuat setoran keanggotaan aktif (di komunitas mana pun ia menyetor), bukan semua keanggotaannya. */}
      <AppBar title="Riwayat Setoran" subtitle={isAnggota ? `Keanggotaan ${membership?.komunitasName ?? ''}` : membership?.komunitasName} />
      {tabSwitcher}

      {/* UX15: setoran keanggotaan Anggota lain ada di bukunya sendiri; beri jalan ke sana alih-alih menyebut "Semua komunitas". */}
      {isAnggota && otherAnggotaBooks.length > 0 ? (
        <div role="note" className="mx-4 mt-3 rounded-lg border border-border bg-card p-3 text-xs text-ink-2">
          <p>Riwayat ini hanya untuk keanggotaan {membership?.komunitasName}. Setoran keanggotaan lain ada di bukunya masing-masing:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {otherAnggotaBooks.map((m) => (
              <Button key={m.membershipId} size="sm" variant="outline" onClick={() => setActiveMembershipId(m.membershipId)}>
                Lihat {m.komunitasName}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="relative mx-4 mt-4 overflow-hidden rounded-xl bg-brand-gradient p-4 text-white shadow-lg">
        <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -left-8 bottom-0 h-24 w-24 rounded-full bg-white/5" />
        <div className="relative z-10 grid grid-cols-3 items-center gap-2 rounded-lg border border-white/15 bg-white/10 p-3 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-1 text-center">
            <Recycle className="h-4 w-4 text-gold" />
            <div className="font-display text-base font-extrabold">
              {anggotaNoData ? '–' : formatKg(summaryKg)}
              <small className="text-xs font-medium opacity-80"> kg</small>
            </div>
            <div className="text-[10px] opacity-80">Ditimbang bulan ini</div>
          </div>
          <div className="flex flex-col items-center gap-1 border-x border-white/15 text-center">
            <Coins className="h-4 w-4 text-gold" />
            {anggotaNoData ? <div className="font-display text-base font-extrabold text-gold">–</div> : null}
            {!anggotaNoData && showMonthPoints ? <div className="font-display text-base font-extrabold text-gold">+{formatRupiah(monthPoints)}</div> : null}
            {!anggotaNoData && showMonthRupiah ? (
              <div className="font-display text-base font-extrabold text-gold">{monthRupiah > 0 ? `${rupiahHasEstimate ? '≈ ' : ''}Rp ${formatRupiah(monthRupiah)}` : 'Rp –'}</div>
            ) : null}
            <div className="text-[10px] opacity-80">{showMonthRupiah && !rupiahAllPaid ? 'Nilai setoran' : 'Diterima'}</div>
          </div>
          <div className="flex flex-col items-center gap-1 text-center">
            {isAnggota ? <Hourglass className="h-4 w-4 text-gold" /> : <ListChecks className="h-4 w-4 text-gold" />}
            <div className="font-display text-base font-extrabold">{anggotaNoData ? '–' : isAnggota ? pendingThisMonth.length : thisMonth.length}</div>
            <div className="text-[10px] opacity-80">{isAnggota ? 'Menunggu cek' : 'Setoran bulan ini'}</div>
          </div>
        </div>
      </div>

      {isAnggota && !anggotaNoData && pendingThisMonth.length > 0 ? (
        <div role="note" className="mx-4 mt-3 flex items-start gap-2 rounded-lg border border-gold/40 bg-gold/10 p-3 text-xs text-ink-2">
          <Hourglass className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" />
          <p>
            {pendingThisMonth.length} setoran ({formatKg(pendingThisMonthKg)} kg) masih menunggu verifikasi pencatat komunitas. Poin dan nilainya baru masuk setelah
            diverifikasi, jadi angka di tengah belum bertambah.
          </p>
        </div>
      ) : null}

      {/* UP03: hanya bila komunitas menampilkan rupiah (syarat sama dengan Pendataan); komunitas poin-saja tidak punya uang untuk diselesaikan. */}
      {canDelete && showsRupiah(komunitasDetail.data?.rewardDisplay) ? <BankSampahLink className="mx-4 mt-4" /> : null}

      {/* UP19: cari/filter nama anggota di Riwayat staf. */}
      {canDelete ? (
        <div className="relative mx-4 mt-4">
          <label htmlFor="riwayat-cari-anggota" className="sr-only">
            Cari nama anggota
          </label>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            id="riwayat-cari-anggota"
            type="search"
            value={memberQuery}
            onChange={(e) => setMemberQuery(e.target.value)}
            placeholder="Cari nama anggota..."
            className="h-11 w-full rounded-lg border border-border bg-card pl-10 pr-10 text-sm text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          />
          {memberQuery ? (
            <button
              type="button"
              onClick={() => setMemberQuery('')}
              aria-label="Hapus pencarian anggota"
              className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="relative mx-4 mt-4">
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {canDelete || (isAnggota && pendingOnly) ? (
            <button
              onClick={() => {
                setPendingOnly(!pendingOnly);
                setTypeFilter('ALL');
              }}
              aria-pressed={pendingOnly}
              aria-label={pendingOnly ? 'Matikan filter Menunggu Verifikasi' : undefined}
              className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold ${pendingOnly ? 'bg-gold text-ink' : 'bg-surface text-muted'}`}
            >
              <ListChecks className="h-4 w-4" />
              Menunggu Verifikasi ({pendingCount})
              {pendingOnly ? <X className="h-3.5 w-3.5" aria-hidden /> : null}
            </button>
          ) : null}
          {/* UP09: chip status (di atas) dan chip jenis dipisah garis; "Semua jenis" hanya mengatur jenis, bukan status. */}
          {canDelete || (isAnggota && pendingOnly) ? <span aria-hidden className="my-1 w-px shrink-0 bg-border" /> : null}
          <button
            onClick={() => setTypeFilter('ALL')}
            aria-pressed={typeFilter === 'ALL'}
            className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold ${typeFilter === 'ALL' ? 'bg-ink text-white' : 'bg-surface text-muted'}`}
          >
            <Recycle className="h-4 w-4" />
            {canDelete ? 'Semua jenis' : 'Semua'}
            {anggotaNoData ? '' : ` (${listSource.length})`}
          </button>
          {typesPresent.map((t) => {
            const FacilityIcon = FACILITY_ICONS[t as keyof typeof FACILITY_ICONS];
            return (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                aria-pressed={typeFilter === t}
                className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold ${typeFilter === t ? 'bg-ink text-white' : 'bg-surface text-muted'}`}
              >
                {FacilityIcon ? <FacilityIcon className="h-4 w-4" /> : null}
                {WASTE_TYPE_LABEL[t] ?? t}
              </button>
            );
          })}
        </div>
        {/* Chips overflow the row but the scrollbar is hidden (no-scrollbar), so this fade
            hints there's more to scroll to — without it, a chip like Organik can end up
            fully off-screen with no visual cue it exists. */}
        {typesPresent.length > 1 ? (
          <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-surface to-transparent" />
        ) : null}
      </div>

      <div className="flex flex-col gap-4 p-4">
        {groups.map(([monthLabel, txs]) => (
          <div key={monthLabel} className="flex flex-col gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-muted">{monthLabel}</h3>
            {txs.map((tx) => {
              const wt = WASTE_TYPES.find((w) => w.wasteType === tx.wasteType);
              const FacilityIcon = FACILITY_ICONS[tx.wasteType];
              return (
                <button
                  key={tx.id}
                  type="button"
                  // Anggota membuka halaman Detail Setoran. Laporan mandiri milik sendiri yang masih menunggu tetap membuka dialog (ada tombol edit).
                  onClick={() => (isAnggota && !canEditOwnReport(tx) ? router.push(`/app/riwayat/${tx.id}`) : setSelectedId(tx.id))}
                  // D04: nama ringkas untuk pembaca layar (jenis, anggota bagi staf, berat, status).
                  aria-label={`Detail setoran ${typeLabel(tx)}${isAnggota ? '' : `, ${tx.anggotaName ?? 'Tanpa nama anggota'}`}, ${formatKg(tx.totalWeightKg)} kg, ${TRANSACTION_STATUS_LABEL[tx.status] ?? tx.status}`}
                  className="flex items-center gap-3 rounded-lg border border-border bg-card p-3.5 text-left transition-colors active:bg-surface"
                >
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-sm ${wt?.colorClass ?? 'bg-primary-50 text-primary'}`}>
                    {FacilityIcon ? <FacilityIcon className="h-5 w-5" /> : <Recycle className="h-[18px] w-[18px]" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-ink">{typeLabel(tx)}</div>
                    {/* UP19: staf melihat milik siapa setoran ini langsung di daftar. */}
                    {!isAnggota ? (
                      <div className="truncate text-xs font-semibold text-ink-2">{tx.anggotaName ?? 'Tanpa nama anggota'}</div>
                    ) : null}
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                      <span>{`Timbang ${formatDate(depositDate(tx))}`}</span>
                      <Badge variant={STATUS_VARIANT[tx.status] ?? 'muted'} className="py-0">
                        {TRANSACTION_STATUS_LABEL[tx.status] ?? tx.status}
                      </Badge>
                      {isAnggota && tx.isCorrected ? (
                        <Badge variant="muted" className="py-0">
                          Dikoreksi
                        </Badge>
                      ) : null}
                    </div>
                    {isAnggota && tx.komunitasId !== membership?.komunitasId ? (
                      <div className="mt-0.5 truncate text-[11px] font-semibold text-primary">Disetor di {tx.komunitasName}</div>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <div className="font-display text-sm font-bold text-ink">{formatKg(tx.totalWeightKg)} kg</div>
                    {showsPoints(tx.rewardDisplay) && tx.status === 'VERIFIED' && tx.pointsAwarded ? (
                      <div className="text-xs font-semibold text-primary">+{formatRupiah(tx.pointsAwarded)} poin</div>
                    ) : showsPoints(tx.rewardDisplay) && estimatedPoints(tx) ? (
                      <div className="text-xs font-semibold text-muted">± {formatRupiah(estimatedPoints(tx))} poin</div>
                    ) : null}
                    {rupiahStatusLabel(tx) ? (
                      <div
                        className={
                          tx.rupiahValue === null || !isRupiahFinal(tx)
                            ? 'text-xs font-semibold text-muted'
                            : !tx.cashPaidAt
                              ? 'text-xs font-semibold text-danger'
                              : 'text-xs font-semibold text-gold-deep'
                        }
                      >
                        {rupiahStatusLabel(tx)}
                      </div>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        ))}
        {anggotaLoading ? <RiwayatSkeleton /> : null}
        {anggotaLoadFailed ? <RiwayatError onRetry={() => query.refetch()} /> : null}
        {!anggotaLoading && !anggotaLoadFailed && items.length === 0 ? (
          normalizedMemberQuery ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <p className="text-sm text-muted">Tidak ada setoran untuk anggota &ldquo;{memberQuery.trim()}&rdquo;.</p>
              <Button size="sm" variant="outline" onClick={() => setMemberQuery('')}>
                Hapus pencarian
              </Button>
            </div>
          ) : isAnggota && !pendingOnly ? (
            <RiwayatEmptyAnggota />
          ) : pendingOnly ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <p className="text-sm text-muted">Tidak ada setoran yang menunggu verifikasi.</p>
              <Button size="sm" variant="outline" onClick={() => setPendingOnly(false)}>
                Tampilkan semua setoran
              </Button>
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-muted">Belum ada riwayat setoran.</p>
          )
        ) : null}
      </div>

      <Dialog
        open={!!selectedId}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      >
        <DialogContent>
          {detailQuery.isLoading ? (
            <p className="py-6 text-center text-sm text-muted">Memuat detail...</p>
          ) : detailQuery.data ? (
            <>
              <DialogHeader>
                <DialogTitle>{typeLabel(detailQuery.data)}</DialogTitle>
                <DialogDescription className="flex items-center gap-1.5">
                  <span>Dicatat {formatDateTime(detailQuery.data.createdAt)}</span>
                  <Badge variant={STATUS_VARIANT[detailQuery.data.status] ?? 'muted'} className="py-0">
                    {TRANSACTION_STATUS_LABEL[detailQuery.data.status] ?? detailQuery.data.status}
                  </Badge>
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
                {detailQuery.data.lines.map((line, idx) => {
                  const weighings = lineWeighingsOf(detailQuery.data?.metadata, line, idx);
                  return (
                    <div key={line.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold text-ink">{line.material}</div>
                        <div className="text-xs text-muted">
                          {formatQty(line.qty, line.uom)} {line.uom}
                          {/* Keputusan tim No. 101: barang tanpa harga ditandai "Belum bisa dinilai", bukan Rp 0. */}
                          {showsRupiah(detailQuery.data.rewardDisplay)
                            ? Number(line.unitPrice) <= 0
                              ? ' · belum bisa dinilai'
                              : ` × Rp ${formatRupiah(Number(line.unitPrice))}`
                            : ''}
                        </div>
                        {weighings ? (
                          <div className="mt-0.5 text-[11px] font-medium text-ink-2">
                            Timbangan: {formatWeighingsBreakdown(weighings, line.uom)}
                          </div>
                        ) : null}
                      </div>
                      {showsRupiah(detailQuery.data.rewardDisplay) ? (
                        <div className="shrink-0 font-semibold text-ink">
                          {Number(line.unitPrice) <= 0 ? (
                            <span className="text-xs text-muted">Belum bisa dinilai</span>
                          ) : (
                            `Rp ${formatRupiah(Number(line.subtotal))}`
                          )}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
                {detailQuery.data.lines.length === 0 ? <p className="p-3 text-center text-xs text-muted">Tidak ada rincian item.</p> : null}
              </div>

              <div className="mt-3 flex items-center justify-between rounded-lg bg-primary-50 p-3.5">
                <div className="text-xs font-semibold text-primary">Total {formatKg(detailQuery.data.totalWeightKg)} kg</div>
                {showsRupiah(detailQuery.data.rewardDisplay) ? (
                  <div className="text-right">
                    <div className="text-base font-extrabold text-primary">
                      {detailQuery.data.hasUnpricedLines && Number(detailQuery.data.totalValue) === 0
                        ? 'Belum bisa dinilai'
                        : `Rp ${formatRupiah(Number(detailQuery.data.totalValue))}`}
                    </div>
                    {detailQuery.data.hasUnpricedLines && Number(detailQuery.data.totalValue) > 0 ? (
                      <div className="text-[11px] font-medium text-muted">Sebagian item belum bisa dinilai</div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="mt-3 flex flex-col gap-1.5 text-xs text-muted">
                {isAnggota && detailQuery.data.komunitasId !== membership?.komunitasId ? (
                  <div className="flex justify-between">
                    <span>Disetor di</span>
                    <span className="font-semibold text-primary">{detailQuery.data.komunitasName}</span>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <span>{detailQuery.data.selfReported ? 'Sumber' : 'Dicatat oleh'}</span>
                  <span className="font-semibold text-ink-2">
                    {detailQuery.data.selfReported ? 'Lapor mandiri' : recorderLabel(detailQuery.data)}
                  </span>
                </div>
                {detailQuery.data.status === 'VERIFIED' ? (
                  <div className="flex justify-between">
                    <span>Diverifikasi oleh</span>
                    <span className="font-semibold text-ink-2">{detailQuery.data.verifiedByName ?? 'Tidak tercatat'}</span>
                  </div>
                ) : null}
                {detailQuery.data.anggotaName ? (
                  <div className="flex justify-between">
                    <span>Anggota</span>
                    <span className="font-semibold text-ink-2">{detailQuery.data.anggotaName}</span>
                  </div>
                ) : null}
                {/* UP13: tanggal timbang (dasar harga dan bulan kontribusi) terlihat di detail, bukan hanya waktu pencatatan. */}
                <div className="flex justify-between">
                  <span>Ditimbang</span>
                  <span className="font-semibold text-ink-2">
                    {formatDate((detailQuery.data as WasteTransactionSummary & { weighedAt?: string }).weighedAt ?? detailQuery.data.createdAt)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Mode imbalan</span>
                  <span className="font-semibold text-ink-2">
                    {REWARD_DISPLAY_LABEL[detailQuery.data.depositRewardDisplay ?? detailQuery.data.rewardDisplay] ??
                      (detailQuery.data.depositRewardDisplay ?? detailQuery.data.rewardDisplay)}
                  </span>
                </div>
                {correctionReasonOf(detailQuery.data) ? (
                  <div className="flex justify-between gap-3">
                    <span className="shrink-0">Alasan koreksi</span>
                    <span className="text-right font-semibold text-ink-2">{correctionReasonOf(detailQuery.data)}</span>
                  </div>
                ) : null}
                {showsPoints(detailQuery.data.rewardDisplay) && (detailQuery.data.pointsAwarded || estimatedPoints(detailQuery.data)) ? (
                  <div className="flex justify-between">
                    <span>{detailQuery.data.status === 'VERIFIED' ? 'Poin diterima' : 'Estimasi poin (belum dicairkan)'}</span>
                    <span className={detailQuery.data.status === 'VERIFIED' ? 'font-semibold text-primary' : 'font-semibold text-muted'}>
                      {detailQuery.data.status === 'VERIFIED' ? '+' : '±'}
                      {formatRupiah(detailQuery.data.pointsAwarded || estimatedPoints(detailQuery.data))} poin
                    </span>
                  </div>
                ) : null}
                <SelfRecordedNotice tx={detailQuery.data} canVerify={canVerifyTx(detailQuery.data)} />
                <CashPayoutRow
                  tx={detailQuery.data}
                  canMarkPaid={canVerifyTx(detailQuery.data)}
                  isPending={cashPaidMutation.isPending}
                  onToggle={(paid) => cashPaidMutation.mutate({ id: detailQuery.data!.id, paid })}
                />
                {detailQuery.data.notes ? (
                  <div className="mt-1 rounded-sm bg-surface p-2.5 text-ink-2">{detailQuery.data.notes}</div>
                ) : null}
                {detailQuery.data.status === 'REJECTED' && rejectionOf(detailQuery.data) ? (
                  <div className="mt-1 rounded-sm border border-danger/30 bg-danger-soft p-2.5 text-xs text-danger">
                    <span className="font-semibold">Ditolak:</span> {rejectionOf(detailQuery.data)!.reason}
                  </div>
                ) : null}
              </div>

              {/* A petugas records the deposit but can't verify it — approval belongs to the
                  pengurus (enforced by the API). Say so, so the missing Tolak/Verifikasi
                  buttons read as "waiting on someone else", not "broken". */}
              {membership?.role === 'PENGURUS' && detailQuery.data.petugasOnly && detailQuery.data.status === 'SUBMITTED' ? (
                <div className="mt-3 rounded-sm bg-surface p-2.5 text-xs text-muted">
                  Setoran atas nama Pengurus diverifikasi oleh Petugas. Poin dicairkan setelah setoran diverifikasi.
                </div>
              ) : null}

              {membership?.role === 'PETUGAS' && detailQuery.data.pengurusOnly && detailQuery.data.status === 'SUBMITTED' ? (
                <div className="mt-3 rounded-sm bg-surface p-2.5 text-xs text-muted">
                  Setoran yang Anda catat atas nama sendiri diverifikasi oleh Pengurus komunitas. Poin dicairkan setelah setoran diverifikasi.
                </div>
              ) : null}

              {canFullEdit(detailQuery.data) ? (
                <div className="mt-4 border-t border-border pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => router.push(`/app/pendataan/koreksi/${detailQuery.data!.id}`)}
                  >
                    Edit Setoran
                  </Button>
                  <p className="mt-1 text-[11px] text-muted">
                    {detailQuery.data.status === 'VERIFIED'
                      ? 'Ubah item, berat, atau catatan. Poin anggota akan dihitung ulang.'
                      : 'Ubah item, berat, jenis sampah, atau catatan.'}
                  </p>
                </div>
              ) : null}

              {canVerifyTx(detailQuery.data) && detailQuery.data.status === 'SUBMITTED' ? (
                <div className="mt-4 flex gap-2 border-t border-border pt-3">
                  <Button
                    variant="danger"
                    className="flex-1"
                    disabled={verifyMutation.isPending}
                    onClick={async () => {
                      const { confirmed, reason } = await confirm({
                        title: detailQuery.data!.selfReported ? 'Tolak laporan setoran?' : 'Tolak setoran ini?',
                        description: 'Setoran ini tidak akan mendapat poin. Jelaskan alasannya agar tercatat.',
                        destructive: true,
                        confirmLabel: 'Tolak Setoran',
                        reason: { label: 'Alasan penolakan', required: true, placeholder: 'Misalnya: berat tidak sesuai timbangan' }
                      });
                      if (confirmed) verifyMutation.mutate({ id: detailQuery.data!.id, status: 'REJECTED', reason });
                    }}
                  >
                    Tolak
                  </Button>
                  <Button
                    className="flex-1"
                    disabled={verifyMutation.isPending}
                    onClick={async () => {
                      const { confirmed } = await confirm({
                        title: 'Verifikasi setoran?',
                        // UL05: dampak verifikasi mengikuti mode dan menyebut nominal (harga item di Daftar Harga, bukan kurs).
                        description: [
                          showsPoints(detailQuery.data!.rewardDisplay) ? 'Poin dicairkan ke anggota.' : null,
                          showsRupiah(detailQuery.data!.rewardDisplay)
                            ? `Nilai kira-kira Rp ${formatRupiah(Number(detailQuery.data!.totalValue))} (dari harga item) dicatat untuk anggota.`
                            : null
                        ]
                          .filter(Boolean)
                          .join(' '),
                        confirmLabel: 'Verifikasi'
                      });
                      if (confirmed) verifyMutation.mutate({ id: detailQuery.data!.id, status: 'VERIFIED' });
                    }}
                  >
                    Verifikasi
                  </Button>
                </div>
              ) : null}

              {canEditOwnReport(detailQuery.data) ? (
                <div className="mt-4 flex gap-2 border-t border-border pt-3">
                  <Button
                    variant="outline"
                    className="flex-1"
                    disabled={deleteMutation.isPending}
                    onClick={async () => {
                      const { confirmed } = await confirm({
                        title: 'Batalkan laporan setoran ini?',
                        description: 'Laporan yang dibatalkan tidak dapat dikembalikan.',
                        destructive: true,
                        confirmLabel: 'Batalkan Laporan'
                      });
                      if (confirmed) deleteMutation.mutate(detailQuery.data!.id);
                    }}
                  >
                    Batalkan
                  </Button>
                  {/* Keputusan tim No. 33 & 58: edit laporan hanya saat lapor mandiri aktif di komunitas ini. */}
                  {komunitasDetail.data?.selfReportEnabled ? (
                    <Button className="flex-1" onClick={() => router.push(`/app/setor/lapor-mandiri?edit=${detailQuery.data!.id}`)}>
                      Edit Laporan
                    </Button>
                  ) : null}
                </div>
              ) : null}

              {canDeleteTx(detailQuery.data) && !canEditOwnReport(detailQuery.data) ? (
                <div className="mt-4 flex gap-2 border-t border-border pt-3">
                  <Button
                    variant="danger"
                    className="flex-1"
                    disabled={deleteMutation.isPending}
                    onClick={async () => {
                      const { confirmed } = await confirm({
                        title: 'Hapus transaksi ini?',
                        description:
                          detailQuery.data!.status === 'VERIFIED'
                            ? `${typeLabel(detailQuery.data!)} · ${formatKg(detailQuery.data!.totalWeightKg)} kg. ${[
                                showsPoints(detailQuery.data!.rewardDisplay)
                                  ? `Poin yang sudah diterima anggota (${Number(detailQuery.data!.pointsAwarded).toLocaleString('id-ID')} poin) akan dikurangi.`
                                  : null,
                                showsRupiah(detailQuery.data!.rewardDisplay)
                                  ? `Tabungan anggota dikoreksi -Rp ${formatRupiah(Number(detailQuery.data!.rupiahValue ?? detailQuery.data!.totalValue))}; saldo bisa menjadi minus bila sudah ditarik.`
                                  : null
                              ]
                                .filter(Boolean)
                                .join(' ')}`
                            : `${typeLabel(detailQuery.data!)} · ${formatKg(detailQuery.data!.totalWeightKg)} kg. Tindakan ini tidak bisa dibatalkan.`,
                        destructive: true,
                        confirmLabel: 'Hapus Transaksi'
                      });
                      if (confirmed) deleteMutation.mutate(detailQuery.data!.id);
                    }}
                  >
                    Hapus Transaksi
                  </Button>
                </div>
              ) : null}
            </>
          ) : (
            <p className="py-6 text-center text-sm text-muted">Gagal memuat detail setoran.</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

function groupByMonth(
  items: WasteTransactionSummary[],
  dateOf: (tx: WasteTransactionSummary) => Date
): [string, WasteTransactionSummary[]][] {
  const groups = new Map<string, WasteTransactionSummary[]>();
  for (const tx of items) {
    const date = dateOf(tx);
    const label = `${MONTH_NAMES[date.getMonth()].toUpperCase()} ${date.getFullYear()}`;
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label)!.push(tx);
  }
  return Array.from(groups.entries());
}
