'use client';

import * as React from 'react';
import { Tema1 } from '@/components/tema-1/tema-1';
import { Tombol1 } from './elemen';

/** Ilustrasi "tanpa sinyal" (node 71040): lingkaran daun/100 200 px, tiga busur dan titik sinyal hutan/900, coretan miring. */
function IlustrasiTanpaSinyal({ coretan }: { coretan: boolean }) {
  return (
    <svg width="200" height="200" viewBox="0 0 200 200" fill="none" aria-hidden="true" className="shrink-0">
      <circle cx="100" cy="100" r="100" className="fill-daun-100" />
      <g className="stroke-hutan-900" strokeWidth="5" strokeLinecap="round">
        <path d="M44 84Q100 42 156 84" />
        <path d="M62 106Q100 79 138 106" />
        <path d="M80 128Q100 113 120 128" />
      </g>
      <circle cx="100" cy="149" r="7" className="fill-hutan-900" />
      {coretan ? <path d="M56 50L146 162" className="stroke-hutan-900" strokeWidth="6" strokeLinecap="round" /> : null}
    </svg>
  );
}

/** Indikator memuat 48 (node 71067): lintasan hutan/100 dan busur daun/600. */
function IndikatorMemuat() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className="animate-spin motion-reduce:animate-none">
      <circle cx="24" cy="24" r="17.5" className="stroke-hutan-100" strokeWidth="5" />
      <path d="M24 6.5A17.5 17.5 0 0 1 41.5 24" className="stroke-daun-600" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Offline 1.0: "Tidak ada koneksi" (node 71039) dan "Menyambung ulang" (node 71053). "Coba lagi" memeriksa jaringan lalu memuat ulang
 * halaman yang diminta; saat jaringan kembali sendiri (peristiwa `online`) halaman dimuat ulang otomatis.
 */
export function LayarOffline1() {
  const [menyambung, setMenyambung] = React.useState(false);

  React.useEffect(() => {
    const muatUlang = () => window.location.reload();
    window.addEventListener('online', muatUlang);
    return () => window.removeEventListener('online', muatUlang);
  }, []);

  async function cobaLagi() {
    setMenyambung(true);
    const mulai = Date.now();
    try {
      await fetch(`/manifest.json?cek=${Date.now()}`, { cache: 'no-store' });
      window.location.reload();
    } catch {
      // Beri waktu agar keadaan "Menyambung ulang" sempat terbaca sebelum kembali.
      setTimeout(() => setMenyambung(false), Math.max(0, 1200 - (Date.now() - mulai)));
    }
  }

  return (
    <Tema1 className="flex min-h-screen items-center justify-center bg-krem-50">
      <main className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-8 text-center" aria-busy={menyambung || undefined}>
        {menyambung ? (
          <>
            <IlustrasiTanpaSinyal coretan={false} />
            <IndikatorMemuat />
          </>
        ) : (
          <IlustrasiTanpaSinyal coretan />
        )}
        <h1 className="text-[28px] font-bold leading-tight text-tinta-900">{menyambung ? 'Menyambung ulang' : 'Tidak ada koneksi'}</h1>
        <p role="status" className="text-base text-tinta-500">
          {menyambung ? 'Mohon tunggu sebentar. Draf Anda tetap aman di HP.' : 'Draf Anda tetap tersimpan di HP. Sambungkan internet lalu coba lagi.'}
        </p>
        <Tombol1 className="mt-2 h-14 text-lg" disabled={menyambung} onClick={cobaLagi}>
          {menyambung ? 'Menyambung...' : 'Coba lagi'}
        </Tombol1>
      </main>
    </Tema1>
  );
}
