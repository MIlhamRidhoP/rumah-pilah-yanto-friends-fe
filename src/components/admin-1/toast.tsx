'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { Check, X } from 'lucide-react';
import { toastKembar } from '@/lib/toast-dedupe';
import { cn } from '@/lib/utils';

/** Toast / Berhasil (node 249077): 360x64, radius 14, hutan/900, padding 10/8/10/16, gap 12, bayangan r1-toast. */
export function ToastBerhasil({ judul, keterangan, onTutup, className }: { judul: string; keterangan?: string; onTutup?: () => void; className?: string }) {
  return (
    <div
      role="status"
      className={cn('flex min-h-16 w-[360px] max-w-[calc(100vw-2rem)] items-center gap-3 rounded-[14px] bg-hutan-900 py-[10px] pl-4 pr-2 font-r1 text-white shadow-r1-toast', className)}
    >
      <Check className="h-[15px] w-[15px] shrink-0 text-limau-400" strokeWidth={2.5} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{judul}</p>
        {keterangan ? <p className="text-xs">{keterangan}</p> : null}
      </div>
      {onTutup ? (
        <button
          type="button"
          onClick={onTutup}
          aria-label="Tutup pemberitahuan"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-limau-400"
        >
          <X className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

/** Menampilkan ToastBerhasil lewat sonner yang sudah terpasang global (tidak mengganti Toaster): kanan bawah, hilang setelah 5 detik atau ditutup. */
export function tampilkanToastBerhasil(judul: string, keterangan?: string) {
  // Audit N6: toast identik yang baru saja tampil tidak ditampilkan lagi.
  if (toastKembar('custom', judul, keterangan)) return '';
  return toast.custom((id) => <ToastBerhasil judul={judul} keterangan={keterangan} onTutup={() => toast.dismiss(id)} />, {
    position: 'bottom-right',
    duration: 5000
  });
}
