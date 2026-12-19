'use client';

import { syaratSetorBerlaku } from '@/lib/syarat-tarik';
import { useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import { BookOpen, Coins, Bell, Leaf, Package, Recycle, RefreshCw, Star, Trophy, UserPlus } from 'lucide-react';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import { AngkaNaik1 } from '@/components/pwa-1/angka-naik';
import { Banner1, KeadaanGagal1, Tombol1 } from '@/components/pwa-1/elemen';
import { GrafikBatang1 } from '@/components/pwa-1/grafik-batang';
import { SpandukPasang1 } from '@/components/pwa-1/pasang';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { useMarketProducts } from '@/hooks/use-market';
import { useSavingsBalance, useSavingsConfig } from '@/hooks/use-savings';
import { depositDate, sumKg, verifiedThisMonth } from '@/lib/contribution';
import { formatDate, formatKg, formatNumber, sapaanWib } from '@/lib/format';
import { cn, initialsOf } from '@/lib/utils';
import type { KomunitasJoinRequestSummary, PaginatedData, PointsBalance, WasteTransactionSummary } from '@green-community/types';
import { CincinLevel1, levelUntukPoin } from './lencana-level';
import { KartuUndanganBeranda1 } from './undangan-beranda';
import { rupiah1 } from './umum';
import gaya from '@/components/auth-1/auth-1.module.css';

const NAMA_HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const NAMA_HARI_PENUH = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const tanpaLangganan = () => () => {};

/**
 * Sapaan menurut jam WIB, hanya diisi di peramban. /app dirender statis saat build, jadi sapaan yang ikut dirender di sana
 * membeku pada jam build dan berbeda dari jam pengguna (galat hydration React #425).
 */
function useSapaan1(): string {
  return useSyncExternalStore(tanpaLangganan, sapaanWib, () => '');
}

/** Lonceng notifikasi 44 px (node 18726); kunci query sama dengan NotificationBellLink supaya satu permintaan dipakai bersama. */
function Lonceng1({ gelap }: { gelap?: boolean }) {
  const api = useApi();
  const { status } = useSession();
  const { data } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => api<{ unreadCount: number }>('/notifications', { query: { page: 1, pageSize: 1 } }),
    enabled: status === 'authenticated',
    refetchInterval: 60_000
  });
  const belum = data?.unreadCount ?? 0;
  return (
    <Link
      href="/app/notifikasi"
      aria-label={belum > 0 ? `Notifikasi (${belum} belum dibaca)` : 'Notifikasi'}
      className={cn('relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2', gelap ? 'bg-white/[0.14] text-white focus-visible:ring-white' : 'border border-krem-200 bg-kartu text-tinta-900 focus-visible:ring-hutan-700')}
    >
      <Bell className="h-5 w-5" aria-hidden="true" />
      {belum > 0 ? (
        <span aria-hidden="true" className="absolute -right-1 -top-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-bahaya-600 px-1 text-[13px] font-bold leading-none text-white">
          {belum > 99 ? '99+' : belum}
        </span>
      ) : null}
    </Link>
  );
}

/** Dekor daun garis hero Beranda (node 18702): enam vektor garis, diekspor dari desain.
 * Animasi sama dengan hero Auth 1.0 (permintaan pemilik 10 Des): muncul bergiliran, lalu bergoyang pelan; mati saat kurangi gerakan. */
function DekorDaun1() {
  return (
    <svg aria-hidden="true" viewBox="0 0 390 300" fill="none" className="absolute inset-0 h-full w-full">
      <g className={gaya.daun} style={{ '--d': '0.1s', '--t': '6s' } as CSSProperties}><path className="stroke-kartu" transform="matrix(0.882948 -0.469472 0.469472 0.882948 222.362 32.379)" d="M75 5.625L75 221.25M75 37.5L88.608 13.125M75 58.125L109.021 33.75M75 78.75L126.712 54.375M75 99.375L140.32 75M75 120L147.578 95.625M75 140.625L149.846 116.25M75 161.25L145.763 136.875M75 181.875L135.482 157.5M75 202.5L119.908 178.125M75 37.5L61.392 13.125M75 58.125L40.979 33.75M75 78.75L23.288 54.375M75 99.375L9.68 75M75 120L2.422 95.625M75 140.625L0.154 116.25M75 161.25L4.237 136.875M75 181.875L14.518 157.5M75 202.5L30.092 178.125M75 0C165.722 37.5 183.867 140.625 75 225C-33.867 140.625 -15.722 37.5 75 0Z" strokeOpacity="0.22" strokeWidth="1.2" /></g>
      <g className={gaya.daun} style={{ '--d': '0.25s', '--t': '7s' } as CSSProperties}><path className="stroke-limau-400" transform="matrix(0.913545 0.406737 -0.406737 0.913545 223.833 106.701)" d="M48 3.6L48 141.6M48 24L56.709 8.4M48 37.2L69.773 21.6M48 50.4L81.096 34.8M48 63.6L89.805 48M48 76.8L94.45 61.2M48 90L95.901 74.4M48 103.2L93.289 87.6M48 116.4L86.708 100.8M48 129.6L76.741 114M48 24L39.291 8.4M48 37.2L26.227 21.6M48 50.4L14.904 34.8M48 63.6L6.195 48M48 76.8L1.55 61.2M48 90L0.099 74.4M48 103.2L2.711 87.6M48 116.4L9.292 100.8M48 129.6L19.259 114M48 0C106.062 24 117.675 90 48 144C-21.675 90 -10.062 24 48 0Z" strokeOpacity="0.188" strokeWidth="1.1" /></g>
      <g className={gaya.daun} style={{ '--d': '0.4s', '--t': '6.5s' } as CSSProperties}><path className="stroke-kartu" transform="matrix(0.788011 -0.615661 0.615661 0.788011 -21.485 215.213)" d="M42 3.15L42 123.9M42 21L49.621 7.35M42 32.55L61.052 18.9M42 44.1L70.959 30.45M42 55.65L78.579 42M42 67.2L82.644 53.55M42 78.75L83.914 65.1M42 90.3L81.628 76.65M42 101.85L75.87 88.2M42 113.4L67.148 99.75M42 21L34.379 7.35M42 32.55L22.948 18.9M42 44.1L13.041 30.45M42 55.65L5.421 42M42 67.2L1.356 53.55M42 78.75L0.086 65.1M42 90.3L2.372 76.65M42 101.85L8.13 88.2M42 113.4L16.852 99.75M42 0C92.805 21 102.965 78.75 42 126C-18.965 78.75 -8.805 21 42 0Z" strokeOpacity="0.149" strokeWidth="1" /></g>
      <g className={gaya.daun} style={{ '--d': '0.55s', '--t': '5s' } as CSSProperties}><path className="stroke-limau-400" transform="matrix(0.939693 0.34202 -0.34202 0.939693 199.178 18.226)" d="M2 7L24 7M0 7C8 -2.333 18 -2.333 26 7C18 16.333 8 16.333 0 7Z" strokeOpacity="0.251" /></g>
      <g className={gaya.daun} style={{ '--d': '0.7s', '--t': '5.5s' } as CSSProperties}><path className="stroke-kartu" transform="matrix(0.906308 -0.422618 0.422618 0.906308 148.495 89.461)" d="M1.692 6L20.308 6M0 6C6.769 -2 15.231 -2 22 6C15.231 14 6.769 14 0 6Z" strokeOpacity="0.188" /></g>
      <g className={gaya.daun} style={{ '--d': '0.85s', '--t': '6s' } as CSSProperties}><path className="stroke-limau-400" transform="matrix(0.819152 0.573576 -0.573576 0.819152 233.898 226.543)" d="M1.846 6.5L22.154 6.5M0 6.5C7.385 -2.167 16.615 -2.167 24 6.5C16.615 15.167 7.385 15.167 0 6.5Z" strokeOpacity="0.2" /></g>
    </svg>
  );
}

/** Sapaan (node 18706): avatar 46 limau/400, salam 12, nama 18/700. `gelap` = di atas hero hijau (node 18705: header tinggi 48, avatar y 1, lonceng y 2). */
function Sapaan1({ gelap }: { gelap?: boolean }) {
  const { data: session } = useSession();
  const nama = session?.user?.name ?? '';
  const foto = session?.user?.avatarUrl;
  const sapaan = useSapaan1();
  return (
    <div className={cn('flex items-center justify-between', gelap && 'h-12')}>
      <Link href="/app/akun" aria-label="Akun saya" className="flex min-w-0 items-center gap-3 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-limau-400">
        <span className="flex h-[46px] w-[46px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-limau-400 text-[15px] font-bold text-hutan-900">
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto} alt="" className="h-full w-full object-cover" />
          ) : (
            initialsOf(nama)
          )}
        </span>
        <span className="min-w-0">
          <span className={cn('block text-xs', gelap ? 'text-hutan-100' : 'text-tinta-500')}>{sapaan ? `${sapaan},` : '\u00a0'}</span>
          <span className={cn('block truncate text-lg font-bold leading-[22px]', gelap ? 'text-white' : 'text-tinta-900')}>{nama}</span>
        </span>
      </Link>
      <Lonceng1 gelap={gelap} />
    </div>
  );
}

function Aksi1({ href, label, ikon, latar }: { href: string; label: string; ikon: React.ReactNode; latar: string }) {
  return (
    <Link href={href} className="flex min-w-[72px] flex-col items-center gap-2 rounded-r1-16 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
      <span aria-hidden="true" className={cn('flex h-14 w-14 items-center justify-center rounded-full text-tinta-900', latar)}>
        {ikon}
      </span>
      <span className="whitespace-nowrap text-sm font-bold text-tinta-900">{label}</span>
    </Link>
  );
}

/** Cincin progres syarat tarik saldo (node 18766): jalur krem/200, progres amber/500 (daun/600 bila terpenuhi). */
function CincinSyarat1({ jumlah, syarat }: { jumlah: number; syarat: number }) {
  const kurangiGerak = useReducedMotion();
  const r = 40;
  const k = 2 * Math.PI * r;
  const bagian = Math.min(1, jumlah / Math.max(1, syarat));
  return (
    <div className="relative h-[92px] w-[92px]" role="img" aria-label={`${Math.min(jumlah, syarat)} dari ${syarat} setoran terverifikasi`}>
      <svg viewBox="0 0 92 92" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="46" cy="46" r={r} fill="none" strokeWidth="9" className="stroke-krem-200" />
        {/* Cincin mengisi saat tampil (900 ms ease-out, sekali); kurangi gerak: langsung terisi. */}
        <motion.circle
          cx="46"
          cy="46"
          r={r}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={k}
          initial={kurangiGerak ? false : { strokeDashoffset: k }}
          whileInView={{ strokeDashoffset: k * (1 - bagian) }}
          animate={kurangiGerak ? { strokeDashoffset: k * (1 - bagian) } : undefined}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
          className={bagian >= 1 ? 'stroke-daun-600' : 'stroke-kuning-500'}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[22px] font-bold leading-[27px] text-tinta-900">
          {Math.min(jumlah, syarat)}/{syarat}
        </span>
        <span className="text-xs text-tinta-500">setor</span>
      </div>
    </div>
  );
}

function KartuLevel1({ poin, siap }: { poin: number; siap: boolean }) {
  const { level, indeks } = levelUntukPoin(poin);
  return (
    <Link href="/app/level" aria-label={`${level.nama}, Level ${indeks + 1}`} className="flex w-[98px] flex-col items-center gap-1.5 rounded-r1-16 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-limau-400">
      <CincinLevel1 poin={poin} siap={siap} ukuran={72} tebal={3} />
      <span className="text-[13px] font-bold text-kuning-100">{level.nama}</span>
      <span className="text-xs text-hutan-100">Level {indeks + 1}</span>
    </Link>
  );
}

/** Carousel Pasar Komunitas (node 18808): produk nyata komunitas; disembunyikan bila Pasar kosong atau gagal. */
function PasarKarusel1({ komunitasId }: { komunitasId: string }) {
  const { data } = useMarketProducts(komunitasId, { pageSize: 4 });
  const [aktif, setAktif] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const produk = (data?.items ?? []).filter((p) => !p.soldOut).slice(0, 2);
  if (produk.length === 0) return null;
  const jumlahSlide = produk.length + 1;
  const warna = [
    { latar: 'bg-daun-100', teks: 'text-hutan-700' },
    { latar: 'bg-langit-100', teks: 'text-langit-700' }
  ];
  return (
    <section aria-label="Pasar Komunitas" className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-tinta-900">Pasar Komunitas</h2>
        <Link href="/app/pasar" className="inline-flex min-h-11 items-center text-[13px] font-bold text-hutan-700">
          Lihat semua
        </Link>
      </div>
      <div
        ref={ref}
        onScroll={(e) => {
          const el = e.currentTarget;
          // Posisi pecahan (0..n-1), lebar slide + gap 12 px, agar penanda ikut jari saat digeser.
          setAktif(el.scrollLeft / Math.max(1, el.clientWidth + 12));
        }}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto [scrollbar-width:none]"
      >
        {produk.map((p, i) => (
          <div key={p.id} className={cn('relative flex min-h-[196px] w-full shrink-0 snap-center flex-col items-start justify-center gap-1.5 rounded-r1-28 px-5 pb-5 pr-[170px] pt-4', warna[i % 2].latar)}>
            <div className="absolute right-3 top-3 flex h-[172px] w-[152px] items-center justify-center overflow-hidden rounded-r1-22 bg-krem-200">
              {p.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.photoUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <Package className="h-10 w-10 text-tinta-500" aria-hidden="true" />
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <p className={cn('text-xs font-bold tracking-[0.04em]', warna[i % 2].teks)}>HARGA JUAL DI PASAR</p>
              <p className="line-clamp-2 text-xl font-bold leading-6 text-tinta-900">{p.name}</p>
              <p className={cn('text-base font-bold', warna[i % 2].teks)}>
                {rupiah1(p.price)}
                {p.unit ? ` / ${p.unit}` : ''}
              </p>
            </div>
            <Link href={`/app/pasar/${p.id}`} className="inline-flex h-11 items-center whitespace-nowrap rounded-full bg-kartu px-[18px] text-sm font-bold text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
              Lihat di Pasar →
            </Link>
          </div>
        ))}
        <Link href="/app/pasar" className="flex min-h-[196px] w-full shrink-0 snap-center flex-col justify-center gap-1 rounded-r1-20 bg-daun-600 px-5 pb-5 pt-4 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
          <span className="text-xl font-bold leading-6">Lihat semua produk</span>
          <span className="text-[13px]">Jelajahi Pasar Komunitas Anda</span>
        </Link>
      </div>
      {/* Penanda mengikuti posisi geser secara kontinu: pil memanjang/memendek dan warnanya memudar di antara titik. */}
      <div aria-hidden="true" className="flex justify-center gap-1.5">
        {Array.from({ length: jumlahSlide }, (_, i) => {
          const dekat = Math.max(0, 1 - Math.abs(aktif - i));
          return (
            <span key={i} className="relative h-1.5 overflow-hidden rounded-[3px] bg-hutan-100" style={{ width: 6 + 14 * dekat }}>
              <span className="absolute inset-0 bg-daun-600" style={{ opacity: dekat }} />
            </span>
          );
        })}
      </div>
    </section>
  );
}

function UbinJelajah1({ href, label, ikon, latar }: { href: string; label: string; ikon: React.ReactNode; latar: string }) {
  return (
    <Link href={href} className="flex min-h-[108px] min-w-0 flex-1 flex-col items-center justify-center gap-2.5 rounded-r1-22 border border-krem-200 bg-kartu p-3.5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
      <span aria-hidden="true" className={cn('flex h-[46px] w-[46px] items-center justify-center rounded-r1-16 text-tinta-900', latar)}>
        {ikon}
      </span>
      <span className="text-xs font-bold text-tinta-900">{label}</span>
    </Link>
  );
}

/** Beranda memuat (frame 22472): sapaan + lima blok kerangka. Dipakai juga selama sesi belum siap supaya tampilan lama tidak berkedip. */
export function BerandaMemuat1() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3.5 px-5 pt-7">
      <span className="sr-only">Memuat beranda</span>
      <Sapaan1 />
      <div className="h-[176px] rounded-r1-28 bg-krem-200 motion-safe:animate-pulse" />
      <div className="flex gap-3">
        <div className="h-[120px] flex-1 rounded-r1-24 bg-krem-200 motion-safe:animate-pulse" />
        <div className="h-[120px] flex-1 rounded-r1-24 bg-krem-200 motion-safe:animate-pulse" />
      </div>
      <div className="h-[90px] rounded-r1-24 bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-[90px] rounded-r1-24 bg-krem-200 motion-safe:animate-pulse" />
    </div>
  );
}

/** Beranda Anggota 1.0 (frame 18699, 30797, 30576, 28549, 28328, 22472, 22473). Data: poin, tabungan, setoran sendiri, produk Pasar. */
export function BerandaAnggota1() {
  const api = useApi();
  const { membership, bacaSaja } = useActiveMembership();
  const komunitasQuery = useKomunitasDetail(membership?.komunitasId);
  const komunitas = komunitasQuery.data;
  const aktifAnggota = !!membership?.membershipId;
  const mode = komunitas?.rewardDisplay;
  const adaPoin = mode ? showsPoints(mode) : true;
  const adaRupiah = mode ? showsRupiah(mode) : true;

  const poin = useQuery({
    queryKey: ['points-balance', membership?.membershipId],
    queryFn: () => api<PointsBalance>(`/points-wallet/${membership?.membershipId}/balance`),
    enabled: aktifAnggota && adaPoin,
    retry: 1
  });
  const tabungan = useSavingsBalance(adaRupiah ? membership?.membershipId : undefined);
  const konfigTabungan = useSavingsConfig();
  const tabunganAktif = konfigTabungan.data?.ledgerWriteEnabled ?? tabungan.data?.ledgerWriteEnabled ?? true;
  const setoran = useQuery({
    queryKey: ['waste-transactions', membership?.membershipId, 'mine'],
    queryFn: () => api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', { query: { anggotaMembershipId: membership?.membershipId, page: 1, pageSize: 100 } }),
    enabled: aktifAnggota,
    retry: 1
  });

  const gagal = komunitasQuery.isError || (adaPoin && poin.isError) || (adaRupiah && tabunganAktif && tabungan.isError) || setoran.isError;
  const memuat = !komunitas || (adaPoin && poin.isLoading) || (adaRupiah && tabunganAktif && tabungan.isLoading) || setoran.isLoading;

  if (gagal) {
    return (
      <div className="flex flex-col gap-3.5 px-5 pt-7">
        <Sapaan1 />
        <KeadaanGagal1
          judul="Data belum bisa dimuat"
          keterangan="Saldo, level, dan tren setoran belum bisa diambil. Setoran Anda tidak hilang. Periksa koneksi, lalu coba lagi."
          onCobaLagi={() => {
            if (komunitasQuery.isError) void komunitasQuery.refetch();
            if (poin.isError) void poin.refetch();
            if (tabungan.isError) void tabungan.refetch();
            if (setoran.isError) void setoran.refetch();
          }}
        />
      </div>
    );
  }
  if (memuat) return <BerandaMemuat1 />;

  const semua = [...(setoran.data?.items ?? [])].sort((a, b) => depositDate(b).getTime() - depositDate(a).getTime());
  // Hanya setoran terverifikasi (audit L3).
  const bulanIni = sumKg(semua.filter((t) => verifiedThisMonth(t, new Date())));
  // Rata-rata harian = kontribusi bulan ini dibagi hari yang sudah berjalan bulan ini.
  const hariBerjalan = new Date().getDate();
  const rataHarian = bulanIni / Math.max(1, hariBerjalan);
  const hari7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (6 - i));
    return d;
  });
  const kg7 = hari7.map((hari) => {
    const besok = new Date(hari);
    besok.setDate(besok.getDate() + 1);
    return semua.filter((t) => t.status === 'VERIFIED').reduce((s, t) => {
      const d = depositDate(t);
      return d >= hari && d < besok ? s + Number(t.totalWeightKg) : s;
    }, 0);
  });
  const puncak = Math.max(...kg7);
  const idxPuncak = puncak > 0 ? kg7.indexOf(puncak) : -1;

  const saldoRupiah = tabunganAktif ? (tabungan.data?.balance ?? 0) : 0;
  const poinSaldo = poin.data?.balance ?? 0;
  const poinSeumurHidup = poin.data?.lifetimePoints ?? poin.data?.balance ?? 0;
  const jumlahSetor = tabungan.data?.verifiedDepositCount ?? 0;
  const syarat = tabungan.data ? syaratSetorBerlaku(tabungan.data) : 0;
  // T5: anggota nonaktif tidak bisa menarik saldo, jadi kartu syarat tarik tidak ditampilkan.
const tampilSyarat = adaRupiah && tabunganAktif && !!tabungan.data && !bacaSaja;
  const sisa = Math.max(0, syarat - jumlahSetor);

  return (
    <div>
      <div className="relative h-[300px]">
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden rounded-b-r1-36 bg-gradient-to-b from-hutan-900 to-hutan-700">
          <DekorDaun1 />
        </div>
        <div className="relative flex flex-col gap-5 px-5 pt-6">
          <Sapaan1 gelap />
          <div className="flex items-start justify-between">
            {/* Blok poin (node 18712): label 12/15 lalu angka tanpa jarak (y 92 dan 107), chip tabungan 4 px di bawah angka (y 184), Kontribusi di y 232. */}
            <div className="flex flex-col">
              <p className="text-xs font-bold leading-[15px] tracking-[0.1em] text-limau-100">{adaPoin ? 'POIN ANDA' : 'SALDO TABUNGAN'}</p>
              {adaPoin ? (
                <p className="flex items-end gap-1.5 text-white">
                  <span className="text-[60px] font-bold leading-[73px] tracking-[-0.03em]">
                    <AngkaNaik1 kunci="beranda-poin" nilai={poinSaldo} format="angka" />
                  </span>
                  <span className="text-xl font-bold leading-6 text-limau-400">pts</span>
                </p>
              ) : (
                <p className="text-[44px] font-bold leading-[53px] text-white">
                  <AngkaNaik1 kunci="beranda-saldo" nilai={saldoRupiah} format="rupiah" />
                </p>
              )}
              {adaPoin && adaRupiah && tabunganAktif ? (
                <Link href="/app/tabungan" className="mt-1 inline-flex min-h-11 items-center self-start rounded-r1-16 bg-limau-400 px-3.5 text-[13px] font-bold text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                  Tabungan {rupiah1(saldoRupiah)}
                </Link>
              ) : null}
            </div>
            {/* Blok level (node 18720): x 272, y 96 = 4 px di bawah blok poin. */}
            {adaPoin ? (
              <div className="pt-1">
                <KartuLevel1 poin={poinSeumurHidup} siap={!!poin.data} />
              </div>
            ) : null}
          </div>
        </div>
        <p className="absolute left-5 top-[232px] text-xs text-hutan-100">Kontribusi {formatKg(bulanIni)} kg bulan ini</p>
        <div className="absolute inset-x-5 top-[252px] z-10 flex min-h-[112px] items-center justify-between rounded-r1-28 bg-kartu px-[18px] shadow-r1-melayang">
          {/* Mode baca-saja (anggota nonaktif, T5): Setor dan Tukar Poin disembunyikan (BE menolak tulis); alasannya dijelaskan banner nonaktif. */}
          {bacaSaja ? null : <Aksi1 href="/app/setor" label="Setor" latar="bg-hutan-100" ikon={<Recycle className="h-6 w-6" />} />}
          {adaPoin && !bacaSaja ? <Aksi1 href="/app/hadiah" label="Tukar Poin" latar="bg-kuning-100" ikon={<Star className="h-6 w-6" />} /> : null}
          {adaRupiah ? <Aksi1 href="/app/tabungan" label="Tabungan" latar="bg-pasir-200" ikon={<BookOpen className="h-6 w-6" />} /> : null}
          <Aksi1 href="/app/peringkat" label="Peringkat" latar="bg-limau-100" ikon={<Trophy className="h-6 w-6" />} />
        </div>
      </div>

      <div className="flex flex-col gap-4 px-5 pb-8 pt-[78px]">
        <SpandukPasang1 dalamAlur />
        {/* Anggota nonaktif boleh menjawab undangan komunitas lain (keputusan maestro), jadi kartu undangan tetap tampil. */}
        <KartuUndanganBeranda1 />
        {komunitas?.suspendedAt ? (
          <Banner1 varian="peringatan" judul={`Komunitas ditangguhkan sejak ${formatDate(komunitas.suspendedAt)}`}>
            <p className="mt-0.5 font-normal">Pencatatan setoran dan Pasar dihentikan sementara. Penarikan tabungan tetap berjalan. Hubungi admin untuk penjelasan.</p>
          </Banner1>
        ) : null}
        <div className="flex gap-3">
          {tampilSyarat ? (
            syarat > 0 ? (
              <Link href="/app/tabungan" className="flex w-[170px] shrink-0 flex-col gap-2 rounded-r1-24 border border-krem-200 bg-kartu p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                <span className="text-[13px] font-bold text-tinta-900">Syarat tarik saldo</span>
                <span className="self-center">
                  <CincinSyarat1 jumlah={jumlahSetor} syarat={syarat} />
                </span>
                <span className={cn('text-xs font-bold', sisa > 0 ? 'text-kuning-900' : 'text-hutan-700')}>{sisa > 0 ? `Tersisa ${sisa} setoran lagi` : 'Syarat terpenuhi'}</span>
              </Link>
            ) : (
              <Link href="/app/tabungan" className="flex w-[170px] shrink-0 flex-col gap-2 rounded-r1-24 border border-krem-200 bg-kartu p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                <span className="text-[13px] font-bold text-tinta-900">Tarik saldo</span>
                <span className="text-[22px] font-bold leading-7 text-hutan-700">Bisa tarik kapan saja</span>
              </Link>
            )
          ) : null}
          <div className={cn('flex min-w-0 flex-1 gap-3', tampilSyarat ? 'flex-col' : 'flex-row')}>
            <div className="flex min-h-[84px] flex-1 flex-col justify-center rounded-r1-24 bg-limau-100 px-4 py-3.5">
              <span className="text-xs text-limau-900">Bulan ini</span>
              <span className="text-[28px] font-bold leading-[34px] text-hutan-900">{formatKg(bulanIni)} kg</span>
            </div>
            <div className="relative flex min-h-[84px] flex-1 flex-col justify-center overflow-hidden rounded-r1-24 bg-hutan-900 px-4 py-3.5">
              <svg aria-hidden="true" viewBox="0 0 168 84" fill="none" className="absolute inset-0 h-full w-full">
                <circle className="stroke-kartu" cx="145" cy="59" r="45" strokeOpacity="0.122" strokeWidth="1.2" />
                <circle className="stroke-limau-400" cx="145" cy="59" r="27" strokeOpacity="0.2" strokeWidth="1.2" />
              </svg>
              <span className="relative text-xs text-hutan-100">Rata-rata harian</span>
              <span className="relative text-[22px] font-bold leading-[27px] text-white">{formatNumber(Math.round(rataHarian * 10) / 10)} kg/hari</span>
            </div>
          </div>
        </div>

        <section aria-label="Tren setoran mingguan" className="flex flex-col gap-3 rounded-r1-24 border border-krem-200 bg-kartu p-[18px]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-tinta-900">Tren setoran mingguan</h2>
            {idxPuncak >= 0 ? <span className="rounded-full bg-kuning-100 px-2.5 py-1 text-xs font-bold text-kuning-900">Puncak: {NAMA_HARI_PENUH[hari7[idxPuncak].getDay()]}</span> : null}
          </div>
          <p className="text-xs text-tinta-500">Aktivitas 7 hari terakhir</p>
          <GrafikBatang1
            data={hari7.map((h, i) => ({ label: NAMA_HARI[h.getDay()], nilai: kg7[i], labelSr: NAMA_HARI_PENUH[h.getDay()] }))}
            sorot={idxPuncak >= 0 ? idxPuncak : undefined}
            satuan="kg"
            tinggi={100}
            formatNilai={formatKg}
            ariaLabel="Berat setoran terverifikasi 7 hari terakhir"
            interaktif
            teksBesar
          />
        </section>

        {membership ? <PasarKarusel1 komunitasId={membership.komunitasId} /> : null}

        <section aria-label="Jelajahi" className="flex flex-col gap-2.5">
          <h2 className="text-base font-bold text-tinta-900">Jelajahi</h2>
          <div className="flex gap-2.5">
            <UbinJelajah1 href="/app/daftar-harga" label="Daftar Harga" latar="bg-logam-soft" ikon={<Coins className="h-6 w-6" />} />
            <UbinJelajah1 href="/app/linkage" label="Jelajah" latar="bg-organic-soft" ikon={<Leaf className="h-6 w-6" />} />
            <UbinJelajah1 href="/app/pengetahuan" label="Pengetahuan" latar="bg-metal-soft" ikon={<BookOpen className="h-6 w-6" />} />
          </div>
        </section>
      </div>
    </div>
  );
}

/** Beranda tanpa komunitas (frame 22474): kartu ajakan gabung + "Untuk Anda". Permintaan bergabung yang menunggu tetap tampil. */
export function BerandaTanpaKomunitas1() {
  const api = useApi();
  const { update, status } = useSession();
  const [menyegarkan, setMenyegarkan] = useState(false);
  const { data: permintaan } = useQuery({
    queryKey: ['my-join-requests'],
    queryFn: () => api<KomunitasJoinRequestSummary[]>('/komunitas/join-requests/mine'),
    enabled: status === 'authenticated'
  });
  const menunggu = (permintaan ?? []).filter((r) => r.status === 'PENDING');
  async function segarkan() {
    setMenyegarkan(true);
    try {
      const baru = await update({ refresh: true });
      if (!baru?.user?.memberships?.length) toast('Belum ada perubahan status. Coba lagi setelah Pengurus menyetujui.');
    } finally {
      setMenyegarkan(false);
    }
  }
  const kelasUbin = 'flex min-h-[100px] min-w-0 flex-1 items-center justify-center rounded-r1-22 border border-krem-200 bg-kartu p-3 text-center text-xs font-bold text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700';
  return (
    <div className="flex flex-col gap-3.5 px-5 pb-8 pt-7">
      <Sapaan1 />
      <KartuUndanganBeranda1 />
      {menunggu.map((r) => (
        <Banner1 key={r.id} varian="peringatan" judul={`Menunggu persetujuan: ${r.komunitas.name}`}>
          <p className="mt-0.5 font-normal">Diajukan {formatDate(r.requestedAt)}</p>
        </Banner1>
      ))}
      <div className="flex flex-col items-center gap-3 rounded-r1-28 border border-krem-200 bg-kartu p-6 text-center">
        <span aria-hidden="true" className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-limau-100 text-daun-600">
          <UserPlus className="h-6 w-6" />
        </span>
        <h2 className="text-[17px] font-bold leading-[21px] text-tinta-900">Anda belum tergabung di komunitas manapun</h2>
        <p className="text-[13px] leading-4 text-tinta-500">Gabung ke komunitas dulu untuk bisa menyetor sampah dan menukar poin.</p>
      </div>
      <Link href="/app/gabung-komunitas" className="inline-flex h-12 w-full items-center justify-center rounded-full bg-daun-600 px-7 text-[15px] font-bold text-white hover:bg-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2">
        Cari &amp; Gabung Komunitas
      </Link>
      <h2 className="text-base font-bold text-tinta-900">Untuk Anda</h2>
      <div className="flex gap-2.5">
        <Link href="/app/pengetahuan?jenis=PANDUAN" className={kelasUbin}>
          Panduan Pemilahan Sampah
        </Link>
        <Link href="/app/faq" className={kelasUbin}>
          FAQ
        </Link>
        <Link href="/app/peringkat" className={kelasUbin}>
          Papan Peringkat
        </Link>
      </div>
      <Tombol1 varian="teks" disabled={menyegarkan} onClick={() => void segarkan()}>
        <RefreshCw className={cn('h-4 w-4', menyegarkan && 'animate-spin')} aria-hidden="true" />
        Perbarui status
      </Tombol1>
    </div>
  );
}
