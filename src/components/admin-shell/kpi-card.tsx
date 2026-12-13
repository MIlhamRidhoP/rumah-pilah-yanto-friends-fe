'use client';

import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Sparkline } from './charts';

function DeltaPill({ value }: { value: number }) {
  const up = value >= 0;
  return (
    <div className={cn('flex items-center gap-0.5 text-[11px] font-bold', up ? 'text-organic' : 'text-danger')}>
      {up ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
      {/* C16: persen dengan pemisah id-ID; lonjakan di atas 999% ditampilkan ">999%" (biasanya data tidak wajar atau bulan lalu nyaris nol). */}
      {Math.abs(value) > 999 ? '>999' : new Intl.NumberFormat('id-ID').format(Math.abs(value))}%
    </div>
  );
}

export function KpiCard({
  label,
  value,
  sub,
  colorClass = 'bg-primary-50 text-primary',
  sparkColor = '#157F52',
  icon: Icon,
  deltaPercent,
  trend
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  colorClass?: string;
  sparkColor?: string;
  icon: typeof import('lucide-react').Recycle;
  deltaPercent?: number;
  trend?: number[];
}) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-2 p-4">
        <motion.div
          className={cn('flex h-9 w-9 items-center justify-center rounded-lg', colorClass)}
          whileHover={{ scale: 1.12, rotate: -4 }}
          transition={{ type: 'spring', stiffness: 400, damping: 15 }}
        >
          <Icon className="h-4 w-4" />
        </motion.div>
        <div>
          <div className="text-xs font-semibold text-muted">{label}</div>
          <div className="font-display text-2xl font-extrabold text-ink">{value}</div>
          {sub ? <div className="text-[11px] text-muted">{sub}</div> : null}
        </div>
        {deltaPercent !== undefined ? (
          <div className="flex items-center gap-1.5">
            <DeltaPill value={deltaPercent} />
            <span className="text-[10px] text-muted">vs bulan lalu</span>
          </div>
        ) : null}
        {trend && trend.length > 1 ? <Sparkline data={trend} color={sparkColor} /> : null}
      </CardContent>
    </Card>
  );
}
