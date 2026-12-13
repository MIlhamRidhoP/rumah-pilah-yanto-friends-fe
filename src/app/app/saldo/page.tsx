import { redirect } from 'next/navigation';

/** Rute lama: Saldo & Poin kini menjadi tab "Poin" di /app/tabungan (E15: dialihkan di server, tanpa kilatan halaman kosong). */
export default function SaldoRedirectPage() {
  redirect('/app/tabungan?tab=poin');
}
