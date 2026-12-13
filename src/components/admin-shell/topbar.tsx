'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { ChevronRight, LogOut } from 'lucide-react';
import { AdminSearch } from '@/components/admin-shell/admin-search';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { logout } from '@/lib/session-end';
import { initialsOf } from '@/lib/utils';
import { NAV_ITEMS_FLAT } from '@/components/admin-shell/nav-items';

/** UR23: judul topbar dari satu sumber (nav-items.ts), termasuk subhalaman (mis. /admin/komunitas/:id -> Komunitas). */
function titleFor(pathname: string): string {
  const item = NAV_ITEMS_FLAT.find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
  return item?.label ?? 'Dashboard';
}

export function AdminTopbar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const confirm = useConfirm();
  const title = titleFor(pathname);

  async function handleSignOut() {
    const { confirmed } = await confirm({
      title: 'Keluar dari perangkat ini?',
      description: 'Hanya sesi di perangkat ini yang ditutup. Perangkat lain tetap aktif.',
      destructive: true,
      confirmLabel: 'Keluar'
    });
    // Keputusan tim No. 30: keluar dari satu perangkat saja secara default.
    if (confirmed) void logout('/', 'device');
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-6 border-b border-border bg-card px-6">
      <div className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-muted">
        Admin <ChevronRight className="h-3.5 w-3.5 text-border" /> <span className="text-ink">{title}</span>
      </div>
      <div className="flex flex-1 justify-center">
        <AdminSearch />
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {/* UD12: nama admin membuka Pengaturan > Profil (akun sendiri). */}
        <Link
          href="/admin/pengaturan"
          title="Profil dan keamanan akun"
          className="flex items-center gap-2 rounded-lg border border-border py-1.5 pl-1.5 pr-2.5 transition-colors hover:bg-surface"
        >
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-gradient text-[10px] font-bold text-white">
            {initialsOf(session?.user?.name)}
          </div>
          <span className="text-sm text-ink-2">{session?.user?.name}</span>
        </Link>
        <button
          onClick={handleSignOut}
          className="flex h-9 w-9 items-center justify-center rounded-full text-ink hover:bg-surface"
          aria-label="Keluar"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
