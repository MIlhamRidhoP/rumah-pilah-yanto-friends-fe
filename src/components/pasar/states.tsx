'use client';

import type { LucideIcon } from 'lucide-react';
import { CloudOff } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Keadaan memuat: kerangka kartu, dengan `aria-busy` agar pembaca layar tahu isinya belum siap. */
export function LoadingList({ rows = 4, label = 'Memuat' }: { rows?: number; label?: string }) {
  return (
    <div className="flex flex-col gap-2.5" aria-busy="true" aria-label={label}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-[84px] animate-pulse rounded-lg border border-border bg-card" />
      ))}
    </div>
  );
}

/** Gagal memuat: pesan jelas dan tombol coba lagi (bukan layar kosong). */
export function ErrorState({ message = 'Belum bisa dimuat. Periksa koneksi lalu coba lagi.', onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <CloudOff className="h-8 w-8 text-muted" aria-hidden="true" />
      <p className="max-w-xs text-sm text-muted">{message}</p>
      {onRetry ? (
        <Button variant="outline" className="h-11" onClick={onRetry}>
          Coba Lagi
        </Button>
      ) : null}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-50 text-primary">
        <Icon className="h-7 w-7" aria-hidden="true" />
      </div>
      <h3 className="font-display text-base font-bold text-ink">{title}</h3>
      {text ? <p className="max-w-xs text-sm text-muted">{text}</p> : null}
      {action}
    </div>
  );
}
