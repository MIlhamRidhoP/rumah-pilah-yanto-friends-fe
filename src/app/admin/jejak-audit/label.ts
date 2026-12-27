/** Label aksi/objek kini di modul bersama (dipakai juga jejak audit Pengurus); diekspor ulang agar impor Admin tetap jalan. */
export { LABEL_AKSI, LABEL_OBJEK, judulAksi, labelAksi, labelObjek } from '@/lib/label-aksi-audit';

/** "18 Nov 2026, 09.14 WIB": zona waktu tetap WIB agar sama untuk semua admin. */
export function waktuWib(iso: string): { tanggal: string; jam: string; penuh: string } {
  const d = new Date(iso);
  const tanggal = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }).format(d);
  const tahun = new Intl.DateTimeFormat('id-ID', { year: 'numeric', timeZone: 'Asia/Jakarta' }).format(d);
  const jam = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).format(d).replace(':', '.');
  return { tanggal, jam, penuh: `${tanggal} ${tahun}, ${jam} WIB` };
}
