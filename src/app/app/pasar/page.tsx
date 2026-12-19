'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, ShoppingBag } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { CartButton } from '@/components/pasar/cart-button';
import { CATEGORY_LABEL, MARKET_CATEGORIES } from '@/components/pasar/labels';
import { ProductCard } from '@/components/pasar/product-card';
import { EmptyState, ErrorState, LoadingList } from '@/components/pasar/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useMarketProducts } from '@/hooks/use-market';
import { cn } from '@/lib/utils';
import type { MarketProductCategory } from '@green-community/types';
import { PasarAnggota1 } from '@/components/anggota-1/pasar';

function PasarLama() {
  const router = useRouter();
  const { membership } = useActiveMembership();
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState<MarketProductCategory | undefined>(undefined);

  // Tunda kueri 300 ms agar tidak memanggil API di setiap ketukan.
  useEffect(() => {
    const t = setTimeout(() => setQ(input.trim()), 300);
    return () => clearTimeout(t);
  }, [input]);

  const { data, isLoading, isError, isFetching, refetch } = useMarketProducts(membership?.komunitasId, { q, category });
  const items = data?.items ?? [];
  const canBuy = membership?.role === 'ANGGOTA';

  return (
    <div>
      <AppBar title="Pasar" subtitle={membership?.komunitasName} onBack={() => router.push('/app')} action={canBuy ? <CartButton /> : undefined} />

      {!membership ? (
        <EmptyState
          icon={ShoppingBag}
          title="Bergabung ke komunitas dulu"
          text="Pasar menampilkan produk dari komunitasmu. Gabung ke sebuah komunitas untuk melihatnya."
          action={
            <Button asChild className="mt-2">
              <Link href="/app/gabung-komunitas">Gabung Komunitas</Link>
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-3 p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden="true" />
            <Input type="search" aria-label="Cari produk" placeholder="Cari produk" value={input} onChange={(e) => setInput(e.target.value)} className="pl-10" maxLength={100} />
          </div>

          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter kategori">
            {([undefined, ...MARKET_CATEGORIES] as (MarketProductCategory | undefined)[]).map((c) => (
              <button
                key={c ?? 'semua'}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={cn('h-11 shrink-0 rounded-full px-4 text-[13px] font-semibold', category === c ? 'bg-primary text-white' : 'bg-card text-ink-2')}
              >
                {c ? CATEGORY_LABEL[c] : 'Semua'}
              </button>
            ))}
          </div>

          {!canBuy ? (
            <p role="note" className="rounded-lg border border-border bg-card p-3 text-xs text-muted">
              Hanya anggota komunitas yang dapat memesan. Pengurus mengelola produk dan pesanan lewat menu Akun.
            </p>
          ) : null}

          {isLoading ? <LoadingList label="Memuat produk" /> : null}
          {isError ? <ErrorState message="Produk belum bisa dimuat." onRetry={() => refetch()} /> : null}
          {!isLoading && !isError && items.length === 0 ? (
            <EmptyState icon={ShoppingBag} title={q || category ? 'Produk tidak ditemukan' : 'Belum ada produk'} text={q || category ? 'Coba kata kunci atau kategori lain.' : 'Produk dari komunitasmu akan muncul di sini setelah disetujui Petugas.'} />
          ) : null}

          {!isError && items.length > 0 ? (
            <div className="flex flex-col gap-2.5" aria-busy={isFetching}>
              {items.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
              {(data?.total ?? 0) > items.length ? <p className="text-center text-[11px] text-muted">Menampilkan {items.length} dari {data?.total}. Persempit pencarian untuk hasil lain.</p> : null}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

/** Peran aktif ANGGOTA memakai Pasar Anggota 1.0; Petugas dan Pengurus juga (menu Lainnya, lihat saja: tanpa keranjang, sama seperti layar lama yang hanya mengizinkan ANGGOTA membeli). */
export default function PasarPage() {
  const { membership } = useActiveMembership();
  if (membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') return <PasarAnggota1 lihatSaja />;
  return membership?.role === 'ANGGOTA' ? <PasarAnggota1 /> : <PasarLama />;
}
