'use client';

import * as React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PilihanFilter } from './halaman';

export interface OpsiPilihan {
  value: string;
  label: string;
}

/**
 * Pilihan filter dengan pencarian (pemicu = PilihanFilter, node 248815). Daftar muncul di bawah pemicu: kartu putih radius 12,
 * kolom cari 44, butir 44. Papan ketik: panah atas/bawah, Enter memilih, Esc menutup.
 */
export function PilihanBercari({
  label,
  opsi,
  nilai,
  onUbah,
  placeholderCari = 'Cari…',
  teksKosong = 'Tidak ada hasil',
  className
}: {
  /** Awalan di pemicu, mis. "Komunitas" menjadi "Komunitas: Semua". */
  label: string;
  opsi: OpsiPilihan[];
  nilai: string;
  onUbah: (nilai: string) => void;
  placeholderCari?: string;
  teksKosong?: string;
  className?: string;
}) {
  const [buka, setBuka] = React.useState(false);
  const [kueri, setKueri] = React.useState('');
  const [aktif, setAktif] = React.useState(0);
  const akar = React.useRef<HTMLDivElement>(null);
  const masukan = React.useRef<HTMLInputElement>(null);
  const idDaftar = React.useId();

  const terpilih = opsi.find((o) => o.value === nilai);
  const tersaring = React.useMemo(() => {
    const q = kueri.trim().toLowerCase();
    return q ? opsi.filter((o) => o.label.toLowerCase().includes(q)) : opsi;
  }, [opsi, kueri]);

  React.useEffect(() => {
    if (!buka) return;
    const tutupDiLuar = (e: MouseEvent) => {
      if (akar.current && !akar.current.contains(e.target as Node)) setBuka(false);
    };
    const tutupEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBuka(false);
    };
    document.addEventListener('mousedown', tutupDiLuar);
    document.addEventListener('keydown', tutupEsc);
    setKueri('');
    setAktif(0);
    const t = window.setTimeout(() => masukan.current?.focus(), 0);
    return () => {
      document.removeEventListener('mousedown', tutupDiLuar);
      document.removeEventListener('keydown', tutupEsc);
      window.clearTimeout(t);
    };
  }, [buka]);

  function pilih(v: string) {
    onUbah(v);
    setBuka(false);
  }

  return (
    <div ref={akar} className={cn('relative', className)}>
      <PilihanFilter aria-haspopup="listbox" aria-expanded={buka} aria-controls={buka ? idDaftar : undefined} onClick={() => setBuka((b) => !b)}>
        <span className="max-w-[200px] truncate">
          {label}: {terpilih?.label ?? 'Semua'}
        </span>
      </PilihanFilter>
      {buka ? (
        <div className="absolute left-0 top-12 z-30 flex w-max min-w-full max-w-[320px] flex-col gap-1 rounded-r1-12 bg-kartu p-2 shadow-r1-kartu">
          <input
            ref={masukan}
            value={kueri}
            onChange={(e) => {
              setKueri(e.target.value);
              setAktif(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setAktif((i) => Math.min(i + 1, tersaring.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setAktif((i) => Math.max(i - 1, 0));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                const o = tersaring[aktif];
                if (o) pilih(o.value);
              }
            }}
            placeholder={placeholderCari}
            aria-label={placeholderCari}
            className="h-11 w-full rounded-r1-12 border border-krem-200 bg-kartu px-3 text-sm text-tinta-900 placeholder:text-tinta-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          />
          <ul id={idDaftar} role="listbox" aria-label={label} className="max-h-64 overflow-y-auto">
            {tersaring.length === 0 ? (
              <li className="px-3 py-3 text-sm text-tinta-700">{teksKosong}</li>
            ) : (
              tersaring.map((o, i) => (
                <li key={o.value} role="option" aria-selected={o.value === nilai}>
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseEnter={() => setAktif(i)}
                    onClick={() => pilih(o.value)}
                    className={cn(
                      'flex h-11 w-full items-center gap-2 rounded-[10px] px-3 text-left text-sm text-tinta-900',
                      i === aktif && 'bg-krem-50',
                      o.value === nilai && 'font-semibold'
                    )}
                  >
                    <Check className={cn('h-4 w-4 shrink-0 text-hutan-900', o.value !== nilai && 'invisible')} aria-hidden="true" />
                    <span className="truncate">{o.label}</span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
