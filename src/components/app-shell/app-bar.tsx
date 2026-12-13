'use client';

import { useRouter } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AppBarProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  action?: React.ReactNode;
  className?: string;
}

export function AppBar({ title, subtitle, onBack, action, className }: AppBarProps) {
  const router = useRouter();

  return (
    <div className={cn('flex items-center gap-3 border-b border-border bg-card px-4 py-3', className)}>
      <button
        onClick={onBack ?? (() => router.back())}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-ink hover:bg-surface before:absolute before:-inset-1 before:content-['']"
        aria-label="Kembali"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <div className="flex-1">
        <h2 className="font-display text-base font-bold leading-tight text-ink">{title}</h2>
        {subtitle ? <p className="text-xs text-muted">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}
