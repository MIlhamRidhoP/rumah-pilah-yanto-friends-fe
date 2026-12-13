'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronLeft, Download, EllipsisVertical, Share, SquarePlus } from 'lucide-react';
import { Tema1 } from '@/components/tema-1/tema-1';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { cn } from '@/lib/utils';
import { Banner1, Chip1, Tombol1 } from './elemen';

/*
 * Pasang ke layar utama 1.0 (Auth 1.0 / Pasang ke layar utama: Android 71218, iPhone 71511, Spanduk di Beranda 71782).
 * Android/Chrome memakai `beforeinstallprompt`; iPhone (Safari) tidak punya prompt sehingga hanya diberi panduan langkah.
 * Spanduk tampil satu kali di Beranda lalu diingat di HP (localStorage).
 */

interface PeristiwaPasang extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const KUNCI_SPANDUK_PASANG = 'rumahpilah:spanduk-pasang';

// Peristiwa ini hanya datang sekali saat halaman dimuat, jadi ditangkap di tingkat modul agar tetap ada saat pindah halaman.
let peristiwaTertunda: PeristiwaPasang | null = null;
let sudahTerpasang = false;
const pendengar = new Set<() => void>();
const kabari = () => pendengar.forEach((fn) => fn());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    peristiwaTertunda = e as PeristiwaPasang;
    kabari();
  });
  window.addEventListener('appinstalled', () => {
    peristiwaTertunda = null;
    sudahTerpasang = true;
    try {
      localStorage.setItem(KUNCI_SPANDUK_PASANG, '1');
    } catch {
      /* penyimpanan dimatikan: spanduk boleh muncul lagi */
    }
    kabari();
  });
}

export type PlatformPasang = 'android' | 'iphone' | 'lain';

function deteksiPlatform(): PlatformPasang {
  const ua = navigator.userAgent;
  // iPadOS 13+ mengaku Mac; bedakan lewat layar sentuh.
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'iphone';
  if (/Android/i.test(ua)) return 'android';
  return 'lain';
}

function deteksiStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export interface KeadaanPasang {
  /** false sampai komponen terpasang di peramban (hindari ketidakcocokan hidrasi). */
  siap: boolean;
  platform: PlatformPasang;
  /** Sudah dibuka dari layar utama (standalone) atau baru saja dipasang. */
  terpasang: boolean;
  /** Chrome menawarkan pemasangan langsung. */
  bisaLangsung: boolean;
  pasangLangsung: () => Promise<boolean>;
}

export function usePasangAplikasi(): KeadaanPasang {
  const [siap, setSiap] = React.useState(false);
  const [platform, setPlatform] = React.useState<PlatformPasang>('lain');
  const [terpasang, setTerpasang] = React.useState(false);
  const [bisaLangsung, setBisaLangsung] = React.useState(false);

  React.useEffect(() => {
    const sinkron = () => {
      setTerpasang(sudahTerpasang || deteksiStandalone());
      setBisaLangsung(peristiwaTertunda !== null);
    };
    setPlatform(deteksiPlatform());
    sinkron();
    setSiap(true);
    pendengar.add(sinkron);
    return () => {
      pendengar.delete(sinkron);
    };
  }, []);

  const pasangLangsung = React.useCallback(async () => {
    const e = peristiwaTertunda;
    if (!e) return false;
    await e.prompt();
    const { outcome } = await e.userChoice;
    // Peristiwa hanya boleh dipakai sekali.
    peristiwaTertunda = null;
    kabari();
    return outcome === 'accepted';
  }, []);

  return { siap, platform, terpasang, bisaLangsung, pasangLangsung };
}

function bacaSpanduk(): boolean {
  try {
    return localStorage.getItem(KUNCI_SPANDUK_PASANG) === '1';
  } catch {
    return false;
  }
}

function tulisSpanduk() {
  try {
    localStorage.setItem(KUNCI_SPANDUK_PASANG, '1');
  } catch {
    /* penyimpanan dimatikan */
  }
}

/**
 * Spanduk ajakan pasang (node 71788): kartu putih, ubin logo 52, judul 18/700, isi 16, tombol Pasang + Nanti saja (tinggi 52).
 * Tampil satu kali: "Pasang" (Android: dialog Chrome; iPhone: panduan) atau "Nanti saja" menyimpannya, dan tidak muncul lagi.
 * Hanya di Beranda (/app) dan hanya bila pemasangan mungkin (Chrome menawarkan, atau iPhone). Pintu tetap ada di menu Akun.
 * `dalamAlur`: kartu ikut alur halaman (Beranda Anggota 1.0, node 71782), tidak menutupi isi.
 * Tanpa `dalamAlur` (dipasang di layout): melayang di atas menu bawah dan TIDAK tampil untuk ANGGOTA (kartunya ada di Beranda 1.0).
 */
export function SpandukPasang1({ dalamAlur = false }: { dalamAlur?: boolean }) {
  const pathname = usePathname();
  const { membership } = useActiveMembership();
  const router = useRouter();
  const { siap, platform, terpasang, bisaLangsung, pasangLangsung } = usePasangAplikasi();
  const [disimpan, setDisimpan] = React.useState(true);
  React.useEffect(() => setDisimpan(bacaSpanduk()), []);

  const mungkin = platform === 'iphone' || bisaLangsung;
  if (pathname !== '/app' || !siap || disimpan || terpasang || !mungkin) return null;
  // Beranda 1.0 Anggota, Petugas, dan Pengurus memasang kartu di dalam alur; versi melayang hanya untuk pengguna tanpa keanggotaan.
  if (!dalamAlur && membership) return null;

  const tutup = () => {
    tulisSpanduk();
    setDisimpan(true);
  };
  const pasang = async () => {
    if (platform === 'iphone' && !bisaLangsung) {
      tutup();
      router.push('/pasang');
      return;
    }
    await pasangLangsung();
    tutup();
  };

  const kartu = (
      <section aria-label="Ajakan pasang aplikasi" className={cn('pointer-events-auto flex flex-col gap-3.5 rounded-3xl border border-krem-200 bg-kartu p-5', !dalamAlur && 'shadow-r1-dialog')}>
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/rumahpilah-ubin-krem.svg" alt="" width={52} height={52} className="h-[52px] w-[52px] shrink-0 rounded-2xl" />
          <h2 className="min-w-0 flex-1 text-lg font-bold leading-6 text-tinta-900">Pasang RumahPilah di HP Anda</h2>
        </div>
        <p className="text-base leading-6 text-tinta-500">Buka lebih cepat dari layar utama, seperti aplikasi biasa.</p>
        <div className="flex gap-2.5">
          <Tombol1 className="h-[52px] flex-1 px-7 text-base" onClick={pasang}>
            Pasang
          </Tombol1>
          <Tombol1 varian="teks" className="h-[52px] flex-1 px-5 text-base" onClick={tutup}>
            Nanti saja
          </Tombol1>
        </div>
      </section>
  );

  if (dalamAlur) return kartu;
  return <Tema1 className="pointer-events-none fixed inset-x-0 bottom-[104px] z-30 mx-auto max-w-md px-5">{kartu}</Tema1>;
}

/** Baris menu Akun > Pasang ke layar utama: disembunyikan bila sudah dibuka dari layar utama. */
export function PintuPasangAkun1({ className }: { className?: string }) {
  const { siap, terpasang } = usePasangAplikasi();
  if (!siap || terpasang) return null;
  return (
    <Link href="/pasang" className={cn('flex min-h-[56px] items-center gap-3 rounded-lg border border-border bg-card p-3.5 transition-colors active:bg-surface', className)}>
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-primary-50 text-primary">
        <Download className="h-[18px] w-[18px]" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-bold text-ink">Pasang ke layar utama</div>
        <div className="text-xs text-muted">Buka lebih cepat, seperti aplikasi biasa</div>
      </div>
    </Link>
  );
}

interface Langkah {
  judul: string;
  isi: string;
  ikon: React.ReactNode;
}

const kelasIkon = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-krem-200 text-tinta-900';
const ikonHasil = (
  // eslint-disable-next-line @next/next/no-img-element
  <img src="/images/rumahpilah-ubin-gelap.svg" alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-[10px]" />
);

const LANGKAH: Record<'android' | 'iphone', { pengantar: string; langkah: Langkah[]; catatan: string }> = {
  android: {
    pengantar: 'Buka RumahPilah langsung dari layar utama HP Anda, tanpa mengetik alamat. Ikuti 3 langkah di Chrome.',
    langkah: [
      { judul: 'Ketuk ikon menu tiga titik', isi: 'Di pojok kanan atas Chrome.', ikon: <span className={kelasIkon}><EllipsisVertical className="h-6 w-6" aria-hidden="true" /></span> },
      { judul: 'Pilih Pasang aplikasi', isi: 'Atau Tambahkan ke layar utama.', ikon: <span className={kelasIkon}><Download className="h-6 w-6" aria-hidden="true" /></span> },
      { judul: 'Ketuk Pasang', isi: 'Ikon RumahPilah muncul di layar utama HP Anda.', ikon: ikonHasil }
    ],
    catatan: 'Tidak ada menu Pasang aplikasi? Buka RumahPilah lewat Chrome, bukan dari dalam aplikasi lain.'
  },
  iphone: {
    pengantar: 'Buka RumahPilah langsung dari layar utama iPhone Anda, tanpa mengetik alamat. Ikuti 3 langkah di Safari.',
    langkah: [
      { judul: 'Ketuk ikon bagikan', isi: 'Di bilah bawah Safari.', ikon: <span className={kelasIkon}><Share className="h-6 w-6" aria-hidden="true" /></span> },
      { judul: 'Pilih Tambah ke Layar Utama', isi: 'Geser daftar ke atas bila belum terlihat.', ikon: <span className={kelasIkon}><SquarePlus className="h-6 w-6" aria-hidden="true" /></span> },
      { judul: 'Ketuk Tambah', isi: 'Di pojok kanan atas. Ikon RumahPilah muncul di layar utama.', ikon: ikonHasil }
    ],
    catatan: 'Gunakan Safari. Peramban lain di iPhone mungkin tidak menampilkan pilihan ini.'
  }
};

/** Layar panduan pasang (node 71218 Android, 71511 iPhone): kembali 44, judul 22/700, 3 langkah, banner info, tombol Mengerti. */
export function LayarPasang1() {
  const router = useRouter();
  const { siap, platform, terpasang, bisaLangsung, pasangLangsung } = usePasangAplikasi();
  const [pilihan, setPilihan] = React.useState<'android' | 'iphone' | null>(null);
  const jenis: 'android' | 'iphone' = pilihan ?? (platform === 'iphone' ? 'iphone' : 'android');
  const data = LANGKAH[jenis];

  const kembali = () => {
    if (window.history.length > 1) router.back();
    else router.push('/');
  };

  return (
    <Tema1 className="mx-auto min-h-screen max-w-md bg-krem-50 px-5 pb-10 pt-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={kembali}
          aria-label="Kembali"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-krem-200 bg-kartu text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
        >
          <ChevronLeft className="h-6 w-6" aria-hidden="true" />
        </button>
        <h1 className="text-[22px] font-bold leading-[27px] text-tinta-900">Pasang ke layar utama</h1>
      </div>

      {siap && terpasang ? (
        <Banner1 varian="sukses" className="mt-5">
          RumahPilah sudah terpasang di HP Anda.
        </Banner1>
      ) : null}

      <div className="mt-5 flex gap-2" role="group" aria-label="Jenis HP">
        <Chip1 aktif={jenis === 'android'} onClick={() => setPilihan('android')}>
          Android
        </Chip1>
        <Chip1 aktif={jenis === 'iphone'} onClick={() => setPilihan('iphone')}>
          iPhone
        </Chip1>
      </div>

      <p className="mt-4 text-base leading-6 text-tinta-500">{data.pengantar}</p>

      <ol className="mt-5 flex flex-col gap-3">
        {data.langkah.map((l, i) => (
          <li key={l.judul} className="flex min-h-[104px] items-center gap-3.5 rounded-3xl border border-krem-200 bg-kartu p-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-hutan-900 text-2xl font-bold text-white" aria-hidden="true">
              {i + 1}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="text-[17px] font-bold leading-tight text-tinta-900">
                <span className="sr-only">Langkah {i + 1}: </span>
                {l.judul}
              </p>
              <p className="text-sm text-tinta-500">{l.isi}</p>
            </div>
            {l.ikon}
          </li>
        ))}
      </ol>

      <Banner1 varian="info" className="mt-4">
        {data.catatan}
      </Banner1>

      <div className="mt-6 flex flex-col gap-3">
        {siap && bisaLangsung && jenis === 'android' ? (
          <Tombol1 className="h-14 text-lg" onClick={() => void pasangLangsung()}>
            Pasang sekarang
          </Tombol1>
        ) : null}
        <Tombol1 varian={siap && bisaLangsung && jenis === 'android' ? 'garis' : 'primer'} className="h-14 text-lg" onClick={kembali}>
          Mengerti
        </Tombol1>
      </div>
    </Tema1>
  );
}
