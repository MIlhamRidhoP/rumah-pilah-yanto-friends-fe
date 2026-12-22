'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { Bell, BookOpen, X, ClipboardCheck, Coins, TriangleAlert, Gift, CalendarDays, ChartColumn, ChevronRight, History, LayoutDashboard, Leaf, Recycle, Rss, Search, Settings, ShoppingBag, SquarePen, Trophy, User, Users, Wallet, Package, Truck } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { DialogKonfirmasi1 } from '@/components/pwa-1/sheet';
import { KeadaanKosong1, Tombol1 } from '@/components/pwa-1/elemen';
import { usePasangAplikasi } from '@/components/pwa-1/pasang';
import { useMarketSummary } from '@/hooks/use-market';
import { useApi } from '@/hooks/use-api';
import { logout } from '@/lib/session-end';
import { formatNumber } from '@/lib/format';
import { useActiveMembership, useBolehCatatPenarikan } from '@/hooks/use-active-membership';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { useJumlahPengajuanKoreksi } from '@/hooks/use-correction-requests';

/*
 * Lainnya Petugas 1.0 (halaman 32388: Normal 147709, Rupiah saja 147815, Poin saja 41043). Ukuran dari node: AppBar tinggi 76 (judul 22/700, subjudul 14),
 * konten padding 8/16/16/16 jarak 8; baris tinggi 56 radius 14 putih garis krem/200 padding 16 jarak 12; ikon 24; huruf 15/600 hutan/900.
 * Urutan frame: Anggota, Riwayat setoran, Catat hasil olahan, Catat penarikan (bukan mode Poin saja), Statistik,
 * Notifikasi, Akun saya, lalu "lihat saja": Feed, Event, Pasar, lalu Pengetahuan.
 * Baris "Penukaran hadiah (lihat saja)" di frame Normal berlabel usulan dan menunggu keputusan pemilik (peran Petugas atas hadiah belum ada), jadi tidak dibuat.
 */

const LABEL_MODE: Record<string, string> = { POINTS: 'Poin saja', RUPIAH: 'Rupiah saja', BOTH: 'Poin dan Rupiah' };

/* ---------- Cari menu ---------- */

/** Huruf kecil tanpa aksen, supaya "Sandi", "sandi", dan "sàndi" sama. */
const normalisasi = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Kata kunci sinonim per rute (selain label dan keterangan baris). */
const KATA_KUNCI: Record<string, string> = {
  '/app/anggota': 'anggota petugas member nasabah warga kelola anggota',
  '/app/riwayat': 'riwayat setoran histori sejarah',
  '/app/pendataan/koreksi/pengajuan': 'koreksi pengajuan ralat ubah setoran',
  '/app/pendataan/olahan': 'olahan hasil olahan kompos produk',
  '/app/pendataan/penarikan': 'penarikan tarik saldo uang cairkan',
  '/app/pendataan/statistik': 'statistik grafik angka ringkasan',
  '/app/notifikasi': 'notifikasi pemberitahuan pesan lonceng',
  '/app/akun': 'akun sandi kata sandi password profil nama email keluar',
  '/app/feed': 'feed kabar postingan komunitas',
  '/app/event': 'event acara kegiatan',
  '/app/event/kelola': 'event acara kegiatan kelola buat centang hadir bagikan poin',
  '/app/hadiah/kelola': 'hadiah kelola katalog permintaan penukaran tukar reward poin',
  '/app/pasar': 'pasar belanja toko beli jual',
  '/app/hadiah': 'hadiah tukar penukaran reward poin',
  '/app/pengetahuan': 'pengetahuan panduan artikel belajar cara',
  '/app/kelola/pengaturan': 'pengaturan komunitas profil imbalan syarat tarik setelan',
  '/app/daftar-harga': 'harga katalog daftar harga tarif jenis sampah',
  '/app/pendataan/setoran-bank': 'setoran bank sampah uang bank',
  '/app/penjualan': 'penjualan jual stok pembeli pengepul bank sampah induk kas',
  '/app/kelola/monitoring': 'monitoring pantau ringkasan grafik laporan',
  '/app/kelola/anomali': 'anomali janggal curiga tinjau',
  '/app/pasar/kelola': 'kelola pasar pesanan toko',
  '/app/pengetahuan/kelola': 'pengetahuan kelola artikel panduan tulis',
  '/app/peringkat': 'peringkat ranking papan peringkat',
  '/app/linkage': 'jelajah cari komunitas temukan',
  '/pasang': 'pasang layar utama install aplikasi'
};

/** Cocok bila setiap kata pencarian ada di label, keterangan, atau kata kunci. */
function cocokMenu(q: string, label: string, sub: string | undefined, href: string): boolean {
  const kata = normalisasi(q).split(/\s+/).filter(Boolean);
  if (kata.length === 0) return true;
  const jerami = normalisasi(`${label} ${sub ?? ''} ${KATA_KUNCI[href] ?? ''}`);
  return kata.every((k) => jerami.includes(k));
}

function KolomCariMenu1({ nilai, onUbah }: { nilai: string; onUbah: (v: string) => void }) {
  return (
    <div className="flex h-12 items-center gap-2.5 rounded-[18px] border border-krem-200 bg-kartu pl-4 pr-1 focus-within:ring-2 focus-within:ring-hutan-700">
      <Search className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />
      <label htmlFor="cari-menu" className="sr-only">
        Cari menu
      </label>
      <input id="cari-menu" type="search" value={nilai} onChange={(e) => onUbah(e.target.value)} placeholder="Cari menu" autoComplete="off" className="min-w-0 flex-1 bg-transparent text-base text-tinta-900 placeholder:text-tinta-500 focus:outline-none [&::-webkit-search-cancel-button]:hidden" />
      {nilai ? (
        <button type="button" aria-label="Kosongkan pencarian" onClick={() => onUbah('')} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

function MenuKosong1({ q, onHapus }: { q: string; onHapus: () => void }) {
  return (
    <KeadaanKosong1
      judul="Menu tidak ditemukan"
      keterangan={`Tidak ada menu yang cocok dengan “${q.trim()}”.`}
      aksi={
        <Tombol1 varian="garis" className="w-auto" onClick={onHapus}>
          Hapus pencarian
        </Tombol1>
      }
    />
  );
}

interface Baris {
  href: string;
  label: string;
  ikon: typeof Users;
  tampil: boolean;
  /** Jumlah yang menunggu; lencana hanya tampil bila > 0. */
  lencana?: number;
}

function BarisMenu({ href, label, ikon: Ikon, lencana }: Baris) {
  return (
    <Link
      href={href}
      className="flex h-14 items-center gap-3 rounded-r1-14 border border-krem-200 bg-kartu px-4 text-[15px] font-semibold text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      <Ikon className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {lencana ? (
        <span role="status" aria-label={`${lencana} menunggu`} className="flex h-6 min-w-6 items-center justify-center rounded-full bg-kuning-500 px-1.5 text-xs font-bold text-tinta-900">
          {lencana}
        </span>
      ) : null}
      <ChevronRight className="h-5 w-5 shrink-0 text-tinta-500" aria-hidden="true" />
    </Link>
  );
}

export function LainnyaPetugas1() {
  const { membership } = useActiveMembership();
  const detail = useKomunitasDetail(membership?.komunitasId);
  const mode = detail.data?.rewardDisplay ?? '';
  const jumlahPengajuan = useJumlahPengajuanKoreksi();
  const bolehPenarikan = useBolehCatatPenarikan();
  const [cari, setCari] = useState('');
  const adaRupiah = mode !== 'POINTS';
  const adaPoin = mode !== 'RUPIAH';
  const baris: Baris[] = [
    { href: '/app/anggota', label: 'Anggota', ikon: Users, tampil: true },
    { href: '/app/riwayat', label: 'Riwayat setoran', ikon: History, tampil: true },
    { href: '/app/pendataan/koreksi/pengajuan', label: 'Pengajuan koreksi', ikon: ClipboardCheck, tampil: true, lencana: jumlahPengajuan },
    { href: '/app/pendataan/olahan', label: 'Catat hasil olahan', ikon: Leaf, tampil: true },
    { href: '/app/pendataan/olahan/riwayat', label: 'Riwayat hasil olahan', ikon: History, tampil: true },
    { href: '/app/pendataan/penarikan', label: 'Catat penarikan', ikon: Wallet, tampil: adaRupiah && bolehPenarikan },
    { href: '/app/pendataan/statistik', label: 'Statistik', ikon: ChartColumn, tampil: true },
    { href: '/app/notifikasi', label: 'Notifikasi', ikon: Bell, tampil: true },
    { href: '/app/akun', label: 'Akun saya', ikon: User, tampil: true },
    { href: '/app/feed', label: 'Feed (lihat saja)', ikon: Rss, tampil: true },
    { href: '/app/event', label: 'Event (lihat saja)', ikon: CalendarDays, tampil: true },
    { href: '/app/pasar', label: 'Pasar (lihat saja)', ikon: ShoppingBag, tampil: true },
    // Keputusan pemilik 12 Des (Penjualan butir 5): Petugas boleh melihat daftar penjualan; catat dan batal hanya Pengurus.
    { href: '/app/penjualan', label: 'Penjualan (lihat saja)', ikon: Truck, tampil: true },
    // Frame 147953 (usulan) disetujui pemilik 9 Des 2026; hanya bila mode imbalan memuat poin.
    { href: '/app/hadiah', label: 'Penukaran hadiah (lihat saja)', ikon: Gift, tampil: adaPoin },
    { href: '/app/pengetahuan', label: 'Pengetahuan', ikon: BookOpen, tampil: true }
  ];
  const tampilBaris = baris.filter((b) => b.tampil && cocokMenu(cari, b.label, undefined, b.href));
  return (
    <div>
      <header className="flex h-[76px] items-center bg-krem-50 px-5 pb-3 pt-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="text-[22px] font-bold leading-[27px] text-tinta-900">Lainnya</h1>
          {LABEL_MODE[mode] ? <p className="truncate text-sm text-tinta-500">Mode imbalan: {LABEL_MODE[mode]} (diatur Pengurus)</p> : null}
        </div>
      </header>
      <div className="px-4 pt-2">
        <KolomCariMenu1 nilai={cari} onUbah={setCari} />
      </div>
      {tampilBaris.length === 0 ? (
        <div className="px-4">
          <MenuKosong1 q={cari} onHapus={() => setCari('')} />
        </div>
      ) : (
        <nav aria-label="Menu Lainnya" className="flex flex-col gap-2 px-4 pb-4 pt-3">
          {tampilBaris.map((b) => (
            <BarisMenu key={b.href} {...b} />
          ))}
        </nav>
      )}
    </div>
  );
}

interface BarisPengurus {
  href: string;
  label: string;
  sub?: string;
  ikon: typeof Users;
  /** Titik kuning penanda ada yang menunggu (Kelola Pasar, frame 79903). */
  titik?: boolean;
  /** Lencana hitungan merah (Lencana / Hitungan, frame 251765): hanya tampil bila > 0. */
  hitungan?: number;
}

function BarisPengurus1({ href, label, sub, ikon: Ikon, titik, hitungan }: BarisPengurus) {
  return (
    <Link href={href} className="flex min-h-14 items-center gap-3 border-b border-krem-200 px-4 py-2 last:border-b-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-hutan-700">
      <span aria-hidden="true" className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-limau-100 text-hutan-700">
        <Ikon className="h-6 w-6" />
        {titik ? <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-hutan-900 bg-kuning-500" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold leading-5 text-tinta-900">{label}</span>
        {sub ? <span className="block truncate text-sm text-tinta-500">{sub}</span> : null}
      </span>
      {hitungan ? (
        <span role="status" aria-label={`${hitungan} belum ditinjau`} className="flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded-full bg-bahaya-600 px-[5px] text-[13px] font-bold leading-none text-white">
          {hitungan > 99 ? '99+' : hitungan}
        </span>
      ) : null}
      <ChevronRight className="h-5 w-5 shrink-0 text-tinta-900" aria-hidden="true" />
    </Link>
  );
}

function KelompokPengurus1({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-bold text-tinta-500">{judul}</h2>
      <div className="flex flex-col overflow-hidden rounded-r1-20 border border-krem-200 bg-kartu">{children}</div>
    </section>
  );
}

/**
 * Lainnya Pengurus 1.0 (frame Lainnya Menu 79903): tiga kelompok Kelola, Untuk Anda, Akun, lalu "Keluar dari aplikasi".
 * Rute baru /app/lainnya untuk PENGURUS (sebelumnya tab Lainnya membuka /app/akun). Baris "Feed komunitas" tidak ada di frame, ditambahkan karena
 * Feed tadinya terjangkau dari blok Jelajah Beranda yang kini dihapus. "Penukaran hadiah" membuka /app/hadiah (daftar penukaran Pengurus tetap di Beranda).
 */
export function LainnyaPengurus1() {
  const api = useApi();
  const { data: session } = useSession();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const { data: pasar } = useMarketSummary();
  const { siap, terpasang } = usePasangAplikasi();
  const [keluar, setKeluar] = useState(false);
  const anggota = useQuery({
    queryKey: ['komunitas-members', komunitasId, 'all'],
    queryFn: () => api<{ items: { role: 'PENGURUS' | 'PETUGAS' | 'ANGGOTA'; status: string; user: { id: string } }[] }>(`/komunitas/${komunitasId}/members`, { query: { page: 1, pageSize: 300 } }),
    enabled: !!komunitasId
  });
  // Jumlah anomali belum ditinjau (frame 251765); kunci sama dengan Monitoring sebelumnya, ikut disegarkan saat anomali ditandai.
  const anomali = useQuery({
    queryKey: ['anomali-ringkas', komunitasId],
    queryFn: () => api<{ totalOpen: number }>(`/komunitas/${komunitasId}/anomalies`, { query: { status: 'open' } }),
    enabled: !!komunitasId
  });
  const aktif = (anggota.data?.items ?? []).filter((m) => m.status === 'ACTIVE');
  const hitung = (peran: 'ANGGOTA' | 'PETUGAS') => new Set(aktif.filter((m) => m.role === peran).map((m) => m.user.id)).size;
  const subAnggota = anggota.data ? `${formatNumber(hitung('ANGGOTA'))} anggota · ${formatNumber(hitung('PETUGAS'))} petugas` : undefined;
  const menunggu = pasar?.pendingToProcess ?? 0;
  const [cari, setCari] = useState('');
  type BarisData = BarisPengurus & { kunci: string };
  const kelompok: { judul: string; baris: BarisData[] }[] = [
    {
      judul: 'Kelola',
      baris: [
        { kunci: 'anggota', href: '/app/anggota', label: 'Anggota dan Petugas', sub: subAnggota, ikon: Users },
        { kunci: 'pengaturan', href: '/app/kelola/pengaturan', label: 'Pengaturan komunitas', sub: 'Profil, imbalan, syarat tarik', ikon: Settings },
        { kunci: 'harga', href: '/app/daftar-harga', label: 'Daftar harga', ikon: Coins },
        { kunci: 'setoran-bank', href: '/app/pendataan/setoran-bank', label: 'Setoran bank sampah', sub: 'Catat uang dari bank sampah', ikon: Recycle },
        { kunci: 'penjualan', href: '/app/penjualan', label: 'Penjualan', sub: 'Jual stok ke bank induk atau pengepul', ikon: Truck },
        { kunci: 'monitoring', href: '/app/kelola/monitoring', label: 'Monitoring', sub: 'Ringkasan setoran, tabungan, dan perlu tindakan', ikon: ChartColumn },
        { kunci: 'anomali', href: '/app/kelola/anomali', label: 'Anomali', sub: 'Setoran yang perlu dicek', ikon: TriangleAlert, hitungan: anomali.data?.totalOpen },
        { kunci: 'olahan', href: '/app/pendataan/olahan/jenis', label: 'Hasil olahan', sub: 'Jenis, riwayat, grafik, jadikan produk', ikon: Leaf },
        { kunci: 'kelola-pasar', href: '/app/pasar/kelola', label: 'Kelola Pasar', sub: menunggu > 0 ? `${formatNumber(menunggu)} pesanan menunggu` : undefined, ikon: Package, titik: menunggu > 0 },
        { kunci: 'hadiah', href: '/app/hadiah/kelola', label: 'Hadiah', sub: 'Katalog dan penukaran, diambil di komunitas', ikon: Gift },
        { kunci: 'event', href: '/app/event/kelola', label: 'Event', sub: 'Buat event, centang hadir, bagikan poin', ikon: CalendarDays },
        { kunci: 'pengetahuan-kelola', href: '/app/pengetahuan/kelola', label: 'Pengetahuan kelola', sub: 'Artikel dan panduan komunitas', ikon: SquarePen }
      ]
    },
    {
      judul: 'Untuk Anda',
      baris: [
        { kunci: 'panduan', href: '/app/pengetahuan', label: 'Panduan', sub: 'Cara memakai aplikasi', ikon: BookOpen },
        { kunci: 'peringkat', href: '/app/peringkat', label: 'Peringkat', ikon: Trophy },
        { kunci: 'jelajah', href: '/app/linkage', label: 'Jelajah', ikon: Search },
        { kunci: 'feed', href: '/app/feed', label: 'Feed komunitas', ikon: Rss },
        { kunci: 'pasar', href: '/app/pasar', label: 'Pasar', sub: 'Belanja dari komunitas', ikon: ShoppingBag }
      ]
    },
    {
      judul: 'Akun',
      baris: [
        { kunci: 'akun', href: '/app/akun', label: 'Akun saya', sub: session?.user?.name ?? undefined, ikon: User },
        ...(siap && !terpasang ? [{ kunci: 'pasang', href: '/pasang', label: 'Pasang ke layar utama', ikon: LayoutDashboard }] : [])
      ]
    }
  ];
  // Pencarian menyaring baris semua kelompok; kelompok tanpa hasil disembunyikan.
  const kelompokTampil = kelompok.map((k) => ({ ...k, baris: k.baris.filter((b) => cocokMenu(cari, b.label, b.sub, b.href)) })).filter((k) => k.baris.length > 0);
  const tampilKeluar = cocokMenu(cari, 'Keluar dari aplikasi', 'logout keluar sesi', '');
  return (
    <div>
      <header className="flex flex-col gap-0.5 bg-krem-50 px-5 pb-3 pt-4">
        <h1 className="text-2xl font-bold leading-[29px] text-tinta-900">Lainnya</h1>
        {membership?.komunitasName ? <p className="truncate text-sm text-tinta-500">{membership.komunitasName}</p> : null}
      </header>
      <div className="flex flex-col gap-4 px-4 pb-6">
        <KolomCariMenu1 nilai={cari} onUbah={setCari} />
        {kelompokTampil.map((k) => (
          <KelompokPengurus1 key={k.judul} judul={k.judul}>
            {k.baris.map(({ kunci, ...b }) => (
              <BarisPengurus1 key={kunci} {...b} />
            ))}
          </KelompokPengurus1>
        ))}
        {kelompokTampil.length === 0 && !tampilKeluar ? <MenuKosong1 q={cari} onHapus={() => setCari('')} /> : null}
        {tampilKeluar ? (
          <Tombol1 varian="garis" className="mt-2 border-hutan-700" onClick={() => setKeluar(true)}>
            Keluar dari aplikasi
          </Tombol1>
        ) : null}
      </div>
      <DialogKonfirmasi1
        buka={keluar}
        onTutup={() => setKeluar(false)}
        judul="Keluar dari perangkat ini?"
        isi="Hanya sesi di perangkat ini yang ditutup. Perangkat lain yang sedang masuk tetap aktif."
        labelYa="Keluar"
        onYa={() => void logout('/', 'device')}
      />
    </div>
  );
}
