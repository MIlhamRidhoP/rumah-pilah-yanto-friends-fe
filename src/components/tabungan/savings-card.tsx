'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { BookOpen, Coins, ShieldCheck, Star, TrendingUp } from 'lucide-react';
import { formatNumber, formatRupiah } from '@/lib/format';
import type { RewardDisplay } from '@green-community/types';

interface SavingsCardProps {
  /** Mode imbalan komunitas (Keputusan No. 9): menentukan apakah poin, tabungan rupiah, atau keduanya tampil. */
  rewardDisplay?: RewardDisplay;
  /** Keputusan tim No. 4: apakah sakelar Tabungan Rupiah (SAVINGS_LEDGER_WRITE) aktif di server. */
  savingsEnabled?: boolean;
  /** Saldo tabungan rupiah (ledger); undefined selama memuat atau gagal. */
  rupiah: number | undefined;
  /** Saldo poin; undefined selama memuat atau gagal. */
  points: number | undefined;
  /** Jumlah setoran terverifikasi dan syarat N komunitas; undefined selama memuat atau gagal. */
  depositCount: number | undefined;
  minDeposits: number | undefined;
  /** Kontribusi bulan ini (kg); undefined selama memuat atau gagal. */
  contributionKg: number | undefined;
  /** Salah satu sumber angka gagal dimuat: tampilkan "–" dan tombol Coba Lagi, bukan angka nol. */
  failed: boolean;
  onRetry: () => void;
  /** Badge level (Medal + nama + level) di sudut kanan. */
  levelBadge: ReactNode;
  /** Berat setoran terverifikasi 7 hari terakhir (terlama dulu, hari ini terakhir). */
  weekKg: number[];
  /** Poin yang diperoleh per hari (searah weekKg), untuk tooltip puncak. */
  weekPoints: number[];
  /** Singkatan hari untuk tiap titik di weekKg (Min, Sen, ...). */
  dayLabels: string[];
}

const FULL_DAY: Record<string, string> = {
  Min: 'Minggu',
  Sen: 'Senin',
  Sel: 'Selasa',
  Rab: 'Rabu',
  Kam: 'Kamis',
  Jum: 'Jumat',
  Sab: 'Sabtu'
};

const W = 300;
const H = 64;

/** Kurva mulus (Catmull-Rom ke Bezier) melalui titik-titik; x di tengah tiap kolom hari. */
function buildCurve(values: number[]): { line: string; area: string; pts: { x: number; y: number }[] } {
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => ({ x: ((i + 0.5) / values.length) * W, y: H - 8 - (v / max) * (H - 22) }));
  let line = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = Math.min(H, p1.y + (p2.y - p0.y) / 6);
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = Math.min(H, p2.y - (p3.y - p1.y) / 6);
    line += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  return { line, area: `${line} L${last.x.toFixed(1)},${H} L${pts[0].x.toFixed(1)},${H} Z`, pts };
}

/** Kartu hero Home Anggota: poin sebagai angka utama, pil tabungan rupiah, badge level, tren setoran 7 hari, bar syarat setor. */
export function SavingsCard({
  rewardDisplay,
  savingsEnabled = true,
  rupiah,
  points,
  depositCount,
  minDeposits,
  contributionKg,
  failed,
  onRetry,
  levelBadge,
  weekKg,
  weekPoints,
  dayLabels
}: SavingsCardProps) {
  const showPoints = rewardDisplay !== 'RUPIAH';
  const wantsRupiah = rewardDisplay !== 'POINTS';
  const showRupiah = wantsRupiah && savingsEnabled;
  const hasRule = showRupiah && minDeposits !== undefined && depositCount !== undefined;
  const progress = hasRule && minDeposits > 0 ? Math.min(100, (depositCount / minDeposits) * 100) : 100;

  const values = weekKg.length ? weekKg : [0];
  const maxKg = Math.max(...values);
  const peakIdx = !failed && maxKg > 0 ? values.indexOf(maxKg) : -1;
  const avgKg = values.reduce((s, v) => s + v, 0) / values.length;
  const curve = buildCurve(failed ? values.map(() => 0) : values);
  // Hari yang dipilih pengguna (ketuk atau arahkan). Tanpa pilihan tooltip TIDAK tampil; ketuk di luar grafik atau kursor keluar menutupnya.
  const [selIdx, setSelIdx] = useState<number | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const activeIdx = failed ? -1 : selIdx !== null && selIdx < values.length ? selIdx : -1;
  useEffect(() => {
    if (selIdx === null) return;
    const close = (e: PointerEvent) => {
      if (!chartRef.current?.contains(e.target as Node)) setSelIdx(null);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [selIdx]);
  const activePct = activeIdx >= 0 ? Math.min(86, Math.max(14, ((activeIdx + 0.5) / values.length) * 100)) : 0;

  return (
    <div className="relative mx-5 mt-4 overflow-hidden rounded-xl bg-brand-gradient p-6 text-white shadow-md">
      {/* Latar sama dengan kartu ringkasan Riwayat: bg-brand-gradient + dua lingkaran dekoratif. */}
      <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10 blur-2xl" />
      <div className="pointer-events-none absolute -left-8 bottom-0 h-24 w-24 rounded-full bg-white/5" />
      <div className="relative flex items-start gap-4">
        <div className="min-w-0 flex-1">
          {showPoints ? (
            <>
              <div className="mb-1.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-primary-50">
                <span className="flex h-5 w-6 items-center justify-center rounded-md bg-white/15">
                  <Coins className="h-3 w-3" />
                </span>
                Saldo Poin Anda
              </div>
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 font-display text-[38px] font-extrabold leading-none">
                {points === undefined ? (
                  '–'
                ) : (
                  <>
                    {formatRupiah(points)}
                    <small className="text-sm font-bold text-primary-50">POIN</small>
                  </>
                )}
              </div>
              {showRupiah ? (
                <div className="mt-2 inline-flex rounded-md border border-white/10 bg-black/25 px-2 py-1 text-xs font-semibold">
                  Tabungan Rp {rupiah === undefined ? '–' : formatRupiah(rupiah)}
                </div>
              ) : null}
            </>
          ) : (
            <>
              <div className="mb-1.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-primary-50">
                <span className="flex h-5 w-6 items-center justify-center rounded-md bg-white/15">
                  <BookOpen className="h-3 w-3" />
                </span>
                Saldo Tabungan Anda
              </div>
              {savingsEnabled ? (
                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 font-display text-[34px] font-extrabold leading-none">
                  {rupiah === undefined ? (
                    '–'
                  ) : (
                    <>
                      <small className="text-base font-bold text-primary-50">Rp</small>
                      {formatRupiah(rupiah)}
                    </>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-primary-50">
                  Tabungan rupiah belum diaktifkan di server. Nilai setoran tetap tercatat di Riwayat.
                </div>
              )}
            </>
          )}
          <div className="mt-1.5 text-xs text-primary-50">
            Kontribusi {contributionKg === undefined ? '–' : `${formatNumber(Number(contributionKg.toFixed(1)))} kg`} bulan ini
          </div>
        </div>
        {levelBadge}
      </div>

      {failed ? (
        <div className="relative mt-3 flex items-center justify-between gap-3 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold">
          <span>Data belum bisa dimuat.</span>
          <button type="button" onClick={onRetry} className="inline-flex min-h-11 items-center rounded-full bg-gold px-3.5 text-xs font-bold text-ink">
            Coba Lagi
          </button>
        </div>
      ) : hasRule ? (
        <div className="relative mt-4 rounded-lg border border-white/15 bg-white/10 p-3 backdrop-blur-sm">
          {minDeposits === 0 ? (
            <div className="flex items-center gap-2 text-[13px] font-semibold">
              <ShieldCheck className="h-4 w-4 shrink-0 text-gold" /> Bisa diambil tanpa syarat setor.
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2 text-[13px] font-semibold leading-snug">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  <span>Syarat Tarik Saldo (Min. {minDeposits}× Setor)</span>
                </div>
                <span className="shrink-0 rounded-lg border border-gold/40 bg-gold/15 px-2.5 py-1 text-center text-[11px] font-bold leading-tight text-gold">
                  {Math.min(depositCount, minDeposits)}/{minDeposits}
                  <br />
                  Setor
                </span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-gold" style={{ width: `${progress}%` }} />
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-medium">
                <span className="text-primary-50">Progres {Math.round(progress)}% tercapai</span>
                <span className="font-bold text-gold">
                  {depositCount >= minDeposits ? 'Syarat terpenuhi' : `Tersisa ${minDeposits - depositCount} setoran lagi`}
                </span>
              </div>
            </>
          )}
          {/* UA04: Anggota tidak punya tombol tarik; sebutkan langkah berikutnya. */}
          <p className="mt-2 text-[11px] leading-snug text-primary-50">
            {minDeposits === 0 || depositCount >= minDeposits
              ? 'Ajukan penarikan ke Pengurus atau Petugas di posko komunitas.'
              : 'Setelah syarat terpenuhi, ajukan penarikan ke Pengurus atau Petugas di posko komunitas.'}
          </p>
        </div>
      ) : null}

      <div className="relative mt-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[13px] font-bold">
          <TrendingUp className="h-3.5 w-3.5 text-primary-50" /> Tren Setoran Mingguan
        </div>
        {peakIdx >= 0 ? (
          <span className="rounded-full border border-gold/40 bg-gold/15 px-2.5 py-0.5 text-[11px] font-bold text-gold">
            Puncak: {FULL_DAY[dayLabels[peakIdx]] ?? dayLabels[peakIdx]}
          </span>
        ) : null}
      </div>
      <div className="relative mt-0.5 text-[11px] text-primary-50">
        Aktivitas setoran 7 hari terakhir &middot; Rata-rata {failed ? '–' : formatNumber(Number(avgKg.toFixed(1)))} kg/hari
      </div>

      <div ref={chartRef} className="relative mt-3" onMouseLeave={() => setSelIdx(null)}>
        {activeIdx >= 0 ? (
          <span
            role="status"
            className="absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-lg bg-gold px-2.5 py-1 text-[11px] font-bold text-ink"
            style={{ left: `${activePct}%` }}
          >
            {dayLabels[activeIdx]}: {formatNumber(Number(values[activeIdx].toFixed(1)))} kg
            {weekPoints[activeIdx] > 0 ? <span className="font-medium"> (+{formatNumber(weekPoints[activeIdx])} poin)</span> : null}
            <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-gold" />
          </span>
        ) : null}
        {/* pt-6 (padding, bukan margin): margin atas akan runtuh ke pembungkus sehingga tooltip menimpa titik puncak. */}
        <div className="relative pt-6">
          <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" aria-hidden="true">
            <defs>
              <linearGradient id="homeSparkFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#F1A73A" stopOpacity="0.3" />
                <stop offset="1" stopColor="#F1A73A" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[H * 0.25, H * 0.6].map((y) => (
              <line key={y} x1="0" x2={W} y1={y} y2={y} stroke="#FFFFFF" strokeOpacity="0.2" strokeDasharray="3 4" />
            ))}
            {activeIdx >= 0 ? (
              <line
                x1={curve.pts[activeIdx].x}
                x2={curve.pts[activeIdx].x}
                y1={curve.pts[activeIdx].y}
                y2={H}
                stroke="#F1A73A"
                strokeOpacity="0.7"
                strokeDasharray="2 3"
              />
            ) : null}
            <path d={curve.area} fill="url(#homeSparkFill)" />
            <path d={curve.line} fill="none" stroke="#F1A73A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            {curve.pts.map((p, i) => (
              <circle
                key={i}
                cx={p.x}
                cy={p.y}
                r={i === activeIdx ? 4.5 : 3}
                fill={i === activeIdx ? '#FFFFFF' : '#F1A73A'}
                stroke={i === activeIdx ? '#F1A73A' : 'none'}
                strokeWidth="2"
              />
            ))}
          </svg>
          {/* Area sentuh per hari: ketuk atau arahkan kursor memindahkan tooltip ke hari itu. */}
          {!failed ? (
            <div className="absolute inset-0 grid grid-cols-7">
              {dayLabels.map((d, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`${FULL_DAY[d] ?? d}: ${formatNumber(Number(values[i].toFixed(1)))} kg`}
                  onClick={() => setSelIdx(i)}
                  onMouseEnter={() => setSelIdx(i)}
                  onFocus={() => setSelIdx(i)}
                />
              ))}
            </div>
          ) : null}
        </div>
        <div className="grid grid-cols-7 text-center text-[11px] font-semibold">
          {dayLabels.map((d, i) => (
            <button
              key={i}
              type="button"
              disabled={failed}
              onClick={() => setSelIdx(i)}
              className={
                i === activeIdx
                  ? 'mx-auto inline-flex min-h-11 w-full items-center justify-center rounded-full border border-gold/60 bg-gold/20 px-1 font-bold text-gold'
                  : 'mx-auto inline-flex min-h-11 w-full items-center justify-center border border-transparent px-1 text-primary-50'
              }
            >
              {d}
            </button>
          ))}
        </div>
      </div>


      <div className={`relative mt-4 grid gap-2 ${showRupiah && showPoints ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {showRupiah ? (
          <Link
            href="/app/tabungan"
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 py-3 text-sm font-bold text-white"
          >
            <BookOpen className="h-3.5 w-3.5" /> Buku Tabungan
          </Link>
        ) : null}
        {showPoints ? (
          <Link href="/app/tabungan?tab=poin" className="flex items-center justify-center gap-1.5 rounded-xl bg-gold py-3 text-sm font-bold text-ink">
            <Star className="h-3.5 w-3.5 fill-ink" /> Tukar Poin
          </Link>
        ) : null}
      </div>
    </div>
  );
}
