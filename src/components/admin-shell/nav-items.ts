import {
  BarChart3,
  BookOpen,
  CalendarRange,
  Coins,
  Gift,
  LayoutDashboard,
  Receipt,
  Recycle,
  Settings,
  ShieldAlert,
  Trophy,
  UserCog,
  Users2
} from 'lucide-react';

export type NavCountKey = 'komunitas' | 'transaksi' | 'katalog' | 'moderasi' | 'hadiah';

export interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  countKey?: NavCountKey;
}

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Utama',
    items: [
      { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
      { label: 'Pengguna', href: '/admin/pengguna', icon: UserCog },
      { label: 'Komunitas', href: '/admin/komunitas', icon: Users2, countKey: 'komunitas' },
      { label: 'Katalog Item Sampah', href: '/admin/katalog', icon: Recycle },
      { label: 'Transaksi', href: '/admin/transaksi', icon: Receipt, countKey: 'transaksi' }

    ]
  },
  {
    label: 'Manajemen',
    items: [
      { label: 'Katalog Hadiah', href: '/admin/hadiah', icon: Gift },
      { label: 'Moderasi Konten', href: '/admin/moderasi', icon: ShieldAlert, countKey: 'moderasi' },
      { label: 'Pengetahuan', href: '/admin/hub', icon: BookOpen },
      { label: 'Event Global', href: '/admin/event', icon: CalendarRange }
    ]
  },
  {
    label: 'Analitik',
    items: [
      { label: 'Laporan', href: '/admin/laporan', icon: BarChart3 },
      { label: 'Papan Peringkat', href: '/admin/peringkat', icon: Trophy },
      { label: 'Aturan Poin', href: '/admin/aturan-poin', icon: Coins },
      { label: 'Pengaturan', href: '/admin/pengaturan', icon: Settings }
    ]
  }
];

export const NAV_ITEMS_FLAT: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
