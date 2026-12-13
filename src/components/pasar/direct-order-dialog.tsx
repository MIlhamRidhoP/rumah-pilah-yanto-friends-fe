'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, Minus, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useApi } from '@/hooks/use-api';
import { useCreateDirectOrder, useManageProducts } from '@/hooks/use-market';
import { ApiError } from '@/lib/api-client';
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { PaginatedData } from '@green-community/types';

interface AnggotaMemberRow {
  id: string;
  role: 'PENGURUS' | 'PETUGAS' | 'ANGGOTA';
  memberCode: string | null;
  rtRw: string | null;
  status: string;
  user: { id: string; name: string; email: string };
}

function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `dir-${crypto.randomUUID().replace(/-/g, '')}`;
  }
  // randomUUID hanya ada di konteks aman (HTTPS/localhost); getRandomValues tersedia di semua konteks.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return `dir-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** PDF Ilham 4.1 (F2): Pengurus mencatat pesanan Pasar langsung atas nama anggota aktif komunitas. */
export function DirectOrderDialog({
  komunitasId,
  open,
  onOpenChange
}: {
  komunitasId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const api = useApi();
  const router = useRouter();
  const createDirect = useCreateDirectOrder(komunitasId);

  const [memberSearch, setMemberSearch] = useState('');
  const [buyerMembershipId, setBuyerMembershipId] = useState('');
  const [qtyByProduct, setQtyByProduct] = useState<Record<string, number>>({});
  const [note, setNote] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => makeIdempotencyKey());

  const membersQuery = useQuery({
    queryKey: ['market-direct-members', komunitasId],
    queryFn: () =>
      api<PaginatedData<AnggotaMemberRow>>(`/komunitas/${komunitasId}/members`, {
        query: { role: 'ANGGOTA', pageSize: 100 }
      }),
    enabled: open && !!komunitasId,
    retry: 1
  });

  const productsQuery = useManageProducts(open ? komunitasId : undefined, 'ACTIVE');

  const activeMembers = useMemo(
    () => (membersQuery.data?.items ?? []).filter((m) => m.status === 'ACTIVE' && m.role === 'ANGGOTA'),
    [membersQuery.data]
  );

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return activeMembers;
    return activeMembers.filter(
      (m) =>
        m.user.name.toLowerCase().includes(q) ||
        (m.memberCode ?? '').toLowerCase().includes(q) ||
        (m.rtRw ?? '').toLowerCase().includes(q)
    );
  }, [activeMembers, memberSearch]);

  const availableProducts = useMemo(
    () => (productsQuery.data?.items ?? []).filter((p) => p.status === 'ACTIVE' && p.stock > 0),
    [productsQuery.data]
  );

  const selectedItems = useMemo(
    () =>
      availableProducts
        .map((p) => ({ product: p, qty: qtyByProduct[p.id] ?? 0 }))
        .filter((entry) => entry.qty > 0),
    [availableProducts, qtyByProduct]
  );

  const totalAmount = useMemo(
    () => selectedItems.reduce((sum, entry) => sum + entry.product.price * entry.qty, 0),
    [selectedItems]
  );

  function resetForm() {
    setMemberSearch('');
    setBuyerMembershipId('');
    setQtyByProduct({});
    setNote('');
    setIdempotencyKey(makeIdempotencyKey());
  }

  function updateQty(productId: string, nextQty: number, maxStock: number) {
    const clamped = Math.max(0, Math.min(nextQty, maxStock));
    setIdempotencyKey(makeIdempotencyKey());
    setQtyByProduct((prev) => {
      if (clamped <= 0) {
        const { [productId]: _omit, ...rest } = prev;
        return rest;
      }
      return { ...prev, [productId]: clamped };
    });
  }

  function handleSubmit() {
    if (!buyerMembershipId || selectedItems.length === 0 || createDirect.isPending) return;
    createDirect.mutate(
      {
        buyerMembershipId,
        items: selectedItems.map((entry) => ({ productId: entry.product.id, qty: entry.qty })),
        note: note.trim() || undefined,
        idempotencyKey,
        expectedTotal: totalAmount
      },
      {
        onSuccess: (created) => {
          toast.success(`Pesanan ${created.orderNumber} dicatat`);
          resetForm();
          onOpenChange(false);
          router.push(`/app/pasar/pesanan/${created.id}`);
        },
        onError: (err) => {
          toast.error(err instanceof ApiError ? err.message : 'Gagal mencatat pesanan langsung');
        }
      }
    );
  }

  const selectedMember = activeMembers.find((m) => m.id === buyerMembershipId);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !createDirect.isPending) resetForm();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Catat pesanan langsung</DialogTitle>
          <DialogDescription>
            Catat pesanan atas nama anggota aktif yang membeli langsung. Pesanan masuk sebagai Menunggu konfirmasi.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="direct-member-search">1. Pilih anggota pembeli</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <Input
                id="direct-member-search"
                type="search"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Cari nama atau kode anggota..."
                className="pl-9"
              />
            </div>
            {selectedMember ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary-50 px-3 py-2 text-xs">
                <span className="font-semibold text-ink">
                  Terpilih: {selectedMember.user.name}
                  {selectedMember.memberCode ? ` (${selectedMember.memberCode})` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBuyerMembershipId('');
                    setIdempotencyKey(makeIdempotencyKey());
                  }}
                  className="inline-flex min-h-11 items-center px-2 font-semibold text-primary"
                >
                  Ganti
                </button>
              </div>
            ) : null}
            <div className="max-h-40 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-card">
              {membersQuery.isLoading ? (
                <p className="p-3 text-center text-xs text-muted">Memuat anggota...</p>
              ) : membersQuery.isError ? (
                <p className="p-3 text-center text-xs text-danger">Daftar anggota belum bisa dimuat.</p>
              ) : filteredMembers.length === 0 ? (
                <p className="p-3 text-center text-xs text-muted">Tidak ada anggota aktif yang cocok.</p>
              ) : (
                filteredMembers.map((m) => {
                  const chosen = m.id === buyerMembershipId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={chosen}
                      onClick={() => {
                        setBuyerMembershipId(m.id);
                        setIdempotencyKey(makeIdempotencyKey());
                      }}
                      className={cn(
                        'flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors',
                        chosen ? 'bg-primary-50 font-semibold text-primary' : 'text-ink hover:bg-surface'
                      )}
                    >
                      <span className="min-w-0 truncate">
                        {m.user.name}
                        {m.memberCode ? <span className="ml-1 text-muted">· {m.memberCode}</span> : null}
                      </span>
                      {chosen ? <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> : null}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label>2. Pilih produk dan jumlah</Label>
            <div className="max-h-56 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-card">
              {productsQuery.isLoading ? (
                <p className="p-3 text-center text-xs text-muted">Memuat produk...</p>
              ) : productsQuery.isError ? (
                <p className="p-3 text-center text-xs text-danger">Daftar produk belum bisa dimuat.</p>
              ) : availableProducts.length === 0 ? (
                <p className="p-3 text-center text-xs text-muted">Belum ada produk aktif yang tersedia stoknya.</p>
              ) : (
                availableProducts.map((p) => {
                  const qty = qtyByProduct[p.id] ?? 0;
                  return (
                    <div key={p.id} className="flex items-center justify-between gap-2 p-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-ink">{p.name}</p>
                        <p className="text-[11px] text-ink-2">
                          Rp {formatRupiah(p.price)}/{p.unit} · Stok {p.stock}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Kurangi ${p.name}`}
                          disabled={qty <= 0}
                          onClick={() => updateQty(p.id, qty - 1, p.stock)}
                          className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-ink disabled:opacity-40"
                        >
                          <Minus className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <span className="w-8 text-center text-sm font-bold text-ink">{qty}</span>
                        <button
                          type="button"
                          aria-label={`Tambah ${p.name}`}
                          disabled={qty >= p.stock}
                          onClick={() => updateQty(p.id, qty + 1, p.stock)}
                          className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-ink disabled:opacity-40"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="direct-order-note">Catatan (opsional)</Label>
            <Textarea
              id="direct-order-note"
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                setIdempotencyKey(makeIdempotencyKey());
              }}
              maxLength={300}
              placeholder="Mis. pembeli datang langsung ke pos"
              className="min-h-16"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg bg-primary-50 px-3.5 py-2.5">
            <span className="text-xs font-semibold text-ink-2">Total ({selectedItems.length} produk)</span>
            <span className="font-display text-base font-extrabold text-primary">Rp {formatRupiah(totalAmount)}</span>
          </div>

          <Button
            type="button"
            className="h-11 w-full"
            disabled={!buyerMembershipId || selectedItems.length === 0 || createDirect.isPending}
            onClick={handleSubmit}
          >
            {createDirect.isPending ? 'Menyimpan...' : 'Simpan Pesanan'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
