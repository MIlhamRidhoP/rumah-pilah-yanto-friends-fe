'use client';

import { useRouter } from 'next/navigation';
import { Store } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { PRODUCT_STATUS_LABEL } from '@/components/pasar/labels';
import { PriceText, ProductPhoto } from '@/components/pasar/product-card';
import { EmptyState, ErrorState, LoadingList } from '@/components/pasar/states';
import { Badge } from '@/components/ui/badge';
import { useMyProducts } from '@/hooks/use-market';

/** Produk saya: hanya baca untuk anggota pemilik. Produk dikelola Pengurus komunitas. */
export default function ProdukSayaPage() {
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useMyProducts();
  const items = data ?? [];
  return (
    <div>
      <AppBar title="Produk Saya" onBack={() => router.push('/app/akun')} />
      <div className="flex flex-col gap-3 p-4">
        <p className="rounded-lg border border-border bg-card p-3 text-xs text-muted">Produk ini dikelola Pengurus komunitasmu. Hubungi Pengurus untuk mengubah harga, stok, atau menayangkannya.</p>
        {isLoading ? <LoadingList rows={2} label="Memuat produk" /> : null}
        {isError ? <ErrorState message="Produk belum bisa dimuat." onRetry={() => refetch()} /> : null}
        {!isLoading && !isError && items.length === 0 ? <EmptyState icon={Store} title="Belum ada produk atas namamu" text="Produk yang dicatat Pengurus atas namamu akan muncul di sini." /> : null}
        {items.map((p) => (
          <div key={p.id} className="flex gap-3 rounded-lg border border-border bg-card p-3">
            <ProductPhoto url={p.photoUrl} name={p.name} className="h-16 w-16" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h3 className="line-clamp-2 break-words text-sm font-bold text-ink">{p.name}</h3>
              <PriceText price={p.price} unit={p.unit} />
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant={p.status === 'ACTIVE' ? 'default' : 'muted'}>{PRODUCT_STATUS_LABEL[p.status]}</Badge>
                <span className="text-[11px] text-muted">Stok {p.stock}</span>
                <span className="text-[11px] text-muted">{p.komunitasName}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
