import Link from 'next/link';
import { Banknote, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Shortcut to the bank-sampah settlement page, where petugas/pengurus adjust each anggota's rupiah amount. */
export function BankSampahLink({ className }: { className?: string }) {
  return (
    <Link
      href="/app/pendataan/setoran-bank"
      className={cn('flex items-center gap-3 rounded-lg bg-primary p-3.5 text-white shadow-sm transition-colors active:bg-primary-600', className)}
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white">
        <Banknote className="h-[18px] w-[18px]" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-bold text-white">Setoran Bank Sampah</p>
        <p className="text-xs text-white/80">Catat uang dari bank sampah &amp; ubah nominal tiap anggota.</p>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-white/80" />
    </Link>
  );
}
