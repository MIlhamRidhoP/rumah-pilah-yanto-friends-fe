'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Leaf } from 'lucide-react';
import { CartButton } from '@/components/pasar/cart-button';
import { CATEGORY_LABEL, MARKET_CATEGORIES } from '@/components/pasar/labels';
import { QtyStepper } from '@/components/pasar/qty-stepper';
import { IlustrasiDaun1, KeadaanGagal1, KeadaanKosong1, MemuatBaris1, Tombol1 } from '@/components/pwa-1/elemen';
import { DialogKonfirmasi1 } from '@/components/pwa-1/sheet';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useMarketProduct, useMarketProducts } from '@/hooks/use-market';
import { ApiError } from '@/lib/api-client';
import { MAX_CART_QTY, cartCount, useCart } from '@/lib/market-cart';
import { cn } from '@/lib/utils';
import type { MarketProductCategory, MarketProductSummary } from '@green-community/types';
import { BagianNonaktif1 } from './nonaktif';
import { AppBarDetail1, rupiah1 } from './umum';
import { TautanPesananSaya1 } from './pesanan-saya';


/** Gradasi kategori sebagai latar thumbnail dan foto detail (node 19757 dan 19777); foto produk tampil di atasnya (fit). */
const LATAR_KATEGORI: Record<MarketProductCategory, string> = {
  OLAHAN: 'bg-gradient-to-b from-daun-100 to-limau-100',
  PILAHAN: 'bg-gradient-to-b from-langit-100 to-krem-200'
};

export function Foto1({ url, nama, kategori, className, besar }: { url: string | null; nama: string; kategori: MarketProductCategory; className: string; besar?: boolean }) {
  return (
    <span className={cn('relative flex shrink-0 items-center justify-center overflow-hidden', LATAR_KATEGORI[kategori], className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={nama} loading="lazy" className="h-full w-full object-contain" />
      ) : (
        <span aria-hidden="true" className="flex flex-col items-center gap-2 text-hutan-700">
          <Leaf className="h-6 w-6" />
          {besar ? <span className="text-xs font-bold">Belum ada foto</span> : null}
        </span>
      )}
    </span>
  );
}

/** Lencana "Dari olahan" (node 148143 dan 146565): limau/100, teks limau/900, 14/700. Tampil bila produk bertanda fromProcessing. */
function LencanaDariOlahan1({ className }: { className: string }) {
  return <span className={cn('inline-flex rounded-full bg-limau-100 text-sm font-bold leading-[17px] text-limau-900', className)}>Dari olahan</span>;
}

/** Kartu produk (node 19756): putih bergaris krem/200 radius 20, padding 12, jarak 14, thumbnail 104, nama 18/700, harga 20/700, lencana stok. */
function KartuProduk1({ p }: { p: MarketProductSummary }) {
  return (
    <Link href={`/app/pasar/${p.id}`} className="flex min-h-[131px] gap-3.5 rounded-r1-20 border border-krem-200 bg-kartu p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
      <Foto1 url={p.photoUrl} nama={p.name} kategori={p.category} className="h-[104px] w-[104px] self-center rounded-r1-16" />
      <span className="flex min-h-[105px] min-w-0 flex-1 flex-col justify-center gap-1.5">
        <span className={cn('line-clamp-2 break-words text-lg font-bold leading-[22px]', p.soldOut ? 'text-tinta-500' : 'text-tinta-900')}>{p.name}</span>
        <span className="text-xl font-bold leading-6 text-hutan-700">
          {rupiah1(p.price)}
          {p.unit ? ` / ${p.unit}` : ''}
        </span>
        <span className="flex flex-wrap gap-1.5">
          <span className={cn('inline-flex rounded-full px-2.5 py-1 text-sm font-bold leading-[17px]', p.soldOut ? 'bg-krem-200 text-tinta-500' : 'bg-daun-100 text-hutan-700')}>{p.soldOut ? 'Stok habis' : `Sisa ${p.stock}`}</span>
          {p.fromProcessing ? <LencanaDariOlahan1 className="px-2.5 py-1" /> : null}
        </span>
      </span>
    </Link>
  );
}

/** Kerangka kartu (node 147921): putih radius 24 bergaris krem/200, padding 12, blok 96 radius 14 dan dua bilah. */
function KartuMemuat1() {
  return (
    <div className="flex h-[170px] flex-col gap-2.5 rounded-r1-24 border border-krem-200 bg-kartu p-3">
      <div className="h-24 rounded-[14px] bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-3.5 w-[120px] rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-3.5 w-16 rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
    </div>
  );
}

/** Chip kategori Pasar (node 19748/19750): tinggi 48, padding 13, huruf 16/700; aktif hutan/900, biasa putih bergaris 1,5 krem/200. */
export function ChipKategori1({ aktif, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { aktif?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={aktif}
      className={cn(
        'inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full px-[13px] text-base font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
        aktif ? 'bg-hutan-900 text-white' : 'border-[1.5px] border-krem-200 bg-kartu text-tinta-900',
        className
      )}
      {...props}
    />
  );
}

/** Pasar / Katalog, Memuat, Kosong, Gagal (frame 19739, 19828, 19917, 20006). Chip "Dari olahan" mengirim fromProcessing=true ke BE. */
export function PasarAnggota1({ lihatSaja = false }: { lihatSaja?: boolean }) {
  const { membership, bacaSaja } = useActiveMembership();
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');
  const [kategori, setKategori] = useState<MarketProductCategory | undefined>(undefined);
  // Chip "Dari olahan" (frame 148103) mengirim fromProcessing=true ke BE (bukan filter kategori); hasil dikelompokkan dalam satu bagian.
  const [dariOlahan, setDariOlahan] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setQ(input.trim()), 300);
    return () => clearTimeout(t);
  }, [input]);
  const { data, isLoading, isError, error, refetch } = useMarketProducts(membership?.komunitasId, { q, category: kategori, fromProcessing: dariOlahan });
  const isiKeranjang = cartCount(useCart().cart);
  const items = data?.items ?? [];
  const bagian: { c: MarketProductCategory | 'DARI_OLAHAN'; judul: string; isi: MarketProductSummary[] }[] = dariOlahan
    ? items.length > 0 ? [{ c: 'DARI_OLAHAN', judul: 'Dari olahan', isi: items }] : []
    : MARKET_CATEGORIES.filter((c) => !kategori || kategori === c).map((c) => ({ c, judul: CATEGORY_LABEL[c], isi: items.filter((p) => p.category === c) })).filter((b) => b.isi.length > 0);

  return (
    <div>
      <header className="flex items-center justify-between bg-krem-50 px-5 pb-3 pt-4">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold leading-[27px] text-tinta-900">Pasar</h1>
          <p className="mt-0.5 truncate text-base leading-[19px] text-tinta-500">{membership?.komunitasName}</p>
        </div>
        {/* Desain 19739 tanpa ikon keranjang; ikon hanya muncul bila keranjang berisi agar Keranjang tetap terjangkau (keputusan maestro 7 Des). */}
        {isiKeranjang > 0 && !lihatSaja ? <CartButton /> : null}
      </header>
      <div className="flex flex-col gap-2.5 px-5 pb-8 pt-1">
        {!membership ? (
          <KeadaanKosong1
            judul="Bergabung ke komunitas dulu"
            keterangan="Pasar menampilkan produk dari komunitas Anda. Gabung ke sebuah komunitas untuk melihatnya."
            aksi={
              <Link href="/app/gabung-komunitas" className="inline-flex h-[52px] w-full items-center justify-center rounded-full bg-daun-600 px-6 text-[15px] font-bold text-white">
                Gabung Komunitas
              </Link>
            }
          />
        ) : bacaSaja ? (
          <BagianNonaktif1 />
        ) : (
          <>
            {lihatSaja ? null : <TautanPesananSaya1 />}
            <div className="flex h-[52px] items-center rounded-r1-24 border-[1.5px] border-krem-200 bg-kartu px-4 focus-within:ring-2 focus-within:ring-hutan-700">
              <input type="search" aria-label="Cari produk komunitas" placeholder="Cari produk komunitas" maxLength={100} value={input} onChange={(e) => setInput(e.target.value)} className="h-full min-w-0 flex-1 bg-transparent text-base text-tinta-900 outline-none placeholder:text-tinta-500" />
            </div>
            <div role="group" aria-label="Filter kategori" className="flex flex-wrap gap-2">
              <ChipKategori1 aktif={!kategori && !dariOlahan} onClick={() => { setKategori(undefined); setDariOlahan(false); }}>
                Semua
              </ChipKategori1>
              <ChipKategori1 aktif={dariOlahan} onClick={() => { setKategori(undefined); setDariOlahan(true); }}>
                Dari olahan
              </ChipKategori1>
              {MARKET_CATEGORIES.map((c) => (
                <ChipKategori1 key={c} aktif={kategori === c && !dariOlahan} onClick={() => { setKategori(c); setDariOlahan(false); }}>
                  {CATEGORY_LABEL[c]}
                </ChipKategori1>
              ))}
            </div>
            {isLoading ? (
              <div role="status" aria-busy="true" className="mt-1 flex flex-col gap-3">
                <span className="sr-only">Memuat produk</span>
                <KartuMemuat1 />
                <KartuMemuat1 />
                <KartuMemuat1 />
              </div>
            ) : null}
            {isError ? (
              <div className="mt-1">
                <KeadaanGagal1 besar judul="Produk belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." galat={error} onCobaLagi={() => void refetch()} />
              </div>
            ) : null}
            {!isLoading && !isError && items.length === 0 ? (
              <div className="mt-1">
                <KeadaanKosong1
                  besar
                  ikon={<IlustrasiDaun1 />}
                  judul={q || kategori || dariOlahan ? 'Produk tidak ditemukan' : 'Rak pasar masih kosong'}
                  keterangan={q || kategori || dariOlahan ? 'Coba kata kunci atau kategori lain.' : 'Pengurus belum memajang produk. Singgah lagi nanti ya.'}
                />
              </div>
            ) : null}
            {!isError
              ? bagian.map((b) => (
                  <section key={b.c} className="flex flex-col gap-2.5">
                    <h2 className="text-xl font-bold leading-6 text-tinta-900">{b.judul}</h2>
                    <div className="flex flex-col gap-3">
                      {b.isi.map((p) => (
                        <KartuProduk1 key={p.id} p={p} />
                      ))}
                    </div>
                  </section>
                ))
              : null}
            {(data?.total ?? 0) > items.length ? <p className="text-center text-xs text-tinta-500">Menampilkan {items.length} dari {data?.total}. Persempit pencarian untuk hasil lain.</p> : null}
          </>
        )}
      </div>
    </div>
  );
}

/** Pasar detail / Ada stok, Stok habis (frame 20128, 20202). */
export function ProdukDetailAnggota1({ lihatSaja = false }: { lihatSaja?: boolean }) {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { memberships, bacaSaja } = useActiveMembership();
  const { cart, add, clear } = useCart();
  const { data: product, isLoading, isError, error, refetch } = useMarketProduct(params.id);
  const [qty, setQty] = useState(1);
  const [ganti, setGanti] = useState<null | (() => void)>(null);

  const membership = product ? memberships.find((m) => m.komunitasId === product.komunitasId) : undefined;
  // Petugas (menu Lainnya, "Pasar (lihat saja)") hanya melihat: tanpa jumlah dan keranjang walau juga punya keanggotaan ANGGOTA.
  const bisaBeli = !lihatSaja && memberships.some((m) => product && m.komunitasId === product.komunitasId && m.role === 'ANGGOTA');
  // Pengurus/Petugas di komunitas ini (BE hanya menerima pesanan dari keanggotaan berperan Anggota): teks penolakan disesuaikan (audit L14).
  const staf = memberships.some((m) => product && m.komunitasId === product.komunitasId && (m.role === 'PENGURUS' || m.role === 'PETUGAS'));
  const dikeranjang = cart.items.find((i) => i.productId === product?.id)?.qty ?? 0;
  const maksTambah = product ? Math.max(0, Math.min(MAX_CART_QTY, product.stock) - dikeranjang) : 0;

  // Audit L5: klik ganda cepat memakai jumlah/keranjang dari render yang sama dan menambah dua kali; tombol dikunci sesaat.
  const kunciTambah = useRef(false);
  function tambah(bersihkan = false) {
    if (!product || !membership) return;
    if (kunciTambah.current && !bersihkan) return;
    kunciTambah.current = true;
    setTimeout(() => {
      kunciTambah.current = false;
    }, 800);
    const komunitas = { id: product.komunitasId, name: membership.komunitasName };
    const item = { id: product.id, name: product.name, unit: product.unit, price: product.price, photoUrl: product.photoUrl };
    const jumlah = Math.min(qty, maksTambah);
    if (bersihkan) clear();
    const hasil = add(komunitas, item, jumlah, product.stock);
    if (!hasil.ok && hasil.reason === 'OTHER_KOMUNITAS') {
      setGanti(() => () => tambah(true));
      return;
    }
    if (hasil.ok) {
      const total = hasil.cart.items.find((i) => i.productId === product.id)?.qty ?? jumlah;
      toast.success(`${jumlah} ${product.unit} ditambahkan. Total di keranjang: ${total} ${product.unit}.`, { action: { label: 'Lihat Keranjang', onClick: () => router.push('/app/pasar/keranjang') } });
      setQty(1);
    } else if (hasil.reason === 'TOO_MANY_LINES') toast.error('Keranjang penuh (maksimal 20 produk berbeda)');
    else if (hasil.reason === 'NOT_READY') toast.error('Sesi belum siap. Coba lagi sebentar.');
    else toast.error('Jumlah tidak valid atau melebihi stok');
  }

  return (
    <div>
      <AppBarDetail1 judul="Detail Produk" onKembali={() => router.push('/app/pasar')} />
      <div className="flex flex-col gap-3.5 px-5 pb-8 pt-1">
        {bacaSaja ? <BagianNonaktif1 /> : null}
        {isLoading ? <MemuatBaris1 jumlah={2} tinggi={200} label="Memuat produk" /> : null}
        {isError ? (
          error instanceof ApiError && error.status === 404 ? (
            <KeadaanKosong1 judul="Produk tidak ditemukan" keterangan="Produk tidak ada atau sudah tidak tersedia." />
          ) : (
            <KeadaanGagal1 besar judul="Produk belum bisa dimuat" keterangan="Periksa sambungan internet Anda, lalu coba lagi." galat={error} onCobaLagi={() => void refetch()} />
          )
        ) : null}
        {product ? (
          <>
            <Foto1 url={product.photoUrl} nama={product.name} kategori={product.category} besar className="h-[250px] w-full rounded-[28px]" />
            <div className="flex gap-2">
              <span className="inline-flex rounded-full bg-krem-200 px-3 py-[5px] text-sm font-bold leading-[17px] text-tinta-500">{CATEGORY_LABEL[product.category]}</span>
              <span className={cn('inline-flex rounded-full px-3 py-[5px] text-sm font-bold leading-[17px]', product.soldOut ? 'bg-bahaya-100 text-bahaya-600' : 'bg-daun-100 text-hutan-700')}>{product.soldOut ? 'Stok habis' : `Sisa ${product.stock}`}</span>
              {product.fromProcessing ? <LencanaDariOlahan1 className="px-3 py-[5px]" /> : null}
            </div>
            <h2 className="break-words text-2xl font-bold leading-[29px] text-tinta-900">{product.name}</h2>
            <p className="text-xl font-bold leading-6 text-hutan-700">
              {rupiah1(product.price)}
              {product.unit ? ` per ${product.unit}` : ''}
            </p>
            {product.description ? <p className="whitespace-pre-line break-words text-base leading-[19px] text-tinta-700">{product.description}</p> : null}
            {lihatSaja ? null : <div className="rounded-r1-20 bg-kuning-100 p-3.5 text-base leading-[19px] text-kuning-900">Pembayaran, ongkos kirim, dan pengambilan disepakati langsung dengan Pengurus lewat WhatsApp setelah pesanan Anda dikonfirmasi.</div>}
            {bisaBeli ? (
              <>
                {!product.soldOut && maksTambah >= 1 ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-lg font-bold text-tinta-900">Jumlah</span>
                    <QtyStepper value={Math.min(qty, maksTambah)} onChange={setQty} max={maksTambah} label={product.name} />
                  </div>
                ) : product.soldOut ? (
                  <p role="alert" className="py-3 text-base font-bold text-bahaya-600">Stok habis. Coba lagi nanti.</p>
                ) : (
                  <p className="text-base text-tinta-500">Jumlah di keranjang Anda sudah sebanyak stok yang tersedia.</p>
                )}
                <Tombol1 disabled={product.soldOut || maksTambah < 1} onClick={() => tambah()} className="h-14 text-lg aria-disabled:bg-krem-200 aria-disabled:text-tinta-500">
                  {product.soldOut ? 'Stok habis' : dikeranjang > 0 ? 'Tambah lagi ke Keranjang' : 'Tambah ke Keranjang'}
                </Tombol1>
                {dikeranjang > 0 ? (
                  <p className="text-center text-sm text-tinta-500">
                    {dikeranjang} {product.unit} sudah di keranjang.{' '}
                    <Link href="/app/pasar/keranjang" className="inline-flex min-h-11 items-center font-bold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                      Lihat Keranjang
                    </Link>
                  </p>
                ) : null}
              </>
            ) : (
              <p role="note" className="text-base text-tinta-500">
                {bacaSaja
                  ? 'Pemesanan tidak tersedia: akun Anda dinonaktifkan Pengurus. Hubungi Pengurus.'
                  : lihatSaja
                  ? 'Pasar ini hanya untuk dilihat. Pemesanan lewat akun anggota.'
                  : staf
                    ? 'Pemesanan Pasar memakai keanggotaan Anggota. Pengurus dan Petugas mengelola Pasar lewat menu Kelola Pasar.'
                    : 'Hanya anggota komunitas ini yang dapat memesan.'}
              </p>
            )}
          </>
        ) : null}
      </div>
      <DialogKonfirmasi1
        buka={!!ganti}
        onTutup={() => setGanti(null)}
        judul="Ganti keranjang?"
        isi={`Keranjang Anda berisi produk dari ${cart.komunitasName ?? 'komunitas lain'}. Satu pesanan hanya untuk satu komunitas. Kosongkan keranjang dan tambahkan produk ini?`}
        labelYa="Kosongkan dan tambah"
        labelBatal="Batal"
        onYa={() => {
          const f = ganti;
          setGanti(null);
          f?.();
        }}
      />
    </div>
  );
}

