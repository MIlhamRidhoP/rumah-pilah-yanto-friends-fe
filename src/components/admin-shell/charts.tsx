'use client';

import * as React from 'react';
import { motion, useMotionValue, useTransform, animate } from 'framer-motion';
import { cn } from '@/lib/utils';
import { formatNumber } from '@/lib/format';
import { AnimatedNumber } from './motion';

export function Sparkline({ data, color }: { data: number[]; color: string }) {
  if (data.length < 2) return null;
  const width = 200;
  const height = 32;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const step = width / (data.length - 1);
  const points = data.map((v, i) => [i * step, height - 2 - ((v - min) / range) * (height - 6)] as const);
  const line = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${line} L${width},${height} L0,${height} Z`;

  return (
    <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <motion.path d={area} fill={color} initial={{ opacity: 0 }} animate={{ opacity: 0.15 }} transition={{ duration: 0.4, delay: 0.5 }} />
      <motion.path
        d={line}
        stroke={color}
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      />
    </svg>
  );
}

interface TrendPoint {
  label: string;
  masuk: number;
  // Not rendered yet — "diolah" is planned for a later version.
  diolah?: number;
}

export function TrendChart({ data }: { data: TrendPoint[] }) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(700);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setWidth(el.clientWidth || 700);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const height = 240;
  const padLeft = 40;
  const padBottom = 30;
  const padTop = 20;
  const chartHeight = height - padBottom - padTop;
  const chartWidth = width - padLeft - 20;

  const maxVal = Math.max(1, ...data.map((d) => d.masuk));
  const niceMax = Math.max(5, Math.ceil(maxVal / 5) * 5);
  const stepX = data.length > 1 ? chartWidth / (data.length - 1) : 0;

  const x = (i: number) => padLeft + i * stepX;
  const y = (v: number) => padTop + chartHeight - (v / niceMax) * chartHeight;

  const masukPath = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(d.masuk).toFixed(1)}`).join(' ');
  const areaPath = `${masukPath} L${x(data.length - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`;

  const gridSteps = [0, 0.25, 0.5, 0.75, 1];
  const last = data[data.length - 1];

  return (
    <div ref={containerRef} className="w-full">
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <g stroke="#E8EFE9" strokeWidth={1} strokeDasharray="3 4">
        {gridSteps.map((f) => (
          <line key={f} x1={padLeft} y1={padTop + chartHeight * f} x2={width - 20} y2={padTop + chartHeight * f} />
        ))}
      </g>
      <g fontFamily="var(--font-inter)" fontSize={10} fill="#97A39C" textAnchor="end">
        {gridSteps.map((f) => (
          <text key={f} x={padLeft - 8} y={padTop + chartHeight * f + 3}>
            {/* C16: label sumbu dengan pemisah ribuan id-ID. */}
            {formatNumber(Math.round(niceMax * (1 - f)))}
          </text>
        ))}
      </g>
      <g fontFamily="var(--font-inter)" fontSize={11} fill="#6B7B72" fontWeight={500} textAnchor="middle">
        {data.map((d, i) => (
          <text key={d.label} x={x(i)} y={height - 8}>
            {d.label}
          </text>
        ))}
      </g>

      <motion.path d={areaPath} fill="#E3F0EA" initial={{ opacity: 0 }} animate={{ opacity: 0.5 }} transition={{ duration: 0.4, delay: 0.7 }} />
      <motion.path
        d={masukPath}
        stroke="#157F52"
        strokeWidth={2.5}
        fill="none"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
      />

      <g fill="#157F52">
        {data.map((d, i) => (
          <motion.circle
            key={d.label}
            cx={x(i)}
            cy={y(d.masuk)}
            r={i === data.length - 1 ? 5 : 4}
            stroke={i === data.length - 1 ? '#fff' : undefined}
            strokeWidth={2}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.3, delay: 0.9 + i * 0.05, ease: [0.34, 1.56, 0.64, 1] }}
          />
        ))}
      </g>

      {last ? (
        <motion.g initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 1.3 }}>
          <line
            x1={x(data.length - 1)}
            y1={padTop}
            x2={x(data.length - 1)}
            y2={padTop + chartHeight}
            stroke="#0F1F14"
            strokeWidth={1}
            strokeDasharray="3 3"
            opacity={0.2}
          />
          <g transform={`translate(${Math.min(width - 114, Math.max(padLeft, x(data.length - 1) - 74))}, 2)`}>
            <rect width={94} height={38} rx={8} fill="#0F1F14" />
            <text x={10} y={16} fontFamily="var(--font-inter)" fontSize={9} fill="rgba(255,255,255,0.6)" fontWeight={600}>
              {last.label.toUpperCase()}
            </text>
            <text x={10} y={30} fontFamily="var(--font-plus-jakarta)" fontSize={12} fill="#fff" fontWeight={800}>
              {Math.round(last.masuk * 10) / 10} kg
            </text>
          </g>
        </motion.g>
      ) : null}
    </svg>
    </div>
  );
}

interface DonutSegment {
  label: string;
  percentage: number;
  color: string;
  colorClass?: string;
  icon?: React.ComponentType<{ className?: string }>;
}

function DonutSegmentArc({
  cx,
  cy,
  r,
  strokeWidth,
  color,
  len,
  circumference,
  dashoffset,
  delay
}: {
  cx: number;
  cy: number;
  r: number;
  strokeWidth: number;
  color: string;
  len: number;
  circumference: number;
  dashoffset: number;
  delay: number;
}) {
  const lenMotion = useMotionValue(0);
  const dasharray = useTransform(lenMotion, (l) => `${l} ${circumference - l}`);

  React.useEffect(() => {
    const controls = animate(lenMotion, len, { duration: 0.8, delay, ease: [0.16, 1, 0.3, 1] });
    return controls.stop;
  }, [len, delay, lenMotion]);

  return (
    <motion.circle
      cx={cx}
      cy={cy}
      r={r}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      style={{ strokeDasharray: dasharray, strokeDashoffset: dashoffset }}
    />
  );
}

export function Donut({
  segments,
  centerValue,
  centerFormat = (n: number) => Math.round(n).toString(),
  centerLabel
}: {
  segments: DonutSegment[];
  centerValue: number;
  centerFormat?: (value: number) => string;
  centerLabel: string;
}) {
  const r = 38;
  const cx = 50;
  const cy = 50;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * r;
  let cursor = 0;

  return (
    <div className="flex items-center gap-6">
      <div className="relative h-[120px] w-[120px] shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="#F0F4EE" strokeWidth={strokeWidth} />
          {segments.map((s, i) => {
            const len = (s.percentage / 100) * circumference;
            const dashoffset = -cursor;
            cursor += len;
            return (
              <DonutSegmentArc
                key={s.label}
                cx={cx}
                cy={cy}
                r={r}
                strokeWidth={strokeWidth}
                color={s.color}
                len={len}
                circumference={circumference}
                dashoffset={dashoffset}
                delay={i * 0.1}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="font-display text-lg font-extrabold text-ink">
            <AnimatedNumber value={centerValue} format={centerFormat} />
          </div>
          <div className="text-[10px] font-semibold text-muted">{centerLabel}</div>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2">
        {segments.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 font-medium text-ink-2">
                {Icon ? (
                  <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-md', s.colorClass)}>
                    <Icon className="h-3 w-3" />
                  </span>
                ) : (
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} />
                )}
                {s.label}
              </span>
              <span className="shrink-0 font-bold text-ink">{s.percentage}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AnimatedBar({
  percent,
  colorClassName = 'bg-primary',
  delay = 0
}: {
  percent: number;
  colorClassName?: string;
  delay?: number;
}) {
  return (
    <div className="h-1.5 rounded-full bg-surface">
      <motion.div
        className={cn('h-1.5 rounded-full', colorClassName)}
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
        transition={{ duration: 0.7, delay, ease: [0.16, 1, 0.3, 1] }}
      />
    </div>
  );
}
