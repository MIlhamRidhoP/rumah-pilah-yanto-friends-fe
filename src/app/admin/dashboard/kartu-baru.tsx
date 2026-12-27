'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { CalendarRange, CircleAlert } from 'lucide-react';
import type { AdminKomunitasMap, AdminMarketSummary, AdminProcessingSummary, AdminQueueItems, AnomalyTingkat, PaginatedData } from '@green-community/types';
import { cn } from '@/lib/utils';
import { formatNumber, formatRupiah } from '@/lib/format';
import { Lencana, PetaKomunitas } from '@/components/admin-1';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { usePeriode } from '@/components/admin-shell-1/pemilih-periode';
import { labelPeriode } from '@/lib/periode';
import { statusEvent, tanggalSingkat, type EventItem } from '../event/data';
import { Batang, GalatKartu, Kerangka, KartuPutih, KepalaKartu, KosongKartu, TautanKartu } from './bagian';
import { pesanGalat, useRentangDasbor } from './data';

const ulang = (n: number, err: unknown) => !(err instanceof ApiError && err.status === 403) && n < 2;
const useAktif = () => useSession().status === 'authenticated';

const KEPARAHAN: { id: AnomalyTingkat; label: string; kelas: string }[] = [
  { id: 'TINGGI', label: 'Mendesak', kelas: 'text-bahaya-600' },
  { id: 'SEDANG', label: 'Perhatian', kelas: 'text-kuning-900' },
  { id: 'RENDAH', label: 'Biasa', kelas: 'text-hutan-900' }
];

/** Kartu Anomali (node 149575): jumlah anomali belum ditinjau per keparahan dari GET /admin/action-queue/items (perKeparahan, jenis=ANOMALI). Tiap angka membuka Antrean yang sudah tersaring. */
export function KartuAnomali() {
  const api = useApi();
  const enabled = useAktif();
  const { dari, sampai } = usePeriode();
  const q = useQuery({
    queryKey: ['dashboard-anomali', dari, sampai],
    queryFn: () => api<AdminQueueItems>('/admin/action-queue/items', { query: { jenis: 'ANOMALI', pageSize: 1, from: dari || undefined, to: sampai || undefined } }),
    enabled,
    retry: ulang
  });
  const total = q.data?.perJenis.ANOMALI ?? 0;
  return (
    <KartuPutih aria-labelledby="judul-anomali" className="min-w-[300px] flex-1">
      <KepalaKartu id="judul-anomali" judul="Anomali" keterangan="Belum ditinjau, menurut keparahan" aksi={<TautanKartu href="/admin/antrean?jenis=ANOMALI">Buka antrean</TautanKartu>} />
      {q.isPending ? (
        <Kerangka label="Memuat anomali">
          <Batang className="h-[110px] w-full" />
        </Kerangka>
      ) : q.isError ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Anomali tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : total === 0 ? (
        <KosongKartu>Tidak ada anomali yang menunggu tinjauan.</KosongKartu>
      ) : (
        <ul className="flex gap-3">
          {KEPARAHAN.map((k) => (
            <li key={k.id} className="flex-1">
              <Link
                href={`/admin/antrean?jenis=ANOMALI&tingkat=${k.id}`}
                aria-label={`${formatNumber(q.data?.perKeparahan[k.id] ?? 0)} anomali ${k.label.toLowerCase()}`}
                className="flex min-h-[110px] flex-col gap-1 rounded-r1-16 bg-krem-50 p-4 hover:bg-krem-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
              >
                <CircleAlert className={cn('h-5 w-5', k.kelas)} aria-hidden="true" />
                <span className={cn('text-[34px] font-bold leading-[42px]', k.kelas)}>{formatNumber(q.data?.perKeparahan[k.id] ?? 0)}</span>
                <span className="text-[13px] font-semibold text-tinta-900">{k.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </KartuPutih>
  );
}

/** Kartu Pasar (C9 GET /admin/market/summary): pesanan menunggu, diproses, selesai bulan ini, pendapatan, produk aktif. */
export function KartuPasar() {
  const api = useApi();
  const enabled = useAktif();
  const q = useQuery({ queryKey: ['dashboard-pasar'], queryFn: () => api<AdminMarketSummary>('/admin/market/summary'), enabled, retry: ulang });
  const d = q.data;
  return (
    <KartuPutih aria-labelledby="judul-pasar" className="min-w-[300px] flex-1">
      <KepalaKartu id="judul-pasar" judul="Pasar" keterangan={d ? `Bulan ${d.bulan}` : 'Pesanan produk komunitas'} aksi={<TautanKartu href="/admin/pasar">Buka Pasar</TautanKartu>} />
      {q.isPending ? (
        <Kerangka label="Memuat pasar">
          <Batang className="h-[110px] w-full" />
        </Kerangka>
      ) : q.isError || !d ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Ringkasan pasar tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : (
        <dl className="grid grid-cols-2 gap-3">
          {[
            ['Pesanan menunggu', formatNumber(d.pesananMenunggu)],
            ['Pesanan diproses', formatNumber(d.pesananDiproses)],
            ['Selesai bulan ini', formatNumber(d.pesananSelesaiBulanIni)],
            ['Pendapatan bulan ini', `Rp ${formatRupiah(d.pendapatanBulanIni)}`],
            ['Produk aktif', formatNumber(d.produkAktif)]
          ].map(([label, nilai]) => (
            <div key={label} className="flex flex-col gap-1 rounded-[14px] bg-krem-50 px-4 py-3">
              <dt className="text-xs font-medium text-tinta-700">{label}</dt>
              <dd className="text-lg font-bold leading-[22px] text-tinta-900">{nilai}</dd>
            </div>
          ))}
        </dl>
      )}
    </KartuPutih>
  );
}

/** Kartu Olahan (C9 GET /admin/processing/summary): total kg dan catatan bulan ini, kg per jenis olahan. */
export function KartuOlahanDasbor() {
  const api = useApi();
  const enabled = useAktif();
  const q = useQuery({ queryKey: ['dashboard-olahan'], queryFn: () => api<AdminProcessingSummary>('/admin/processing/summary'), enabled, retry: ulang });
  const d = q.data;
  const maks = Math.max(1, ...(d?.perJenis ?? []).map((j) => j.kg));
  return (
    <KartuPutih aria-labelledby="judul-olahan-dasbor" className="min-w-[300px] flex-1">
      <KepalaKartu id="judul-olahan-dasbor" judul="Olahan" keterangan={d ? `Bulan ${d.bulan}, menurut tanggal produksi` : 'Hasil olahan komunitas'} aksi={<TautanKartu href="/admin/pengolahan">Buka Pengolahan</TautanKartu>} />
      {q.isPending ? (
        <Kerangka label="Memuat olahan">
          <Batang className="h-[110px] w-full" />
        </Kerangka>
      ) : q.isError || !d ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Ringkasan olahan tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : d.jumlahCatatan === 0 ? (
        <KosongKartu>Belum ada catatan olahan bulan ini.</KosongKartu>
      ) : (
        <>
          <p className="flex items-baseline gap-2">
            <span className="text-[28px] font-bold leading-[34px] text-hutan-900">{formatNumber(Math.round(d.totalKg * 10) / 10)} kg</span>
            <span className="text-sm text-tinta-700">dari {formatNumber(d.jumlahCatatan)} catatan</span>
          </p>
          <ul className="flex flex-col">
            {d.perJenis.slice(0, 4).map((j) => (
              <li key={j.name} className="flex min-h-11 items-center gap-3">
                <span className="w-32 shrink-0 truncate text-sm font-semibold text-tinta-900">{j.name}</span>
                <div className="h-2 min-w-0 flex-1 rounded-full bg-krem-50" aria-hidden="true">
                  <div className="h-2 rounded-full bg-hutan-700" style={{ width: `${Math.max(2, (j.kg / maks) * 100)}%` }} />
                </div>
                <span className="w-20 shrink-0 text-right text-sm font-semibold text-tinta-900">{formatNumber(Math.round(j.kg * 10) / 10)} kg</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </KartuPutih>
  );
}

/** Kartu Event dan hadiah: event yang akan datang atau berlangsung (GET /events) dengan lencana lingkup Global/Komunitas dan "Dibuat oleh". */
export function KartuEvent() {
  const api = useApi();
  const enabled = useAktif();
  const q = useQuery({ queryKey: ['dashboard-event'], queryFn: () => api<PaginatedData<EventItem>>('/events', { query: { pageSize: 50 } }), enabled, retry: ulang });
  const aktif = React.useMemo(
    () =>
      (q.data?.items ?? [])
        .filter((e) => statusEvent(e) !== 'SELESAI')
        .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
        .slice(0, 4),
    [q.data]
  );
  return (
    <KartuPutih aria-labelledby="judul-event" className="min-w-[300px] flex-[2]">
      <KepalaKartu id="judul-event" judul="Event dan hadiah" keterangan="Event yang akan datang atau sedang berlangsung" aksi={<TautanKartu href="/admin/event">Kelola event</TautanKartu>} />
      {q.isPending ? (
        <Kerangka label="Memuat event">
          <Batang className="h-[140px] w-full" />
        </Kerangka>
      ) : q.isError ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Event tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : aktif.length === 0 ? (
        <KosongKartu>Tidak ada event yang akan datang.</KosongKartu>
      ) : (
        <ul className="flex flex-col">
          {aktif.map((e) => (
            <li key={e.id} className="flex min-h-[54px] flex-wrap items-center gap-3 border-b border-krem-200 py-2 last:border-b-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-kuning-100" aria-hidden="true">
                <CalendarRange className="h-5 w-5 text-hutan-900" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold text-tinta-900">{e.title}</span>
                <span className="truncate text-xs text-tinta-700">
                  {tanggalSingkat(e.startsAt)} · {formatNumber(e.participantCount)} peserta · {formatNumber(e.pointsReward)} poin
                  {e.dibuatOleh ? ` · Dibuat oleh ${e.dibuatOleh === 'ADMIN' ? 'Admin' : 'Pengurus'}` : ''}
                </span>
              </div>
              {e.scope ? <Lencana varian={e.scope === 'GLOBAL' ? 'hutan' : 'netral'}>{e.scope === 'GLOBAL' ? 'Global' : `Komunitas${e.komunitasName ? ` · ${e.komunitasName}` : ''}`}</Lencana> : null}
            </li>
          ))}
        </ul>
      )}
    </KartuPutih>
  );
}

/** Kartu peta komunitas (frame 260706; C7 GET /admin/komunitas/map): daftar kiri, peta kanan, legenda, komunitas tanpa koordinat. */
export function KartuPeta() {
  const api = useApi();
  const enabled = useAktif();
  const r = useRentangDasbor();
  const { dari, sampai } = usePeriode();
  const q = useQuery({ queryKey: ['dashboard-peta', r], queryFn: () => api<AdminKomunitasMap>('/admin/komunitas/map', { query: r }), enabled, retry: ulang });
  return (
    <KartuPutih aria-labelledby="judul-peta">
      <KepalaKartu id="judul-peta" judul="Peta komunitas" keterangan={`${dari || sampai ? `Berat sampah ${labelPeriode(dari, sampai)}` : 'Berat sampah 30 hari terakhir'}. Hanya menghitung komunitas yang sudah disetujui.`} aksi={<TautanKartu href="/admin/komunitas">Daftar komunitas</TautanKartu>} />
      {q.isPending ? (
        <Kerangka label="Memuat peta komunitas">
          <Batang className="h-[420px] w-full" />
        </Kerangka>
      ) : q.isError || !q.data ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Peta tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : q.data.items.length === 0 && q.data.tanpaKoordinat.length === 0 ? (
        <KosongKartu>Belum ada komunitas dalam cakupan Anda.</KosongKartu>
      ) : (
        <PetaKomunitas data={q.data} />
      )}
    </KartuPutih>
  );
}
