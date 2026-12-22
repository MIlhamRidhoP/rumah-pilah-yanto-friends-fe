'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Dialog } from '@/components/ui/dialog';
import { useFokusKembali } from '@/components/ui/fokus-kembali';

export interface PanelSampingProps {
  buka: boolean;
  onBukaBerubah: (buka: boolean) => void;
  judul: string;
  keterangan?: string;
  /** Lencana status di atas judul. */
  lencana?: React.ReactNode;
  /** Isi gulir. */
  children: React.ReactNode;
  /** Footer aksi (tombol). Tetap terlihat saat isi digulir. */
  footer?: React.ReactNode;
  /** Kelas tambahan untuk kontainer panel. */
  className?: string;
}

/**
 * Panel samping Admin 1.0 (pola panel 178898): geser dari kanan, lebar 520 px (rentang 480-560) di layar >= 1280 px; di bawah itu
 * menjadi lembar penuh layar. Fokus terkunci di dalam panel (Radix Dialog), Esc dan tombol Tutup menutup, dan fokus kembali ke
 * pemicu. Header tetap, isi bergulir, footer tetap. Pakai ini untuk detail/aksi yang butuh ruang lebih dari `PanelDetail` (312 px).
 * 13 Des: frame tablet (262255, 271965, 275816, dst.) menggambar panel 520 + scrim di 1024, jadi batasnya kini >= 1024 px (lg), bukan 1280.
 */
export function PanelSamping({ buka, onBukaBerubah, judul, keterangan, lencana, children, footer, className }: PanelSampingProps) {
  const kurangiGerak = useReducedMotion();
  const fokus = useFokusKembali();
  return (
    <Dialog open={buka} onOpenChange={onBukaBerubah}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-lapisan" />
        <DialogPrimitive.Content asChild {...fokus} {...(keterangan ? {} : { 'aria-describedby': undefined })}>
          <motion.aside
            initial={kurangiGerak ? false : { x: 48, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              'fixed inset-0 z-50 flex flex-col bg-kartu font-r1 text-tinta-900 shadow-r1-dialog focus-visible:outline-none',
              'lg:inset-y-0 lg:left-auto lg:right-0 lg:w-[520px] lg:min-w-[480px] lg:max-w-[560px] lg:rounded-l-r1-20',
              className
            )}
          >
            <header className="flex items-start justify-between gap-3 border-b border-krem-200 p-5">
              <div className="flex min-w-0 flex-col gap-2">
                {lencana ? <div className="flex">{lencana}</div> : null}
                <DialogPrimitive.Title className="text-[22px] font-bold leading-[27px] text-hutan-900">{judul}</DialogPrimitive.Title>
                {keterangan ? <DialogPrimitive.Description className="text-sm text-tinta-700">{keterangan}</DialogPrimitive.Description> : null}
              </div>
              <DialogPrimitive.Close
                aria-label="Tutup"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-r1-12 bg-krem-50 text-hutan-900 hover:bg-krem-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
              >
                <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </DialogPrimitive.Close>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">{children}</div>
            {footer ? <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-krem-200 p-5">{footer}</footer> : null}
          </motion.aside>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}
