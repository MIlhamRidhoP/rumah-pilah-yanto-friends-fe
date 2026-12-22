'use client';

import { MessageCircle } from 'lucide-react';

/** Tombol WhatsApp 1.0 (Tombol / Outline, node 38640): tinggi 48, pil putih bergaris pasir/200, teks hutan/700. `waUrl` kosong (nomor tidak ada) = tombol disembunyikan sepenuhnya. Tautan dari server hanya berbentuk https://wa.me/<angka>. */
export function WaButton({ waUrl, label, text }: { waUrl: string | null | undefined; label: string; text?: string }) {
  if (!waUrl || !/^https:\/\/wa\.me\/[0-9]{9,15}$/.test(waUrl)) return null;
  // UA18: pesan awal (mis. nomor pesanan) lewat ?text= supaya penerima langsung tahu konteksnya.
  const href = text ? `${waUrl}?text=${encodeURIComponent(text)}` : waUrl;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-12 min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-full border border-pasir-200 bg-kartu px-7 text-[15px] font-bold text-hutan-700 transition-colors hover:bg-krem-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
    >
      <MessageCircle className="h-5 w-5" aria-hidden="true" />
      {label}
    </a>
  );
}
