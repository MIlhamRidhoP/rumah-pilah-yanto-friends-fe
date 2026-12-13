'use client';

import Link from 'next/link';
import { ImageOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { formatRupiah } from '@/lib/format';
import { CATEGORY_LABEL } from './labels';
import type { MarketProductSummary } from '@green-community/types';

/** Foto produk (atau penanda kosong). Alamat gambar berasal dari server (media milik sistem); nama dirender sebagai teks. */
export function ProductPhoto({ url, name, className = 'h-20 w-20' }: { url: string | null; name: string; className?: string }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={name} loading="lazy" className={`${className} shrink-0 rounded-sm object-cover`} />
  ) : (
    <div className={`${className} flex shrink-0 items-center justify-center rounded-sm bg-surface text-muted`} aria-hidden="true">
      <ImageOff className="h-6 w-6" />
    </div>
  );
}

export function PriceText({ price, unit }: { price: number; unit: string }) {
  return (
    <span className="font-display text-sm font-extrabold text-primary">
      Rp {formatRupiah(price)}
      <span className="text-[11px] font-medium text-muted"> / {unit}</span>
    </span>
  );
}

export function ProductCard({ product }: { product: MarketProductSummary }) {
  return (
    <Link href={`/app/pasar/${product.id}`} className="flex gap-3 rounded-lg border border-border bg-card p-3 shadow-sm transition-colors active:bg-surface">
      <ProductPhoto url={product.photoUrl} name={product.name} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="line-clamp-2 break-words text-sm font-bold text-ink">{product.name}</h3>
        <PriceText price={product.price} unit={product.unit} />
        <div className="mt-auto flex flex-wrap items-center gap-1.5">
          <Badge variant="muted">{CATEGORY_LABEL[product.category]}</Badge>
          {product.soldOut ? <Badge variant="danger">Stok habis</Badge> : <span className="text-[11px] text-muted">Sisa {product.stock}</span>}
        </div>
      </div>
    </Link>
  );
}
