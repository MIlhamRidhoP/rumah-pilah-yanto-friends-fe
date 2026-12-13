'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';
import { useApi } from '@/hooks/use-api';
import { cn, initialsOf } from '@/lib/utils';
import { NAV_GROUPS } from '@/components/admin-shell/nav-items';
import { isSuperAdminUser } from '@green-community/types';
import type { PaginatedData } from '@green-community/types';

const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  REGIONAL_ADMIN: 'Admin Wilayah'
};

export function useNavCounts() {
  const api = useApi();
  const { status } = useSession();
  const enabled = status === 'authenticated';

  // Keputusan tim No. 88: lencana menu admin menunjukkan jumlah item yang PERLU TINDAKAN (menunggu verifikasi / moderasi),
  // bukan total semua baris. Total komunitas tetap diambil untuk subjudul di atas sidebar.
  const komunitas = useQuery({
    queryKey: ['nav-count', 'komunitas'],
    queryFn: async () => {
      const [all, pending, review] = await Promise.all([
        api<PaginatedData<unknown>>('/komunitas', { query: { page: 1, pageSize: 1 } }),
        api<PaginatedData<unknown>>('/komunitas', { query: { verificationStatus: 'PENDING', page: 1, pageSize: 1 } }),
        api<PaginatedData<unknown>>('/komunitas', { query: { verificationStatus: 'REVIEW', page: 1, pageSize: 1 } })
      ]);
      return { total: all.total, actionNeeded: pending.total + review.total };
    },
    enabled
  });
  const transaksi = useQuery({
    queryKey: ['nav-count', 'transaksi'],
    queryFn: () => api<PaginatedData<unknown>>('/waste-transactions', { query: { status: 'SUBMITTED', page: 1, pageSize: 1 } }),
    enabled
  });
  const moderasi = useQuery({
    queryKey: ['nav-count', 'moderasi'],
    // RGD10: lencana = laporan yang menunggu ditindak (sama dengan kartu "Laporan Menunggu"), bukan total post.
    queryFn: () => api<PaginatedData<unknown>>('/moderation/queue', { query: { status: 'PENDING', page: 1, pageSize: 1 } }),
    enabled
  });

  return {
    komunitasTotal: komunitas.data?.total,
    komunitas: komunitas.data?.actionNeeded,
    transaksi: transaksi.data?.total,
    moderasi: moderasi.data?.total
  };
}

export function AdminSidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const counts = useNavCounts();
  const initials = initialsOf(session?.user?.name);
  const roleLabel = isSuperAdminUser(session?.user)
    ? ROLE_LABEL.SUPER_ADMIN
    : session?.user?.globalRole
      ? (ROLE_LABEL[session.user.globalRole] ?? session.user.globalRole)
      : '—';

  // UD26: sidebar tetap di layar saat konten digulir; isinya bisa digulir sendiri pada layar pendek.
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col self-start overflow-y-auto bg-sidebar-gradient px-3.5 py-5 lg:flex">
      <div className="flex items-center gap-2.5 px-2 pb-5 pt-1.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-white p-1 shadow-r1-logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo-rumah-pilah.png" alt="Rumah Pilah" className="h-full w-full object-contain" />
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-display text-[15px] font-extrabold leading-tight text-white">RumahPilah</span>
            <span className="rounded-full border border-white/20 bg-white/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white/70">
              Beta
            </span>
          </div>
          <div className="text-[10px] font-semibold uppercase tracking-wide text-white/50">Admin Console</div>
        </div>
      </div>

      <div className="mb-3 flex cursor-pointer items-center gap-2.5 rounded-[10px] border border-white/10 bg-white/[0.04] px-3 py-2.5 transition-colors hover:bg-white/[0.07]">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gold text-[11px] font-extrabold text-ink">
          <Building2 className="h-3.5 w-3.5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-bold text-white">Kota Bandung</div>
          <div className="truncate text-[10px] text-white/50">{counts.komunitasTotal ?? '—'} komunitas terdaftar (semua status)</div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-1">
            <div className="px-2.5 pb-1.5 pt-3 text-[10px] font-bold uppercase tracking-wide text-white/40">{group.label}</div>
            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const active = pathname.startsWith(item.href);
                const count =
                  item.countKey === 'komunitas' || item.countKey === 'transaksi' || item.countKey === 'moderasi'
                    ? counts[item.countKey]
                    : undefined;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'group flex items-center gap-3 rounded-lg border px-2.5 py-2.5 text-[13px] font-semibold transition-colors',
                      active
                        ? 'border-white/15 bg-white/15 text-white shadow-sm'
                        : 'border-transparent text-white/70 hover:bg-white/5 hover:text-white'
                    )}
                  >
                    <item.icon className={cn('h-[17px] w-[17px] shrink-0', active ? 'text-gold' : 'text-white/50 group-hover:text-white')} />
                    <span className="flex-1">{item.label}</span>
                    {typeof count === 'number' && count > 0 ? (
                      <span
                        title={`${count} perlu tindakan`}
                        aria-label={`${count} perlu tindakan`}
                        className="ml-auto rounded-full bg-gold px-1.5 py-0.5 text-[10px] font-extrabold text-ink"
                      >
                        {count > 99 ? '99+' : count}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-auto border-t border-white/10 pt-3">
        <div className="flex cursor-pointer items-center gap-2.5 rounded-[10px] px-2 py-2 transition-colors hover:bg-white/5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-xs font-bold text-white">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-bold text-white">{session?.user?.name ?? '—'}</div>
            <div className="truncate text-[10px] text-white/50">{roleLabel}</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
