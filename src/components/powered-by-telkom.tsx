import { cn } from '@/lib/utils';

/** "Didukung oleh Telkom Indonesia" footer, rendered inside the auth card. */
export function PoweredByTelkom({ className }: { className?: string }) {
  return (
    <div className={cn('mt-6 flex flex-col items-center gap-2 border-t border-border/70 pb-6 pt-5', className)}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Didukung oleh</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/logo-telkom-indonesia.png" alt="Telkom Indonesia" className="h-11 w-auto opacity-80" />
    </div>
  );
}
