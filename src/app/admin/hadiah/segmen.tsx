'use client';

import { cn } from '@/lib/utils';

export interface OpsiSegmen {
  id: string;
  label: string;
}

/**
 * Segmen (tab) Admin 1.0 tanpa kartu pembungkus: wadah krem/50 radius 14 padding 4, butir tinggi 44 radius 10.
 * Pola sama dengan BarFilter; dipakai di dalam kartu (status penukaran, kategori katalog).
 */
export function Segmen({
  label,
  opsi,
  nilai,
  onUbah,
  peran = 'tab'
}: {
  label: string;
  opsi: OpsiSegmen[];
  nilai: string;
  onUbah: (id: string) => void;
  peran?: 'tab' | 'radio';
}) {
  return (
    <div
      role={peran === 'tab' ? 'tablist' : 'radiogroup'}
      aria-label={label}
      className="flex w-fit max-w-full flex-wrap gap-1 rounded-[14px] bg-krem-50 p-1"
    >
      {opsi.map((o) => {
        const aktif = o.id === nilai;
        return (
          <button
            key={o.id}
            type="button"
            role={peran}
            aria-selected={peran === 'tab' ? aktif : undefined}
            aria-checked={peran === 'radio' ? aktif : undefined}
            onClick={() => onUbah(o.id)}
            className={cn(
              'flex h-11 items-center justify-center rounded-[10px] px-[14px] text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
              aktif ? 'bg-hutan-900 font-semibold text-white' : 'font-normal text-tinta-700 hover:bg-krem-200'
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
