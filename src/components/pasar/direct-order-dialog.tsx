'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, Minus, Plus, Search } from 'lucide-react';
import { Tombol1 } from '@/components/pwa-1/elemen';
import { SheetBawah1 } from '@/components/pwa-1/sheet';
import { kelasIsian1, kelasLabel1 } from '@/components/anggota-1/umum';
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

  const daftarKelas = 'overflow-y-auto rounded-r1-16 border border-pasir-200 bg-kartu divide-y divide-krem-200';
  const infoKelas = 'p-3 text-center text-[13px] leading-4 text-tinta-500';
  const tombolJumlah =
    'flex h-11 w-11 items-center justify-center rounded-full border border-garis-kolom bg-kartu text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:opacity-40';

  return (
    <SheetBawah1
      buka={open}
      onTutup={() => {
        if (!createDirect.isPending) resetForm();
        onOpenChange(false);
      }}
      judul="Catat pesanan langsung"
      deskripsi="Catat pesanan atas nama anggota aktif yang membeli langsung. Pesanan masuk sebagai Menunggu konfirmasi."
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label htmlFor="direct-member-search" className={kelasLabel1}>
            1. Pilih anggota pembeli
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-tinta-500" aria-hidden="true" />
            <input
              id="direct-member-search"
              type="search"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Cari nama atau kode anggota..."
              className={cn(kelasIsian1, 'pl-11')}
            />
          </div>
          {selectedMember ? (
            <div className="flex items-center justify-between gap-2 rounded-r1-16 bg-daun-100 px-3.5 py-1 text-[13px]">
              <span className="font-bold text-hutan-900">
                Terpilih: {selectedMember.user.name}
                {selectedMember.memberCode ? ` (${selectedMember.memberCode})` : ''}
              </span>
              <button
                type="button"
                onClick={() => {
                  setBuyerMembershipId('');
                  setIdempotencyKey(makeIdempotencyKey());
                }}
                className="inline-flex min-h-11 items-center rounded-full px-2 font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
              >
                Ganti
              </button>
            </div>
          ) : null}
          <div className={cn(daftarKelas, 'max-h-40')}>
            {membersQuery.isLoading ? (
              <p className={infoKelas}>Memuat anggota...</p>
            ) : membersQuery.isError ? (
              <p className={cn(infoKelas, 'font-bold text-bahaya-600')}>Daftar anggota belum bisa dimuat.</p>
            ) : filteredMembers.length === 0 ? (
              <p className={infoKelas}>Tidak ada anggota aktif yang cocok.</p>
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
                      'flex min-h-12 w-full items-center justify-between gap-2 px-4 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-hutan-700',
                      chosen ? 'bg-daun-100 font-bold text-hutan-900' : 'text-tinta-900 hover:bg-krem-50'
                    )}
                  >
                    <span className="min-w-0 truncate">
                      {m.user.name}
                      {m.memberCode ? <span className="ml-1 text-tinta-500">· {m.memberCode}</span> : null}
                    </span>
                    {chosen ? <Check className="h-5 w-5 shrink-0 text-hutan-700" aria-hidden="true" /> : null}
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2" role="group" aria-labelledby="direct-produk-label">
          <span id="direct-produk-label" className={kelasLabel1}>
            2. Pilih produk dan jumlah
          </span>
          <div className={cn(daftarKelas, 'max-h-56')}>
            {productsQuery.isLoading ? (
              <p className={infoKelas}>Memuat produk...</p>
            ) : productsQuery.isError ? (
              <p className={cn(infoKelas, 'font-bold text-bahaya-600')}>Daftar produk belum bisa dimuat.</p>
            ) : availableProducts.length === 0 ? (
              <p className={infoKelas}>Belum ada produk aktif yang tersedia stoknya.</p>
            ) : (
              availableProducts.map((p) => {
                const qty = qtyByProduct[p.id] ?? 0;
                return (
                  <div key={p.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-tinta-900">{p.name}</p>
                      <p className="text-xs leading-[15px] text-tinta-500">
                        Rp {formatRupiah(p.price)}/{p.unit} · Stok {p.stock}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Kurangi ${p.name}`}
                        disabled={qty <= 0}
                        onClick={() => updateQty(p.id, qty - 1, p.stock)}
                        className={tombolJumlah}
                      >
                        <Minus className="h-5 w-5" aria-hidden="true" />
                      </button>
                      <span className="w-8 text-center text-base font-bold text-tinta-900">{qty}</span>
                      <button
                        type="button"
                        aria-label={`Tambah ${p.name}`}
                        disabled={qty >= p.stock}
                        onClick={() => updateQty(p.id, qty + 1, p.stock)}
                        className={tombolJumlah}
                      >
                        <Plus className="h-5 w-5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="direct-order-note" className={kelasLabel1}>
            Catatan (opsional)
          </label>
          <textarea
            id="direct-order-note"
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setIdempotencyKey(makeIdempotencyKey());
            }}
            maxLength={300}
            rows={2}
            placeholder="Mis. pembeli datang langsung ke pos"
            className={cn(kelasIsian1, 'h-auto min-h-16 resize-none py-3')}
          />
        </div>

        <div className="flex items-center justify-between rounded-r1-16 bg-daun-100 px-4 py-3">
          <span className="text-[13px] font-bold text-hutan-900">Total ({selectedItems.length} produk)</span>
          <span className="text-lg font-bold text-hutan-900">Rp {formatRupiah(totalAmount)}</span>
        </div>

        <Tombol1 disabled={!buyerMembershipId || selectedItems.length === 0 || createDirect.isPending} onClick={handleSubmit}>
          {createDirect.isPending ? 'Menyimpan...' : 'Simpan pesanan'}
        </Tombol1>
      </div>
    </SheetBawah1>
  );
}
