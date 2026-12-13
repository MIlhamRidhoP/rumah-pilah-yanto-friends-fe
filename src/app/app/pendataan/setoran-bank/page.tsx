'use client';

import { Suspense, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AppBar } from '@/components/app-shell/app-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { showsRupiah } from '@/components/payout/cash-payout-row';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { ApiError } from '@/lib/api-client';
import { invalidateDomains } from '@/lib/query-keys';
import { formatDateTime, formatKg, formatQty, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import type { CashSettlementEntry, SettlementCandidate, SettlementSuggestion, WasteTransactionSummary } from '@green-community/types';
import { SetoranBankStaf1 } from '@/components/staf-1/setoran-bank';

interface WasteTransactionLineDetail {
  id: string;
  material: string;
  qty: number | string;
  uom: string;
  unitPrice: number | string;
  subtotal: number | string;
}

interface WasteTransactionDetail extends WasteTransactionSummary {
  notes: string | null;
  lines: WasteTransactionLineDetail[];
}

type TabKey = 'setor' | 'riwayat';

const parseRupiah = (value: string): number => {
  const n = Number(value.replace(/\D/g, ''));
  return Number.isFinite(n) ? n : 0;
};

/** PETUGAS dan PENGURUS memakai Setoran Bank staf 1.0 (Pengurus 1.0 section 15 dan 16); layar lama tetap sebagai SetoranBankLama. */
export default function SetoranBankPage() {
  const { membership } = useActiveMembership();
  return membership?.role === 'PENGURUS' || membership?.role === 'PETUGAS' ? (
    // useSearchParams (?penyelesaian=) di SetoranBankStaf1 perlu batas Suspense agar build tidak gagal.
    <Suspense fallback={null}>
      <SetoranBankStaf1 />
    </Suspense>
  ) : <SetoranBankLama />;
}

function SetoranBankLama() {
  const api = useApi();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const isPengurus = membership?.role === 'PENGURUS';
  const isStaff = isPengurus || membership?.role === 'PETUGAS';
  const komunitas = useKomunitasDetail(komunitasId);
  const base = `/komunitas/${komunitasId}/cash-settlements`;

  const [tab, setTab] = useState<TabKey>('setor');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [totalInput, setTotalInput] = useState('');
  const [suggestion, setSuggestion] = useState<SettlementSuggestion | null>(null);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [detailId, setDetailId] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['waste-transaction-detail', detailId],
    queryFn: () => api<WasteTransactionDetail>(`/waste-transactions/${detailId}`),
    enabled: !!detailId
  });

  const eligibleQuery = useQuery({
    queryKey: ['cash-settlements', komunitasId, 'eligible'],
    queryFn: () => api<SettlementCandidate[]>(`${base}/eligible`),
    enabled: !!komunitasId && isStaff
  });
  const historyQuery = useQuery({
    queryKey: ['cash-settlements', komunitasId, 'list'],
    queryFn: () => api<CashSettlementEntry[]>(base),
    enabled: !!komunitasId && isStaff && tab === 'riwayat'
  });

  const candidates = useMemo(() => eligibleQuery.data ?? [], [eligibleQuery.data]);
  const totalReceived = parseRupiah(totalInput);
  const selectedIds = candidates.filter((c) => selected.has(c.transactionId)).map((c) => c.transactionId);
  const selectedEstimate = candidates.filter((c) => selected.has(c.transactionId)).reduce((sum, c) => sum + (c.estimatedAmount ?? 0), 0);

  const resetPreview = () => {
    setSuggestion(null);
    setAmounts({});
  };

  const invalidate = () => {
    void invalidateDomains(queryClient, 'setoran');
  };

  const previewMutation = useMutation({
    mutationFn: () => api<SettlementSuggestion>(`${base}/preview`, { method: 'POST', body: { transactionIds: selectedIds, totalReceived } }),
    onSuccess: (data) => {
      setSuggestion(data);
      setAmounts(Object.fromEntries(data.items.map((i) => [i.transactionId, String(i.suggestedAmount)])));
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menghitung pembagian')
  });

  const allocated = suggestion ? suggestion.items.reduce((sum, i) => sum + parseRupiah(amounts[i.transactionId] ?? '0'), 0) : 0;
  const overAllocated = allocated > totalReceived;
  const hasZero = suggestion ? suggestion.items.some((i) => parseRupiah(amounts[i.transactionId] ?? '0') < 1) : false;

  const confirmMutation = useMutation({
    mutationFn: () =>
      api<CashSettlementEntry>(base, {
        method: 'POST',
        body: {
          totalReceived,
          items: suggestion!.items.map((i) => ({ transactionId: i.transactionId, finalAmount: parseRupiah(amounts[i.transactionId] ?? '0') }))
        }
      }),
    onSuccess: () => {
      toast.success('Penyelesaian disimpan — setoran ditandai dibayar');
      setSelected(new Set());
      setTotalInput('');
      resetPreview();
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menyimpan penyelesaian')
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api(`${base}/${id}/cancel`, { method: 'POST', body: { reason } }),
    onSuccess: () => {
      toast.success('Penyelesaian dibatalkan');
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal membatalkan penyelesaian')
  });

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    resetPreview();
  };

  const toggleAll = () => {
    setSelected(selected.size === candidates.length ? new Set() : new Set(candidates.map((c) => c.transactionId)));
    resetPreview();
  };

  const onConfirm = async () => {
    const result = await confirm({
      title: 'Simpan penyelesaian?',
      description: `Rp ${formatRupiah(allocated)} dibagikan ke ${suggestion?.items.length ?? 0} anggota dari Rp ${formatRupiah(totalReceived)} yang diterima. Setoran mereka otomatis ditandai sudah dibayar. Poin anggota tidak berubah.`,
      confirmLabel: 'Simpan'
    });
    if (result.confirmed) confirmMutation.mutate();
  };

  const onCancel = async (entry: CashSettlementEntry) => {
    const result = await confirm({
      title: 'Batalkan penyelesaian?',
      description: 'Nilai rupiah kembali menjadi estimasi, tanda sudah dibayar dilepas, dan poin anggota dikembalikan seperti sebelum penyelesaian.',
      confirmLabel: 'Batalkan penyelesaian',
      destructive: true,
      // BE tahap 2: alasan batal wajib (tanpa alasan dijawab 400).
      reason: { label: 'Alasan (wajib)', required: true, placeholder: 'Tulis alasan pembatalan' }
    });
    if (result.confirmed && result.reason) cancelMutation.mutate({ id: entry.id, reason: result.reason });
  };

  if (membership && !isStaff) {
    return (
      <div>
        <AppBar title="Setoran Bank Sampah" />
        <p className="p-6 text-center text-sm text-muted">Halaman ini hanya untuk Pengurus dan Petugas.</p>
      </div>
    );
  }
  if (komunitas.data && !showsRupiah(komunitas.data.rewardDisplay)) {
    return (
      <div>
        <AppBar title="Setoran Bank Sampah" />
        <p className="p-6 text-center text-sm text-muted">Komunitas ini hanya menampilkan poin, jadi tidak ada uang yang perlu diselesaikan.</p>
      </div>
    );
  }

  return (
    <div>
      <AppBar title="Setoran Bank Sampah" subtitle="Catat uang yang diterima dari bank sampah" />

      {isStaff ? (
        <div className="mx-4 mt-4 flex gap-2">
          {(
            [
              ['setor', 'Setor'],
              ['riwayat', 'Riwayat']
            ] as [TabKey, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                'rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors',
                tab === key ? 'bg-ink text-white' : 'bg-surface text-muted'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}

      {tab === 'setor' ? (
        <div className="flex flex-col gap-4 p-4">
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-ink">1. Pilih setoran</h3>
              {candidates.length > 0 ? (
                <button type="button" onClick={toggleAll} className="text-xs font-semibold text-primary">
                  {selected.size === candidates.length ? 'Batal pilih semua' : 'Pilih semua'}
                </button>
              ) : null}
            </div>
            {candidates.length > 0 ? <p className="mb-2 text-[11px] text-muted">Ketuk setoran untuk melihat detail, centang kotak untuk memilih.</p> : null}
            {eligibleQuery.isLoading ? <p className="py-4 text-center text-sm text-muted">Memuat...</p> : null}
            {eligibleQuery.isSuccess && candidates.length === 0 ? (
              <p className="rounded-lg border border-border bg-card p-4 text-center text-sm text-muted">
                Tidak ada setoran yang menunggu diselesaikan dengan bank sampah.
              </p>
            ) : null}
            <div className="flex flex-col gap-2">
              {candidates.map((c) => {
                const checked = selected.has(c.transactionId);
                return (
                  <div
                    key={c.transactionId}
                    className={cn(
                      'flex items-center rounded-lg border transition-colors',
                      checked ? 'border-primary bg-primary-50' : 'border-border bg-card'
                    )}
                  >
                    <button
                      type="button"
                      aria-label={checked ? 'Batal pilih setoran' : 'Pilih setoran'}
                      aria-pressed={checked}
                      onClick={() => toggle(c.transactionId)}
                      className="flex shrink-0 items-center self-stretch pl-3 pr-1"
                    >
                      <input type="checkbox" readOnly checked={checked} className="pointer-events-none h-4 w-4 accent-primary" tabIndex={-1} />
                    </button>
                    <button type="button" onClick={() => setDetailId(c.transactionId)} className="flex min-w-0 flex-1 items-center gap-3 p-3 text-left">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-ink">{c.anggotaName ?? 'Tanpa anggota'}</div>
                        <div className="text-xs text-muted">{formatDateTime(c.createdAt)}</div>
                      </div>
                      <div className="text-right text-xs">
                        <div className="font-semibold text-ink">{formatRupiah(c.pointsAwarded)} poin</div>
                        <div className="text-muted">{c.estimatedAmount !== null ? `Estimasi Rp ${formatRupiah(c.estimatedAmount)}` : 'Nilai belum ada'}</div>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {candidates.length > 0 ? (
            <section>
              <h3 className="mb-2 font-display text-sm font-bold text-ink">2. Uang yang diterima dari bank sampah</h3>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-muted">Rp</span>
                <Input
                  inputMode="numeric"
                  placeholder="Total diterima"
                  value={totalInput ? formatRupiah(totalReceived) : ''}
                  onChange={(e) => {
                    setTotalInput(e.target.value);
                    resetPreview();
                  }}
                />
              </div>
              {selectedIds.length > 0 && selectedEstimate > 0 ? (
                <p className="mt-1.5 text-[11px] text-muted">
                  {selectedIds.length} setoran dipilih, total estimasi Rp {formatRupiah(selectedEstimate)}.
                </p>
              ) : null}
              <Button
                className="mt-3 w-full"
                disabled={selectedIds.length === 0 || totalReceived < 1 || previewMutation.isPending}
                onClick={() => previewMutation.mutate()}
              >
                Hitung pembagian
              </Button>
            </section>
          ) : null}

          {suggestion ? (
            <section>
              <h3 className="mb-1 font-display text-sm font-bold text-ink">3. Periksa pembagian</h3>
              <p className="mb-2 text-[11px] text-muted">
                Dibagi sesuai nilai setoran (harga item) masing-masing. Anda boleh mengubah angka tiap anggota; poin anggota tidak berubah,
                dan setoran otomatis ditandai sudah dibayar saat disimpan.
              </p>
              <div className="flex flex-col gap-2">
                {suggestion.items.map((item) => {
                  const candidate = candidates.find((c) => c.transactionId === item.transactionId);
                  return (
                    <div key={item.transactionId} className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-ink">{candidate?.anggotaName ?? 'Tanpa anggota'}</div>
                        <div className="text-[11px] text-muted">Usulan Rp {formatRupiah(item.suggestedAmount)}</div>
                        <div className="text-[11px] font-semibold text-primary">Poin {formatRupiah(item.currentPoints)} poin (tetap)</div>
                      </div>
                      <div className="flex w-36 shrink-0 items-center gap-1.5">
                        <span className="text-xs font-semibold text-muted">Rp</span>
                        <Input
                          inputMode="numeric"
                          className="h-9"
                          value={amounts[item.transactionId] ? formatRupiah(parseRupiah(amounts[item.transactionId])) : ''}
                          onChange={(e) => setAmounts((prev) => ({ ...prev, [item.transactionId]: e.target.value }))}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 rounded-lg border border-border bg-surface p-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted">Diterima dari bank sampah</span>
                  <span className="font-semibold text-ink">Rp {formatRupiah(totalReceived)}</span>
                </div>
                <div className="mt-1 flex justify-between">
                  <span className="text-muted">Dibagikan ke anggota</span>
                  <span className={cn('font-semibold', overAllocated ? 'text-danger' : 'text-ink')}>Rp {formatRupiah(allocated)}</span>
                </div>
                {!overAllocated ? (
                  <div className="mt-1 flex justify-between">
                    <span className="text-muted">Sisa</span>
                    <span className="font-semibold text-ink">Rp {formatRupiah(totalReceived - allocated)}</span>
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs font-semibold text-danger">Total yang dibagikan melebihi uang yang diterima.</p>
                )}
              </div>

              <Button className="mt-3 w-full" disabled={overAllocated || hasZero || confirmMutation.isPending} onClick={onConfirm}>
                Simpan penyelesaian
              </Button>
              {hasZero ? <p className="mt-1.5 text-center text-xs text-danger">Setiap anggota harus menerima lebih dari Rp 0.</p> : null}
            </section>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-3 p-4">
          {historyQuery.isLoading ? <p className="py-4 text-center text-sm text-muted">Memuat...</p> : null}
          {historyQuery.isSuccess && historyQuery.data.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">Belum ada penyelesaian bank sampah.</p>
          ) : null}
          {historyQuery.data?.map((s) => (
            <div key={s.id} className="rounded-lg border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-ink">Diterima Rp {formatRupiah(s.totalReceived)}</div>
                  <div className="text-xs text-muted">
                    {formatDateTime(s.confirmedAt)}
                    {s.createdByName ? ` · ${s.createdByName}` : ''}
                  </div>
                </div>
                <Badge variant={s.status === 'CONFIRMED' ? 'default' : 'muted'}>{s.status === 'CONFIRMED' ? 'Aktif' : 'Dibatalkan'}</Badge>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[11px]">
                <div className="rounded-sm bg-surface p-2">
                  <div className="font-semibold text-ink">Rp {formatRupiah(s.totalSuggested)}</div>
                  <div className="text-muted">Usulan</div>
                </div>
                <div className="rounded-sm bg-surface p-2">
                  <div className="font-semibold text-ink">Rp {formatRupiah(s.totalFinal)}</div>
                  <div className="text-muted">Dibagikan</div>
                </div>
                <div className="rounded-sm bg-surface p-2">
                  <div className="font-semibold text-ink">Rp {formatRupiah(s.retained)}</div>
                  <div className="text-muted">Sisa</div>
                </div>
              </div>
              {s.adjustedCount > 0 ? (
                <p className={cn('mt-2 text-xs font-semibold', s.flaggedCount > 0 ? 'text-danger' : 'text-muted')}>
                  {s.adjustedCount} angka diubah manual{s.flaggedCount > 0 ? `, ${s.flaggedCount} berbeda lebih dari 30% dari usulan` : ''}
                </p>
              ) : null}
              <div className="mt-2 divide-y divide-border rounded-sm border border-border">
                {s.items.map((i) => (
                  <div key={i.transactionId} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs">
                    <span className="min-w-0">
                      <span className="block truncate text-ink">{i.anggotaName ?? 'Tanpa anggota'}</span>
                    </span>
                    <span className={cn('shrink-0 font-semibold', i.flagged ? 'text-danger' : 'text-ink')}>
                      {i.adjusted ? `Rp ${formatRupiah(i.suggestedAmount)} → ` : ''}Rp {formatRupiah(i.finalAmount)}
                    </span>
                  </div>
                ))}
              </div>
              {isPengurus && s.status === 'CONFIRMED' ? (
                <Button size="sm" variant="outline" className="mt-3" disabled={cancelMutation.isPending} onClick={() => onCancel(s)}>
                  Batalkan penyelesaian
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!detailId} onOpenChange={(open) => !open && setDetailId(null)}>
        <DialogContent>
          {detailQuery.isLoading ? (
            <p className="py-6 text-center text-sm text-muted">Memuat detail...</p>
          ) : detailQuery.isError ? (
            <p className="py-6 text-center text-sm text-danger">Gagal memuat detail setoran.</p>
          ) : detailQuery.data ? (
            (() => {
              const tx = detailQuery.data;
              const candidate = candidates.find((c) => c.transactionId === tx.id);
              const checked = selected.has(tx.id);
              return (
                <>
                  <DialogHeader>
                    <DialogTitle>{tx.anggotaName ?? 'Tanpa anggota'}</DialogTitle>
                    <DialogDescription>{formatDateTime(tx.createdAt)}</DialogDescription>
                  </DialogHeader>

                  <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
                    {tx.lines.map((line) => (
                      <div key={line.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold text-ink">{line.material}</div>
                          <div className="text-xs text-muted">
                            {formatQty(line.qty, line.uom)} {line.uom} × Rp {formatRupiah(Number(line.unitPrice))}
                          </div>
                        </div>
                        <div className="shrink-0 font-semibold text-ink">Rp {formatRupiah(Number(line.subtotal))}</div>
                      </div>
                    ))}
                    {tx.lines.length === 0 ? <p className="p-3 text-center text-xs text-muted">Tidak ada rincian item.</p> : null}
                  </div>

                  <div className="mt-3 flex items-center justify-between rounded-lg bg-primary-50 p-3.5">
                    <div className="text-xs font-semibold text-primary">Total {formatKg(tx.totalWeightKg)} kg</div>
                    <div className="text-base font-extrabold text-primary">Rp {formatRupiah(Number(tx.totalValue))}</div>
                  </div>

                  <div className="mt-3 flex flex-col gap-1.5 text-xs text-muted">
                    <div className="flex justify-between">
                      <span>{tx.selfReported ? 'Sumber' : 'Pencatat'}</span>
                      <span className="font-semibold text-ink-2">{tx.selfReported ? 'Lapor mandiri' : tx.petugasName}</span>
                    </div>
                    {candidate ? (
                      <>
                        <div className="flex justify-between">
                          <span>Poin</span>
                          <span className="font-semibold text-ink-2">{formatRupiah(candidate.pointsAwarded)} poin</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Estimasi uang</span>
                          <span className="font-semibold text-ink-2">
                            {candidate.estimatedAmount !== null ? `Rp ${formatRupiah(candidate.estimatedAmount)}` : 'Nilai belum ada'}
                          </span>
                        </div>
                      </>
                    ) : null}
                    {tx.notes ? <div className="mt-1 rounded-sm bg-surface p-2.5 text-ink-2">{tx.notes}</div> : null}
                  </div>

                  {candidate ? (
                    <Button
                      className="mt-3 w-full"
                      variant={checked ? 'outline' : 'primary'}
                      onClick={() => {
                        toggle(tx.id);
                        setDetailId(null);
                      }}
                    >
                      {checked ? 'Batal pilih setoran ini' : 'Pilih setoran ini'}
                    </Button>
                  ) : null}
                </>
              );
            })()
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
