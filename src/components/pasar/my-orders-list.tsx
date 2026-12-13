'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Package } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useMyOrders } from '@/hooks/use-market';
import { formatDate, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ORDER_STATUS_LABEL, ORDER_STATUS_VARIANT } from './labels';
import { EmptyState, ErrorState, LoadingList } from './states';

/** Tab Pesanan di Riwayat: pesanan milik pengguna (berjalan atau semua). */
export function MyOrdersList() {
  const [active, setActive] = useState(true);
  const { data, isLoading, isError, refetch } = useMyOrders({ active });
  const items = data?.items ?? [];
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex gap-2" role="group" aria-label="Filter pesanan">
        {[
          { label: 'Berjalan', value: true },
          { label: 'Semua', value: false }
        ].map((f) => (
          <button key={f.label} type="button" aria-pressed={active === f.value} onClick={() => setActive(f.value)} className={cn('h-11 rounded-full px-4 text-[13px] font-semibold', active === f.value ? 'bg-ink text-white' : 'bg-card text-muted')}>
            {f.label}
          </button>
        ))}
      </div>
      {isLoading ? <LoadingList label="Memuat pesanan" /> : null}
      {isError ? <ErrorState message="Pesanan belum bisa dimuat. Pesananmu tidak hilang, ini masalah koneksi." onRetry={() => refetch()} /> : null}
      {!isLoading && !isError && items.length === 0 ? (
        <EmptyState
          icon={Package}
          title={active ? 'Belum ada pesanan berjalan' : 'Belum ada pesanan'}
          text="Pesananmu dari Pasar akan muncul di sini."
          action={
            <Button asChild variant="outline" className="mt-2">
              <Link href="/app/pasar">Lihat Pasar</Link>
            </Button>
          }
        />
      ) : null}
      {items.map((o) => (
        <Link key={o.id} href={`/app/pasar/pesanan/${o.id}`} className="flex flex-col gap-1.5 rounded-lg border border-border bg-card p-3.5 shadow-sm active:bg-surface">
          <div className="flex items-start justify-between gap-2">
            <span className="font-display text-sm font-bold text-ink">{o.orderNumber}</span>
            <Badge variant={ORDER_STATUS_VARIANT[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
          </div>
          <p className="line-clamp-2 break-words text-xs text-ink-2">{o.summary}</p>
          <div className="flex items-center justify-between text-xs text-muted">
            <span>{formatDate(o.createdAt)}</span>
            <span className="font-bold text-ink">Rp {formatRupiah(o.totalAmount)}</span>
          </div>
        </Link>
      ))}
    </div>
  );
}
