'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { CloudOff, Star } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { formatDate, formatDateTime, formatRupiah, formatKg, formatQty } from '@/lib/format';
import { formatWeighingsBreakdown, lineWeighingsOf } from '@/lib/weighings';
import {
  REWARD_DISPLAY_LABEL,
  TRANSACTION_STATUS_LABEL,
  TRANSACTION_STATUS_VARIANT as STATUS_VARIANT,
  wasteTypeLabel as typeLabel
} from '@/lib/labels';
import { rupiahStatusLabel, showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import { usePointRules } from '@/hooks/use-point-rules';
import { depositPointsEstimate } from '@/lib/points';
import { recorderLabel } from '@/components/payout/self-recorded-notice';
import type { WasteTransactionLogEntry, WasteTransactionSummary } from '@green-community/types';
import { DetailSetoranAnggota1 } from '@/components/anggota-1/riwayat';
import { DetailSetoranStaf1 } from '@/components/staf-1/riwayat';
import { useActiveMembership } from '@/hooks/use-active-membership';

interface DetailLine {
  id: string;
  catalogItemId?: string | null;
  material: string;
  qty: number | string;
  uom: string;
  unitPrice: number | string;
  subtotal: number | string;
  catalogItem?: { sku?: string | null } | null;
}

interface WasteTransactionDetail extends WasteTransactionSummary {
  notes: string | null;
  lines: DetailLine[];
}

// Satu kalimat penjelasan per status, supaya anggota tidak menebak kenapa angkanya belum masuk.
function statusExplanation(tx: WasteTransactionSummary): string {
  if (tx.status === 'SUBMITTED') return 'Menunggu verifikasi pencatat komunitas. Poin dan nilainya baru masuk setelah diverifikasi.';
  if (tx.status === 'VERIFIED') return 'Sudah diverifikasi. Poin dan nilainya sudah dihitung.';
  if (tx.status === 'REJECTED') return 'Setoran ini tidak diterima.';
  return '';
}

// Bedakan penyebab gagal memuat: jaringan (fetch gagal = TypeError), tidak ada akses (403), tidak ditemukan (404), atau galat lain.
function describeLoadError(error: unknown): { title: string; body: string; canRetry: boolean } {
  if (error instanceof ApiError) {
    if (error.status === 403) {
      return { title: 'Kamu tidak punya akses ke setoran ini', body: 'Setoran ini tidak tercatat atas keanggotaanmu.', canRetry: false };
    }
    if (error.status === 404) {
      return { title: 'Setoran tidak ditemukan', body: 'Setoran ini mungkin sudah dihapus.', canRetry: false };
    }
    return { title: 'Terjadi kesalahan di server', body: 'Coba lagi sebentar lagi.', canRetry: true };
  }
  if (error instanceof TypeError) {
    return { title: 'Tidak bisa terhubung ke server', body: 'Periksa koneksi internet, lalu coba lagi.', canRetry: true };
  }
  return { title: 'Terjadi kesalahan', body: 'Coba lagi sebentar lagi.', canRetry: true };
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function DetailSetoranLama() {
  const api = useApi();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params?.id;
  // Tunggu sesi siap: dibuka langsung lewat alamat, permintaan tanpa token dijawab 401 dan useApi mengeluarkan pengguna ke /login.
  const { data: session, status: sessionStatus } = useSession();

  const detailQuery = useQuery({
    queryKey: ['waste-transaction-detail', id],
    queryFn: () => api<WasteTransactionDetail>(`/waste-transactions/${id}`),
    enabled: !!id && !!session,
    retry: false
  });

  // Log dipakai untuk nama pemverifikasi dan catatan koreksi. Bila gagal dimuat, halaman tetap tampil dan bagian yang bergantung
  // pada log menyatakan "gagal dimuat" (bukan "tidak tercatat").
  const logsQuery = useQuery({
    queryKey: ['waste-transaction-logs', id],
    queryFn: () => api<WasteTransactionLogEntry[]>(`/waste-transactions/${id}/logs`),
    enabled: !!id && !!detailQuery.data,
    retry: false
  });

  const backToRiwayat = () => router.push('/app/riwayat');
  const tx = detailQuery.data;
  const logs = logsQuery.data ?? [];
  const { pointsPerKg, keaktifanPoints } = usePointRules();
  // UK02: rupiah katalog hanya tampil bila komunitas menampilkan rupiah; uang yang benar-benar dibayar selalu ditampilkan.
  const rupiahShown = showsRupiah(tx?.rewardDisplay);
  // UK13: setoran menunggu belum punya pointsAwarded; estimasi dengan rumus yang sama dengan pratinjau Catat Setoran.
  const shownPoints = tx
    ? tx.status === 'SUBMITTED' && !tx.pointsAwarded && tx.anggotaName
      ? depositPointsEstimate(Number(tx.totalWeightKg), pointsPerKg, keaktifanPoints)
      : tx.pointsAwarded
    : 0;

  const verifier = logs.find((log) => log.action === 'WASTE_TRANSACTION_STATUS_CHANGED' && (log.diff as { to?: string } | null)?.to === 'VERIFIED');
  const corrections = logs.filter((log) => log.action === 'WASTE_TRANSACTION_CORRECTED');
  const rejection = tx?.metadata?.rejection as { reason?: string } | undefined;
  const loadError = detailQuery.isError && !tx ? describeLoadError(detailQuery.error) : null;

  return (
    <div>
      <AppBar title="Detail Setoran" onBack={backToRiwayat} />

      <div className="flex flex-col gap-3 p-4">
        {detailQuery.isLoading || sessionStatus === 'loading' ? (
          <div className="flex flex-col gap-3" aria-busy="true" aria-label="Memuat detail setoran">
            <div className="h-28 animate-pulse rounded-xl border border-border bg-surface" />
            <div className="h-40 animate-pulse rounded-xl border border-border bg-surface" />
          </div>
        ) : null}

        {loadError ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card px-4 py-10 text-center">
            <CloudOff className="h-8 w-8 text-muted" />
            <p className="text-sm font-semibold text-ink">{loadError.title}</p>
            <p className="max-w-xs text-xs text-muted">{loadError.body}</p>
            <div className="mt-1 flex gap-2">
              {loadError.canRetry ? (
                <Button size="sm" variant="outline" onClick={() => detailQuery.refetch()}>
                  Coba Lagi
                </Button>
              ) : null}
              <Button size="sm" onClick={backToRiwayat}>
                Kembali ke Riwayat
              </Button>
            </div>
          </div>
        ) : null}

        {tx ? (
          <>
            <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display text-base font-bold text-ink">{typeLabel(tx)}</div>
                  <div className="mt-0.5 text-xs text-muted">Ditimbang {formatDate(tx.weighedAt ?? tx.createdAt)}</div>
                </div>
                <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                  <Badge variant={STATUS_VARIANT[tx.status] ?? 'muted'} className="py-0">
                    {TRANSACTION_STATUS_LABEL[tx.status] ?? tx.status}
                  </Badge>
                  {tx.isCorrected ? (
                    <Badge variant="muted" className="py-0">
                      Dikoreksi
                    </Badge>
                  ) : null}
                </div>
              </div>
              <p className="mt-3 text-xs text-ink-2">{statusExplanation(tx)}</p>
              {tx.status === 'REJECTED' && rejection?.reason ? (
                <div className="mt-2 rounded-sm border border-danger/30 bg-danger-soft p-2.5 text-xs text-danger">
                  <span className="font-semibold">Alasan:</span> {rejection.reason}
                </div>
              ) : null}
            </div>

            <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex flex-col gap-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted">Berat total</span>
                  <span className="font-semibold text-ink">{formatKg(tx.totalWeightKg)} kg</span>
                </div>
                {/* Setoran yang ditolak tidak bernilai: jangan tampilkan nilai, estimasi, maupun poin. */}
                {tx.status !== 'REJECTED' && rupiahShown ? (
                  <div className="flex justify-between">
                    {/* UK12 + No. 101: nilai katalog; bila belum punya harga, tampilkan "Belum bisa dinilai". */}
                    <span className="text-muted">{tx.status === 'VERIFIED' ? 'Nilai harga katalog' : 'Estimasi harga katalog'}</span>
                    <span className="font-semibold text-ink">
                      {tx.hasUnpricedLines && Number(tx.totalValue) === 0
                        ? 'Belum bisa dinilai'
                        : `Rp ${formatRupiah(Number(tx.totalValue))}`}
                    </span>
                  </div>
                ) : null}
                {tx.status !== 'REJECTED' && showsPoints(tx.rewardDisplay) && shownPoints ? (
                  <div className="flex justify-between">
                    <span className="text-muted">{tx.status === 'VERIFIED' ? 'Poin diterima' : 'Estimasi poin (belum dicairkan)'}</span>
                    <span className={tx.status === 'VERIFIED' ? 'font-semibold text-primary' : 'font-semibold text-muted'}>
                      {tx.status === 'VERIFIED' ? '+' : '±'}
                      {formatRupiah(shownPoints)} poin
                    </span>
                  </div>
                ) : null}
                {tx.status !== 'REJECTED' && rupiahStatusLabel(tx) ? (
                  <div className="flex justify-between">
                    <span className="text-muted">{tx.cashPaidAmount !== null ? 'Nilai akhir (bank sampah)' : 'Nilai rupiah anggota'}</span>
                    <span className="font-semibold text-ink">{rupiahStatusLabel(tx)}</span>
                  </div>
                ) : tx.cashPaidAt && tx.cashPaidAmount !== null ? (
                  <div className="flex justify-between">
                    <span className="text-muted">Uang dibayarkan</span>
                    <span className="font-semibold text-ink">Rp {formatRupiah(Number(tx.cashPaidAmount))}</span>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Rincian per kode</div>
              <div className="flex flex-col divide-y divide-border">
                {tx.lines.map((line, idx) => {
                  const weighings = lineWeighingsOf(tx.metadata, line, idx);
                  return (
                    <div key={line.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold text-ink">
                          {line.catalogItem?.sku ? <span className="mr-1.5 text-xs font-bold text-primary">{line.catalogItem.sku}</span> : null}
                          {line.material}
                        </div>
                        <div className="text-xs text-muted">
                          {formatQty(line.qty, line.uom)} {line.uom}
                          {tx.status !== 'REJECTED' && rupiahShown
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
                      {tx.status !== 'REJECTED' && rupiahShown ? (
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
                {tx.lines.length === 0 ? <p className="py-3 text-center text-xs text-muted">Tidak ada rincian item.</p> : null}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex flex-col gap-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted">Disetor di</span>
                  <span className="font-semibold text-ink">{tx.komunitasName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Mode imbalan</span>
                  <span className="font-semibold text-ink">
                    {REWARD_DISPLAY_LABEL[tx.depositRewardDisplay ?? tx.rewardDisplay] ?? (tx.depositRewardDisplay ?? tx.rewardDisplay)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Dicatat oleh</span>
                  <span className="font-semibold text-ink">{tx.selfReported ? 'Lapor mandiri' : (recorderLabel(tx) ?? 'Tidak tercatat')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Diverifikasi oleh</span>
                  {tx.verifiedByName ? (
                    <span className="font-semibold text-ink">{tx.verifiedByName}</span>
                  ) : logsQuery.isError ? (
                    // Log gagal dimuat: jangan menyimpulkan "tidak tercatat". Sampaikan bahwa datanya belum bisa dibaca.
                    <span className="flex items-center gap-1.5 font-semibold text-muted">
                      Gagal dimuat
                      <button type="button" onClick={() => logsQuery.refetch()} className="text-xs font-semibold text-primary underline">
                        Coba Lagi
                      </button>
                    </span>
                  ) : logsQuery.isLoading ? (
                    <span className="font-semibold text-muted">Memuat…</span>
                  ) : (
                    <span className="font-semibold text-ink">
                      {verifier?.actorName ?? (tx.status === 'VERIFIED' ? 'Tidak tercatat' : tx.status === 'SUBMITTED' ? 'Belum diverifikasi' : '–')}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {tx.isCorrected ? (
              <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
                <div className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Catatan koreksi</div>
                <p className="text-xs text-ink-2">Pengurus atau Petugas memperbaiki setoran ini setelah dicatat. Angka yang tampil di atas adalah angka sesudah koreksi.</p>
                {logsQuery.isError ? (
                  <p className="mt-2 text-xs text-muted">
                    Rincian koreksi gagal dimuat.{' '}
                    <button type="button" onClick={() => logsQuery.refetch()} className="font-semibold text-primary underline">
                      Coba Lagi
                    </button>
                  </p>
                ) : null}
                {corrections.map((log) => {
                  const diff = log.diff as { before?: { totalWeightKg?: unknown }; after?: { totalWeightKg?: unknown } } | null;
                  const before = numberOrNull(diff?.before?.totalWeightKg);
                  const after = numberOrNull(diff?.after?.totalWeightKg);
                  return (
                    <div key={log.id} className="mt-2 rounded-sm bg-surface p-2.5 text-xs text-ink-2">
                      <div className="font-semibold">
                        {log.actorName ?? 'Pencatat komunitas'} · {formatDateTime(log.createdAt)}
                      </div>
                      {before !== null && after !== null ? (
                        <div className="mt-0.5">
                          Berat dari {formatKg(before)} kg menjadi {formatKg(after)} kg
                        </div>
                      ) : null}
                    </div>
                  );
                })}
                {tx.notes ? <div className="mt-2 rounded-sm bg-surface p-2.5 text-xs text-ink-2">{tx.notes}</div> : null}
              </div>
            ) : tx.notes ? (
              <div className="rounded-xl border border-border bg-card p-4 text-xs text-ink-2 shadow-sm">{tx.notes}</div>
            ) : null}

            {tx.status === 'VERIFIED' ? (
              <Button asChild variant="outline" className="w-full">
                <Link href="/app/rating">
                  <Star className="mr-2 h-4 w-4" /> Beri Rating Komunitas
                </Link>
              </Button>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

/** Peran aktif ANGGOTA memakai Detail Setoran Anggota 1.0; PETUGAS/PENGURUS memakai Detail setoran staf 1.0; lainnya layar lama. */
export default function DetailSetoranPage() {
  const { membership } = useActiveMembership();
  if (membership?.role === 'ANGGOTA') return <DetailSetoranAnggota1 />;
  if (membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') return <DetailSetoranStaf1 />;
  return <DetailSetoranLama />;
}
