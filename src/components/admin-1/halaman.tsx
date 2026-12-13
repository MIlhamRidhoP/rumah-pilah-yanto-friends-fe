import * as React from 'react';
import { cn } from '@/lib/utils';

/** Judul halaman (node 248787): remah roti 12, judul 28/700 hutan/900, subjudul 14, gap 4; aksi di kanan, gap 16. */
export function JudulHalaman({
  remahRoti,
  judul,
  subjudul,
  aksi,
  className
}: {
  remahRoti?: React.ReactNode;
  judul: string;
  subjudul?: string;
  aksi?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-4', className)}>
      <div className="flex min-w-0 flex-col gap-1">
        {remahRoti ? <div className="text-xs leading-[15px] text-tinta-700">{remahRoti}</div> : null}
        <h1 className="text-[28px] font-bold leading-[34px] text-hutan-900">{judul}</h1>
        {subjudul ? <p className="text-sm leading-[17px] text-tinta-700">{subjudul}</p> : null}
      </div>
      {aksi ? <div className="flex flex-wrap items-center gap-4">{aksi}</div> : null}
    </div>
  );
}

/** Kartu ringkasan (node 248796 Gelap, 248800 Terang): 240x118, radius 20, padding 20, gap 6. */
export function KartuRingkasan({
  nada = 'terang',
  judul,
  nilai,
  keterangan,
  className
}: {
  nada?: 'gelap' | 'terang';
  judul: string;
  nilai: React.ReactNode;
  keterangan?: string;
  className?: string;
}) {
  const gelap = nada === 'gelap';
  return (
    <div
      className={cn(
        'flex min-h-[118px] w-60 flex-col gap-[6px] rounded-r1-20 p-5',
        gelap ? 'bg-hutan-900 text-white' : 'bg-kartu text-hutan-900',
        className
      )}
    >
      <p className={cn('text-sm font-semibold leading-[17px]', gelap ? 'text-white' : 'text-tinta-700')}>{judul}</p>
      <p className="text-[28px] font-bold leading-[34px]">{nilai}</p>
      {keterangan ? <p className={cn('text-xs leading-[15px]', gelap ? 'text-limau-100' : 'text-tinta-700')}>{keterangan}</p> : null}
    </div>
  );
}

export interface SegmenBar {
  id: string;
  label: string;
  /** Tidak ditanam: jumlah ikut label dari pemanggil. */
}

/** Bar filter (node 248804): kartu putih radius 20, padding 16, gap 12. Isi baris diberikan lewat slot. */
export function BarFilter({
  segmen,
  segmenAktif,
  onSegmen,
  labelSegmen = 'Pilih daftar',
  children,
  className
}: {
  segmen?: SegmenBar[];
  segmenAktif?: string;
  onSegmen?: (id: string) => void;
  labelSegmen?: string;
  /** Baris cari: pencarian, pilihan, tombol ekspor (tinggi 44, gap 12). */
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-3 rounded-r1-20 bg-kartu p-4', className)}>
      {segmen && segmen.length > 0 ? (
        <div role="tablist" aria-label={labelSegmen} className="flex w-fit max-w-full gap-1 rounded-[14px] bg-krem-50 p-1">
          {segmen.map((s) => {
            const aktif = s.id === segmenAktif;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={aktif}
                onClick={() => onSegmen?.(s.id)}
                className={cn(
                  'flex h-11 items-center justify-center rounded-[10px] px-[14px] text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                  aktif ? 'bg-hutan-900 font-semibold text-white' : 'font-normal text-tinta-700 hover:bg-krem-200'
                )}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      ) : null}
      {children ? <div className="flex flex-wrap items-center gap-3">{children}</div> : null}
    </div>
  );
}

/** Kolom pencarian tabel (node 248813): tinggi 44, radius 12, garis krem/200, padding x 14. */
export const KolomCariTabel = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, type = 'search', ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      'h-11 min-w-[200px] flex-1 rounded-r1-12 border border-krem-200 bg-kartu px-[14px] text-sm text-tinta-900 placeholder:text-tinta-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
      className
    )}
    {...props}
  />
));
KolomCariTabel.displayName = 'KolomCariTabel';

/** Pilihan filter (node 248815): tinggi 44, radius 12, garis krem/200, teks hutan/900 600. Dipakai sebagai pemicu menu. */
export const PilihanFilter = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement>>(({ className, children, type = 'button', ...props }, ref) => (
  <button
    ref={ref}
    type={type}
    className={cn(
      'flex h-11 items-center gap-2 rounded-r1-12 border border-krem-200 bg-kartu px-[14px] text-sm font-semibold text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
      className
    )}
    {...props}
  >
    {children}
    <svg width="10" height="5" viewBox="0 0 10 5" fill="none" aria-hidden="true">
      <path d="M1 .5 5 4.5 9 .5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </button>
));
PilihanFilter.displayName = 'PilihanFilter';
