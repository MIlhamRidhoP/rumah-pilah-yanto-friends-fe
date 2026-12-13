'use client';

import { MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Tombol WhatsApp. `waUrl` kosong (nomor tidak ada) = tombol disembunyikan sepenuhnya. Tautan dari server hanya berbentuk https://wa.me/<angka>. */
export function WaButton({ waUrl, label, text }: { waUrl: string | null | undefined; label: string; text?: string }) {
  if (!waUrl || !/^https:\/\/wa\.me\/[0-9]{9,15}$/.test(waUrl)) return null;
  // UA18: pesan awal (mis. nomor pesanan) lewat ?text= supaya penerima langsung tahu konteksnya.
  const href = text ? `${waUrl}?text=${encodeURIComponent(text)}` : waUrl;
  return (
    <Button asChild variant="outline" className="h-11 w-full">
      <a href={href} target="_blank" rel="noopener noreferrer">
        <MessageCircle className="mr-2 h-4 w-4" aria-hidden="true" />
        {label}
      </a>
    </Button>
  );
}
