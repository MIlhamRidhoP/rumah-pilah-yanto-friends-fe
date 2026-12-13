import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * A23: satu tombol kembali untuk semua halaman auth. Selalu di pojok kiri atas header gradien, bentuk dan ukuran sama, dengan nama
 * aksesibel (sebelumnya posisi, bentuk, dan warna berbeda di tiap halaman; halaman verifikasi email meletakkannya di luar kartu).
 * UR01: target sentuh 44px.
 */
export function AuthBackLink({ href, label = 'Kembali', className }: { href: string; label?: string; className?: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={cn(
        'relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-white/15 backdrop-blur-sm transition-transform hover:-translate-x-0.5 hover:bg-white/25 active:scale-90',
        className
      )}
    >
      <ArrowLeft className="h-[18px] w-[18px] text-white" />
    </Link>
  );
}
