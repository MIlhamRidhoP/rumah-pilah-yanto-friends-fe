'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

/*
 * Umpan balik selesai aksi (permintaan pemilik 11 Des): lingkar hijau + centang yang tergambar (pathLength, 600 ms) selama 900 ms di tengah layar,
 * tanpa menghalangi sentuhan (pointer-events-none), disertai getar 15 ms bila perangkat mendukung. Dipakai berdampingan dengan toast yang sudah ada.
 * Panggil `picuCentangSukses1()` dari onSuccess mutasi; `<CentangSuksesHost1 />` dipasang sekali di app/layout.tsx.
 * Overlay aria-hidden: pembaca layar sudah mendapat kabar dari toast / layar hasil. Kurangi gerak: centang statis (tanpa menggambar dan tanpa skala), tetap 900 ms.
 */

const pendengar = new Set<() => void>();

export function picuCentangSukses1(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(15);
  pendengar.forEach((f) => f());
}

export function CentangSuksesHost1() {
  const kurangiGerak = useReducedMotion();
  const [kunci, setKunci] = useState(0);
  const [tampil, setTampil] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const picu = () => {
      if (timer.current) clearTimeout(timer.current);
      setKunci((k) => k + 1);
      setTampil(true);
      timer.current = setTimeout(() => setTampil(false), 900);
    };
    pendengar.add(picu);
    return () => {
      pendengar.delete(picu);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return (
    <AnimatePresence>
      {tampil ? (
        <motion.div
          key={kunci}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center"
          initial={kurangiGerak ? false : { opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, transition: { duration: kurangiGerak ? 0 : 0.2 } }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          <span className="flex h-24 w-24 items-center justify-center rounded-full bg-daun-600 text-white shadow-r1-sukses">
            <svg viewBox="0 0 24 24" className="h-12 w-12" fill="none">
              <motion.path
                d="M5.5 12.5l4.2 4.2L18.5 7.8"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={kurangiGerak ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              />
            </svg>
          </span>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
