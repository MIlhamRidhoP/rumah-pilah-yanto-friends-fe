import * as React from 'react';
import { cn } from '@/lib/utils';

export type VarianLencana = 'hutan' | 'daun' | 'sukses' | 'netral' | 'nonaktif' | 'peringatan' | 'bahaya';

const varian: Record<VarianLencana, string> = {
  hutan: 'bg-hutan-900 text-white',
  daun: 'bg-hutan-700 text-white',
  sukses: 'bg-daun-100 text-hutan-900',
  netral: 'bg-krem-50 text-hutan-900',
  nonaktif: 'bg-krem-200 text-tinta-700',
  peringatan: 'bg-kuning-100 text-kuning-900',
  bahaya: 'bg-bahaya-100 text-bahaya-600'
};

/** Lencana status/peran di tabel (node 248843, 248847, 248938, 248871, 248915): tinggi 24, radius 12, huruf 12/600. */
export function Lencana({ varian: v = 'sukses', className, ...props }: React.HTMLAttributes<HTMLSpanElement> & { varian?: VarianLencana }) {
  return (
    <span
      className={cn('inline-flex h-6 items-center whitespace-nowrap rounded-r1-12 px-[10px] text-xs font-semibold', varian[v], className)}
      {...props}
    />
  );
}
