'use client';

import { useState, type ReactNode } from 'react';

/** Gambar hiasan yang mengisi wadahnya. Isi cadangan (inisial atau ikon) tampil bila alamat kosong atau gambar gagal dimuat. */
export function GambarAtau({ url, children }: { url?: string | null; children: ReactNode }) {
  const [gagal, setGagal] = useState<string | null>(null);
  if (!url || gagal === url) return <>{children}</>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className="h-full w-full object-cover" onError={() => setGagal(url)} />;
}
