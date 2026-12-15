/*
 * Pilihan tema mode gelap 1.0 (spec 2026-12-15-mode-gelap-design): disimpan per perangkat di localStorage.
 * 'sistem' mengikuti prefers-color-scheme HP. Admin selalu terang (di luar cakupan fase ini).
 */
export type PilihanTema = 'sistem' | 'terang' | 'gelap';

export const KUNCI_TEMA = 'rp-tema';

export function bacaPilihanTema(nilai: string | null | undefined): PilihanTema {
  return nilai === 'gelap' || nilai === 'terang' ? nilai : 'sistem';
}

function ruteAdmin(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

export function perluGelap(pilihan: PilihanTema, sistemGelap: boolean, pathname: string): boolean {
  if (ruteAdmin(pathname)) return false;
  if (pilihan === 'gelap') return true;
  if (pilihan === 'terang') return false;
  return sistemGelap;
}

/*
 * Skrip sebaris di <head>: memasang kelas `dark` sebelum halaman dilukis agar tidak berkedip terang.
 * Mandiri (tanpa impor) dan ES5; logikanya harus sama dengan perluGelap di atas.
 */
export const SKRIP_TEMA_AWAL = `(function(){try{var p=null;try{p=localStorage.getItem('${KUNCI_TEMA}')}catch(e){}var j=location.pathname;var a=j==='/admin'||j.indexOf('/admin/')===0;var g=!a&&(p==='gelap'||(p!=='terang'&&matchMedia('(prefers-color-scheme: dark)').matches));document.documentElement.classList.toggle('dark',g)}catch(e){}})();`;
