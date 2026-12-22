'use client';

import * as React from 'react';
import Link from 'next/link';
import { TriangleAlert } from 'lucide-react';
import { HeroAuth1, KartuAuth1, LayarAuth1, TombolAuth1 } from '@/components/auth-1/auth-1';

/** Galat tak terduga di halaman mana pun: pengganti layar bawaan Next.js (hitam, berbahasa Inggris), dengan Coba lagi dan jalan pulang. */
export default function GalatHalaman({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <LayarAuth1>
      <HeroAuth1 judul="Terjadi kesalahan" subjudul="Halaman ini gagal dimuat. Data Anda aman; coba muat ulang." />
      <KartuAuth1>
        <div role="alert" className="flex items-center gap-3 rounded-r1-20 border border-bahaya-300 bg-bahaya-50 p-4">
          <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-bahaya-100 text-bahaya-600">
            <TriangleAlert className="h-6 w-6" />
          </span>
          <p className="text-sm text-tinta-700">
            Bila masalah berulang, hubungi pengurus komunitas Anda.
            {error.digest ? <span className="mt-1 block text-xs text-tinta-500">Kode galat: {error.digest}</span> : null}
          </p>
        </div>
        <TombolAuth1 onClick={reset}>Coba lagi</TombolAuth1>
        <Link
          href="/"
          className="inline-flex h-14 w-full items-center justify-center rounded-full border-[1.5px] border-daun-600 bg-kartu px-7 text-[15px] font-bold text-daun-600 hover:bg-krem-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
        >
          Kembali ke beranda
        </Link>
      </KartuAuth1>
    </LayarAuth1>
  );
}
