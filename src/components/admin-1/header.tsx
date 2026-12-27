import * as React from 'react';
import { Bell, CalendarDays, ChevronDown, Search } from 'lucide-react';
import { GambarAtau } from '@/components/ui/gambar-atau';
import { cn } from '@/lib/utils';

const pil =
  'flex h-11 items-center bg-hutan-700 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-limau-400 focus-visible:ring-offset-2 focus-visible:ring-offset-hutan-900';

/** Filter periode (node 248753): 190x44, radius 12, padding x 14, gap 8. `nilai` diisi pemanggil (mis. "1-18 Nov 2026" dari data). */
export const FilterPeriode = React.forwardRef<
  HTMLButtonElement,
  { nilai: string; onKlik?: () => void } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'onClick'>
>(({ nilai, onKlik, className, ...props }, ref) => (
  <button ref={ref} type="button" onClick={onKlik} aria-label={`Periode: ${nilai}`} className={cn(pil, 'gap-2 rounded-r1-12 px-[14px]', className)} {...props}>
    <CalendarDays className="h-6 w-6 shrink-0" aria-hidden="true" />
    <span className="text-sm font-semibold">{nilai}</span>
    <ChevronDown className="h-6 w-6 shrink-0" aria-hidden="true" />
  </button>
));
FilterPeriode.displayName = 'FilterPeriode';

/** Pencarian (node 248768): 460x44, radius 12, padding x 14, gap 10. Teks bantuan (placeholder) dari prop. */
export function Pencarian({
  placeholder,
  pintasan,
  onKlik,
  className
}: {
  placeholder: string;
  pintasan?: string;
  onKlik?: () => void;
  className?: string;
}) {
  return (
    <button type="button" onClick={onKlik} aria-label={placeholder} className={cn(pil, 'w-[460px] max-w-full gap-[10px] rounded-r1-12 px-[14px] text-left', className)}>
      <Search className="h-6 w-6 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-sm text-hutan-100">{placeholder}</span>
      {pintasan ? <span className="shrink-0 text-xs font-medium text-hutan-100">{pintasan}</span> : null}
    </button>
  );
}

/** Tombol notifikasi (node 248774): 44x44, radius 12; titik merah hanya bila ada notifikasi belum dibaca. */
export function TombolNotifikasi({ adaBaru, onKlik, className }: { adaBaru?: boolean; onKlik?: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onKlik}
      aria-label={adaBaru ? 'Notifikasi, ada yang belum dibaca' : 'Notifikasi'}
      className={cn(pil, 'relative w-11 justify-center rounded-r1-12', className)}
    >
      <Bell className="h-6 w-6" aria-hidden="true" />
      {adaBaru ? <span className="absolute right-[10px] top-[10px] h-[9px] w-[9px] rounded-full bg-bahaya-600" aria-hidden="true" /> : null}
    </button>
  );
}

/**
 * Akun (node 248779): 263x44, radius 22, padding kiri 6 kanan 12, gap 10, avatar 32.
 * Tidak menetapkan aria-haspopup sendiri: bila dipakai sebagai pemicu menu (mis. Radix `asChild`), atribut itu datang dari pemicu.
 */
export const Akun = React.forwardRef<
  HTMLButtonElement,
  { nama: string; peran: string; inisial: string; foto?: string | null } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'>
>(({ nama, peran, inisial, foto, className, type = 'button', ...props }, ref) => (
  <button ref={ref} type={type} className={cn(pil, 'gap-[10px] rounded-r1-22 pl-[6px] pr-3 text-left', className)} {...props}>
    <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-r1-16 bg-limau-400 text-xs font-bold text-limau-900" aria-hidden="true">
      <GambarAtau url={foto}>{inisial}</GambarAtau>
    </span>
    <span className="min-w-0">
      <span className="block truncate text-[13px] font-semibold leading-4 text-white">{nama}</span>
      <span className="block truncate text-xs text-hutan-100">{peran}</span>
    </span>
    <ChevronDown className="h-6 w-6 shrink-0" aria-hidden="true" />
  </button>
));
Akun.displayName = 'Akun';
