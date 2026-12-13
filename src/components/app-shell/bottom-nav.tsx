'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { BookOpen, CalendarDays, History, Home, QrCode, Recycle, Rss, ShoppingBag, SquarePen, Trophy, UserPlus, Users } from 'lucide-react';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  href: string;
  icon: typeof Home;
  /** Prefix rute lain yang juga menandai tab ini aktif (mis. halaman detail di bawahnya). Tanpa ini, hanya `href` yang sama persis. */
  match?: string[];
}

interface NavFab {
  href: string;
  icon: typeof Home;
  label: string;
  /** Tampilkan label teks di bawah tombol tengah. */
  showLabel?: boolean;
}

// Hub (knowledge hub) isn't a separate bottom-nav item for any role — it's merged with FAQ
// into one "Panduan & FAQ" entry surfaced from each role's home quick-actions grid instead.
const NAV_BY_ROLE: Record<string, { items: NavItem[]; fab: NavFab }> = {
  PETUGAS: {
    items: [
      { label: 'Home', href: '/app', icon: Home },
      { label: 'Anggota', href: '/app/anggota', icon: Users },
      { label: 'Riwayat', href: '/app/riwayat', icon: History },
      { label: 'Feed', href: '/app/feed', icon: Rss }
    ],
    fab: { href: '/app/scan-qr', icon: QrCode, label: 'Catat Setoran' }
  },
  PENGURUS: {
    items: [
      { label: 'Home', href: '/app', icon: Home },
      { label: 'Anggota', href: '/app/anggota', icon: Users },
      { label: 'Feed', href: '/app/feed', icon: Rss },
      { label: 'Event', href: '/app/event', icon: CalendarDays }
    ],
    fab: { href: '/app/pendataan', icon: SquarePen, label: 'Catat Setoran' }
  },
  ANGGOTA: {
    items: [
      { label: 'Home', href: '/app', icon: Home },
      { label: 'Riwayat', href: '/app/riwayat', icon: History, match: ['/app/riwayat'] },
      { label: 'Pasar', href: '/app/pasar', icon: ShoppingBag, match: ['/app/pasar'] },
      // Komunitas = tab Feed dan Event. Halaman detail/compose Feed tetap berada di /app/feed/*.
      { label: 'Komunitas', href: '/app/komunitas', icon: Users, match: ['/app/komunitas', '/app/feed', '/app/event'] }
    ],
    fab: { href: '/app/setor', icon: Recycle, label: 'Setor', showLabel: true }
  },
  NONE: {
    items: [
      { label: 'Home', href: '/app', icon: Home },
      { label: 'Peringkat', href: '/app/peringkat', icon: Trophy },
      { label: 'Hub', href: '/app/pengetahuan', icon: BookOpen }
    ],
    fab: { href: '/app/gabung-komunitas', icon: UserPlus, label: 'Gabung Komunitas' }
  }
};

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();

  const { membership } = useActiveMembership();
  const { data: session, status } = useSession();
  // UR20: selama sesi (dan keanggotaan) belum terbaca, tampilkan kerangka; jangan jatuh ke menu peran NONE (Home/Peringkat/Hub).
  // RGS04: saat sesi yang sudah ada sedang diperbarui (status sempat 'loading'), menu lama tetap dipasang supaya fokus tidak hilang.
  if (status === 'loading' && !session) {
    return (
      <nav
        aria-busy="true"
        aria-label="Memuat menu"
        className="fixed inset-x-0 bottom-0 z-40 mx-auto flex h-[72px] max-w-md items-center justify-evenly border-t border-border bg-card/95 px-3 backdrop-blur"
      >
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex w-12 flex-col items-center gap-1.5">
            <div className="h-5 w-5 animate-pulse rounded-md bg-surface" />
            <div className="h-2 w-8 animate-pulse rounded bg-surface" />
          </div>
        ))}
      </nav>
    );
  }
  const config = NAV_BY_ROLE[membership?.role ?? 'NONE'];
  const splitAt = Math.ceil(config.items.length / 2);
  const [left, right] = [config.items.slice(0, splitAt), config.items.slice(splitAt)];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto flex h-[72px] max-w-md items-center border-t border-border bg-card/95 px-3 backdrop-blur">
      {/* Split into two independently-justified halves (instead of one 5-item justify-between
          row) so no nav item ever lands exactly at the horizontal center — that's where the
          absolutely-positioned FAB sits, and an odd item count previously put the middle item
          (e.g. "Feed") right underneath it. */}
      <div className="flex flex-1 items-center justify-evenly pr-7">
        {left.map((item) => (
          <NavButton key={item.href} item={item} active={isActive(pathname, item)} />
        ))}
      </div>
      <button
        onClick={() => router.push(config.fab.href)}
        aria-label={config.fab.label}
        className="absolute left-1/2 top-[-22px] flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full bg-brand-gradient text-white shadow-lg"
      >
        <config.fab.icon className="h-6 w-6" />
      </button>
      {config.fab.showLabel ? (
        <span aria-hidden className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 text-[11px] font-semibold text-primary">
          {config.fab.label}
        </span>
      ) : null}
      <div className="flex flex-1 items-center justify-evenly pl-7">
        {right.map((item) => (
          <NavButton key={item.href} item={item} active={isActive(pathname, item)} />
        ))}
      </div>
    </nav>
  );
}

function isActive(pathname: string, item: NavItem) {
  if (pathname === item.href) return true;
  return (item.match ?? []).some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function NavButton({ item, active }: { item: NavItem; active: boolean }) {
  return (
    // UR06: tinggi minimal 44px dan lebar mengikuti label (dulu 48x41 dan "Komunitas" meluap dari item 48px).
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-h-11 min-w-12 flex-col items-center justify-center gap-1 whitespace-nowrap px-1 text-[11px] font-semibold',
        active ? 'text-primary' : 'text-muted'
      )}
    >
      <item.icon className="h-5 w-5" strokeWidth={2.2} />
      {item.label}
    </Link>
  );
}
