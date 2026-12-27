'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BarChart3, BookOpen, CalendarRange, CircleAlert, Coins, Factory, Gift, HandCoins, LayoutDashboard, Receipt, Recycle, ScrollText, Search, Settings, ShieldAlert, Store, Trophy, UserCog, Users2 } from 'lucide-react';

interface Halaman {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  /** Kata lain yang juga ditemukan (nama lama atau istilah sehari-hari). */
  kata?: string;
  superAdmin?: boolean;
}

/**
 * Pencarian halaman di header Admin 1.0 (node 248768). Nama halaman sama dengan menu samping (`susunKelompok` di shell-1.tsx);
 * tambahkan di sini juga bila menu bertambah.
 */
const HALAMAN: Halaman[] = [
  { label: 'Dasbor', href: '/admin/dashboard', icon: LayoutDashboard, kata: 'dashboard beranda' },
  { label: 'Antrean tindakan', href: '/admin/antrean', icon: CircleAlert, kata: 'antrian anomali menunggu' },
  { label: 'Laporan', href: '/admin/laporan', icon: BarChart3, kata: 'ekspor unduh' },
  { label: 'Jejak audit', href: '/admin/jejak-audit', icon: ScrollText, kata: 'log riwayat', superAdmin: true },
  { label: 'Komunitas', href: '/admin/komunitas', icon: Users2, kata: 'pendaftaran tps' },
  { label: 'Pengguna dan peran', href: '/admin/pengguna', icon: UserCog, kata: 'akun admin' },
  { label: 'Setoran', href: '/admin/transaksi', icon: Receipt, kata: 'transaksi verifikasi' },
  { label: 'Katalog dan harga', href: '/admin/katalog', icon: Recycle, kata: 'item jenis sampah' },
  { label: 'Penjualan', href: '/admin/penjualan', icon: HandCoins, kata: 'jual' },
  { label: 'Pasar', href: '/admin/pasar', icon: Store, kata: 'produk pesanan' },
  { label: 'Pengolahan', href: '/admin/pengolahan', icon: Factory, kata: 'olahan kompos' },
  { label: 'Hadiah dan penukaran', href: '/admin/hadiah', icon: Gift, kata: 'katalog hadiah' },
  { label: 'Event', href: '/admin/event', icon: CalendarRange, kata: 'acara global' },
  { label: 'Feed dan moderasi', href: '/admin/moderasi', icon: ShieldAlert, kata: 'konten laporan postingan' },
  { label: 'Pengetahuan dan FAQ', href: '/admin/hub', icon: BookOpen, kata: 'artikel' },
  { label: 'Poin dan peringkat', href: '/admin/aturan-poin', icon: Coins, kata: 'aturan poin' },
  { label: 'Papan peringkat', href: '/admin/peringkat', icon: Trophy, kata: 'leaderboard' },
  { label: 'Pengaturan', href: '/admin/pengaturan', icon: Settings, kata: 'profil sandi' }
];

export function CariHalaman({ superAdmin = false }: { superAdmin?: boolean }) {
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
    const boleh = HALAMAN.filter((item) => superAdmin || !item.superAdmin);
    // Nama halaman yang cocok didahulukan dari kecocokan kata lain.
    const nama = boleh.filter((item) => item.label.toLowerCase().includes(q));
    const lain = boleh.filter((item) => !nama.includes(item) && item.kata?.includes(q));
    return [...nama, ...lain].slice(0, 6);
  }, [query, superAdmin]);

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
      ) : open && query.trim() ? (
        <p role="status" className="absolute left-0 right-0 top-[52px] z-50 rounded-r1-12 bg-kartu px-3 py-3 text-sm text-tinta-700 shadow-r1-kartu">
          Tidak ada halaman bernama &quot;{query.trim()}&quot;. Kotak ini hanya mencari halaman, bukan data.
        </p>
      ) : null}
    </div>
  );
}
