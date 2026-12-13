'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/*
 * Bilah status Android (dan bilah navigasi pada PWA terpasang) memakai <meta name="theme-color">.
 * Warna tetap #157F52 tidak cocok dengan hero hutan/900 maupun layar krem/putih (laporan pemilik 10 Des, uji di HP).
 * Komponen ini mengambil warna latar elemen paling atas di layar dan memakainya sebagai theme-color,
 * diperbarui saat pindah halaman dan saat digulir (hero hilang dari atas, bilah ikut kartu putih).
 * Uji di HP (Chrome 158, WebAPK): bilah BAWAH tidak ikut meta ini; ia memakai theme_color manifest yang tertanam saat instal,
 * dan halaman tidak digambar sampai belakang bilah gestur (safe-area-inset-bottom 0). Karena itu manifest theme_color putih,
 * sama dengan menu bawah 1.0 dan kartu Auth.
 */
const TRANSPARAN = new Set(['rgba(0, 0, 0, 0)', 'transparent']);

function warnaDi(x: number, y: number): string | null {
  // Semua lapisan di titik itu, dari paling depan: hero sering digambar oleh lapisan di belakang teks.
  for (const el of document.elementsFromPoint(x, y)) {
    const gaya = getComputedStyle(el);
    if (!TRANSPARAN.has(gaya.backgroundColor)) return gaya.backgroundColor;
    // Latar gradien: pakai warna pertama di dalamnya.
    const gradien = /rgba?\([^)]*\)|#[0-9a-f]{3,8}/i.exec(gaya.backgroundImage);
    if (gradien) return gradien[0];
  }
  return null;
}

function pasang(warna: string) {
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  if (meta.content !== warna) meta.content = warna;
}

export function WarnaBilahSistem() {
  const pathname = usePathname();

  useEffect(() => {
    let bingkai = 0;
    const perbarui = () => {
      cancelAnimationFrame(bingkai);
      bingkai = requestAnimationFrame(() => {
        const warna = warnaDi(window.innerWidth / 2, 1);
        if (warna) pasang(warna);
      });
    };
    perbarui();
    // Halaman klien sering menggambar ulang sesudah data datang; cek lagi sebentar kemudian.
    const t1 = window.setTimeout(perbarui, 300);
    const t2 = window.setTimeout(perbarui, 1200);
    document.addEventListener('scroll', perbarui, { capture: true, passive: true });
    // Isi yang datang belakangan (data, kerangka memuat diganti hero) juga mengubah warna atas.
    const pengamat = new MutationObserver(perbarui);
    pengamat.observe(document.body, { childList: true, subtree: true });
    return () => {
      pengamat.disconnect();
      cancelAnimationFrame(bingkai);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      document.removeEventListener('scroll', perbarui, { capture: true });
    };
  }, [pathname]);

  return null;
}
