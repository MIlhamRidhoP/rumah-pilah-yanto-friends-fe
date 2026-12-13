'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MONTH_NAMES, periodBounds } from '@/lib/catalog-period';
import { formatDate, formatDateTime, formatRupiah } from '@/lib/format';

export interface TimelinePoint {
  date: string;
  price: number;
}

/** Multiple edits on the same calendar day would collapse onto nearly the same x position (an
 * almost-vertical segment), so only the last price recorded on each day is kept for the chart. */
function dedupeByDay(points: TimelinePoint[]): TimelinePoint[] {
  const byDay = new Map<string, TimelinePoint>();
  for (const p of points) {
    const day = new Date(p.date).toDateString();
    byDay.set(day, p);
  }
  return Array.from(byDay.values());
}

/**
 * Narrows the timeline to a chosen month/year. A price set before the period is "carried in" as a
 * point at the period's start, so the chart still shows what the price was during that period even
 * if it wasn't changed then. `rangeEnd` is "now" for the current period, or the period's end otherwise.
 */
function filterByPeriod(all: TimelinePoint[], year: string, month: string): { points: TimelinePoint[]; rangeEnd: number } | null {
  if (year === 'all') return { points: all, rangeEnd: Date.now() };

  const { start: periodStart, end: periodEnd } = periodBounds(Number(year), month);

  const sorted = [...all].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const before = sorted.filter((p) => new Date(p.date).getTime() < periodStart);
  const within = sorted.filter((p) => {
    const t = new Date(p.date).getTime();
    return t >= periodStart && t < periodEnd;
  });

  const points: TimelinePoint[] = [];
  if (before.length > 0) points.push({ date: new Date(periodStart).toISOString(), price: before[before.length - 1].price });
  points.push(...within);
  if (points.length === 0) return null;

  const now = Date.now();
  const rangeEnd = now < periodEnd ? now : periodEnd - 1;
  return { points, rangeEnd };
}

function PriceStepChart({ points, rangeEnd }: { points: TimelinePoint[]; rangeEnd: number }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setWidth(el.clientWidth || 320);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const height = 190;
  const padLeft = 52;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const times = points.map((p) => new Date(p.date).getTime());
  const start = times[0];
  const end = Math.max(rangeEnd, times[times.length - 1]);
  const span = end - start || 1;
  const endIsNow = Math.abs(rangeEnd - Date.now()) < 1000;

  const prices = points.map((p) => p.price);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const pad = (hi - lo) * 0.2 || hi * 0.1 || 1;
  const yMin = Math.max(0, lo - pad);
  const yMax = hi + pad;

  const x = (t: number) => padLeft + ((t - start) / span) * chartW;
  const y = (v: number) => padTop + chartH - ((v - yMin) / (yMax - yMin)) * chartH;

  let line = `M${x(times[0]).toFixed(1)},${y(prices[0]).toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    line += ` L${x(times[i]).toFixed(1)},${y(prices[i]).toFixed(1)}`;
  }
  line += ` L${x(end).toFixed(1)},${y(prices[prices.length - 1]).toFixed(1)}`;

  const gridSteps = [0, 0.5, 1];
  const last = points[points.length - 1];

  return (
    <div ref={containerRef} className="w-full">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Grafik riwayat harga">
        <g stroke="#E8EFE9" strokeWidth={1} strokeDasharray="3 4">
          {gridSteps.map((f) => (
            <line key={f} x1={padLeft} y1={padTop + chartH * f} x2={width - padRight} y2={padTop + chartH * f} />
          ))}
        </g>
        <g fontFamily="var(--font-inter)" fontSize={10} fill="#97A39C" textAnchor="end">
          {gridSteps.map((f) => (
            <text key={f} x={padLeft - 8} y={padTop + chartH * f + 3}>
              {formatRupiah(Math.round(yMax - (yMax - yMin) * f))}
            </text>
          ))}
        </g>
        <g fontFamily="var(--font-inter)" fontSize={10} fill="#6B7B72" fontWeight={500}>
          <text x={padLeft} y={height - 8} textAnchor="start">
            {formatDate(points[0].date)}
          </text>
          {points.length > 1 || endIsNow ? (
            <text x={width - padRight} y={height - 8} textAnchor="end">
              {endIsNow ? 'Sekarang' : formatDate(new Date(end))}
            </text>
          ) : null}
        </g>
        <path d={line} stroke="#157F52" strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <g fill="#157F52" stroke="#fff" strokeWidth={2}>
          {points.map((p, i) => (
            <circle key={`${p.date}-${i}`} cx={x(times[i])} cy={y(p.price)} r={i === points.length - 1 ? 5 : 4}>
              <title>{`${formatDate(p.date)} · Rp ${formatRupiah(p.price)}`}</title>
            </circle>
          ))}
        </g>
        <text
          x={Math.min(width - padRight, x(times[times.length - 1]) + 4)}
          y={y(last.price) - 10}
          textAnchor="end"
          fontFamily="var(--font-plus-jakarta)"
          fontSize={11}
          fontWeight={800}
          fill="#0F1F14"
        >
          Rp {formatRupiah(last.price)}
        </text>
      </svg>
    </div>
  );
}

/** Price-over-time chart plus a newest-first change list for one catalog item. */
export function PriceHistoryPanel({ itemId, uom }: { itemId: string; uom?: string }) {
  const api = useApi();
  const { data, isLoading } = useQuery({
    queryKey: ['waste-catalog-timeline', itemId],
    queryFn: () => api<{ items: TimelinePoint[] }>(`/waste-catalog/${itemId}/price-timeline`)
  });

  const [year, setYear] = useState('all');
  const [month, setMonth] = useState('all');

  const allPoints = useMemo(() => data?.items ?? [], [data]);
  const yearOptions = useMemo(() => {
    const years = new Set(allPoints.map((p) => new Date(p.date).getFullYear()));
    years.add(new Date().getFullYear());
    return Array.from(years).sort((a, b) => b - a);
  }, [allPoints]);

  if (isLoading) return <div className="h-[190px] animate-pulse rounded-lg bg-surface" />;
  if (allPoints.length === 0) return <p className="text-sm text-muted">Belum ada harga yang tercatat untuk item ini.</p>;

  const filtered = filterByPeriod(allPoints, year, month);
  // UY04: grafik tetap satu titik per hari (agar tidak bertumpuk), tetapi DAFTAR menampilkan setiap perubahan dengan jam, supaya harga
  // yang sempat berlaku beberapa jam (dan dipakai setoran) tidak hilang dari riwayat.
  const changes = filtered ? filtered.points : [];
  const points = dedupeByDay(changes);
  const unit = uom ? `/${uom.toLowerCase()}` : '';

  const periodFilter = (
    <div className="flex items-center gap-2">
      <Select
        value={year}
        onValueChange={(v) => {
          setYear(v);
          if (v === 'all') setMonth('all');
        }}
      >
        <SelectTrigger className="h-9 flex-1 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Semua Tahun</SelectItem>
          {yearOptions.map((y) => (
            <SelectItem key={y} value={String(y)}>
              {y}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={month} onValueChange={setMonth} disabled={year === 'all'}>
        <SelectTrigger className="h-9 flex-1 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Semua Bulan</SelectItem>
          {MONTH_NAMES.map((name, i) => (
            <SelectItem key={name} value={String(i)}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  if (changes.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        {periodFilter}
        <p className="text-sm text-muted">Tidak ada harga yang tercatat untuk periode ini.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {periodFilter}
      <PriceStepChart points={points} rangeEnd={filtered!.rangeEnd} />
      {changes.length === 1 ? <p className="text-xs text-muted">Harga belum pernah diubah sejak ditetapkan.</p> : null}
      <ul className="flex max-h-48 flex-col gap-2 overflow-y-auto text-sm">
        {[...changes].reverse().map((p, i) => {
          const prev = changes[changes.length - 2 - i];
          const diff = prev ? p.price - prev.price : 0;
          return (
            <li key={`${p.date}-${i}`} className="flex items-center justify-between border-b border-border pb-2 last:border-0">
              <span className="text-muted">Sejak {formatDateTime(p.date)}</span>
              <span className="flex items-center gap-2">
                {diff !== 0 ? (
                  <span className={diff > 0 ? 'text-xs font-semibold text-primary' : 'text-xs font-semibold text-red-600'}>
                    {diff > 0 ? '+' : '−'}
                    {formatRupiah(Math.abs(diff))}
                  </span>
                ) : null}
                <span className="font-semibold text-ink">
                  Rp {formatRupiah(p.price)}
                  {unit}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
