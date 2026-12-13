'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useAdjustStock } from '@/hooks/use-market';
import { ApiError } from '@/lib/api-client';

const MAX_DELTA = 1_000_000;

/** Penyesuaian stok: selisih bilangan bulat yang diterapkan atomik di server (tidak ada "atur ke angka", jadi tidak menimpa perubahan lain). */
export function StockAdjuster({
  komunitasId,
  productId,
  stock,
  unit,
  pendingOrderQty = 0
}: {
  komunitasId: string;
  productId: string;
  stock: number;
  unit: string;
  pendingOrderQty?: number;
}) {
  const [amount, setAmount] = useState('1');
  const adjust = useAdjustStock(komunitasId);
  const confirm = useConfirm();
  const n = Number(amount);
  const valid = Number.isInteger(n) && n >= 1 && n <= MAX_DELTA;
  // UG20: batas yang membuat tombol nonaktif dijelaskan (WCAG 3.3.1). Server juga membatasi stok akhir maksimal 1.000.000.
  const cannotReduce = valid && stock - n < 0;
  const cannotAdd = valid && stock + n > MAX_DELTA;
  // UY08: beri tahu bila pengurangan membuat stok lebih kecil dari total pesanan PENDING.
  const belowPending = valid && !cannotReduce && pendingOrderQty > 0 && stock - n < pendingOrderQty;
  const hint = !valid
    ? n > MAX_DELTA
      ? `Maksimal ${MAX_DELTA.toLocaleString('id-ID')} per penyesuaian.`
      : 'Isi jumlah penyesuaian, minimal 1.'
    : cannotReduce && cannotAdd
      ? null
      : cannotReduce
        ? `Kurangi paling banyak ${stock} ${unit} (sebanyak stok sekarang).`
        : cannotAdd
          ? `Stok paling banyak ${MAX_DELTA.toLocaleString('id-ID')} ${unit}; tambah paling banyak ${(MAX_DELTA - stock).toLocaleString('id-ID')}.`
          : null;

  async function apply(sign: 1 | -1) {
    if (!valid) return;
    if (sign === -1 && belowPending) {
      const { confirmed } = await confirm({
        title: 'Kurangi stok di bawah pesanan menunggu?',
        description: `Stok akan menjadi ${stock - n} ${unit}, sedangkan pesanan yang menunggu berjumlah ${pendingOrderQty} ${unit}. Sebagian pesanan mungkin tidak bisa dikonfirmasi sampai stok ditambah.`,
        confirmLabel: 'Tetap Kurangi',
        destructive: true
      });
      if (!confirmed) return;
    }
    try {
      const result = await adjust.mutateAsync({ id: productId, delta: sign * n });
      toast.success(`Stok sekarang ${result.stock} ${unit}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Stok belum bisa diubah. Coba lagi.');
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-sm bg-surface p-2.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-ink-2">Stok sekarang</span>
        <span className="font-display text-sm font-extrabold text-ink">{stock} {unit}</span>
      </div>
      {pendingOrderQty > 0 ? (
        <p className="text-[11px] font-medium text-gold-deep">
          Pesanan menunggu: {pendingOrderQty} {unit}
        </p>
      ) : null}
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" size="sm" className="h-11 flex-1" disabled={!valid || adjust.isPending || cannotReduce} onClick={() => apply(-1)}>
          Kurangi
        </Button>
        <input
          inputMode="numeric"
          aria-label="Jumlah penyesuaian stok"
          aria-invalid={!valid}
          aria-describedby={hint ? `stock-hint-${productId}` : undefined}
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 7))}
          className="h-11 w-20 rounded-sm border border-border bg-card text-center text-sm font-bold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
        />
        <Button type="button" size="sm" className="h-11 flex-1" disabled={!valid || adjust.isPending || cannotAdd} onClick={() => apply(1)}>
          Tambah
        </Button>
      </div>
      {hint ? (
        <p id={`stock-hint-${productId}`} role="status" className="text-[11px] font-semibold text-danger">
          {hint}
        </p>
      ) : belowPending ? (
        <p role="status" className="text-[11px] font-semibold text-gold-deep">
          Mengurangi {n} {unit} akan menurunkan stok ({stock - n} {unit}) di bawah jumlah pesanan menunggu ({pendingOrderQty} {unit}).
        </p>
      ) : null}
    </div>
  );
}
