'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { AppBarDetail1, DialogBahaya1, rupiah1 } from '@/components/anggota-1/umum';
import { Banner1, IlustrasiDaun1, KeadaanGagal1, KeadaanKosong1, MemuatBaris1, Tombol1 } from '@/components/pwa-1/elemen';
import { QtyStepper } from '@/components/pasar/qty-stepper';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useCreateOrder, useMarketLookup } from '@/hooks/use-market';
import { ApiError } from '@/lib/api-client';
import { clearSubmitKey, MAX_CART_QTY, submitKeyFor, useCart } from '@/lib/market-cart';
import type { MarketProductSummary } from '@green-community/types';
import { LayarTulisDimatikan1 } from '@/components/anggota-1/nonaktif';

const NOTE_MAX = 300;

const newKey = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `k${Date.now()}${Math.random().toString(36).slice(2, 12)}`);

function KeranjangPageIsi() {
  const router = useRouter();
  const [kosongkanBuka, setKosongkanBuka] = useState(false);
  const { data: session } = useSession();
  const userId = session?.user?.id;
  const { memberships } = useActiveMembership();
  const { cart, setQty, remove, clear } = useCart();
  const createOrder = useCreateOrder();
  const [note, setNote] = useState('');
  const [acceptPrices, setAcceptPrices] = useState(false);
  const submitting = useRef(false);

  const komunitasId = cart.komunitasId ?? undefined;
  const isBuyer = memberships.some((m) => m.komunitasId === komunitasId && m.role === 'ANGGOTA');
  const { data, isLoading, isError, refetch } = useMarketLookup(komunitasId, cart.items.map((i) => i.productId));
  const current = useMemo(() => new Map<string, MarketProductSummary>((data?.items ?? []).map((p) => [p.id, p])), [data]);

  // Kunci idempoten baru setiap isi keranjang atau catatan berubah; kirim ulang tanpa perubahan memakai kunci yang sama.
  const signature = JSON.stringify([cart.items.map((i) => [i.productId, i.qty]), note]);
  // Kunci disimpan bersama tanda tangan isi (per pengguna): tetap sama setelah muat ulang selama isi tidak berubah, jadi kirim ulang setelah
  // respons hilang mengembalikan pesanan yang sama, bukan pesanan kedua.
  const hasItems = cart.items.length > 0;
  const keyRef = useRef<string | null>(null);
  useEffect(() => {
    keyRef.current = userId && hasItems ? submitKeyFor(userId, signature, newKey) : null;
  }, [userId, signature, hasItems]);

  const lines = cart.items.map((item) => {
    const p = current.get(item.productId);
    const unavailable = !!data && !p;
    const soldOut = !!p && p.stock <= 0;
    const overStock = !!p && p.stock > 0 && item.qty > p.stock;
    const price = p ? p.price : item.price;
    const priceChanged = !!p && p.price !== item.price;
    return { item, p, unavailable, soldOut, overStock, price, priceChanged, blocked: unavailable || soldOut || overStock };
  });
  const anyBlocked = lines.some((l) => l.blocked);
  const changed = lines.filter((l) => l.priceChanged);
  // UY05: produk yang tidak tersedia atau stoknya habis tidak bisa dipesan, jadi tidak ikut total. Saat ada baris yang diblokir, tombol
  // kirim nonaktif dan total ditandai belum final (pesanan hanya dikirim bila tidak ada baris diblokir, jadi expectedTotal tetap utuh).
  const total = lines.filter((l) => !l.unavailable && !l.soldOut).reduce((sum, l) => sum + l.price * l.item.qty, 0);

  // Persetujuan harga hanya berlaku untuk perubahan yang sedang tampil.
  const changeSignature = changed.map((l) => `${l.item.productId}:${l.price}`).join('|');
  useEffect(() => setAcceptPrices(false), [changeSignature]);

  async function submit() {
    if (submitting.current || !komunitasId) return;
    submitting.current = true;
    try {
      const order = await createOrder.mutateAsync({
        komunitasId,
        items: cart.items.map((i) => ({ productId: i.productId, qty: i.qty })),
        note: note.trim() || undefined,
        idempotencyKey: keyRef.current ?? newKey(),
        expectedTotal: total
      });
      if (userId) clearSubmitKey(userId);
      clear();
      toast.success(`Pesanan ${order.orderNumber} terkirim`);
      router.replace(`/app/pasar/pesanan/${order.id}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Pesanan belum terkirim. Periksa koneksi lalu coba lagi.');
      // Harga atau stok berubah (409) atau data basi: muat ulang produk agar peringatan di layar sesuai kenyataan.
      if (err instanceof ApiError && err.status === 409) void refetch();
    } finally {
      submitting.current = false;
    }
  }

  const canSubmit = isBuyer && !isLoading && !isError && !anyBlocked && cart.items.length > 0 && (changed.length === 0 || acceptPrices) && !createOrder.isPending;

  return (
    <div>
      <AppBarDetail1 judul="Keranjang" onKembali={() => router.push('/app/pasar')} />

      {cart.items.length === 0 ? (
        <div className="flex flex-col gap-3.5 px-5 pb-8 pt-1">
          <KeadaanKosong1
            besar
            ikon={<IlustrasiDaun1 />}
            judul="Keranjang Anda masih lega"
            keterangan="Pilih pupuk kompos atau sampah pilahan di Pasar, lalu masukkan ke sini."
          />
          <Link href="/app/pasar" className="inline-flex h-14 w-full items-center justify-center rounded-full bg-daun-600 px-7 text-lg font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2">
            Lihat Produk
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3.5 px-5 pb-8 pt-1">
          {isLoading ? <MemuatBaris1 jumlah={2} tinggi={120} label="Memeriksa harga dan stok terbaru" /> : null}
          {isError ? <KeadaanGagal1 besar judul="Harga dan stok belum bisa diperiksa" keterangan="Coba lagi sebelum mengirim pesanan." onCobaLagi={() => void refetch()} /> : null}
          {!isBuyer ? <Banner1 varian="peringatan">Hanya anggota komunitas ini yang dapat memesan.</Banner1> : null}

          {lines.map(({ item, p, unavailable, soldOut, overStock, price, priceChanged }) => (
            <div key={item.productId} className="flex flex-col gap-3 rounded-r1-24 border border-krem-200 bg-kartu p-4">
              <div className="flex items-center gap-3">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <h3 className="line-clamp-2 break-words text-lg font-bold leading-[22px] text-tinta-900">{item.name}</h3>
                  <span className="text-sm text-tinta-500">{rupiah1(price)} per {item.unit}</span>
                </div>
                <button type="button" aria-label={`Hapus ${item.name} dari keranjang`} onClick={() => remove(item.productId)} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-tinta-700 hover:bg-krem-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                  <Trash2 className="h-6 w-6" />
                </button>
              </div>
              {priceChanged ? (
                <p className="flex items-start gap-1.5 rounded-r1-12 bg-kuning-100 p-2 text-sm text-kuning-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  Harga berubah dari {rupiah1(item.price)} menjadi {rupiah1(price)} per {item.unit}.
                </p>
              ) : null}
              {unavailable ? <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-2 text-sm font-bold text-bahaya-600">Produk ini sudah tidak tersedia. Hapus dari keranjang untuk melanjutkan.</p> : null}
              {soldOut ? <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-2 text-sm font-bold text-bahaya-600">Stok habis. Hapus dari keranjang untuk melanjutkan.</p> : null}
              {overStock && p ? <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-2 text-sm font-bold text-bahaya-600">Stok tersisa {p.stock} {item.unit}. Kurangi jumlahnya.</p> : null}
              {!unavailable && !soldOut ? (
                <div className="flex items-center justify-between gap-3">
                  <QtyStepper value={item.qty} onChange={(n) => setQty(item.productId, n)} max={Math.min(MAX_CART_QTY, p?.stock ?? MAX_CART_QTY)} label={item.name} />
                  <span className="text-lg font-bold text-hutan-700">{rupiah1(price * item.qty)}</span>
                </div>
              ) : null}
            </div>
          ))}

          <div className="flex flex-col gap-3.5">
            <label htmlFor="cart-note" className="text-base font-bold text-tinta-900">Catatan untuk Pengurus (opsional)</label>
            <textarea id="cart-note" value={note} onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))} maxLength={NOTE_MAX} rows={2} className="h-[76px] w-full resize-none rounded-r1-20 border-[1.5px] border-krem-200 bg-kartu p-3.5 text-base text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700" placeholder="Tulis catatan singkat" />
            {note.length > 0 ? <span className="-mt-2 text-right text-xs text-tinta-500">{note.length}/{NOTE_MAX}</span> : null}
          </div>

          {changed.length > 0 ? (
            <label className="flex min-h-11 items-start gap-2 rounded-r1-20 bg-kuning-100 p-3 text-sm text-kuning-900">
              <input type="checkbox" className="mt-0.5 h-5 w-5" checked={acceptPrices} onChange={(e) => setAcceptPrices(e.target.checked)} />
              <span>Saya sudah melihat perubahan harga di atas dan setuju dengan total terbaru.</span>
            </label>
          ) : null}

          <div className="flex items-center justify-between">
            <span className="text-lg font-bold text-tinta-900">{anyBlocked ? 'Total sementara' : 'Total'}</span>
            <span className="text-2xl font-bold leading-[29px] text-tinta-900">{rupiah1(total)}</span>
          </div>
          {anyBlocked ? (
            <p className="text-sm font-bold text-bahaya-600">
              Total belum final: produk yang tidak tersedia atau stoknya habis tidak dihitung. Hapus atau sesuaikan produk yang ditandai dulu.
            </p>
          ) : null}
          <div className="rounded-r1-20 bg-kuning-100 p-3.5 text-base leading-[19px] text-kuning-900">Belum ada pembayaran di sini. Setelah Pengurus mengonfirmasi, pembayaran dan pengambilan disepakati lewat WhatsApp.</div>

          <Tombol1 disabled={!canSubmit} onClick={submit} className="h-14 text-lg aria-disabled:text-tinta-500">
            {createOrder.isPending ? 'Mengirim...' : 'Kirim Pesanan'}
          </Tombol1>
          <Tombol1
            varian="teks"
            disabled={createOrder.isPending}
            onClick={() => setKosongkanBuka(true)}
          >
            Kosongkan keranjang
          </Tombol1>
          <DialogBahaya1
            buka={kosongkanBuka}
            onTutup={() => setKosongkanBuka(false)}
            judul="Kosongkan keranjang?"
            isi="Semua produk di keranjang akan dihapus."
            labelYa="Kosongkan"
            onYa={() => {
              clear();
              setKosongkanBuka(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

/** Mode baca-saja (anggota nonaktif): halaman tulis diganti keterangan. Pembungkus ini menjaga jumlah hook komponen asli tetap. */
export default function KeranjangPage() {
  const { bacaSaja } = useActiveMembership();
  return bacaSaja ? <LayarTulisDimatikan1 judul="Keranjang" /> : <KeranjangPageIsi />;
}
