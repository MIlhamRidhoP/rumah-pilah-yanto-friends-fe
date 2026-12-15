'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ShoppingCart } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { CartButton } from '@/components/pasar/cart-button';
import { CATEGORY_LABEL } from '@/components/pasar/labels';
import { PriceText, ProductPhoto } from '@/components/pasar/product-card';
import { QtyStepper } from '@/components/pasar/qty-stepper';
import { ErrorState, LoadingList } from '@/components/pasar/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useMarketProduct } from '@/hooks/use-market';
import { ApiError } from '@/lib/api-client';
import { MAX_CART_QTY, useCart } from '@/lib/market-cart';
import { ProdukDetailAnggota1 } from '@/components/anggota-1/pasar';

function ProdukDetailLama() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const confirm = useConfirm();
  const { memberships } = useActiveMembership();
  const { cart, add, clear } = useCart();
  const { data: product, isLoading, isError, error, refetch } = useMarketProduct(params.id);
  const [qty, setQty] = useState(1);

  const membership = product ? memberships.find((m) => m.komunitasId === product.komunitasId) : undefined;
  const canBuy = memberships.some((m) => product && m.komunitasId === product.komunitasId && m.role === 'ANGGOTA');
  const inCart = cart.items.find((i) => i.productId === product?.id)?.qty ?? 0;
  const maxAddable = product ? Math.max(0, Math.min(MAX_CART_QTY, product.stock) - inCart) : 0;

  async function addToCart() {
    if (!product || !membership) return;
    const komunitas = { id: product.komunitasId, name: membership.komunitasName };
    const item = { id: product.id, name: product.name, unit: product.unit, price: product.price, photoUrl: product.photoUrl };
    const shownQty = Math.min(qty, maxAddable);
    let result = add(komunitas, item, shownQty, product.stock);
    if (!result.ok && result.reason === 'OTHER_KOMUNITAS') {
      const { confirmed } = await confirm({
        title: 'Ganti keranjang?',
        description: `Keranjangmu berisi produk dari ${cart.komunitasName ?? 'komunitas lain'}. Satu pesanan hanya untuk satu komunitas. Kosongkan keranjang dan tambahkan produk ini?`,
        confirmLabel: 'Kosongkan dan Tambah',
        destructive: true
      });
      if (!confirmed) return;
      clear();
      result = add(komunitas, item, shownQty, product.stock);
    }
    if (result.ok) {
      // UA17: umpan balik menyebut jumlah yang ditambahkan dan total di keranjang; tombol berikutnya berlabel "Tambah Lagi".
      const totalInCart = result.cart.items.find((i) => i.productId === product.id)?.qty ?? shownQty;
      toast.success(`${shownQty} ${product.unit} ditambahkan. Total di keranjang: ${totalInCart} ${product.unit}.`, {
        action: { label: 'Lihat Keranjang', onClick: () => router.push('/app/pasar/keranjang') }
      });
      setQty(1);
    } else if (result.reason === 'TOO_MANY_LINES') {
      toast.error('Keranjang penuh (maksimal 20 produk berbeda)');
    } else if (result.reason === 'NOT_READY') {
      toast.error('Sesi belum siap. Coba lagi sebentar.');
    } else if (result.reason === 'INVALID') {
      toast.error('Jumlah tidak valid atau melebihi stok');
    }
  }

  return (
    <div>
      <AppBar title="Detail Produk" onBack={() => router.push('/app/pasar')} action={<CartButton />} />
      {isLoading ? (
        <div className="p-4">
          <LoadingList rows={2} label="Memuat produk" />
        </div>
      ) : null}
      {isError ? (
        <ErrorState message={error instanceof ApiError && error.status === 404 ? 'Produk tidak ditemukan atau sudah tidak tersedia.' : 'Produk belum bisa dimuat.'} onRetry={error instanceof ApiError && error.status === 404 ? undefined : () => refetch()} />
      ) : null}
      {product ? (
        <div className="flex flex-col gap-4 p-4">
          <ProductPhoto url={product.photoUrl} name={product.name} className="h-56 w-full" />
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="muted">{CATEGORY_LABEL[product.category]}</Badge>
              {product.soldOut ? <Badge variant="danger">Stok habis</Badge> : <Badge variant="default">Sisa {product.stock}</Badge>}
            </div>
            <h1 className="break-words font-display text-lg font-extrabold text-ink">{product.name}</h1>
            <PriceText price={product.price} unit={product.unit} />
            {product.description ? <p className="whitespace-pre-line break-words text-sm leading-relaxed text-ink-2">{product.description}</p> : null}
          </div>

          <div className="rounded-lg border border-border bg-card p-3 text-xs text-muted">
            Pembayaran, ongkos kirim, dan pengambilan disepakati langsung dengan Pengurus lewat WhatsApp setelah pesananmu dikonfirmasi.
          </div>

          {canBuy ? (
            <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3">
              {product.soldOut ? (
                <p className="text-sm font-semibold text-danger">Stok habis. Coba lagi nanti.</p>
              ) : maxAddable < 1 ? (
                <p className="text-sm text-muted">Jumlah di keranjangmu sudah sebanyak stok yang tersedia.</p>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-ink-2">Jumlah ({product.unit})</span>
                  <QtyStepper value={Math.min(qty, maxAddable)} onChange={setQty} max={maxAddable} label={product.name} />
                </div>
              )}
              <Button className="h-11 w-full" disabled={product.soldOut || maxAddable < 1} onClick={addToCart}>
                <ShoppingCart className="mr-2 h-4 w-4" aria-hidden="true" />
                {inCart > 0 ? 'Tambah Lagi ke Keranjang' : 'Tambah ke Keranjang'}
              </Button>
              {inCart > 0 ? <p className="text-center text-xs text-muted">{inCart} {product.unit} sudah di keranjang.</p> : null}
            </div>
          ) : (
            <p role="note" className="rounded-lg border border-border bg-card p-3 text-xs text-muted">Hanya anggota komunitas ini yang dapat memesan.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** Peran aktif ANGGOTA memakai Pasar detail 1.0; Petugas juga (lihat saja: tanpa keranjang); Pengurus tetap layar lama. */
export default function ProdukDetailPage() {
  const { membership } = useActiveMembership();
  if (membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') return <ProdukDetailAnggota1 lihatSaja />;
  return membership?.role === 'ANGGOTA' ? <ProdukDetailAnggota1 /> : <ProdukDetailLama />;
}
