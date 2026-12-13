'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BarChart3, BookOpen, CalendarRange, Coins, Gift, LayoutDashboard, Receipt, Recycle, Search, Settings, ShieldAlert, Trophy, UserCog, Users2 } from 'lucide-react';

/**
 * Pencarian halaman di header Admin 1.0 (node 248768). Salinan gaya `r1` dari `components/admin-shell/admin-search.tsx` supaya rute 1.0
 * tidak bergantung pada shell lama; logika dan daftar halaman sama (daftar disalin dari nav-items.ts lama, perilaku tidak diubah).
 */
const HALAMAN: { label: string; href: string; icon: typeof LayoutDashboard }[] = [
  { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Pengguna', href: '/admin/pengguna', icon: UserCog },
  { label: 'Komunitas', href: '/admin/komunitas', icon: Users2 },
  { label: 'Katalog Item Sampah', href: '/admin/katalog', icon: Recycle },
  { label: 'Transaksi', href: '/admin/transaksi', icon: Receipt },
  { label: 'Katalog Hadiah', href: '/admin/hadiah', icon: Gift },
  { label: 'Moderasi Konten', href: '/admin/moderasi', icon: ShieldAlert },
  { label: 'Pengetahuan', href: '/admin/hub', icon: BookOpen },
  { label: 'Event Global', href: '/admin/event', icon: CalendarRange },
  { label: 'Laporan', href: '/admin/laporan', icon: BarChart3 },
  { label: 'Papan Peringkat', href: '/admin/peringkat', icon: Trophy },
  { label: 'Aturan Poin', href: '/admin/aturan-poin', icon: Coins },
  { label: 'Pengaturan', href: '/admin/pengaturan', icon: Settings }
];

export function CariHalaman() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  // UD26: tampilkan pintasan sesuai OS (⌘K di Mac, Ctrl K di lainnya); keduanya tetap berfungsi.
  const [shortcut, setShortcut] = useState('Ctrl K');
  useEffect(() => {
    if (/Mac|iPhone|iPad/i.test(navigator.userAgent)) setShortcut('⌘K');
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return HALAMAN.filter((item) => item.label.toLowerCase().includes(q)).slice(0, 6);
  }, [query]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        inputRef.current?.blur();
        setOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function goTo(href: string) {
    router.push(href);
    setQuery('');
    setOpen(false);
    inputRef.current?.blur();
  }

  return (
    <div className="relative w-full max-w-[460px]">
      <Search className="pointer-events-none absolute left-[14px] top-1/2 h-6 w-6 -translate-y-1/2 text-white" aria-hidden="true" />
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) {
            e.preventDefault();
            goTo(results[0].href);
          }
        }}
        placeholder="Cari halaman..."
        aria-label="Cari halaman"
        className="h-11 w-full rounded-r1-12 bg-hutan-700 pl-12 pr-20 text-sm text-white placeholder:text-hutan-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-limau-400 focus-visible:ring-offset-2 focus-visible:ring-offset-hutan-900"
      />
      <kbd className="pointer-events-none absolute right-[14px] top-1/2 -translate-y-1/2 text-xs font-medium text-hutan-100">{shortcut}</kbd>
      {open && results.length > 0 ? (
        <div className="absolute left-0 right-0 top-[52px] z-50 overflow-hidden rounded-r1-12 bg-kartu shadow-r1-kartu">
          {results.map((item, i) => (
            <button
              key={item.href}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => goTo(item.href)}
              className={`flex h-11 w-full items-center gap-2.5 px-3 text-left text-sm text-tinta-900 hover:bg-krem-50${i === 0 ? ' bg-krem-50' : ''}`}
            >
              <item.icon className="h-4 w-4 text-hutan-700" aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
