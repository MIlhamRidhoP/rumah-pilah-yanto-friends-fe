'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/*
 * Tarik ke bawah untuk menyegarkan (permintaan pemilik 11 Des). Pasang `<TarikSegarkan1 onSegarkan={...} />` di dalam layar; komponen tidak membungkus isi.
 * Hanya aktif pada layar sentuh dan hanya bila gulir halaman tepat di atas (scrollY = 0): jari turun 64 px atau lebih lalu dilepas memanggil `onSegarkan`
 * (mis. invalidateQueries halaman itu). Gulir biasa tidak terganggu: gerakan ke atas, mendatar, atau saat halaman sudah tergulir diabaikan,
 * dan sentuhan di dalam dialog / sheet diabaikan. Indikator: lingkar putar hutan-700 dalam bulatan putih di atas konten.
 * Kurangi gerak: tanpa putaran dan tanpa transisi (lingkar diam), pembaca layar tetap diberi tahu "Menyegarkan" lewat region status.
 * Desktop (tanpa sentuh) tidak terpengaruh. Pengguna papan ketik memakai muat ulang peramban atau tombol "Coba lagi" yang sudah ada.
 */

const AMBANG = 64;
const MAKS = 110;
const KELILING = 2 * Math.PI * 10;

export function TarikSegarkan1({ onSegarkan }: { onSegarkan: () => Promise<unknown> | void }) {
  const kurangiGerak = useReducedMotion();
  const [tarik, setTarik] = useState(0);
  const [segar, setSegar] = useState(false);
  const [pesan, setPesan] = useState('');
  const panggil = useRef(onSegarkan);
  const sibuk = useRef(false);

  useEffect(() => {
    panggil.current = onSegarkan;
  }, [onSegarkan]);

  useEffect(() => {
    let mulaiX = 0;
    let mulaiY = 0;
    let dy = 0;
    let fase: 'diam' | 'menunggu' | 'menarik' = 'diam';
    const akar = document.documentElement;
    const semula = akar.style.overscrollBehaviorY;
    // Cegah tarik-segarkan bawaan peramban (Android Chrome) agar tidak ganda.
    akar.style.overscrollBehaviorY = 'contain';

    const scrollY = () => window.scrollY || document.documentElement.scrollTop || 0;
    const reset = () => {
      fase = 'diam';
      dy = 0;
      setTarik(0);
    };
    const mulai = (e: TouchEvent) => {
      if (sibuk.current || e.touches.length !== 1 || scrollY() > 0) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('[role="dialog"], [role="alertdialog"], [aria-modal="true"]')) return;
      mulaiX = e.touches[0].clientX;
      mulaiY = e.touches[0].clientY;
      dy = 0;
      fase = 'menunggu';
    };
    const geser = (e: TouchEvent) => {
      if (fase === 'diam' || sibuk.current) return;
      if (scrollY() > 0) {
        reset();
        return;
      }
      const sentuh = e.touches[0];
      const tegak = sentuh.clientY - mulaiY;
      const datar = sentuh.clientX - mulaiX;
      if (fase === 'menunggu') {
        // Tentukan arah dulu: hanya gerakan tegak ke bawah yang jadi tarikan.
        if (Math.abs(datar) > 8 && Math.abs(datar) > Math.abs(tegak)) {
          fase = 'diam';
          return;
        }
        if (tegak < -8) {
          fase = 'diam';
          return;
        }
        if (tegak <= 8) return;
        fase = 'menarik';
      }
      if (tegak <= 0) {
        reset();
        return;
      }
      if (e.cancelable) e.preventDefault();
      dy = tegak;
      setTarik(Math.min(tegak, MAKS));
    };
    const lepas = async () => {
      const cukup = fase === 'menarik' && dy >= AMBANG;
      if (!cukup) {
        reset();
        return;
      }
      fase = 'diam';
      sibuk.current = true;
      setSegar(true);
      setTarik(0);
      setPesan('Menyegarkan data');
      const minimal = new Promise((selesai) => setTimeout(selesai, 600));
      try {
        await Promise.all([Promise.resolve(panggil.current()), minimal]);
        setPesan('Data diperbarui');
      } catch {
        setPesan('Data belum bisa diperbarui');
      } finally {
        sibuk.current = false;
        setSegar(false);
        dy = 0;
      }
    };
    const batal = () => reset();

    window.addEventListener('touchstart', mulai, { passive: true });
    window.addEventListener('touchmove', geser, { passive: false });
    window.addEventListener('touchend', lepas, { passive: true });
    window.addEventListener('touchcancel', batal, { passive: true });
    return () => {
      window.removeEventListener('touchstart', mulai);
      window.removeEventListener('touchmove', geser);
      window.removeEventListener('touchend', lepas);
      window.removeEventListener('touchcancel', batal);
      akar.style.overscrollBehaviorY = semula;
    };
  }, []);

  const kemajuan = Math.min(1, tarik / AMBANG);
  const tampil = segar || tarik > 0;
  const y = segar ? 24 : tarik - 44;
  return (
    <>
      <div role="status" aria-live="polite" className="sr-only">
        {pesan}
      </div>
      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 z-50 flex justify-center"
        style={{ top: 'env(safe-area-inset-top)' }}
        initial={false}
        animate={{ y: tampil ? y : -56, opacity: tampil ? 1 : 0 }}
        transition={kurangiGerak || (!segar && tarik > 0) ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 32 }}
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-kartu shadow-r1-tarik">
          <motion.svg
            viewBox="0 0 24 24"
            className="h-6 w-6 text-hutan-700"
            animate={segar && !kurangiGerak ? { rotate: 360 } : { rotate: kemajuan * 270 }}
            transition={segar && !kurangiGerak ? { duration: 0.8, ease: 'linear', repeat: Infinity } : { duration: 0 }}
          >
            <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={KELILING} strokeDashoffset={KELILING * (segar ? 0.7 : 1 - kemajuan * 0.7)} />
          </motion.svg>
        </span>
      </motion.div>
    </>
  );
}
