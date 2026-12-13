'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Hourglass, Package, Plus, Store } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { CATEGORY_LABEL, ORDER_STATUS_LABEL, ORDER_STATUS_VARIANT, PRODUCT_STATUS_LABEL } from '@/components/pasar/labels';
import { PriceText, ProductPhoto } from '@/components/pasar/product-card';
import { EmptyState, ErrorState, LoadingList } from '@/components/pasar/states';
import { DirectOrderDialog } from '@/components/pasar/direct-order-dialog';
import { StockAdjuster } from '@/components/pasar/stock-adjuster';
import { PasarKelolaStaf1 } from '@/components/staf-1/pasar-kelola';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useManageOrders, useManageProducts } from '@/hooks/use-market';
import { formatRupiah, waitingSinceLabel } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { MarketOrderStatus, MarketProductStatus } from '@green-community/types';

type Tab = 'pesanan' | 'produk';
const ORDER_FILTERS: { label: string; value: MarketOrderStatus | undefined }[] = [
  { label: 'Menunggu', value: 'PENDING' },
  { label: 'Dikonfirmasi', value: 'CONFIRMED' },
  { label: 'Semua', value: undefined }
];
const PRODUCT_FILTERS: { label: string; value: MarketProductStatus | undefined }[] = [
  { label: 'Semua', value: undefined },
  { label: 'Tayang', value: 'ACTIVE' },
  { label: 'Draf', value: 'DRAFT' },
  { label: 'Nonaktif', value: 'INACTIVE' }
];

const chip = (active: boolean) => cn('h-11 shrink-0 rounded-full px-4 text-[13px] font-semibold', active ? 'bg-ink text-white' : 'bg-card text-muted');

function OrdersTab({ komunitasId }: { komunitasId: string }) {
  const [status, setStatus] = useState<MarketOrderStatus | undefined>('PENDING');
  const [directOpen, setDirectOpen] = useState(false);
  const { data, isLoading, isError, refetch } = useManageOrders(komunitasId, status);
  const items = data?.items ?? [];
  return (
    <div className="flex flex-col gap-3">
      <Button type="button" className="h-11 w-full" onClick={() => setDirectOpen(true)}>
        <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
        Catat pesanan langsung
      </Button>
      <DirectOrderDialog komunitasId={komunitasId} open={directOpen} onOpenChange={setDirectOpen} />
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter pesanan">
        {ORDER_FILTERS.map((f) => (
          <button key={f.label} type="button" aria-pressed={status === f.value} onClick={() => setStatus(f.value)} className={chip(status === f.value)}>
            {f.label}
          </button>
        ))}
      </div>
      {isLoading ? <LoadingList label="Memuat pesanan" /> : null}
      {isError ? <ErrorState message="Pesanan belum bisa dimuat." onRetry={() => refetch()} /> : null}
      {!isLoading && !isError && items.length === 0 ? <EmptyState icon={Package} title="Tidak ada pesanan" text={status === 'PENDING' ? 'Belum ada pesanan yang menunggu konfirmasi.' : 'Belum ada pesanan pada filter ini.'} /> : null}
      {(data?.total ?? 0) > items.length ? <p className="text-center text-xs text-muted">Menampilkan {items.length} dari {data?.total}. Gunakan filter status untuk melihat yang lain.</p> : null}
      {items.map((o) => (
        <Link key={o.id} href={`/app/pasar/pesanan/${o.id}`} className="flex flex-col gap-1.5 rounded-lg border border-border bg-card p-3.5 shadow-sm active:bg-surface">
          <div className="flex items-start justify-between gap-2">
            <span className="font-display text-sm font-bold text-ink">{o.orderNumber}</span>
            <Badge variant={ORDER_STATUS_VARIANT[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
          </div>
          <p className="break-words text-xs text-ink-2">{o.buyerName} · {o.lineCount} produk</p>
          <div className="flex items-center justify-between text-xs">
            {o.status === 'PENDING' ? (
              <span className="flex items-center gap-1 font-semibold text-gold-deep">
                <Hourglass className="h-3 w-3" aria-hidden="true" />
                {waitingSinceLabel(o.createdAt)}
              </span>
            ) : (
              <span />
            )}
            <span className="font-bold text-ink">Rp {formatRupiah(o.totalAmount)}</span>
          </div>
        </Link>
      ))}
    </div>
  );
}

function ProductsTab({ komunitasId }: { komunitasId: string }) {
  const [status, setStatus] = useState<MarketProductStatus | undefined>(undefined);
  const { data, isLoading, isError, refetch } = useManageProducts(komunitasId, status);
  const items = data?.items ?? [];
  return (
    <div className="flex flex-col gap-3">
      <Button asChild className="h-11 w-full">
        <Link href="/app/pasar/kelola/produk/baru">
          <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
          Tambah Produk
        </Link>
      </Button>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter produk">
        {PRODUCT_FILTERS.map((f) => (
          <button key={f.label} type="button" aria-pressed={status === f.value} onClick={() => setStatus(f.value)} className={chip(status === f.value)}>
            {f.label}
          </button>
        ))}
      </div>
      {isLoading ? <LoadingList label="Memuat produk" /> : null}
      {isError ? <ErrorState message="Produk belum bisa dimuat." onRetry={() => refetch()} /> : null}
      {!isLoading && !isError && items.length === 0 ? <EmptyState icon={Store} title="Belum ada produk" text="Tambahkan produk komunitas atau produk milik anggota. Produk baru tersembunyi sampai kamu menyetujuinya." /> : null}
      {(data?.total ?? 0) > items.length ? <p className="text-center text-xs text-muted">Menampilkan {items.length} dari {data?.total}. Gunakan filter status untuk melihat yang lain.</p> : null}
      {items.map((p) => (
        <div key={p.id} className="flex flex-col gap-2.5 rounded-lg border border-border bg-card p-3">
          <div className="flex gap-3">
            <ProductPhoto url={p.photoUrl} name={p.name} className="h-16 w-16" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h3 className="line-clamp-2 break-words text-sm font-bold text-ink">{p.name}</h3>
              <PriceText price={p.price} unit={p.unit} />
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant={p.status === 'ACTIVE' ? 'default' : p.status === 'DRAFT' ? 'gold' : 'muted'}>{PRODUCT_STATUS_LABEL[p.status]}</Badge>
                <Badge variant="muted">{CATEGORY_LABEL[p.category]}</Badge>
                {p.fromProcessing ? <Badge variant="gold">Dari olahan</Badge> : null}
              </div>
              {p.ownerType === 'ANGGOTA' ? <span className="break-words text-xs text-muted">Milik anggota: {p.ownerName ?? 'tidak diketahui'}</span> : <span className="text-xs text-muted">Milik komunitas</span>}
            </div>
          </div>
          <StockAdjuster komunitasId={komunitasId} productId={p.id} stock={p.stock} unit={p.unit} pendingOrderQty={p.pendingOrderQty ?? 0} />
          <Button asChild variant="outline" className="h-11 w-full">
            <Link href={`/app/pasar/kelola/produk/${p.id}`}>{p.status === 'DRAFT' ? 'Edit dan Setujui' : 'Edit Produk'}</Link>
          </Button>
        </div>
      ))}
    </div>
  );
}

/** Layar Pengurus: pesanan masuk (dengan usia), produk, dan stok. Server memeriksa peran Pengurus pada setiap permintaan. */
function KelolaPasarLama() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { membership, memberships } = useActiveMembership();
  const pengurus = membership?.role === 'PENGURUS' ? membership : memberships.find((m) => m.role === 'PENGURUS');
  // `?tab=produk` membuka tab Produk (dipakai setelah menyimpan produk).
  const [tab, setTab] = useState<Tab>(searchParams.get('tab') === 'produk' ? 'produk' : 'pesanan');

  return (
    <div>
      <AppBar title="Kelola Pasar" subtitle={pengurus?.komunitasName} onBack={() => router.push('/app/akun')} />
      {!pengurus ? (
        <EmptyState icon={Store} title="Khusus Pengurus" text="Hanya Pengurus komunitas yang dapat mengelola Pasar." />
      ) : (
        <div className="flex flex-col gap-3 p-4">
          <div className="flex gap-2" role="tablist" aria-label="Bagian Kelola Pasar">
            {(['pesanan', 'produk'] as const).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('h-11 flex-1 rounded-full px-4 text-[13px] font-semibold', tab === t ? 'bg-primary text-white' : 'bg-card text-muted')}>
                {t === 'pesanan' ? 'Pesanan' : 'Produk'}
              </button>
            ))}
          </div>
          {tab === 'pesanan' ? <OrdersTab komunitasId={pengurus.komunitasId} /> : <ProductsTab komunitasId={pengurus.komunitasId} />}
        </div>
      )}
    </div>
  );
}

/** PETUGAS/PENGURUS memakai Kelola Pasar staf 1.0 (Pengurus 1.0 section 25); KelolaPasarLama dipertahankan untuk peran lain. */
export default function KelolaPasarPage() {
  const { membership } = useActiveMembership();
  const staf = membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS';
  return <Suspense fallback={null}>{staf ? <PasarKelolaStaf1 /> : <KelolaPasarLama />}</Suspense>;
}
