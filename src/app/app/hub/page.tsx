import { redirect } from 'next/navigation';

/** Rute lama: Panduan dan FAQ kini menjadi Pengetahuan di /app/pengetahuan (dialihkan di server, tanpa kilatan halaman kosong). */
export default function HubRedirectPage() {
  redirect('/app/pengetahuan');
}
