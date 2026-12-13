import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Pembungkus tema 1.0: menyalakan font Inter 1.0 dan warna teks dasar.
 * Variabel `--font-r1-inter` dipasang di <html> (layout root). Komponen ini belum dipasang di layout mana pun.
 */
export const Tema1 = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
  <div ref={ref} data-tema="1.0" className={cn('font-r1 text-tinta-900', className)} {...props} />
));
Tema1.displayName = 'Tema1';
