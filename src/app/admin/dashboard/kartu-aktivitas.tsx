'use client';

import { formatNumber } from '@/lib/format';
import { Lencana } from '@/components/admin-1';
import { Batang, GalatKartu, KartuPutih, KepalaKartu, Kerangka, KosongKartu, TautanKartu } from './bagian';
import { LABEL_JENIS, pesanGalat, useAktivitas } from './data';

const BANYAK = 6;

function waktu(iso: string, sekarang: Date): string {
  const t = new Date(iso);
  const hm = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta', hourCycle: 'h23' }).format(t).replace(':', '.');
  const hari = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(d);
  if (hari(t) === hari(sekarang)) return `Hari ini, ${hm}`;
  if (hari(t) === hari(new Date(sekarang.getTime() - 86_400_000))) return `Kemarin, ${hm}`;
  return `${new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }).format(t)}, ${hm}`;
}

/**
 * Kartu Aktivitas terbaru (node 149311). Data: GET /dashboard/recent-activity (setoran terbaru, dibatasi wilayah di BE).
 * Tindakan Admin, perubahan harga, moderasi, dan pendaftaran di desain tidak ada pembacanya (tidak ada pembaca AuditLog): BUTUH BE.
 * Jadi kartu hanya memuat setoran dan tautan "Lihat jejak audit" diganti ke daftar Setoran.
 */
export function KartuAktivitas() {
  const q = useAktivitas();
  const sekarang = new Date(q.dataUpdatedAt || Date.now());
  const daftar = (q.data ?? []).slice(0, BANYAK);
  return (
    <KartuPutih aria-labelledby="judul-aktivitas" className="gap-2">
      <KepalaKartu id="judul-aktivitas" judul="Aktivitas terbaru" keterangan="Setoran terbaru dari seluruh komunitas" aksi={<TautanKartu href="/admin/transaksi">Lihat semua setoran</TautanKartu>} />
      {q.isPending ? (
        <Kerangka label="Memuat aktivitas terbaru">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex h-[55px] items-center gap-6 border-b border-krem-200">
              <Batang className="h-4 w-24" />
              <Batang className="h-4 flex-1" />
            </div>
          ))}
        </Kerangka>
      ) : q.isError ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Aktivitas terbaru tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : daftar.length === 0 ? (
        <KosongKartu>Belum ada setoran yang tercatat.</KosongKartu>
      ) : (
        <ul>
          {daftar.map((a) => (
            <li key={a.id} className="flex min-h-[55px] items-center gap-6 border-b border-krem-200 py-2 last:border-b-0">
              <span className="w-[100px] shrink-0 text-[13px] font-medium text-tinta-700">{waktu(a.createdAt, sekarang)}</span>
              <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
                <span className="text-sm font-medium text-tinta-900">
                  {a.petugasName} mencatat setoran {formatNumber(a.totalWeightKg)} kg {LABEL_JENIS[a.wasteType] ?? a.wasteType.toLowerCase()}
                </span>
                <span className="text-xs text-tinta-700">{a.komunitasName}</span>
              </div>
              <Lencana varian="sukses">Setoran</Lencana>
            </li>
          ))}
        </ul>
      )}
    </KartuPutih>
  );
}
