import * as React from 'react';
import { cn } from '@/lib/utils';

export type VarianTombol = 'primer' | 'sekunder' | 'bahaya' | 'bahayaGaris' | 'nonaktif';

const dasar =
  'inline-flex h-11 min-w-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-r1-12 border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2';

const varian: Record<VarianTombol, string> = {
  // node 249152
  primer: 'border-transparent bg-hutan-900 text-white hover:bg-hutan-700',
  // node 249146
  sekunder: 'border-hutan-700 bg-kartu text-hutan-700 hover:bg-krem-50',
  // Desain hanya menggambar Bahaya dalam keadaan nonaktif (249150); aktifnya bahaya/600 + putih (6,57:1).
  bahaya: 'border-transparent bg-bahaya-600 text-white hover:bg-bahaya-600/90',
  // Tolak/Hapus di panel detail Setoran (node 163570, 247456): putih, garis dan teks bahaya/600.
  bahayaGaris: 'border-bahaya-600 bg-kartu text-bahaya-600 hover:bg-bahaya-50',
  nonaktif: 'border-tinta-500 bg-krem-50 text-tinta-700'
};

const gayaNonaktif = 'cursor-not-allowed border-tinta-500 bg-krem-50 text-tinta-700 hover:bg-krem-50';

export interface TombolProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  varian?: VarianTombol;
}

/**
 * Tombol Admin 1.0: tinggi 44. Keadaan nonaktif memakai `aria-disabled` (bukan atribut `disabled`) agar fokus papan ketik tetap
 * bisa mencapai tombol dan alasan nonaktifnya bisa dibacakan lewat `aria-describedby`. Klik dan kirim formulir diblokir di sini.
 */
export const Tombol = React.forwardRef<HTMLButtonElement, TombolProps>(
  ({ varian: v = 'primer', className, disabled, type = 'button', onClick, ...props }, ref) => {
    const mati = Boolean(disabled) || v === 'nonaktif';
    return (
      <button
        ref={ref}
        type={type}
        aria-disabled={mati || undefined}
        className={cn(dasar, varian[v], mati && gayaNonaktif, className)}
        onClick={(e) => {
          if (mati) {
            e.preventDefault();
            return;
          }
          onClick?.(e);
        }}
        {...props}
      />
    );
  }
);
Tombol.displayName = 'Tombol';
