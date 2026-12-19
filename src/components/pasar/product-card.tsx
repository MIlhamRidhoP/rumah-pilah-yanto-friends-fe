'use client';

import { ImageOff } from 'lucide-react';

/** Foto produk (atau penanda kosong). Alamat gambar berasal dari server (media milik sistem); nama dirender sebagai teks. */
export function ProductPhoto({ url, name, className = 'h-20 w-20' }: { url: string | null; name: string; className?: string }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={name} loading="lazy" className={`${className} shrink-0 rounded-r1-12 object-cover`} />
  ) : (
    <div className={`${className} flex shrink-0 items-center justify-center rounded-r1-12 bg-krem-200 text-tinta-500`} aria-hidden="true">
      <ImageOff className="h-6 w-6" />
    </div>
  );
}
