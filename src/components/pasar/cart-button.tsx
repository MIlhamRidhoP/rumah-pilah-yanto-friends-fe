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
      className="relative flex h-11 w-11 items-center justify-center rounded-full border border-krem-200 bg-kartu text-tinta-900 hover:bg-krem-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      <ShoppingCart className="h-6 w-6" aria-hidden="true" />
      {count > 0 ? (
        <span className="absolute -right-1 -top-1 flex h-[20px] min-w-[20px] items-center justify-center rounded-full bg-daun-600 px-1 text-[11px] font-bold text-white">{count}</span>
      ) : null}
    </Link>
  );
}
