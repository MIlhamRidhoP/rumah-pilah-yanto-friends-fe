import type { Metadata } from 'next';
import Link from 'next/link';
import { HeroAuth1, KartuAuth1, LayarAuth1, TombolOutlineAuth1 } from '@/components/auth-1/auth-1';

export const metadata: Metadata = { title: 'Halaman tidak ditemukan · RumahPilah' };

/** A14: halaman 404 bergaya aplikasi; kini memakai kerangka Auth 1.0 (Hero hijau + kartu, tombol utama daun/600 dan outline). */
export default function NotFound() {
  return (
    <LayarAuth1>
      <HeroAuth1 judul="Halaman tidak ditemukan" subjudul="Alamat yang Anda buka tidak ada, sudah dipindahkan, atau salah ketik." />
      <KartuAuth1>
        <Link
          href="/"
          className="inline-flex h-14 w-full items-center justify-center rounded-full bg-daun-600 px-6 text-[15px] font-bold text-white transition-colors hover:bg-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
        >
          Kembali ke beranda
        </Link>
        <TombolOutlineAuth1 href="/pengetahuan">Lihat Pengetahuan</TombolOutlineAuth1>
      </KartuAuth1>
    </LayarAuth1>
  );
}
