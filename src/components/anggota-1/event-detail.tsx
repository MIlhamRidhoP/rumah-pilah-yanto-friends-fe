'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CircleAlert, Clock, MapPin, X } from 'lucide-react';
import { toast } from 'sonner';
import { KeadaanGagal1, KeadaanKosong1, MemuatBaris1, Tombol1 } from '@/components/pwa-1/elemen';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { cn, initialsOf } from '@/lib/utils';
import { AvatarPeserta1, BULAN1, HARI_PENUH1, HiasanKartuEvent1, LencanaLingkup1, jamEvent1, jamRentang1, labelPeran1, teksHariMenuju, pembuat1, type EventItem1 } from './komunitas';
import { AppBarDetail1 } from './umum';

/*
 * Event detail Anggota 1.0 (Belum daftar 21457, Terdaftar 144687, Penuh 144923, Berlangsung 145041, Selesai 145159, Hadir 144805, Memuat 22481, Gagal 22482).
 * Data: GET /events/:id/detail, POST/DELETE /events/:id/register (payload { membershipId }, sama dengan sebelumnya).
 * Hadir = penanda staf (attended/attendedAt); Anggota hanya melihat. BE tahap 2: status (termasuk Dibatalkan 145277 dengan cancelReason),
 * bringList ("Yang perlu dibawa"), organizer + contact.waUrl (baris penyelenggara, Hubungi disembunyikan bila null), participantPreview (avatar).
 */

interface DetailEvent1 extends EventItem1 {
  hasStarted: boolean;
  hasEnded: boolean | null;
  isFull: boolean;
  registrationOpen: boolean;
  organizer?: { role: 'ADMIN' | 'PENGURUS'; name: string | null };
  contact?: { name: string | null; waUrl: string | null } | null;
}

const tglPanjang = (d: Date) => `${HARI_PENUH1[d.getDay()]}, ${d.getDate()} ${BULAN1[d.getMonth()]} ${d.getFullYear()}`;

function unduhKalender(e: DetailEvent1) {
  const fmt = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const esc = (t: string) => t.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
  const isi = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rumah Pilah//Event//ID', 'BEGIN:VEVENT', `UID:${e.id}@rumahpilah`, `DTSTAMP:${fmt(new Date().toISOString())}`, `DTSTART:${fmt(e.startsAt)}`, `DTEND:${fmt(e.endsAt ?? e.startsAt)}`, `SUMMARY:${esc(e.title)}`, ...(e.location ? [`LOCATION:${esc(e.location)}`] : []), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const url = URL.createObjectURL(new Blob([isi], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'event.ics';
  a.click();
  URL.revokeObjectURL(url);
}

async function bagikan(e: DetailEvent1) {
  const data = { title: e.title, text: `${e.title} · ${jamRentang1(e.startsAt, e.endsAt, false)}`, url: window.location.href };
  try {
    if (navigator.share) await navigator.share(data);
    else {
      await navigator.clipboard.writeText(data.url);
      toast.success('Tautan event disalin');
    }
  } catch {
    /* dibatalkan pengguna */
  }
}

export function EventDetail1({ id }: { id: string }) {
  const router = useRouter();
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { membership, memberships, bacaSaja } = useActiveMembership();
  // Poin event masuk ke dompet Anggota: pendaftaran memakai keanggotaan ANGGOTA (sama dengan tampilan lama).
  const peserta = membership?.role === 'ANGGOTA' ? membership : memberships.find((m) => m.role === 'ANGGOTA' && m.komunitasId === membership?.komunitasId);

  const q = useQuery({
    queryKey: ['events', 'detail', id],
    queryFn: () => api<DetailEvent1>(`/events/${id}/detail`),
    enabled: !!session,
    retry: (n, err) => !(err instanceof ApiError && err.status < 500) && n < 2
  });

  const segarkan = () => {
    void queryClient.invalidateQueries({ queryKey: ['events'] });
  };
  const daftar = useMutation({
    mutationFn: () => api(`/events/${id}/register`, { method: 'POST', body: { membershipId: peserta?.membershipId } }),
    onSuccess: () => {
      toast.success('Berhasil daftar event');
      segarkan();
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Pendaftaran belum berhasil. Coba lagi.')
  });
  const batal = useMutation({
    mutationFn: () => api(`/events/${id}/register`, { method: 'DELETE', body: { membershipId: peserta?.membershipId } }),
    onSuccess: () => {
      toast.success('Pendaftaran event dibatalkan');
      segarkan();
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Pembatalan belum berhasil. Coba lagi.')
  });

  // Petugas membuka Event dari menu Lainnya (lihat saja): kembali ke daftar Event itu, bukan tab Komunitas Anggota.
  const kembali = () => router.push(membership?.role === 'PETUGAS' ? '/app/event' : '/app/komunitas?tab=event');
  const bungkus = (isi: React.ReactNode) => (
    <div>
      <AppBarDetail1 judul="Event Komunitas" onKembali={kembali} />
      <div className="px-4 pb-8 pt-1">{isi}</div>
    </div>
  );
  if (q.isLoading) return bungkus(<MemuatBaris1 jumlah={2} tinggi={200} label="Memuat event" />);
  const e = q.data;
  if (!e) {
    if (q.error instanceof ApiError && (q.error.status === 404 || q.error.status === 403)) {
      return bungkus(<KeadaanKosong1 judul="Event tidak ditemukan" keterangan="Event ini sudah tidak tersedia." aksi={<Tombol1 onClick={kembali}>Lihat event lain</Tombol1>} />);
    }
    return bungkus(<KeadaanGagal1 judul="Gagal memuat event" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void q.refetch()} />);
  }

  const mulai = new Date(e.startsAt);
  const sekarang = Date.now();
  const batalEvent = e.status === 'DIBATALKAN';
  const selesai = !batalEvent && (e.status ? e.status === 'SELESAI' : (e.endsAt ? new Date(e.endsAt).getTime() : mulai.getTime()) < sekarang && e.hasStarted);
  const berlangsung = !batalEvent && (e.status ? e.status === 'BERLANGSUNG' : e.hasStarted && !selesai);
  const penuh = e.isFull && !e.isRegistered && !batalEvent;
  const kapasitas = e.capacity;
  const terisi = selesai || berlangsung ? (e.attendedCount ?? 0) : e.participantCount;
  const persen = kapasitas ? Math.min(100, Math.round((terisi / kapasitas) * 100)) : 0;
  const teksKuota = kapasitas
    ? selesai || berlangsung
      ? `${terisi} hadir dari ${kapasitas}`
      : `${e.seatsLeft ?? Math.max(0, kapasitas - e.participantCount)} kursi tersisa dari ${kapasitas}`
    : `${terisi} ${selesai || berlangsung ? 'hadir' : 'peserta terdaftar'}`;
  const menuju = mulai.getTime() > sekarang ? teksHariMenuju(mulai) : null;
  const jam = `${jamRentang1(e.startsAt, e.endsAt, false)}${batalEvent ? ' · dibatalkan' : selesai ? ' · sudah selesai' : berlangsung ? ' · berlangsung' : menuju ? ` · ${menuju}` : ''}`;
  const statusWaktu = batalEvent ? 'Dibatalkan' : selesai ? 'Selesai' : berlangsung ? 'Berlangsung' : penuh ? 'Penuh' : 'Akan datang';
  const pembuat = pembuat1({ organizerRole: e.organizer?.role, scope: e.scope });
  const akhirTgl = e.endsAt ? new Date(e.endsAt) : mulai;

  let status: { judul: string; isi: string; ok: boolean };
  if (batalEvent) status = { judul: 'Dibatalkan', isi: e.cancelReason ? `Alasan: ${e.cancelReason}` : 'Event ini dibatalkan oleh penyelenggara.', ok: false };
  else if (e.attended) {
    const t = e.attendedAt ? jamEvent1(e.attendedAt) : '';
    status = { judul: 'Hadir', isi: t ? `Kehadiran Anda tercatat pukul ${t}.` : 'Kehadiran Anda sudah tercatat.', ok: true };
  } else if (selesai) status = { judul: 'Selesai', isi: `Event berakhir ${tglPanjang(akhirTgl)}.`, ok: false };
  else if (e.isRegistered && berlangsung) status = { judul: 'Terdaftar', isi: 'Anda terdaftar. Kehadiran dicatat oleh Pengurus di lokasi.', ok: true };
  else if (e.isRegistered) status = { judul: 'Terdaftar', isi: `Anda terdaftar. Datang ${HARI_PENUH1[mulai.getDay()]}, ${mulai.getDate()} ${BULAN1[mulai.getMonth()]}, pukul ${jamEvent1(e.startsAt).replace(':', '.')}.`, ok: true };
  else if (berlangsung) status = { judul: 'Pendaftaran ditutup', isi: 'Event sedang berlangsung. Anda belum terdaftar.', ok: false };
  else if (penuh) status = { judul: 'Penuh', isi: `Kuota ${kapasitas} dari ${kapasitas} sudah terisi.`, ok: false };
  else status = { judul: 'Belum daftar', isi: `Daftar sebelum acara dimulai: ${tglPanjang(mulai)}, pukul ${jamEvent1(e.startsAt).replace(':', '.')}.`, ok: false };

  // Anggota nonaktif (baca-saja): daftar dan batal daftar dimatikan dengan keterangan (BE menolak 403 MEMBERSHIP_INACTIVE).
  const bisaDaftar = !bacaSaja && !e.isRegistered && e.registrationOpen && !!peserta;
  const bisaBatal = !bacaSaja && e.isRegistered && !batalEvent && !selesai && !berlangsung && !e.pointsAwardedAt;
  const daftarDimatikan = bacaSaja && !e.isRegistered && e.registrationOpen;
  const adaAksi = bisaDaftar || bisaBatal || penuh || daftarDimatikan;

  return (
    <div className={adaAksi ? 'pb-[104px]' : 'pb-2'}>
      <AppBarDetail1 judul="Event Komunitas" onKembali={kembali} />
      <div className="flex flex-col gap-3.5 px-4 pt-1">
        <section className="relative isolate flex flex-col overflow-hidden rounded-r1-28 rounded-tl-none bg-gradient-to-br from-hutan-900 to-hutan-700 px-5 pb-5 pt-[88px] text-krem-50">
          <HiasanKartuEvent1 d={mulai} />
          <div className="absolute left-[136px] top-[22px] z-10 flex items-center gap-1.5">
            <LencanaLingkup1 scope={e.scope ?? 'KOMUNITAS'} unggulan />
            <span className="inline-flex h-7 items-center rounded-full border border-krem-50 px-2 text-sm font-semibold text-krem-50">{statusWaktu}</span>
          </div>
          <h2 className="text-2xl font-bold leading-[29px]">{e.title}</h2>
          <p className="mt-3 flex items-center gap-2 text-base font-semibold leading-6">
            <Clock className="h-6 w-6 shrink-0" aria-hidden="true" />
            {jam}
          </p>
          {e.location ? (
            <p className="mt-2 flex items-center gap-2 text-base leading-6">
              <MapPin className="h-6 w-6 shrink-0 p-[3px]" aria-hidden="true" />
              {e.location}
            </p>
          ) : null}
          {e.location ? (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.location)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex h-12 items-center justify-center self-start rounded-full border border-krem-50 px-6 text-base font-bold text-krem-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-krem-50"
            >
              Petunjuk arah
            </a>
          ) : null}
          <div className="mt-2 flex items-center gap-4 rounded-r1-24 bg-kartu px-4 pb-2.5 pt-3">
            <AvatarPeserta1 daftar={e.participantPreview} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className={cn('text-base font-bold leading-[19px] text-hutan-900', batalEvent && 'line-clamp-2 break-words')}>{batalEvent ? `Dibatalkan${e.cancelReason ? `: ${e.cancelReason}` : ''}` : teksKuota}</p>
              {kapasitas && !batalEvent ? (
                <div className="h-1.5 rounded-full bg-krem-200" role="presentation">
                  <div className="h-1.5 rounded-[3px] bg-daun-600" style={{ width: `${persen}%` }} />
                </div>
              ) : null}
              <p className="mt-0.5 text-base leading-[19px] text-tinta-500">Dibuat oleh {pembuat}</p>
            </div>
          </div>
          {e.pointsReward > 0 && !batalEvent ? <p className="mt-5 inline-flex min-h-8 items-center self-start rounded-full bg-kuning-100 px-3.5 text-sm font-bold text-kuning-900">+{e.pointsReward} poin untuk peserta yang hadir</p> : null}
        </section>

        <section className="flex items-center gap-3 rounded-r1-16 border border-krem-200 bg-kartu px-4 py-3" role="status">
          <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', status.ok ? 'bg-limau-400 text-hutan-900' : 'bg-krem-200 text-hutan-900')}>
            {status.ok ? <Check className="h-6 w-6" aria-hidden="true" /> : batalEvent ? <X className="h-6 w-6" aria-hidden="true" /> : <CircleAlert className="h-6 w-6" aria-hidden="true" />}
          </span>
          <div className="min-w-0">
            <p className="text-lg font-bold leading-[22px] text-hutan-900">{status.judul}</p>
            <p className="text-base text-tinta-500">{status.isi}</p>
          </div>
        </section>

        {berlangsung ? (
          <section className="flex flex-col gap-0.5 rounded-r1-16 border border-krem-200 bg-kartu px-4 py-3">
            <h3 className="text-base font-bold text-hutan-900">{e.isRegistered ? 'Bukti hadir' : 'Info kehadiran'}</h3>
            <p className="text-base text-tinta-900">
              {e.isRegistered ? 'Tunjukkan nama Anda ke Pengurus di lokasi. Kehadiran dicatat oleh Pengurus.' : 'Warga yang sudah terdaftar menunjukkan nama ke Pengurus di lokasi.'}
            </p>
          </section>
        ) : null}

        <section className="flex flex-col gap-3.5 rounded-r1-20 border border-krem-200 bg-kartu p-4">
          <h3 className="text-base font-bold text-hutan-900">Tentang event</h3>
          <p className="-mt-1.5 whitespace-pre-wrap text-base leading-[19px] text-tinta-900">{e.description}</p>
          {(e.bringList ?? []).length > 0 ? (
            <>
              <h3 className="text-base font-bold text-hutan-900">Yang perlu dibawa</h3>
              <ul className="flex flex-wrap gap-2">
                {(e.bringList ?? []).map((b) => (
                  <li key={b} className="rounded-full bg-krem-200 px-3 py-[7px] text-sm font-semibold leading-[17px] text-tinta-900">
                    {b}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {e.organizer ? (
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-daun-100 text-sm font-bold text-hutan-700">
                {initialsOf(e.organizer.name ?? labelPeran1(e.organizer.role) ?? '')}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="text-base font-bold text-hutan-900">Penyelenggara: {labelPeran1(e.organizer.role)}</p>
                {e.contact?.name ? <p className="text-base text-tinta-500">Narahubung {e.contact.name}</p> : null}
              </div>
              {e.contact?.waUrl ? (
                <a
                  href={e.contact.waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-12 shrink-0 items-center rounded-full bg-daun-100 px-3 text-base font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                >
                  Hubungi
                </a>
              ) : null}
            </div>
          ) : null}
          <div className="flex gap-2.5">
            {!selesai && !batalEvent ? (
              <button type="button" onClick={() => unduhKalender(e)} className="flex h-12 flex-1 items-center justify-center rounded-full bg-daun-100 text-base font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                Ke kalender
              </button>
            ) : null}
            <button type="button" onClick={() => void bagikan(e)} className="flex h-12 flex-1 items-center justify-center rounded-full bg-daun-100 text-base font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
              Bagikan
            </button>
          </div>
        </section>
      </div>
      {/* Bilah lengket 148790: menempel di atas menu bawah (84). Tinggi 88 = 10 + tombol 56 + 22 supaya tombol berhenti tepat di atas cincin FAB Setor (menonjol 22 px ke atas) dan tidak tertutup. */}
      {adaAksi ? (
        <div className="fixed inset-x-0 bottom-[84px] z-20 mx-auto flex h-[88px] max-w-md items-start bg-kartu px-4 pt-2.5">
          {bisaDaftar ? (
            <Tombol1 className="h-14 text-base" disabled={daftar.isPending} onClick={() => daftar.mutate()}>
              {daftar.isPending ? 'Mendaftar...' : 'Daftar Event'}
            </Tombol1>
          ) : null}
          {bisaBatal ? (
            <Tombol1 varian="garis" className="h-14 border-daun-600 text-base" disabled={batal.isPending} onClick={() => batal.mutate()}>
              {batal.isPending ? 'Membatalkan...' : 'Batal daftar'}
            </Tombol1>
          ) : null}
          {daftarDimatikan ? (
            <Tombol1 className="h-14 bg-krem-200 text-base text-hutan-700 hover:bg-krem-200" disabled>
              Daftar tidak tersedia: akun dinonaktifkan
            </Tombol1>
          ) : null}
          {penuh ? (
            <Tombol1 className="h-14 bg-krem-200 text-base text-hutan-700 hover:bg-krem-200" disabled>
              Penuh, kuota habis
            </Tombol1>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
