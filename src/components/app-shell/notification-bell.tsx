'use client';

import Link from 'next/link';
import { Bell } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { cn } from '@/lib/utils';

/**
 * Keputusan tim No. 88: tombol lonceng notifikasi dengan lencana angka belum dibaca.
 * Memakai prefix queryKey `['notifications', ...]` agar otomatis segar saat halaman notifikasi menandai dibaca.
 */
export function NotificationBellLink({ variant = 'light', className }: { variant?: 'light' | 'dark'; className?: string }) {
  const api = useApi();
  const { status } = useSession();

  const { data } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => api<{ unreadCount: number }>('/notifications', { query: { page: 1, pageSize: 1 } }),
    enabled: status === 'authenticated',
    refetchInterval: 60_000
  });

  const unread = data?.unreadCount ?? 0;
  const label = unread > 0 ? `Notifikasi (${unread} belum dibaca)` : 'Notifikasi';

  return (
    <Link
      href="/app/notifikasi"
      aria-label={label}
      className={cn(
        'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors',
        variant === 'dark' ? 'bg-white/20 hover:bg-white/30' : 'bg-card shadow-sm hover:bg-surface',
        className
      )}
    >
      <Bell className={cn('h-5 w-5', variant === 'dark' ? 'text-white' : 'text-ink')} />
      {unread > 0 ? (
        <span
          aria-hidden="true"
          className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-extrabold leading-none text-white shadow-sm"
        >
          {unread > 99 ? '99+' : unread}
        </span>
      ) : null}
    </Link>
  );
}
