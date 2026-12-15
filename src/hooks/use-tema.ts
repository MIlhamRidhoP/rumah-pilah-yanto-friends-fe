'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { KUNCI_TEMA, bacaPilihanTema, perluGelap, type PilihanTema } from '@/lib/tema';

/* Event di window saat pilihan berubah di tab ini (event `storage` hanya datang dari tab lain). */
const EVENT_TEMA = 'rp-tema';
const KUERI_GELAP = '(prefers-color-scheme: dark)';

function bacaTersimpan(): PilihanTema {
  try {
    return bacaPilihanTema(localStorage.getItem(KUNCI_TEMA));
  } catch {
    return 'sistem';
  }
}

function terapkan(pathname: string) {
  const gelap = perluGelap(bacaTersimpan(), window.matchMedia(KUERI_GELAP).matches, pathname);
  document.documentElement.classList.toggle('dark', gelap);
}

/** Pilihan tema untuk UI (grup Tampilan di Akun saya). Berlaku langsung tanpa muat ulang. */
export function useTema(): { pilihan: PilihanTema; setPilihan: (p: PilihanTema) => void } {
  const [pilihan, setState] = useState<PilihanTema>('sistem');

  useEffect(() => {
    const segarkan = () => setState(bacaTersimpan());
    segarkan();
    window.addEventListener(EVENT_TEMA, segarkan);
    window.addEventListener('storage', segarkan);
    return () => {
      window.removeEventListener(EVENT_TEMA, segarkan);
      window.removeEventListener('storage', segarkan);
    };
  }, []);

  const setPilihan = useCallback((p: PilihanTema) => {
    try {
      localStorage.setItem(KUNCI_TEMA, p);
    } catch {
      // Penyimpanan diblokir (mis. mode privat): pilihan tidak bertahan, tetapi tetap tidak melempar.
    }
    setState(p);
    window.dispatchEvent(new Event(EVENT_TEMA));
  }, []);

  return { pilihan, setPilihan };
}

/** Menjaga kelas `dark` di <html> saat pindah rute, saat tema HP berubah, dan saat pilihan diubah. */
export function SinkronTema(): null {
  const pathname = usePathname() ?? '/';

  useEffect(() => {
    const segarkan = () => terapkan(pathname);
    segarkan();
    const kueri = window.matchMedia(KUERI_GELAP);
    kueri.addEventListener('change', segarkan);
    window.addEventListener(EVENT_TEMA, segarkan);
    window.addEventListener('storage', segarkan);
    return () => {
      kueri.removeEventListener('change', segarkan);
      window.removeEventListener(EVENT_TEMA, segarkan);
      window.removeEventListener('storage', segarkan);
    };
  }, [pathname]);

  return null;
}
