'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CalendarDays, Cloud, Coins, Gift, Package, ShieldAlert, UserSquare2 } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { Button } from '@/components/ui/button';
import { useApi } from '@/hooks/use-api';
import { formatDateTime } from '@/lib/format';
import { WAITING_POLL_MS } from '@/lib/query-keys';
import { useActiveMembership, useTanpaKomunitas } from '@/hooks/use-active-membership';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { Chip1, KeadaanGagal1, KeadaanKosong1, MemuatBaris1 } from '@/components/pwa-1/elemen';
import { cn } from '@/lib/utils';

interface Notification {
  id: string;
  type: 'TRANSACTION' | 'POINTS' | 'VERIFICATION' | 'MODERATION' | 'DLH_SYNC' | 'EVENT' | 'SYSTEM' | 'ORDER';
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  metadata?: {
    orderId?: string;
    productOwner?: boolean;
    transactionId?: string;
    redemptionId?: string;
    eventId?: string;
    joinRequestId?: string;
    correctionRequestId?: string;
    kind?: string;
  } | null;
}

/** UA05: tujuan deep link dari metadata (bukan dari teks). null = notifikasi informatif tanpa halaman tujuan. */
function targetOf(n: Notification): string | null {
  const m = n.metadata;
  if (!m) return null;
  // Pemilik produk anggota: pesanan atas produknya dikelola di "Pesanan produk saya" (BE 7719615); penunjukan sebagai pemilik produk juga ke sana.
  if (n.type === 'ORDER' && m.productOwner) return '/app/pasar/pesanan-saya';
  if (m.kind === 'PRODUCT_OWNER_ASSIGNED') return '/app/pasar/pesanan-saya';
  if (n.type === 'ORDER' && m.orderId) return `/app/pasar/pesanan/${encodeURIComponent(m.orderId)}`;
  // Koreksi bertingkat: pengajuan baru (ke Pengurus) dan keputusannya (ke Petugas) membuka daftar pengajuan.
  if (m.correctionRequestId) return '/app/pendataan/koreksi/pengajuan';
  if (m.transactionId) return `/app/riwayat/${encodeURIComponent(m.transactionId)}`;
  if (m.redemptionId) return '/app/tabungan?tab=poin';
  if (m.kind === 'SAVINGS_WITHDRAWAL') return '/app/tabungan';
  // Catatan olahan dikoreksi/dihapus (Pengurus 1.0 frame 144304) dan dijadikan produk: Petugas pencatat membuka riwayat olahannya.
  if (m.kind === 'PROCESSING_RECORD_CORRECTED' || m.kind === 'PROCESSING_RECORD_DELETED' || m.kind === 'PROCESSING_TO_PRODUCT') return '/app/pendataan/olahan/riwayat';
  if (m.eventId) return '/app/event';
  if (m.joinRequestId) return '/app/anggota';
  return null;
}

interface NotificationsResponse {
  items: Notification[];
  total: number;
  page: number;
  pageSize: number;
  unreadCount: number;
}

/** B19: jumlah notifikasi per muatan; "Muat lebih banyak" menambah sebanyak ini. */
const PAGE_STEP = 50;

const ICON_BY_TYPE: Record<Notification['type'], typeof Bell> = {
  TRANSACTION: Coins,
  POINTS: Coins,
  ORDER: Package,
  VERIFICATION: UserSquare2,
  MODERATION: ShieldAlert,
  DLH_SYNC: Cloud,
  EVENT: CalendarDays,
  SYSTEM: Bell
};

function dateGroup(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOfDay(now) - startOfDay(d)) / 86400000);
  if (diffDays <= 0) return 'Hari Ini';
  if (diffDays === 1) return 'Kemarin';
  if (diffDays <= 7) return 'Minggu Lalu';
  return 'Lebih Lama';
}

function ymdWib(d: Date): string {
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

/** Staf 1.0 (Petugas 1.0 frame 43539): kelompok "Hari ini" / "Sebelumnya" menurut tanggal WIB. */
function kelompokStaf(iso: string): 'Hari ini' | 'Sebelumnya' {
  return ymdWib(new Date(iso)) === ymdWib(new Date()) ? 'Hari ini' : 'Sebelumnya';
}

/** Waktu relatif seperti frame: "4 jam lalu", "Kemarin", lalu tanggal penuh. */
function waktuStaf(iso: string): string {
  const d = new Date(iso);
  const selisihMenit = Math.floor((Date.now() - d.getTime()) / 60000);
  if (ymdWib(d) === ymdWib(new Date())) {
    if (selisihMenit < 1) return 'Baru saja';
    if (selisihMenit < 60) return `${selisihMenit} menit lalu`;
    return `${Math.floor(selisihMenit / 60)} jam lalu`;
  }
  if (ymdWib(d) === ymdWib(new Date(Date.now() - 86_400_000))) return 'Kemarin';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
}

function NotifikasiLama() {
  const { status } = useSession();
  const router = useRouter();
  const api = useApi();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'semua' | 'unread'>('semua');
  const [limit, setLimit] = useState(PAGE_STEP);

  const query = useQuery({
    queryKey: ['notifications', limit],
    queryFn: () => api<NotificationsResponse>('/notifications', { query: { pageSize: limit } }),
    // Saat memuat lebih banyak, daftar lama tetap tampil sampai data baru datang.
    placeholderData: (previous) => previous,
    enabled: status === 'authenticated',
    // UI02: notifikasi dari peran lain muncul tanpa pindah halaman.
    refetchInterval: WAITING_POLL_MS
  });

  const markRead = useMutation({
    mutationFn: (id: string) => api(`/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] })
  });

  const markAllRead = useMutation({
    mutationFn: () => api('/notifications/read-all', { method: 'PATCH' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] })
  });

  const allItems = query.data?.items ?? [];
  const items = tab === 'unread' ? allItems.filter((n) => !n.isRead) : allItems;

  const groups = new Map<string, Notification[]>();
  for (const n of items) {
    const key = dateGroup(n.createdAt);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(n);
  }
  const groupOrder = ['Hari Ini', 'Kemarin', 'Minggu Lalu', 'Lebih Lama'];

  return (
    <div>
      <AppBar title="Notifikasi" subtitle="Setoran, reward, dan event terbaru" />

      <div className="flex items-center justify-between px-4 pt-3 text-xs">
        {/* RGS09: angka baru tampil setelah data ada; saat memuat tidak menulis "0 belum dibaca". */}
        <span className="text-muted">
          {query.data ? (
            <>
              <strong className="text-ink">{query.data.unreadCount} belum dibaca</strong> · {query.data.total} total
            </>
          ) : (
            <span aria-hidden="true" className="inline-block h-3 w-36 animate-pulse rounded bg-surface align-middle" />
          )}
        </span>
        <button
          onClick={() => markAllRead.mutate()}
          disabled={(query.data?.unreadCount ?? 0) === 0 || markAllRead.isPending}
          className="-my-2 inline-flex min-h-11 items-center px-1 font-semibold text-primary disabled:cursor-not-allowed disabled:text-muted"
        >
          Tandai semua dibaca
        </button>
      </div>

      <div className="mx-4 mt-3 flex gap-2">
        <button
          onClick={() => setTab('semua')}
          className={`inline-flex min-h-11 items-center rounded-full px-4 text-[13px] font-semibold ${tab === 'semua' ? 'bg-ink text-white' : 'bg-surface text-muted'}`}
        >
          Semua ({allItems.length})
        </button>
        <button
          onClick={() => setTab('unread')}
          className={`inline-flex min-h-11 items-center rounded-full px-4 text-[13px] font-semibold ${tab === 'unread' ? 'bg-ink text-white' : 'bg-surface text-muted'}`}
        >
          Belum Dibaca ({query.data?.unreadCount ?? 0})
        </button>
      </div>

      <div className="flex flex-col gap-4 p-4">
        {groupOrder
          .filter((g) => groups.has(g))
          .map((groupLabel) => (
            <div key={groupLabel} className="flex flex-col gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-muted">{groupLabel}</h4>
              {groups.get(groupLabel)!.map((n) => {
                const Icon = ICON_BY_TYPE[n.type] ?? Bell;
                return (
                  <button
                    key={n.id}
                    onClick={() => {
                      if (!n.isRead) markRead.mutate(n.id);
                      const target = targetOf(n);
                      if (target) router.push(target);
                    }}
                    className={`flex gap-3 rounded-lg border p-3.5 text-left ${n.isRead ? 'border-border bg-card' : 'border-primary-50 bg-primary-50'}`}
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-bold text-ink">{n.title}</div>
                      <div className="text-xs text-muted">{n.body}</div>
                      <div className="mt-1 text-[10px] text-muted">{formatDateTime(n.createdAt)}</div>
                    </div>
                    {!n.isRead ? <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-gold" /> : null}
                  </button>
                );
              })}
            </div>
          ))}
        {/* B19: memuat, gagal, dan kosong dibedakan (dulu semuanya tampil "Tidak ada notifikasi"). */}
        {query.isPending ? <p className="py-10 text-center text-sm text-muted">Memuat notifikasi...</p> : null}
        {query.isError && !query.data ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <p className="text-sm text-muted">Gagal memuat notifikasi.</p>
            <Button size="sm" variant="outline" onClick={() => query.refetch()}>
              Coba Lagi
            </Button>
          </div>
        ) : null}
        {query.isSuccess && items.length === 0 ? <p className="py-10 text-center text-sm text-muted">Tidak ada notifikasi.</p> : null}
        {query.data && query.data.total > allItems.length ? (
          <Button variant="outline" size="sm" onClick={() => setLimit((n) => n + PAGE_STEP)} disabled={query.isFetching}>
            {query.isFetching ? 'Memuat...' : 'Muat lebih banyak'}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Notifikasi Anggota 1.0 (frame 20933 Kosong, 30417 Memuat, 30355 Gagal, 30251 Berisi). Isi baris dari BE apa adanya.
 * BUTUH BE: jenis "Pengingat event" dan "Hadiah siap diambil" belum dikirim BE; tidak dibuat di FE.
 */
function NotifikasiAnggota1({ staf = false }: { staf?: boolean }) {
  const { status } = useSession();
  const { membership: keanggotaanAktif } = useActiveMembership();
  const petugas = staf && keanggotaanAktif?.role === 'PETUGAS';
  const router = useRouter();
  const api = useApi();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'semua' | 'unread'>('semua');
  const [limit, setLimit] = useState(PAGE_STEP);
  const query = useQuery({
    queryKey: ['notifications', limit],
    queryFn: () => api<NotificationsResponse>('/notifications', { query: { pageSize: limit } }),
    placeholderData: (previous) => previous,
    enabled: status === 'authenticated',
    refetchInterval: WAITING_POLL_MS
  });
  const markRead = useMutation({
    mutationFn: (id: string) => api(`/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] })
  });
  const markAllRead = useMutation({
    mutationFn: () => api('/notifications/read-all', { method: 'PATCH' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] })
  });
  const semua = query.data?.items ?? [];
  const items = tab === 'unread' ? semua.filter((n) => !n.isRead) : semua;
  const belumDibaca = query.data?.unreadCount ?? 0;

  const renderBaris = (n: Notification) => {
    const Ikon = !staf && n.metadata?.redemptionId ? Gift : (ICON_BY_TYPE[n.type] ?? Bell);
    const latarIkon = n.metadata?.redemptionId || n.type === 'ORDER' ? 'bg-langit-100' : n.type === 'EVENT' ? 'bg-limau-100' : 'bg-daun-100';
    return (
      <button
        key={n.id}
        type="button"
        onClick={() => {
          if (!n.isRead) markRead.mutate(n.id);
          const tujuan = targetOf(n);
          if (tujuan) router.push(tujuan);
        }}
        className={cn(
          'flex items-start gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
          // Baris notifikasi Petugas (node 43554): radius 16, padding 14, garis krem/200.
          staf ? 'min-h-[88px] rounded-r1-16 border border-krem-200 p-[14px]' : 'min-h-[104px] rounded-r1-20 bg-kartu p-3.5',
          staf && (n.isRead ? 'bg-kartu' : 'bg-hutan-100')
        )}
      >
        <span aria-hidden="true" className={cn('flex shrink-0 items-center justify-center rounded-full', staf ? cn('h-10 w-10 text-tinta-900', n.isRead ? 'bg-daun-100' : 'bg-kartu') : cn('h-11 w-11 text-hutan-900', latarIkon))}>
          <Ikon className="h-6 w-6" />
        </span>
        <span className={cn('min-w-0 flex-1', !staf && 'flex flex-col gap-[3px]')}>
          <span className={cn('block font-bold', staf ? 'text-sm leading-[17px] text-hutan-900' : 'text-base text-tinta-900')}>{n.title}</span>
          <span className={cn('block', staf ? 'text-[13px] leading-4 text-tinta-900' : 'max-w-[220px] text-sm text-tinta-500')}>{n.body}</span>
          <span className={cn('block text-tinta-500', staf ? 'mt-0.5 text-xs' : 'text-sm')}>{staf ? waktuStaf(n.createdAt) : formatDateTime(n.createdAt)}</span>
        </span>
        {!n.isRead ? <span role="img" aria-label="Belum dibaca" className={cn('shrink-0 rounded-full bg-hutan-700', staf ? 'h-2.5 w-2.5' : 'mt-0.5 h-2 w-2')} /> : null}
      </button>
    );
  };

  return (
    <div>
      <AppBarDetail1 judul="Notifikasi" />
      <div className="flex flex-col gap-4 px-5 pb-8">
        {!staf ? <p className="-mb-1 text-sm text-tinta-500">Setoran, reward, dan event terbaru</p> : null}
        <div className="flex items-center gap-2">
          <Chip1 aktif={tab === 'semua'} onClick={() => setTab('semua')} className={cn(staf ? (tab === 'semua' ? 'bg-hutan-700 font-semibold' : 'border-krem-200 font-semibold text-hutan-900') : tab === 'semua' ? 'bg-hutan-900' : 'border-[1.5px] border-krem-200')}>
            Semua
          </Chip1>
          <Chip1 aktif={tab === 'unread'} onClick={() => setTab('unread')} className={cn(staf ? (tab === 'unread' ? 'bg-hutan-700 font-semibold' : 'border-krem-200 font-semibold text-hutan-900') : tab === 'unread' ? 'bg-hutan-900' : 'border-[1.5px] border-krem-200')}>
            Belum dibaca{staf && query.data && belumDibaca > 0 ? ` ${belumDibaca}` : ''}
          </Chip1>
          {staf ? (
            <button
              type="button"
              onClick={() => markAllRead.mutate()}
              disabled={belumDibaca === 0 || markAllRead.isPending}
              className="ml-auto inline-flex min-h-11 items-center px-1 text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:cursor-not-allowed disabled:text-tinta-500"
            >
              Tandai semua dibaca
            </button>
          ) : belumDibaca > 0 ? (
            // Frame Anggota 1.0 tidak punya aksi ini; fungsinya dipertahankan sebagai tombol teks kecil, hanya bila ada notifikasi belum dibaca.
            <button
              type="button"
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending}
              className="ml-auto inline-flex min-h-11 items-center whitespace-nowrap px-1 text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:cursor-not-allowed disabled:text-tinta-500"
            >
              Tandai dibaca
            </button>
          ) : null}
        </div>
        {query.isPending && staf ? <MemuatBaris1 jumlah={4} tinggi={92} label="Memuat notifikasi" /> : null}
        {query.isPending && !staf ? (
          <div role="status" aria-busy="true" className="flex flex-col gap-3.5">
            <span className="sr-only">Memuat notifikasi</span>
            {[0, 1, 2].map((i) => (
              <div key={i} aria-hidden="true" className="flex h-[68px] items-center gap-3 rounded-r1-20 bg-kartu p-3.5">
                <span className="h-11 w-11 shrink-0 rounded-[14px] bg-krem-200 motion-safe:animate-pulse" />
                <span className="flex flex-1 flex-col gap-2">
                  <span className="h-3 w-[60%] rounded-md bg-krem-200 motion-safe:animate-pulse" />
                  <span className="h-3 w-[90%] rounded-md bg-krem-200 motion-safe:animate-pulse" />
                </span>
                <span className="h-3 w-10 rounded-md bg-krem-200 motion-safe:animate-pulse" />
              </div>
            ))}
          </div>
        ) : null}
        {query.isError && !query.data ? <KeadaanGagal1 judul="Notifikasi belum bisa dimuat" keterangan={petugas ? 'Periksa koneksi internet Anda, lalu coba lagi.' : staf ? 'Periksa sambungan internet Anda, lalu coba lagi.' : 'Pemberitahuan Anda tidak hilang. Periksa koneksi internet, lalu coba lagi.'} onCobaLagi={() => void query.refetch()} /> : null}
        {query.isSuccess && items.length === 0 ? (
          <KeadaanKosong1 ikon={staf ? undefined : <Bell className="h-6 w-6 text-daun-600" />} judul={tab === 'unread' ? 'Semua sudah dibaca' : staf ? 'Belum ada notifikasi' : 'Tidak ada notifikasi'} keterangan={tab === 'unread' ? 'Tidak ada notifikasi yang belum dibaca.' : petugas ? 'Kabar tentang setoran, sesi, dan harga akan muncul di sini.' : staf ? 'Kabar setoran menunggu dan permintaan akan muncul di sini.' : 'Setoran, reward, dan event terbaru akan muncul di sini.'} />
        ) : null}
        {staf ? (
          <div className="flex flex-col gap-3">
            {(['Hari ini', 'Sebelumnya'] as const)
              .filter((g) => items.some((n) => kelompokStaf(n.createdAt) === g))
              .map((g) => (
                <div key={g} className="flex flex-col gap-3">
                  <h2 className="text-[13px] font-bold text-tinta-500">{g}</h2>
                  {items.filter((n) => kelompokStaf(n.createdAt) === g).map(renderBaris)}
                </div>
              ))}
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">{items.map(renderBaris)}</div>
        )}
        {query.data && query.data.total > semua.length ? (
          <button type="button" onClick={() => setLimit((n) => n + PAGE_STEP)} disabled={query.isFetching} className="h-12 rounded-full border border-pasir-200 bg-kartu text-[15px] font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
            {query.isFetching ? 'Memuat...' : 'Muat lebih banyak'}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Peran aktif ANGGOTA memakai Notifikasi Anggota 1.0; PETUGAS dan PENGURUS memakai Notifikasi staf 1.0 (Petugas 1.0 frame 43539, 43636, 43733, 43783, 43836;
 * struktur layar sama). Tanpa peran yang dikenal tetap layar lama.
 */
export default function NotifikasiPage() {
  const { membership } = useActiveMembership();
  const tanpaKomunitas = useTanpaKomunitas();
  if (membership?.role === 'ANGGOTA' || tanpaKomunitas) return <NotifikasiAnggota1 />;
  if (membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') return <NotifikasiAnggota1 staf />;
  return <NotifikasiLama />;
}
