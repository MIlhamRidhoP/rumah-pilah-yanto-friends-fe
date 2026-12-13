'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { KeadaanKosong1, Tombol1 } from '@/components/pwa-1';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Printer,
  RotateCcw,
  Users
} from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { downloadCsv } from '@/lib/csv';
import { formatDate, formatDateTime, formatKg, formatRupiah } from '@/lib/format';
import { KOMUNITAS_ROLE_LABEL, TRANSACTION_STATUS_LABEL, TRANSACTION_STATUS_VARIANT } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { RekapPengurus1, RekapPetugas1 } from '@/components/staf-1/rekap';

type PeriodPreset = 'harian' | 'mingguan' | 'bulanan' | 'rentang';

interface WeighSessionListItem {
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
}

interface WeighSessionListResponse {
  komunitasId: string;
  komunitasName: string;
  from: string | null;
  to: string | null;
  summary: {
    sessionCount: number;
    transactionCount: number;
    totalWeightKg: number;
    totalPcs: number;
    totalValue: number;
  };
  items: WeighSessionListItem[];
}

interface WeighSessionCodeRow {
  sku: string;
  material: string;
  uom: string;
  qty: number;
  value: number;
}

interface WeighSessionMemberRow {
  anggotaMembershipId: string | null;
  anggotaName: string;
  memberCode: string | null;
  rtRw: string | null;
  transactionCount: number;
  statuses: string[];
  totalWeightKg: number;
  totalPcs: number;
  totalValue: number;
  items: WeighSessionCodeRow[];
  transactions: Array<{
    id: string;
    status: string;
    weighedAt: string;
    totalWeightKg: number;
    totalValue: number;
    recordedByName: string | null;
    verifiedByName: string | null;
    lines: Array<{ sku: string; material: string; qty: number; uom: string; unitPrice: number; subtotal: number }>;
  }>;
}

interface WeighSessionDetailResponse {
  komunitasId: string;
  komunitasName: string;
  date: string;
  memberCount: number;
  transactionCount: number;
  submittedCount: number;
  verifiedCount: number;
  totalWeightKg: number;
  totalPcs: number;
  totalValue: number;
  check: {
    checked: boolean;
    checkedAt: string | null;
    checkedByName: string | null;
    changedAfterCheck: boolean;
  };
  recorders: string[];
  verifiers: string[];
  byCode: WeighSessionCodeRow[];
  members: WeighSessionMemberRow[];
  csvRows: Array<{
    date: string;
    anggotaName: string;
    memberCode: string;
    status: string;
    sku: string;
    material: string;
    qty: number;
    uom: string;
    value: number;
    recordedByName: string;
    verifiedByName: string;
  }>;
}

function wibToday(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

function shiftDate(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function monthStart(ymd: string): string {
  return `${ymd.slice(0, 7)}-01`;
}

function formatSessionDate(ymd: string): string {
  return formatDate(`${ymd}T12:00:00+07:00`);
}

/** Peran PETUGAS dan PENGURUS memakai Rekap staf 1.0; selain itu layar lama. */
export default function RekapPage() {
  const { membership } = useActiveMembership();
  if (membership?.role === 'PENGURUS') return <RekapPengurus1 />;
  if (membership?.role === 'PETUGAS') return <RekapPetugas1 />;
  return <RekapSesiLama />;
}

function RekapSesiLama() {
  const router = useRouter();
  const api = useApi();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const { membership } = useActiveMembership();
  const isPengurus = membership?.role === 'PENGURUS';
  const isStaff = isPengurus || membership?.role === 'PETUGAS';

  const today = useMemo(() => wibToday(), []);
  const [preset, setPreset] = useState<PeriodPreset>('bulanan');
  const [customFrom, setCustomFrom] = useState(() => monthStart(today));
  const [customTo, setCustomTo] = useState(() => today);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const range = useMemo(() => {
    if (preset === 'harian') return { from: today, to: today };
    if (preset === 'mingguan') return { from: shiftDate(today, -6), to: today };
    if (preset === 'bulanan') return { from: monthStart(today), to: today };
    return { from: customFrom, to: customTo };
  }, [preset, today, customFrom, customTo]);

  const listQuery = useQuery({
    queryKey: ['weigh-sessions', membership?.komunitasId, range.from, range.to],
    queryFn: () =>
      api<WeighSessionListResponse>(`/komunitas/${membership!.komunitasId}/weigh-sessions`, {
        query: { from: range.from || undefined, to: range.to || undefined }
      }),
    enabled: !!membership?.komunitasId && isStaff
  });

  const detailQuery = useQuery({
    queryKey: ['weigh-session-detail', membership?.komunitasId, selectedDate],
    queryFn: () => api<WeighSessionDetailResponse>(`/komunitas/${membership!.komunitasId}/weigh-sessions/${selectedDate}`),
    enabled: !!membership?.komunitasId && isStaff && !!selectedDate
  });

  const checkMutation = useMutation({
    mutationFn: (date: string) => api(`/komunitas/${membership!.komunitasId}/weigh-sessions/${date}/check`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['weigh-sessions'] });
      void queryClient.invalidateQueries({ queryKey: ['weigh-session-detail'] });
      toast.success('Sesi ditandai sudah dicek');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menandai sesi')
  });

  const uncheckMutation = useMutation({
    mutationFn: (date: string) => api(`/komunitas/${membership!.komunitasId}/weigh-sessions/${date}/check`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['weigh-sessions'] });
      void queryClient.invalidateQueries({ queryKey: ['weigh-session-detail'] });
      toast.success('Tanda pengecekan sesi dibatalkan');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal membatalkan tanda cek')
  });

  async function handleUncheck(date: string) {
    const { confirmed } = await confirm({
      title: 'Batalkan tanda sudah dicek?',
      description: `Sesi tanggal ${formatSessionDate(date)} akan kembali berstatus belum dicek.`,
      destructive: true,
      confirmLabel: 'Batalkan tanda'
    });
    if (confirmed) uncheckMutation.mutate(date);
  }

  function handleExportCsv(detail: WeighSessionDetailResponse) {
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

  if (!isStaff) {
    return (
      // Frame 110588 (akses ditolak): teks dari desain; tombol ke Home.
      <div className="px-4 pt-6">
        <KeadaanKosong1
          judul="Halaman ini khusus staf"
          keterangan="Rekap hanya bisa dibuka oleh Petugas dan Pengurus komunitas. Hubungi Pengurus bila Anda perlu akses."
          aksi={
            <Tombol1 onClick={() => router.push('/app')}>
              Kembali ke Home
            </Tombol1>
          }
        />
      </div>
    );
  }

  const detail = detailQuery.data;

  return (
    <div className="print-full">
      <div className="no-print">
        <AppBar
          title={selectedDate ? `Rekap ${formatSessionDate(selectedDate)}` : 'Rekap Sesi Timbang'}
          subtitle={membership?.komunitasName}
          onBack={selectedDate ? () => setSelectedDate(null) : undefined}
        />
      </div>

      {selectedDate ? (
        <div className="flex flex-col gap-4 p-4">
          <div className="no-print flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="inline-flex min-h-11 items-center gap-1.5 px-1 text-xs font-semibold text-primary"
            >
              <ArrowLeft className="h-4 w-4" /> Kembali ke daftar sesi
            </button>
          </div>

          {detailQuery.isLoading ? <p className="py-8 text-center text-sm text-muted">Memuat rincian sesi...</p> : null}
          {detailQuery.isError ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-6 text-center">
              <p className="text-sm text-ink-2">Rincian sesi belum bisa dimuat.</p>
              <Button variant="outline" size="sm" onClick={() => detailQuery.refetch()}>
                Coba Lagi
              </Button>
            </div>
          ) : null}

          {detail ? (
            <>
              <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">Rekap Sesi Timbang</p>
                    <h1 className="font-display text-lg font-extrabold text-ink">{detail.komunitasName}</h1>
                    <p className="text-xs text-ink-2">Tanggal timbang: {formatSessionDate(detail.date)}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {detail.check.checked ? (
                      detail.check.changedAfterCheck ? (
                        <Badge variant="danger">Berubah setelah dicek</Badge>
                      ) : (
                        <Badge variant="default">Sudah dicek</Badge>
                      )
                    ) : (
                      <Badge variant="gold">Belum dicek</Badge>
                    )}
                  </div>
                </div>

                {detail.check.checked && detail.check.checkedAt ? (
                  <p className="mt-2 text-xs text-muted">
                    Dicek oleh <span className="font-semibold text-ink">{detail.check.checkedByName ?? KOMUNITAS_ROLE_LABEL.PENGURUS}</span> pada{' '}
                    {formatDateTime(detail.check.checkedAt)}
                  </p>
                ) : null}

                {detail.check.changedAfterCheck ? (
                  <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-danger/30 bg-danger-soft p-2.5 text-xs text-danger">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>Ada setoran baru atau perubahan setelah sesi ditandai dicek. Periksa ulang lalu tandai kembali bila cocok.</span>
                  </div>
                ) : null}

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-lg bg-surface p-2.5">
                    <div className="text-[11px] font-semibold text-muted">Anggota</div>
                    <div className="font-display text-base font-extrabold text-ink">{detail.memberCount}</div>
                  </div>
                  <div className="rounded-lg bg-surface p-2.5">
                    <div className="text-[11px] font-semibold text-muted">Setoran</div>
                    <div className="font-display text-base font-extrabold text-ink">
                      {detail.transactionCount}
                      {detail.submittedCount > 0 ? <span className="ml-1 text-[11px] font-semibold text-gold-deep">({detail.submittedCount} menunggu)</span> : null}
                    </div>
                  </div>
                  <div className="rounded-lg bg-surface p-2.5">
                    <div className="text-[11px] font-semibold text-muted">Total Berat</div>
                    <div className="font-display text-base font-extrabold text-ink">
                      {formatKg(detail.totalWeightKg)} kg
                      {detail.totalPcs > 0 ? <span className="block text-[11px] font-semibold text-muted">+ {detail.totalPcs} pcs</span> : null}
                    </div>
                  </div>
                  <div className="rounded-lg bg-surface p-2.5">
                    <div className="text-[11px] font-semibold text-muted">Total Nilai</div>
                    <div className="font-display text-base font-extrabold text-primary">Rp {formatRupiah(detail.totalValue)}</div>
                  </div>
                </div>

                <div className="mt-3 flex flex-col gap-1 border-t border-border pt-2.5 text-xs text-muted">
                  <div>
                    Pencatat: <span className="font-semibold text-ink">{detail.recorders.length > 0 ? detail.recorders.join(', ') : '–'}</span>
                  </div>
                  <div>
                    Verifikator: <span className="font-semibold text-ink">{detail.verifiers.length > 0 ? detail.verifiers.join(', ') : '–'}</span>
                  </div>
                </div>

                <div className="no-print mt-4 flex flex-wrap gap-2">
                  {isPengurus ? (
                    <>
                      {!detail.check.checked || detail.check.changedAfterCheck ? (
                        <Button
                          type="button"
                          className="flex-1"
                          disabled={checkMutation.isPending}
                          onClick={() => checkMutation.mutate(detail.date)}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {checkMutation.isPending
                            ? 'Menyimpan...'
                            : detail.check.changedAfterCheck
                              ? 'Tandai dicek ulang'
                              : 'Tandai sesi sudah dicek'}
                        </Button>
                      ) : null}
                      {detail.check.checked ? (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={uncheckMutation.isPending}
                          onClick={() => void handleUncheck(detail.date)}
                        >
                          <RotateCcw className="h-4 w-4" /> Batalkan cek
                        </Button>
                      ) : null}
                    </>
                  ) : null}
                  <Button type="button" variant="outline" disabled={detail.csvRows.length === 0} onClick={() => handleExportCsv(detail)}>
                    <Download className="h-4 w-4" /> Unduh CSV
                  </Button>
                  <Button type="button" variant="outline" onClick={() => window.print()}>
                    <Printer className="h-4 w-4" /> Cetak / PDF
                  </Button>
                </div>
              </div>

              <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
                <h2 className="mb-2.5 font-display text-sm font-bold text-ink">Ringkasan per Kode Jenis</h2>
                {detail.byCode.length === 0 ? (
                  <p className="text-xs text-muted">Belum ada setoran pada tanggal ini.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-border text-muted">
                          <th className="py-2 pr-2 font-semibold">Kode</th>
                          <th className="py-2 pr-2 font-semibold">Jenis</th>
                          <th className="py-2 pr-2 text-right font-semibold">Jumlah</th>
                          <th className="py-2 text-right font-semibold">Nilai</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {detail.byCode.map((row) => (
                          <tr key={`${row.sku}-${row.uom}`}>
                            <td className="py-2 pr-2 font-bold text-primary-600">{row.sku}</td>
                            <td className="py-2 pr-2 text-ink">{row.material}</td>
                            <td className="py-2 pr-2 text-right font-semibold text-ink">
                              {row.uom === 'KG' ? formatKg(row.qty) : row.qty} {row.uom.toLowerCase()}
                            </td>
                            <td className="py-2 text-right font-semibold text-ink">Rp {formatRupiah(row.value)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="flex flex-col gap-2.5">
                <h2 className="font-display text-sm font-bold text-ink">Rincian per Anggota ({detail.members.length})</h2>
                {detail.members.map((m) => (
                  <div key={m.anggotaMembershipId ?? m.anggotaName} className="rounded-xl border border-border bg-card p-3.5 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-ink">{m.anggotaName}</div>
                        <div className="text-xs text-muted">
                          {[m.memberCode, m.rtRw].filter(Boolean).join(' · ') || 'Anggota komunitas'}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-display text-sm font-extrabold text-primary">Rp {formatRupiah(m.totalValue)}</div>
                        <div className="text-[11px] text-muted">
                          {formatKg(m.totalWeightKg)} kg{m.totalPcs > 0 ? ` · ${m.totalPcs} pcs` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.statuses.map((st) => (
                        <Badge key={st} variant={TRANSACTION_STATUS_VARIANT[st] ?? 'muted'}>
                          {TRANSACTION_STATUS_LABEL[st] ?? st}
                        </Badge>
                      ))}
                    </div>

                    <div className="mt-2.5 divide-y divide-border rounded-lg bg-surface px-3 py-1">
                      {m.items.map((it) => (
                        <div key={`${it.sku}-${it.uom}`} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                          <span className="min-w-0 truncate text-ink">
                            <span className="font-bold text-primary-600">{it.sku}</span> {it.material}
                          </span>
                          <span className="shrink-0 font-semibold text-ink">
                            {it.uom === 'KG' ? formatKg(it.qty) : it.qty} {it.uom.toLowerCase()} · Rp {formatRupiah(it.value)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-2 flex flex-col gap-0.5 text-[11px] text-muted">
                      {m.transactions.map((t) => (
                        <div key={t.id}>
                          Dicatat: <span className="text-ink-2">{t.recordedByName ?? '–'}</span>
                          {' · '}
                          Verifikasi: <span className="text-ink-2">{t.verifiedByName ?? (t.status === 'SUBMITTED' ? 'Menunggu' : '–')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </section>
            </>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-4 p-4">
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="Filter periode rekap">
            {(
              [
                ['harian', 'Hari Ini'],
                ['mingguan', '7 Hari'],
                ['bulanan', 'Bulan Ini'],
                ['rentang', 'Rentang']
              ] as [PeriodPreset, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={preset === key}
                onClick={() => setPreset(key)}
                className={cn(
                  'inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-xs font-semibold transition-colors',
                  preset === key ? 'bg-primary text-white' : 'border border-border bg-card text-ink-2'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {preset === 'rentang' ? (
            <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-border bg-card p-3.5">
              <div>
                <Label htmlFor="rekap-from">Dari tanggal</Label>
                <Input id="rekap-from" type="date" value={customFrom} max={today} onChange={(e) => setCustomFrom(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="rekap-to">Sampai tanggal</Label>
                <Input id="rekap-to" type="date" value={customTo} max={today} onChange={(e) => setCustomTo(e.target.value)} />
              </div>
            </div>
          ) : null}

          {listQuery.data ? (
            <div className="rounded-xl bg-brand-gradient p-4 text-white shadow-sm">
              <div className="flex items-center gap-1.5 text-xs font-semibold opacity-90">
                <ClipboardCheck className="h-4 w-4" />
                Ringkasan Periode ({formatSessionDate(range.from)} – {formatSessionDate(range.to)})
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                <div>
                  <div className="font-display text-lg font-extrabold">{listQuery.data.summary.sessionCount}</div>
                  <div className="text-[11px] opacity-90">Sesi timbang</div>
                </div>
                <div>
                  <div className="font-display text-lg font-extrabold">{formatKg(listQuery.data.summary.totalWeightKg)} kg</div>
                  <div className="text-[11px] opacity-90">
                    {listQuery.data.summary.transactionCount} setoran
                    {listQuery.data.summary.totalPcs > 0 ? ` · ${listQuery.data.summary.totalPcs} pcs` : ''}
                  </div>
                </div>
                <div>
                  <div className="font-display text-lg font-extrabold">Rp {formatRupiah(listQuery.data.summary.totalValue)}</div>
                  <div className="text-[11px] opacity-90">Total nilai</div>
                </div>
              </div>
            </div>
          ) : null}

          {listQuery.isLoading ? <p className="py-8 text-center text-sm text-muted">Memuat daftar sesi...</p> : null}
          {listQuery.isError ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-6 text-center">
              <p className="text-sm text-ink-2">Daftar sesi belum bisa dimuat.</p>
              <Button variant="outline" size="sm" onClick={() => listQuery.refetch()}>
                Coba Lagi
              </Button>
            </div>
          ) : null}

          {listQuery.data && listQuery.data.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
              <Calendar className="mx-auto mb-2 h-8 w-8 text-muted" />
              <p className="text-sm font-semibold text-ink">Belum ada sesi timbang pada periode ini</p>
              <p className="mt-1 text-xs text-muted">Ubah filter periode untuk melihat tanggal penimbangan lainnya.</p>
            </div>
          ) : null}

          <div className="flex flex-col gap-2.5">
            {(listQuery.data?.items ?? []).map((s) => (
              <button
                key={s.date}
                type="button"
                onClick={() => setSelectedDate(s.date)}
                className="flex w-full flex-col gap-2 rounded-xl border border-border bg-card p-4 text-left shadow-sm transition-colors hover:bg-surface active:bg-surface"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display text-sm font-bold text-ink">{formatSessionDate(s.date)}</div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" /> {s.memberCount} anggota
                      </span>
                      <span>· {s.transactionCount} setoran</span>
                    </div>
                  </div>
                  {s.checked ? (
                    s.changedAfterCheck ? (
                      <Badge variant="danger">Berubah setelah dicek</Badge>
                    ) : (
                      <Badge variant="default">Sudah dicek</Badge>
                    )
                  ) : (
                    <Badge variant="gold">Belum dicek</Badge>
                  )}
                </div>
                <div className="flex items-center justify-between border-t border-border pt-2 text-xs">
                  <span className="font-semibold text-ink-2">
                    {formatKg(s.totalWeightKg)} kg{s.totalPcs > 0 ? ` + ${s.totalPcs} pcs` : ''}
                    {s.submittedCount > 0 ? <span className="ml-1.5 text-gold-deep">({s.submittedCount} menunggu)</span> : null}
                  </span>
                  <span className="font-display font-bold text-primary">Rp {formatRupiah(s.totalValue)}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
