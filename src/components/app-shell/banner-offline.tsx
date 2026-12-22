'use client';

import { WifiOff } from 'lucide-react';
import { useOnline } from '@/hooks/use-online';

/**
 * Banner offline global (audit M4): tampil selama peramban tidak punya koneksi. Pengiriman yang tertunda tetap memakai kunci idempoten yang sama,
 * jadi pengguna diminta menunggu atau kembali online, bukan mengirim ulang dari awal.
 */
export function BannerOffline() {
  const online = useOnline();
  if (online) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] flex justify-center px-3 pt-[max(0.5rem,env(safe-area-inset-top))]"
    >
      <div className="pointer-events-auto flex max-w-md items-start gap-2 rounded-2xl bg-hutan-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
        <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Tidak ada koneksi. Data belum bisa dikirim atau dimuat. Jangan kirim ulang berkali-kali; coba lagi setelah koneksi kembali.</span>
      </div>
    </div>
  );
}
