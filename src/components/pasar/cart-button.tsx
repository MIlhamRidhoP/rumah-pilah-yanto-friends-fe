'use client';

import Link from 'next/link';
import { ShoppingCart } from 'lucide-react';
import { cartCount, useCart } from '@/lib/market-cart';

/** Tombol keranjang untuk AppBar: jumlah produk berbeda di keranjang. Target sentuh 44 px. */
export function CartButton() {
  const { cart } = useCart();
  const count = cartCount(cart);
  return (
    <Link
      href="/app/pasar/keranjang"
      aria-label={count > 0 ? `Keranjang, ${count} produk` : 'Keranjang kosong'}
      className="relative flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-surface"
    >
      <ShoppingCart className="h-5 w-5" aria-hidden="true" />
      {count > 0 ? (
        <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gold px-1 text-[10px] font-extrabold text-ink">{count}</span>
      ) : null}
    </Link>
  );
}
