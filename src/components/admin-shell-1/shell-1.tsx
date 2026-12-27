'use client';

import { Suspense, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  BookOpen,
  CircleAlert,
  CalendarRange,
  Coins,
  Gift,
  LayoutDashboard,
  Receipt,
  ScrollText,
  Recycle,
  Settings,
  Factory,
  Store,
  HandCoins,
  ShieldAlert,
  UserCog,
  Users2
} from 'lucide-react';
import { isSuperAdminUser } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { logout } from '@/lib/session-end';
import { initialsOf } from '@/lib/utils';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { CariHalaman } from './cari-halaman';
import { useNavCounts } from './hitungan-nav';
import { Akun, RelIkon, Sidebar, TombolNotifikasi, type KelompokNavigasi } from '@/components/admin-1';
import { LaciSidebar } from './laci';
import { Tema1 } from '@/components/tema-1/tema-1';
import { PemilihPeriode } from './pemilih-periode';
import { pakaiPemilihPeriode } from './rute-1';
import { useTotalAntrean } from './antrean';

const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  REGIONAL_ADMIN: 'Admin Wilayah'
};

/**
 * Isi sidebar dari frame 159137. Item desain tanpa halaman atau tanpa BE sengaja tidak ada (BUTUH BE): lencana Hadiah.
 * Penjualan, Pasar, Pengolahan (A5, 13 Des) kini ada di kelompok Kelola setelah Katalog (A5-D6). Lencana Antrean tindakan = total dari GET /admin/action-queue. Jejak audit hanya tampil untuk Super Admin di sidebar. BE kini mengizinkan Admin Wilayah melihat entri sewilayah (AuditLog.komunitasId); membuka menunya butuh keputusan pemilik.
 */
function susunKelompok(pathname: string, hitungan: { komunitas?: number; transaksi?: number; moderasi?: number; antrean?: number }, superAdmin: boolean): KelompokNavigasi[] {
  // Peringkat anggota (/admin/peringkat) adalah anak dari Poin dan peringkat.
  const aktif = (href: string) => pathname === href || pathname.startsWith(`${href}/`) || (href === '/admin/aturan-poin' && (pathname.startsWith('/admin/peringkat') || pathname.startsWith('/admin/anggota')));
  const item = (href: string, label: string, ikon: KelompokNavigasi['item'][number]['ikon'], jumlah?: number) => ({
    href,
    label,
    ikon,
    hitungan: jumlah && jumlah > 0 ? jumlah : undefined,
    aktif: aktif(href)
  });
  return [
    {
      judul: 'Pantau',
      item: [
        item('/admin/dashboard', 'Dasbor', LayoutDashboard),
        item('/admin/antrean', 'Antrean tindakan', CircleAlert, hitungan.antrean),
        item('/admin/laporan', 'Laporan', BarChart3),
        ...(superAdmin ? [item('/admin/jejak-audit', 'Jejak audit', ScrollText)] : [])
      ]
    },
    {
      judul: 'Kelola',
      item: [
        item('/admin/komunitas', 'Komunitas', Users2, hitungan.komunitas),
        item('/admin/pengguna', 'Pengguna dan peran', UserCog),
        item('/admin/transaksi', 'Setoran', Receipt, hitungan.transaksi),
        item('/admin/katalog', 'Katalog dan harga', Recycle),
        item('/admin/penjualan', 'Penjualan', HandCoins),
        item('/admin/pasar', 'Pasar', Store),
        item('/admin/pengolahan', 'Pengolahan', Factory)
      ]
    },
    {
      judul: 'Insentif dan konten',
      item: [
        // Penghitung Hadiah dan penukaran: belum ada sumber data di FE (countKey 'hadiah' tanpa query), jadi tidak ditampilkan.
        item('/admin/hadiah', 'Hadiah dan penukaran', Gift),
        item('/admin/event', 'Event', CalendarRange),
        item('/admin/moderasi', 'Feed dan moderasi', ShieldAlert, hitungan.moderasi),
        item('/admin/hub', 'Pengetahuan dan FAQ', BookOpen),
        item('/admin/aturan-poin', 'Poin dan peringkat', Coins)
      ]
    },
    { judul: 'Sistem', item: [item('/admin/pengaturan', 'Pengaturan', Settings)] }
  ];
}

/** Shell Admin 1.0 (frame 159137): latar hutan/900, sidebar 280, kolom kanan dengan header 44 dan konten krem/50 radius 28. */

/** Kredit "Didukung oleh" di kaki sidebar (node 248749): logo AIIS putih di atas latar hutan. 14 Des: temuan pemilik, sebelumnya tidak dipasang. */
const KREDIT_AIIS = (
  // eslint-disable-next-line @next/next/no-img-element
  <img src="/images/logo-aiis-putih.png" alt="AIIS (Advance ICT Infrastructure and Service)" width={120} height={41} className="h-[41px] w-[120px] object-contain object-left" />
);
export function Shell1({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const api = useApi();
  const confirm = useConfirm();
  const { data: session, status } = useSession();
  const navCounts = useNavCounts();
  // Sumber sama dengan halaman Antrean ("Menunggu keputusan" = jumlah perKeparahan).
  const totalAntreanBadge = useTotalAntrean();
  const counts = { ...navCounts, antrean: totalAntreanBadge.data };
  const [laci, setLaci] = useState(false);
  // Tablet: laci tertutup saat berpindah halaman.
  useEffect(() => setLaci(false), [pathname]);
  const user = session?.user;
  const superAdmin = isSuperAdminUser(user);
  const peranLabel = superAdmin ? ROLE_LABEL.SUPER_ADMIN : user?.globalRole ? (ROLE_LABEL[user.globalRole] ?? user.globalRole) : '—';
  // /app/* ditolak middleware untuk admin tanpa keanggotaan komunitas, jadi lonceng hanya ada bila halaman notifikasinya bisa dibuka.
  const bisaBukaNotifikasi = (user?.memberships.length ?? 0) > 0;

  const { data: notif } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => api<{ unreadCount: number }>('/notifications', { query: { page: 1, pageSize: 1 } }),
    enabled: status === 'authenticated' && bisaBukaNotifikasi,
    refetchInterval: 60_000
  });

  async function keluar() {
    const { confirmed } = await confirm({
      title: 'Keluar dari perangkat ini?',
      description: 'Hanya sesi di perangkat ini yang ditutup. Perangkat lain tetap aktif.',
      destructive: true,
      confirmLabel: 'Keluar'
    });
    // Keputusan tim No. 30: keluar dari satu perangkat saja secara default.
    if (confirmed) void logout('/', 'device');
  }

  // Pemilih wilayah: "Semua wilayah" untuk Super Admin; Admin Wilayah memakai regionScope dari GET /auth/me (kosong = disembunyikan).
  const regionScope = user?.regionScope?.trim();
  const jumlahKomunitas = counts.komunitasTotal !== undefined ? `${counts.komunitasTotal} komunitas terdaftar` : undefined;
  const wilayah = superAdmin
    ? { judul: 'Semua wilayah', keterangan: jumlahKomunitas }
    : regionScope
      ? { judul: regionScope, keterangan: jumlahKomunitas }
      : undefined;

  const kelompok = susunKelompok(pathname, counts, superAdmin);

  return (
    <Tema1 className="hidden min-h-screen items-start gap-4 bg-hutan-900 p-4 lg:flex print:block print:min-h-0 print:bg-white print:p-0">
      {/* >= 1280: sidebar 280. 1024-1279 (tablet): rel ikon 72 (261777) dan laci 280 (261840) yang menimpa konten dengan scrim. */}
      <Sidebar
        className="sticky top-4 hidden h-[calc(100dvh-2rem)] xl:flex print:hidden"
        merek={{ nama: 'RumahPilah', peran: 'Konsol Admin' }}
        wilayah={wilayah}
        kelompok={kelompok}
        kredit={KREDIT_AIIS}
      />
      <RelIkon className="sticky top-4 h-[calc(100dvh-2rem)] xl:hidden print:hidden" kelompok={kelompok} onBukaLaci={() => setLaci(true)} />
      <LaciSidebar buka={laci} onBukaBerubah={setLaci} merek={{ nama: 'RumahPilah', peran: 'Konsol Admin' }} wilayah={wilayah} kelompok={kelompok} kredit={KREDIT_AIIS} />
      <div className="flex min-h-[calc(100dvh-2rem)] min-w-0 flex-1 flex-col gap-3">
        <header className="flex h-11 items-center gap-3 px-6 xl:px-10 print:hidden">
          <CariHalaman superAdmin={superAdmin} />
          <div className="flex-1" />
          {/* Filter periode (node 159315): periode di query URL halaman; shell 1.0 kini hanya dipakai halaman yang mendukungnya (/admin/transaksi). */}
          {pakaiPemilihPeriode(pathname) ? (
            <Suspense fallback={null}>
              <PemilihPeriode />
            </Suspense>
          ) : null}
          {bisaBukaNotifikasi ? (
            <TombolNotifikasi adaBaru={(notif?.unreadCount ?? 0) > 0} onKlik={() => router.push('/app/notifikasi')} />
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Akun nama={user?.name ?? '—'} peran={superAdmin ? `${peranLabel} · Semua wilayah` : regionScope ? `${peranLabel} · ${regionScope}` : peranLabel} inisial={initialsOf(user?.name)} foto={user?.avatarUrl} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[200px] rounded-r1-12 border-0 bg-kartu p-1 font-r1 shadow-r1-kartu">
              <DropdownMenuItem className="flex h-11 items-center rounded-r1-12 text-tinta-900" onSelect={() => router.push('/admin/pengaturan')}>
                Profil dan keamanan
              </DropdownMenuItem>
              <DropdownMenuItem className="flex h-11 items-center rounded-r1-12 text-bahaya-600" onSelect={() => void keluar()}>
                Keluar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <main className="flex flex-1 flex-col gap-6 rounded-r1-28 bg-krem-50 px-6 pb-10 pt-6 xl:px-10 print:rounded-none print:px-0 print:pb-0">{children}</main>
      </div>
    </Tema1>
  );
}
