import type { Metadata } from 'next';
import Link from 'next/link';
import { Compass } from 'lucide-react';
import { HeroAuth1, KartuAuth1, LayarAuth1, TautanTeks1 } from '@/components/auth-1/auth-1';

export const metadata: Metadata = { title: 'Halaman tidak ditemukan · RumahPilah' };

/** A14: halaman 404 bergaya aplikasi, memakai kerangka Auth 1.0 (hero hutan/900 + kartu putih) agar sama dengan layar masuk. */
export default function NotFound() {
  return (
    <LayarAuth1>
      <HeroAuth1 judul="Halaman tidak ditemukan" subjudul="Alamat yang Anda buka tidak ada, sudah dipindahkan, atau salah ketik." />
      <KartuAuth1>
        <div className="flex items-center gap-3 rounded-r1-20 bg-krem-50 p-4">
          <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-daun-100 text-hutan-700">
            <Compass className="h-6 w-6" />
          </span>
          <p className="text-sm text-tinta-700">
            <span className="block text-xs font-bold uppercase tracking-[0.6px] text-tinta-500">Galat 404</span>
            Periksa kembali alamatnya, atau kembali ke beranda.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex h-14 w-full items-center justify-center rounded-full bg-daun-600 px-6 text-[15px] font-bold text-white hover:bg-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
        >
          Kembali ke beranda
        </Link>
        <TautanTeks1 href="/pengetahuan">Lihat Pengetahuan</TautanTeks1>
      </KartuAuth1>
    </LayarAuth1>
  );
}
