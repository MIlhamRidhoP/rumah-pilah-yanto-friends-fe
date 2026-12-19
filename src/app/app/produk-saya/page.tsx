'use client';

import { useRouter } from 'next/navigation';
import { Store } from 'lucide-react';
import { AppBarDetail1, Kartu1, rupiah1 } from '@/components/anggota-1/umum';
import { Foto1 } from '@/components/anggota-1/pasar';
import { Banner1, KeadaanGagal1, KeadaanKosong1, Lencana1, MemuatBaris1 } from '@/components/pwa-1/elemen';
import { PRODUCT_STATUS_LABEL } from '@/components/pasar/labels';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useMyProducts } from '@/hooks/use-market';

/** Produk saya: hanya baca untuk anggota pemilik. Produk dikelola Pengurus komunitas. */
export default function ProdukSayaPage() {
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useMyProducts();
  const items = data ?? [];
  const { memberships } = useActiveMembership();
  // Audit L14: Pengurus tidak diminta menghubungi Pengurus; ia sendiri yang mengelola produk.
  const pengurus = memberships.some((m) => m.role === 'PENGURUS');
  return (
    <div>
      <AppBarDetail1 judul="Produk Saya" onKembali={() => router.push('/app/akun')} />
      <div className="flex flex-col gap-3.5 px-5 pb-8 pt-1">
        <Banner1 varian="info">{pengurus ? 'Ubah harga, stok, atau tayangkan produk lewat menu Kelola Pasar.' : 'Produk ini dikelola Pengurus komunitasmu. Hubungi Pengurus untuk mengubah harga, stok, atau menayangkannya.'}</Banner1>
        {isLoading ? <MemuatBaris1 jumlah={2} tinggi={96} label="Memuat produk" /> : null}
        {isError ? <KeadaanGagal1 judul="Produk belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void refetch()} /> : null}
        {!isLoading && !isError && items.length === 0 ? (
          <KeadaanKosong1 ikon={<Store className="h-6 w-6 text-daun-600" aria-hidden="true" />} judul="Belum ada produk atas namamu" keterangan="Produk yang dicatat Pengurus atas namamu akan muncul di sini." />
        ) : null}
        {items.map((p) => (
          <Kartu1 key={p.id} className="flex gap-3 p-3.5">
            <Foto1 url={p.photoUrl} nama={p.name} kategori="PILAHAN" className="h-16 w-16 rounded-r1-16" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h3 className="line-clamp-2 break-words text-base font-bold text-tinta-900">{p.name}</h3>
              <p className="text-base font-bold text-hutan-700">
                {rupiah1(Number(p.price))}/{p.unit}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Lencana1 varian={p.status === 'ACTIVE' ? 'terverifikasi' : 'netral'}>{PRODUCT_STATUS_LABEL[p.status]}</Lencana1>
                <span className="text-sm text-tinta-500">Stok {p.stock}</span>
                <span className="text-sm text-tinta-500">{p.komunitasName}</span>
              </div>
            </div>
          </Kartu1>
        ))}
      </div>
    </div>
  );
}
