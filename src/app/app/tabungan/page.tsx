'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowDownToLine, Check, Wallet, X } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { NoKomunitasNotice } from '@/components/app-shell/no-komunitas-notice';
import { PendingDepositRow, SavingsBookRow } from '@/components/tabungan/book-rows';
import { PoinTab } from '@/components/tabungan/poin-tab';
import { TabunganAnggota1 } from '@/components/anggota-1/tabungan';
import { PengurusRewardRedemptions } from '@/components/hadiah/pengurus-redemptions-section';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { useSavingsBalance, useSavingsConfig, useSavingsLedger } from '@/hooks/use-savings';
import { ApiError } from '@/lib/api-client';
import { formatDateTime, formatRupiah } from '@/lib/format';
import type { PaginatedData, WasteTransactionSummary } from '@green-community/types';

const PAGE_STEP = 20;
const PAGE_MAX = 100;

interface WithdrawalRequestItem {
  id: string;
  membershipId: string;
  amount: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  note: string | null;
  rejectionReason: string | null;
  createdAt: string;
  processedAt: string | null;
  anggotaName?: string;
}

const WD_STATUS_LABEL: Record<WithdrawalRequestItem['status'], string> = {
  PENDING: 'Menunggu persetujuan',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
  CANCELLED: 'Dibatalkan'
};

const WD_STATUS_VARIANT: Record<WithdrawalRequestItem['status'], 'gold' | 'default' | 'danger' | 'muted'> = {
  PENDING: 'gold',
  APPROVED: 'default',
  REJECTED: 'danger',
  CANCELLED: 'muted'
};

function StaffWithdrawalQueue({ komunitasId }: { komunitasId: string }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [rejectTarget, setRejectTarget] = useState<WithdrawalRequestItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const queueQuery = useQuery({
    queryKey: ['savings-withdrawal-requests-komunitas', komunitasId],
    queryFn: () => api<WithdrawalRequestItem[]>(`/savings/komunitas/${komunitasId}/withdrawal-requests`, { query: { status: 'PENDING' } }),
    enabled: !!komunitasId
  });

  const resolveMutation = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: 'APPROVED' | 'REJECTED'; reason?: string }) =>
      api(`/savings/withdrawal-requests/${id}/resolve`, {
        method: 'PATCH',
        body: { status, ...(reason ? { reason } : {}) }
      }),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['savings-withdrawal-requests-komunitas', komunitasId] });
      queryClient.invalidateQueries({ queryKey: ['savings-balance'] });
      queryClient.invalidateQueries({ queryKey: ['savings-ledger'] });
      setRejectTarget(null);
      setRejectReason('');
      toast.success(vars.status === 'APPROVED' ? 'Pencairan disetujui dan dicatat di buku tabungan' : 'Pengajuan pencairan ditolak');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal memproses pengajuan pencairan')
  });

  const pending = queueQuery.data ?? [];
  if (pending.length === 0) return null;

  return (
    <div className="mb-4 rounded-xl border border-gold/40 bg-gold-soft/40 p-3.5">
      <h3 className="mb-2 font-display text-sm font-bold text-ink">Pengajuan Pencairan Warga ({pending.length})</h3>
      <div className="flex flex-col gap-2">
        {pending.map((req) => (
          <div key={req.id} className="rounded-lg border border-border bg-card p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-bold text-ink">{req.anggotaName ?? 'Anggota'}</div>
                <div className="text-xs font-semibold text-primary">Rp {formatRupiah(req.amount)}</div>
                {req.note ? <div className="mt-0.5 text-xs text-muted">Catatan: {req.note}</div> : null}
                <div className="mt-0.5 text-[11px] text-muted">{formatDateTime(req.createdAt)}</div>
              </div>
              <Badge variant="gold">Menunggu</Badge>
            </div>
            <div className="mt-2.5 flex gap-2">
              <Button
                size="sm"
                className="flex-1"
                disabled={resolveMutation.isPending}
                onClick={() => resolveMutation.mutate({ id: req.id, status: 'APPROVED' })}
              >
                <Check className="mr-1 h-3.5 w-3.5" /> Setujui &amp; Catat
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="flex-1 text-danger"
                disabled={resolveMutation.isPending}
                onClick={() => {
                  setRejectTarget(req);
                  setRejectReason('');
                }}
              >
                <X className="mr-1 h-3.5 w-3.5" /> Tolak
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={!!rejectTarget} onOpenChange={(o) => !o && setRejectTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tolak pengajuan pencairan?</DialogTitle>
            <DialogDescription>
              {rejectTarget ? `${rejectTarget.anggotaName ?? 'Anggota'} · Rp ${formatRupiah(rejectTarget.amount)}` : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div>
              <Label htmlFor="wd-reject-reason">Alasan penolakan (opsional)</Label>
              <Input
                id="wd-reject-reason"
                maxLength={300}
                placeholder="Mis. Kas tunai sedang disiapkan minggu depan"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setRejectTarget(null)}>
                Batal
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={resolveMutation.isPending || !rejectTarget}
                onClick={() =>
                  rejectTarget &&
                  resolveMutation.mutate({ id: rejectTarget.id, status: 'REJECTED', reason: rejectReason.trim() || undefined })
                }
              >
                {resolveMutation.isPending ? 'Memproses...' : 'Tolak Pengajuan'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BukuTabungan({
  membershipId,
  komunitasId,
  isAnggota,
  isStaff,
  savingsEnabled
}: {
  membershipId: string;
  komunitasId: string;
  isAnggota: boolean;
  isStaff: boolean;
  savingsEnabled: boolean;
}) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [pageSize, setPageSize] = useState(PAGE_STEP);
  const [requestOpen, setRequestOpen] = useState(false);
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const balance = useSavingsBalance(membershipId);
  const ledger = useSavingsLedger(membershipId, pageSize);

  // Setoran menunggu: tampil terpisah dan tidak menambah saldo. Kunci diawali 'riwayat-setoran' supaya ikut tersegarkan bersama Riwayat.
  const pending = useQuery({
    queryKey: ['riwayat-setoran', membershipId, 'tabungan-pending'],
    queryFn: () =>
      api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', {
        query: { anggotaMembershipId: membershipId, status: 'SUBMITTED', page: 1, pageSize: 20 }
      }),
    enabled: isAnggota,
    retry: 1
  });

  // Keputusan tim No. 1: daftar pengajuan pencairan milik anggota ini.
  const myWithdrawRequests = useQuery({
    queryKey: ['savings-withdrawal-requests', membershipId],
    queryFn: () => api<WithdrawalRequestItem[]>(`/savings/${membershipId}/withdrawal-requests`),
    enabled: isAnggota,
    retry: 1
  });

  const createRequestMutation = useMutation({
    mutationFn: () => {
      const amount = Number(amountText.replace(/\./g, '').replace(',', '.'));
      return api(`/savings/${membershipId}/withdrawal-requests`, {
        method: 'POST',
        body: { amount, ...(note.trim() ? { note: note.trim() } : {}) }
      });
    },
    onSuccess: () => {
      toast.success('Pengajuan pencairan dikirim — menunggu persetujuan Pengurus atau Petugas');
      queryClient.invalidateQueries({ queryKey: ['savings-withdrawal-requests', membershipId] });
      setRequestOpen(false);
      setAmountText('');
      setNote('');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal mengirim pengajuan pencairan')
  });

  const cancelRequestMutation = useMutation({
    mutationFn: (id: string) => api(`/savings/withdrawal-requests/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Pengajuan pencairan dibatalkan');
      queryClient.invalidateQueries({ queryKey: ['savings-withdrawal-requests', membershipId] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal membatalkan pengajuan')
  });

  const b = balance.data;
  const items = ledger.data?.items ?? [];
  const total = ledger.data?.total ?? 0;
  const failed = balance.isError || ledger.isError;
  const wdRequests = myWithdrawRequests.data ?? [];
  const pendingReserved = wdRequests.filter((r) => r.status === 'PENDING').reduce((sum, r) => sum + r.amount, 0);
  const availableToRequest = b ? Math.max(0, b.balance - pendingReserved) : 0;
  const meetsDeposits = b ? b.withdrawMinDeposits === 0 || b.verifiedDepositCount >= b.withdrawMinDeposits : false;
  const canOpenRequest = savingsEnabled && isAnggota && !!b && !b.negative && availableToRequest > 0 && meetsDeposits;
  const parsedAmount = Number(amountText.replace(/\./g, '').replace(',', '.'));
  const amountValid = Number.isFinite(parsedAmount) && parsedAmount > 0 && parsedAmount <= availableToRequest;

  if (!savingsEnabled) {
    return (
      <div className="rounded-xl border border-border bg-card p-5 text-center shadow-sm">
        <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-surface text-muted">
          <Wallet className="h-5 w-5" />
        </div>
        <h3 className="font-display text-base font-bold text-ink">Tabungan Rupiah belum diaktifkan</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          Fitur pencatatan buku tabungan dan pencairan saldo rupiah saat ini belum aktif di server. Nilai setoran Anda tetap tercatat di
          menu Riwayat.
        </p>
      </div>
    );
  }

  return (
    <div>
      {isStaff ? <StaffWithdrawalQueue komunitasId={komunitasId} /> : null}

      <div className="relative overflow-hidden rounded-xl bg-brand-gradient p-6 text-white shadow-md">
        <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/5" />
        <div className="relative flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide opacity-80">
          <Wallet className="h-3 w-3 text-gold" /> Saldo Tabungan
        </div>
        <div className="relative mt-1 font-display text-3xl font-extrabold">
          {b ? (
            <>
              <small className="mr-1.5 text-base font-semibold opacity-80">Rp</small>
              {formatRupiah(b.balance)}
            </>
          ) : (
            '–'
          )}
        </div>
        {b ? (
          <div className="relative mt-1 text-xs opacity-80">
            {b.withdrawMinDeposits === 0
              ? 'Bisa diambil tanpa syarat setor.'
              : b.verifiedDepositCount >= b.withdrawMinDeposits
                ? `Syarat terpenuhi (${b.verifiedDepositCount} dari ${b.withdrawMinDeposits} setoran).`
                : `Bisa diambil setelah ${b.withdrawMinDeposits} kali setor. Baru ${b.verifiedDepositCount} dari ${b.withdrawMinDeposits}.`}
            {isAnggota ? ' Ajukan pencairan dari aplikasi atau datang ke posko komunitas.' : ''}
          </div>
        ) : null}
        {b?.negative ? (
          <div className="relative mt-2 rounded-lg bg-white/15 px-3 py-2 text-xs font-semibold">
            Saldo minus karena ada koreksi. Hubungi petugas komunitas Anda.
          </div>
        ) : null}
        {isAnggota ? (
          <div className="relative mt-3">
            <Button
              size="sm"
              className="bg-gold text-ink hover:bg-gold/90"
              disabled={!canOpenRequest}
              onClick={() => setRequestOpen(true)}
            >
              <ArrowDownToLine className="mr-1.5 h-4 w-4" /> Ajukan Pencairan
            </Button>
          </div>
        ) : null}
      </div>

      {failed ? (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm text-ink-2">
          <span>Buku tabungan belum bisa dimuat.</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void balance.refetch();
              void ledger.refetch();
            }}
          >
            Coba Lagi
          </Button>
        </div>
      ) : null}

      {isAnggota && wdRequests.length > 0 ? (
        <div className="mt-4">
          <h3 className="mb-2 font-display text-sm font-bold text-ink">Pengajuan Pencairan</h3>
          <div className="flex flex-col gap-2">
            {wdRequests.slice(0, 10).map((req) => (
              <div key={req.id} className="flex items-start justify-between gap-2 rounded-lg border border-border bg-card p-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-ink">Rp {formatRupiah(req.amount)}</div>
                  {req.note ? <div className="text-xs text-muted">{req.note}</div> : null}
                  {req.status === 'REJECTED' && req.rejectionReason ? (
                    <div className="mt-0.5 text-xs font-medium text-danger">Alasan: {req.rejectionReason}</div>
                  ) : null}
                  <div className="mt-0.5 text-[11px] text-muted">{formatDateTime(req.createdAt)}</div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge variant={WD_STATUS_VARIANT[req.status]}>{WD_STATUS_LABEL[req.status]}</Badge>
                  {req.status === 'PENDING' ? (
                    <button
                      type="button"
                      disabled={cancelRequestMutation.isPending}
                      onClick={() => cancelRequestMutation.mutate(req.id)}
                      className="inline-flex min-h-11 min-w-11 items-center justify-end px-1 text-xs font-semibold text-danger underline underline-offset-2"
                    >
                      Batalkan
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {isAnggota && (pending.data?.items.length ?? 0) > 0 ? (
        <div className="mt-4">
          <h3 className="mb-2 font-display text-sm font-bold text-ink">Menunggu verifikasi</h3>
          <div className="flex flex-col gap-2">
            {pending.data?.items.map((tx) => <PendingDepositRow key={tx.id} tx={tx} />)}
          </div>
        </div>
      ) : null}

      <div className="mt-4">
        <h3 className="mb-2 font-display text-sm font-bold text-ink">Riwayat Buku</h3>
        <div className="flex flex-col gap-2">
          {ledger.isLoading ? <p className="py-6 text-center text-sm text-muted">Memuat…</p> : null}
          {items.map((entry) => (
            <SavingsBookRow key={entry.id} entry={entry} />
          ))}
          {!ledger.isLoading && !ledger.isError && items.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Belum ada catatan di buku tabungan.</p>
          ) : null}
        </div>
        {total > items.length && pageSize < PAGE_MAX ? (
          <Button variant="outline" className="mt-3 w-full" onClick={() => setPageSize((n) => Math.min(PAGE_MAX, n + PAGE_STEP))}>
            Muat lebih banyak
          </Button>
        ) : null}
        {total > items.length && pageSize >= PAGE_MAX ? (
          <p className="mt-3 text-center text-[11px] text-muted">Menampilkan {items.length} catatan terbaru dari {total}.</p>
        ) : null}
      </div>

      <Dialog open={requestOpen} onOpenChange={setRequestOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajukan Pencairan Tabungan</DialogTitle>
            <DialogDescription>
              Saldo tersedia untuk diajukan: Rp {formatRupiah(availableToRequest)}. Pencairan akan diproses Pengurus atau Petugas.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div>
              <Label htmlFor="wd-req-amount">Nominal pencairan (Rp)</Label>
              <Input
                id="wd-req-amount"
                inputMode="numeric"
                placeholder="Mis. 25000"
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
              />
              {amountText.trim() !== '' && !amountValid ? (
                <p className="mt-1 text-xs text-danger">Nominal harus lebih dari 0 dan maksimal Rp {formatRupiah(availableToRequest)}.</p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="wd-req-note">Catatan (opsional)</Label>
              <Input
                id="wd-req-note"
                maxLength={300}
                placeholder="Mis. Diambil hari Minggu pagi di posko"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            <Button
              disabled={!amountValid || createRequestMutation.isPending}
              onClick={() => createRequestMutation.mutate()}
            >
              {createRequestMutation.isPending ? 'Mengirim...' : 'Kirim Pengajuan'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TabunganContentLama() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { membership, memberships } = useActiveMembership();
  const { data: komunitasInfo } = useKomunitasDetail(membership?.komunitasId);
  const { data: savingsConfig } = useSavingsConfig();
  const savingsEnabled = savingsConfig?.ledgerWriteEnabled ?? true;
  const mode = komunitasInfo?.rewardDisplay;
  const allowRupiah = mode !== 'POINTS';
  const allowPoints = mode !== 'RUPIAH';
  const requestedTab = searchParams.get('tab') === 'poin' ? 'poin' : 'buku';
  const tab = !allowRupiah ? 'poin' : !allowPoints ? 'buku' : !savingsEnabled && searchParams.get('tab') !== 'buku' ? 'poin' : requestedTab;

  if (!membership) return <NoKomunitasNotice title="Tabungan" />;

  const isPengurus = membership.role === 'PENGURUS';
  const isStaff =
    isPengurus ||
    membership.role === 'PETUGAS' ||
    memberships.some((m) => m.komunitasId === membership.komunitasId && (m.role === 'PENGURUS' || m.role === 'PETUGAS'));

  return (
    <div>
      <AppBar title={allowRupiah && !allowPoints ? 'Tabungan' : !allowRupiah ? 'Poin & Hadiah' : 'Tabungan'} subtitle={membership.komunitasName} onBack={() => router.push('/app')} />
      <div className="px-4 pt-4">
        {isPengurus ? <PengurusRewardRedemptions komunitasId={membership.komunitasId} className="mb-4" /> : null}
        {allowRupiah && allowPoints ? (
          <Tabs value={tab} onValueChange={(value) => router.replace(`/app/tabungan?tab=${value}`, { scroll: false })}>
            <TabsList>
              <TabsTrigger value="buku">Buku Tabungan</TabsTrigger>
              <TabsTrigger value="poin">Poin</TabsTrigger>
            </TabsList>
            <TabsContent value="buku">
              <BukuTabungan
                membershipId={membership.membershipId}
                komunitasId={membership.komunitasId}
                isAnggota={membership.role === 'ANGGOTA'}
                isStaff={isStaff}
                savingsEnabled={savingsEnabled}
              />
            </TabsContent>
            <TabsContent value="poin" className="-mx-4">
              <PoinTab />
            </TabsContent>
          </Tabs>
        ) : allowRupiah ? (
          <BukuTabungan
            membershipId={membership.membershipId}
            komunitasId={membership.komunitasId}
            isAnggota={membership.role === 'ANGGOTA'}
            isStaff={isStaff}
            savingsEnabled={savingsEnabled}
          />
        ) : (
          <div className="-mx-4">
            <PoinTab />
          </div>
        )}
      </div>
    </div>
  );
}

/** Peran aktif ANGGOTA memakai Tabungan 1.0 (frame 20931 dan lainnya); Petugas/Pengurus tetap tampilan lama. */
function TabunganContent() {
  const { membership } = useActiveMembership();
  return membership?.role === 'ANGGOTA' ? <TabunganAnggota1 /> : <TabunganContentLama />;
}

export default function TabunganPage() {
  return (
    <Suspense fallback={null}>
      <TabunganContent />
    </Suspense>
  );
}
