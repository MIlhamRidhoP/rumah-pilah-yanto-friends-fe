'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { useCatatPenarikan } from '@/hooks/use-penarikan';
import { useSavingsBalance } from '@/hooks/use-savings';
import { ApiError } from '@/lib/api-client';
import { galatBatasPencairan, PESAN_DITANGGUHKAN, petunjukBatasPencairan } from '@/lib/batas-pencairan';
import { formatRupiah } from '@/lib/format';

interface WithdrawalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  membershipId: string;
  anggotaName: string;
  /** Komunitas anggota ini; sumber batas pencairan dan status penangguhan (GET /komunitas/:id). */
  komunitasId?: string;
}

/**
 * Dialog Catat Penarikan (petugas atau pengurus). Perlindungan penarikan ganda berlapis:
 * (1) langkah konfirmasi menampilkan nominal, anggota, dan saldo sebelum dan sesudah;
 * (2) tombol nonaktif selama mengirim dan dialog tidak bisa ditutup saat itu;
 * (3) requestId dibuat sekali setiap dialog dibuka dan dipakai ulang untuk percobaan ulang di dialog yang sama (kunci idempoten di BE).
 */
export function WithdrawalDialog({ open, onOpenChange, membershipId, anggotaName, komunitasId }: WithdrawalDialogProps) {
  const komunitasQuery = useKomunitasDetail(open ? komunitasId : undefined);
  const komunitas = komunitasQuery.data;
  const balanceQuery = useSavingsBalance(open ? membershipId : undefined);
  const [step, setStep] = useState<'form' | 'confirm'>('form');
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { mutation, draftBaru } = useCatatPenarikan(membershipId);

  // Setiap kali dialog dibuka: requestId baru dan isian kosong. Tidak berubah selama dialog yang sama terbuka.
  useEffect(() => {
    if (open) {
      draftBaru();
      setStep('form');
      setAmountText('');
      setNote('');
      setError(null);
    }
  }, [open, draftBaru]);

  const amount = Number(amountText.replace(/\./g, '').replace(',', '.'));
  const amountValid = Number.isFinite(amount) && amount > 0 && Math.round(amount * 100) === amount * 100;
  const balance = balanceQuery.data?.balance;
  // UL06/UP06: aturan server (saldo tidak minus, nominal <= saldo, syarat N setoran) diperiksa SEBELUM konfirmasi, dengan alasan
  // yang terlihat; server tetap sumber kebenaran (pesan BE tetap ditampilkan bila menolak).
  const negative = balanceQuery.data?.negative ?? (balance !== undefined && balance < 0);
  const minDeposits = balanceQuery.data?.withdrawMinDeposits ?? 0;
  const depositCount = balanceQuery.data?.verifiedDepositCount ?? 0;
  const depositsShort = minDeposits > 0 && depositCount < minDeposits;
  const blockReason =
    balance === undefined
      ? null
      : negative
        ? 'Saldo minus karena ada koreksi setoran. Penarikan belum bisa dicatat sampai saldo kembali positif.'
        : depositsShort
          ? `Syarat penarikan belum terpenuhi: minimal ${minDeposits} setoran terverifikasi, baru ${depositCount}.`
          : balance <= 0
            ? 'Saldo kosong, belum ada yang bisa ditarik.'
            : null;
  const amountError =
    amountText.trim() === '' || balance === undefined || blockReason
      ? null
      : !amountValid
        ? 'Nominal harus angka lebih dari 0.'
        : amount > balance
          ? `Nominal melebihi saldo. Maksimal Rp ${formatRupiah(balance)}.`
          : null;
  // Batas pencairan dan penangguhan (BE tahap 2): FE hanya pengantar; BE tetap penentu (400/423) dan pesannya tampil apa adanya.
  const petunjukBatas = petunjukBatasPencairan(komunitas?.withdrawMinAmount, komunitas?.withdrawMaxAmount);
  const galatBatas = amountText.trim() === '' || !amountValid || blockReason ? null : galatBatasPencairan(amount, komunitas?.withdrawMinAmount, komunitas?.withdrawMaxAmount);
  const ditangguhkan = !!komunitas?.suspendedAt;
  const canContinue = amountValid && balance !== undefined && !blockReason && !amountError && !galatBatas && !ditangguhkan;

  const pending = mutation.isPending;

  function sukses() {
    toast.success('Penarikan dicatat');
    onOpenChange(false);
  }

  function gagal(err: unknown) {
    // Pesan BE ditampilkan apa adanya; dialog tetap terbuka dan requestId tetap sama untuk percobaan ulang.
    setError(err instanceof ApiError ? err.message : 'Penarikan gagal dicatat. Periksa koneksi lalu coba lagi.');
    setStep('form');
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (pending ? undefined : onOpenChange(next))}>
      <DialogContent
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => {
          if (pending) e.preventDefault();
        }}
      >
        {step === 'form' ? (
          <div className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>Catat Penarikan</DialogTitle>
              <DialogDescription>Tabungan {anggotaName}</DialogDescription>
            </DialogHeader>
            <div className={`rounded-lg px-3 py-2 text-sm ${negative ? 'border border-danger bg-danger-soft text-danger' : 'bg-surface text-ink-2'}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span>
                  Saldo saat ini:{' '}
                  <b>{balance === undefined ? (balanceQuery.isError ? 'gagal dimuat' : 'memuat…') : `Rp ${formatRupiah(balance)}`}</b>
                </span>
                {negative ? (
                  <span className="rounded-full bg-danger px-2 py-0.5 text-[11px] font-bold text-white">Saldo minus</span>
                ) : null}
              </div>
              {minDeposits > 0 && balance !== undefined ? (
                <div className="mt-1 text-xs text-muted">
                  Syarat penarikan: minimal {minDeposits} setoran terverifikasi (sudah {depositCount}).
                </div>
              ) : null}
              {balance !== undefined && balance > 0 && !blockReason ? (
                <div className="mt-1 text-xs text-muted">Maksimal penarikan Rp {formatRupiah(balance)}.</div>
              ) : null}
            </div>
            {blockReason ? (
              <p role="alert" className="text-sm font-semibold text-danger">
                {blockReason}
              </p>
            ) : null}
            {ditangguhkan ? (
              <p role="alert" className="text-sm font-semibold text-danger">
                {PESAN_DITANGGUHKAN}
              </p>
            ) : null}
            <div>
              <Label htmlFor="withdraw-amount">Nominal penarikan (Rp)</Label>
              <Input
                id="withdraw-amount"
                inputMode="numeric"
                placeholder="mis. 50000"
                value={amountText}
                onChange={(e) => {
                  setAmountText(e.target.value);
                  setError(null);
                }}
                disabled={pending || !!blockReason}
                aria-invalid={!!amountError || !!galatBatas}
                aria-describedby={amountError || galatBatas ? 'withdraw-amount-error' : petunjukBatas ? 'withdraw-amount-batas' : undefined}
              />
              {amountError || galatBatas ? (
                <p id="withdraw-amount-error" role="alert" className="mt-1 text-xs font-semibold text-danger">
                  {amountError ?? galatBatas}
                </p>
              ) : petunjukBatas ? (
                <p id="withdraw-amount-batas" className="mt-1 text-xs text-muted">
                  {petunjukBatas}
                </p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="withdraw-note">Catatan (opsional)</Label>
              <Input
                id="withdraw-note"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={pending}
                aria-describedby="withdraw-note-hint"
              />
              {/* UL12: catatan tampil apa adanya di Buku Tabungan anggota; beri tahu staf sebelum menulis. */}
              <p id="withdraw-note-hint" className="mt-1 text-[11px] text-muted">
                Terlihat oleh anggota di Buku Tabungannya. Jangan tulis data pribadi orang lain.
              </p>
            </div>
            {error ? <p className="text-sm font-semibold text-danger">{error}</p> : null}
            <Button className="w-full" disabled={!canContinue || pending} onClick={() => setStep('confirm')}>
              Lanjut
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>Konfirmasi penarikan</DialogTitle>
              <DialogDescription>Periksa kembali. Penarikan yang sudah dicatat tidak bisa dibatalkan dari sini.</DialogDescription>
            </DialogHeader>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-lg bg-surface p-3 text-sm">
              <dt className="text-muted">Anggota</dt>
              <dd className="text-right font-semibold text-ink">{anggotaName}</dd>
              <dt className="text-muted">Nominal</dt>
              <dd className="text-right font-bold text-danger">- Rp {formatRupiah(amount)}</dd>
              <dt className="text-muted">Saldo sebelum</dt>
              <dd className="text-right font-semibold text-ink">Rp {formatRupiah(balance ?? 0)}</dd>
              <dt className="text-muted">Saldo sesudah</dt>
              <dd className="text-right font-semibold text-ink">Rp {formatRupiah((balance ?? 0) - amount)}</dd>
            </dl>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" disabled={pending} onClick={() => setStep('form')}>
                Kembali
              </Button>
              <Button disabled={pending} onClick={() => mutation.mutate({ amount, note }, { onSuccess: sukses, onError: gagal })}>
                {pending ? 'Mencatat…' : 'Ya, catat penarikan'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
