import * as React from 'react';

/** Pemicu tiap lapisan terbuka, dari yang terdekat ke pemicu lapisan induknya. */
const asalLapisan = new WeakMap<Element, HTMLElement[]>();
let asalTerakhir: HTMLElement[] = [];

/**
 * Mengembalikan fokus ke pemicu setelah dialog atau panel ditutup. Radix hanya mengenal `Dialog.Trigger`; dialog di proyek ini dibuka lewat
 * state, jadi tanpa ini fokus jatuh ke body. Bila pemicunya sudah hilang (mis. tombol di panel yang ikut tertutup), fokus kembali ke pemicu
 * lapisan sebelumnya. Sebarkan hasilnya ke `DialogPrimitive.Content` (atau pakai `IsiDialog`); `saatBuka` menentukan fokus awal (opsional).
 */
export function useFokusKembali(saatBuka?: (e: Event) => void) {
  const asal = React.useRef<HTMLElement[]>([]);
  return {
    onOpenAutoFocus: (e: Event) => {
      const aktif = document.activeElement;
      if (aktif instanceof HTMLElement && aktif !== document.body) {
        const induk = aktif.closest('[role="dialog"]');
        asal.current = [aktif, ...((induk && asalLapisan.get(induk)) ?? [])];
      } else {
        asal.current = asalTerakhir;
      }
      asalTerakhir = asal.current;
      if (e.currentTarget instanceof Element) asalLapisan.set(e.currentTarget, asal.current);
      saatBuka?.(e);
    },
    onCloseAutoFocus: (e: Event) => {
      const tujuan = asal.current.find((el) => el.isConnected);
      if (!tujuan) return;
      e.preventDefault();
      tujuan.focus({ preventScroll: true });
    }
  };
}
