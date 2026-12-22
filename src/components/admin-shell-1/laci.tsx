'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { motion, useReducedMotion } from 'framer-motion';
import { Dialog } from '@/components/ui/dialog';
import { Sidebar, type SidebarProps } from '@/components/admin-1';
import { useFokusKembali } from '@/components/admin-1/fokus-kembali';

/**
 * Laci sidebar tablet (komponen 261840, "Admin / Laci sidebar 280"): sidebar penuh yang menimpa konten dari kiri dengan scrim.
 * Fokus terkunci di laci (Radix Dialog), Esc atau klik scrim menutup, fokus kembali ke tombol menu. Hanya relevan di bawah 1280.
 */
export function LaciSidebar({ buka, onBukaBerubah, ...sidebar }: { buka: boolean; onBukaBerubah: (buka: boolean) => void } & Omit<SidebarProps, 'className'>) {
  const kurangiGerak = useReducedMotion();
  const fokus = useFokusKembali();
  return (
    <Dialog open={buka} onOpenChange={onBukaBerubah}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-lapisan xl:hidden" />
        <DialogPrimitive.Content aria-describedby={undefined} asChild {...fokus}>
          <motion.div
            initial={kurangiGerak ? false : { x: -48, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-y-4 left-4 z-50 flex font-r1 focus-visible:outline-none xl:hidden"
          >
            <DialogPrimitive.Title className="sr-only">Menu navigasi</DialogPrimitive.Title>
            <Sidebar {...sidebar} className="h-full" />
            <DialogPrimitive.Close
              aria-label="Tutup menu"
              className="absolute right-3 top-6 flex h-11 w-11 items-center justify-center rounded-r1-12 text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-limau-400"
            >
              <span aria-hidden="true" className="text-xl leading-none">
                ×
              </span>
            </DialogPrimitive.Close>
          </motion.div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}
