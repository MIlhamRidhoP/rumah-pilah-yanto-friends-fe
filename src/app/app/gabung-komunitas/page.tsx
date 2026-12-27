'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ChevronRight, Mail, Search, Users } from 'lucide-react';
import { AppBarDetail1, DialogBahaya1, Kartu1 } from '@/components/anggota-1/umum';
import { IsiDialogGabung1 } from '@/components/anggota-1/isi-dialog-gabung';
import { KeadaanGagal1, KeadaanKosong1, Lencana1, MemuatBaris1, Tombol1, type VarianLencana1 } from '@/components/pwa-1/elemen';
import { DialogKonfirmasi1 } from '@/components/pwa-1/sheet';
import { useApi } from '@/hooks/use-api';
import { permintaanBerlaku } from '@/lib/access-change';
import { ApiError } from '@/lib/api-client';
import { formatDate, formatNumber } from '@/lib/format';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import type { KomunitasJoinRequestStatus, KomunitasJoinRequestSummary, KomunitasSummary, PaginatedData } from '@green-community/types';
import { useStatusSesiStabil } from '@/hooks/use-sesi-siap';

const STATUS_LABEL: Record<KomunitasJoinRequestStatus, string> = {
  PENDING: 'Menunggu persetujuan',
  APPROVED: 'Diterima',
  REJECTED: 'Ditolak'
};

const STATUS_VARIANT: Record<KomunitasJoinRequestStatus, VarianLencana1> = {
  PENDING: 'menunggu',
  APPROVED: 'terverifikasi',
  REJECTED: 'ditolak'
};

interface MyInvitationItem {
  id: string;
  role: 'PENGURUS' | 'PETUGAS' | 'ANGGOTA';
  status: string;
  expiresAt: string;
  createdAt: string;
  komunitas: { id: string; name: string; kecamatan: string; photoUrl: string | null };
  invitedBy: { id: string; name: string } | null;
}

/** Anggota nonaktif (mode baca-saja) BOLEH bergabung ke komunitas lain dan menjawab undangan (keputusan maestro), jadi tidak ada pembungkus layar-dimatikan. */
export default function GabungKomunitasPage() {
  const api = useApi();
  const router = useRouter();
  const { data: session, update } = useSession();
  // Komunitas yang sudah diikuti: BE menolak pengajuannya (400), jadi tombolnya tidak ditawarkan.
  const komunitasSaya = new Set((session?.user?.memberships ?? []).map((m) => m.komunitasId));
  const sessionStatus = useStatusSesiStabil();
  // A03: reload/buka langsung menjalankan query sebelum sesi siap (tanpa token -> 401 -> keluar). Tunggu sesi (pola HANDOFF 7.16).
  const sessionReady = sessionStatus === 'authenticated';
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  const searchQuery = useQuery({
    queryKey: ['komunitas-search', search],
    queryFn: () => api<PaginatedData<KomunitasSummary>>('/komunitas', { query: { search: search || undefined, pageSize: 20 } }),
    enabled: sessionReady
  });

  const hasPendingRef = useRef(false);
  const handledApprovalRef = useRef(false);
  const seenPendingIdsRef = useRef<Set<string>>(new Set());

  const myRequestsQuery = useQuery({
    queryKey: ['my-join-requests'],
    queryFn: () => api<KomunitasJoinRequestSummary[]>('/komunitas/join-requests/mine'),
    enabled: sessionReady,
    refetchInterval: () => (hasPendingRef.current ? 15_000 : false)
  });

  // Keputusan tim No. 16: undangan masuk komunitas yang harus diterima lebih dulu oleh pengguna.
  const myInvitationsQuery = useQuery({
    queryKey: ['my-komunitas-invitations'],
    queryFn: () => api<MyInvitationItem[]>('/komunitas/invitations/mine'),
    enabled: sessionReady
  });

  const respondInvitationMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'ACCEPT' | 'DECLINE' }) =>
      api(`/komunitas/invitations/${id}/respond`, { method: 'POST', body: { action } }),
    onSuccess: async (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['my-komunitas-invitations'] });
      if (vars.action === 'ACCEPT') {
        await update({ refresh: true });
        toast.success('Undangan diterima! Membuka halaman komunitas...');
        router.push('/app');
      } else {
        toast.success('Undangan ditolak');
      }
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Gagal memproses undangan')
  });

  const requests = useMemo(() => myRequestsQuery.data ?? [], [myRequestsQuery.data]);
  hasPendingRef.current = requests.some((r) => r.status === 'PENDING');

  // When a request we watched go PENDING flips to APPROVED, pull the fresh session so
  // the shell switches to the komunitas view, then send the user there — no re-login.
  useEffect(() => {
    const seenPending = seenPendingIdsRef.current;
    const justApproved = requests.some((r) => r.status === 'APPROVED' && seenPending.has(r.id));
    for (const r of requests) {
      if (r.status === 'PENDING') seenPending.add(r.id);
    }
    if (justApproved && !handledApprovalRef.current) {
      handledApprovalRef.current = true;
      void (async () => {
        await update({ refresh: true });
        toast.success('Anda sudah diterima di komunitas! Membuka halaman komunitas...');
        router.push('/app');
      })();
    }
  }, [requests, update, router]);

  const requestJoinMutation = useMutation({
    mutationFn: ({ komunitasId, rtRw }: { komunitasId: string; rtRw: string }) =>
      api(`/komunitas/${komunitasId}/join-requests`, { method: 'POST', body: rtRw ? { rtRw } : {} }),
    onSuccess: () => {
      toast.success('Permintaan bergabung terkirim, menunggu persetujuan Pengurus');
      queryClient.invalidateQueries({ queryKey: ['my-join-requests'] });
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Gagal mengajukan bergabung')
  });

  // UX09: pola konfirmasi sama dengan Profil Komunitas 1.0 untuk aksi yang sama (DialogKonfirmasi1 / DialogBahaya1).
  const [akanGabung, setAkanGabung] = useState<KomunitasSummary | null>(null);
  const [rtRw, setRtRw] = useState('');
  const [akanBatal, setAkanBatal] = useState<KomunitasJoinRequestSummary | null>(null);

  // B32: permintaan yang masih menunggu bisa dibatalkan dari sini juga (sama dengan Profil Komunitas).
  const withdrawJoinMutation = useMutation({
    mutationFn: (komunitasId: string) => api(`/komunitas/${komunitasId}/join-requests/mine`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Permintaan bergabung dibatalkan');
      queryClient.invalidateQueries({ queryKey: ['my-join-requests'] });
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Gagal membatalkan permintaan')
  });


  const permintaanTampil = permintaanBerlaku(requests, session?.user);
  const myRequestByKomunitasId = new Map(permintaanTampil.map((r) => [r.komunitas.id, r]));

  const undangan = myInvitationsQuery.data ?? [];
  const komunitas = searchQuery.data?.items ?? [];
  const judulBagian = 'text-sm font-bold uppercase tracking-[0.06em] text-tinta-500';

  return (
    <div>
      <AppBarDetail1 judul="Gabung Komunitas" onKembali={() => router.push('/app')} />
      <div className="flex flex-col gap-5 px-5 pb-8 pt-1">
        <p className="-mb-2 text-sm text-tinta-500">Cari komunitas di sekitar Anda, lalu ajukan bergabung. Pengurus akan menyetujui permintaan Anda.</p>

        <label className="flex h-12 items-center gap-2 rounded-full border border-krem-200 bg-kartu px-4 focus-within:ring-2 focus-within:ring-hutan-700">
          <Search className="h-5 w-5 shrink-0 text-tinta-500" aria-hidden="true" />
          <span className="sr-only">Cari nama komunitas</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama komunitas"
            maxLength={100}
            className="min-w-0 flex-1 bg-transparent text-[15px] text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none"
          />
        </label>

        {undangan.length > 0 ? (
          <section className="flex flex-col gap-2.5" aria-labelledby="judul-undangan">
            <h2 id="judul-undangan" className={judulBagian}>Undangan untuk Anda</h2>
            {undangan.map((inv) => (
              <Kartu1 key={inv.id} className="flex flex-col gap-3 border-daun-600/40 bg-daun-100/40 p-4">
                <div className="flex items-start gap-3">
                  <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-r1-18 bg-daun-100 text-hutan-700">
                    <Mail className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-bold leading-5 text-tinta-900">{inv.komunitas.name}</p>
                    <p className="mt-0.5 text-sm text-tinta-700">
                      Diundang sebagai <strong>{KOMUNITAS_ROLE_LABEL[inv.role] ?? inv.role}</strong>
                      {inv.invitedBy ? ` oleh ${inv.invitedBy.name}` : ''}
                    </p>
                    <p className="mt-0.5 text-xs text-tinta-500">Berlaku hingga {formatDate(inv.expiresAt)}</p>
                  </div>
                </div>
                <div className="flex gap-2.5">
                  <Tombol1
                    className="h-12 flex-1 px-3"
                    disabled={respondInvitationMutation.isPending}
                    onClick={() => respondInvitationMutation.mutate({ id: inv.id, action: 'ACCEPT' })}
                  >
                    Terima undangan
                  </Tombol1>
                  <Tombol1
                    varian="garis"
                    className="flex-1 px-3"
                    disabled={respondInvitationMutation.isPending}
                    onClick={() => respondInvitationMutation.mutate({ id: inv.id, action: 'DECLINE' })}
                  >
                    Tolak
                  </Tombol1>
                </div>
              </Kartu1>
            ))}
          </section>
        ) : null}

        {permintaanTampil.length > 0 ? (
          <section className="flex flex-col gap-2.5" aria-labelledby="judul-permintaan">
            <h2 id="judul-permintaan" className={judulBagian}>Permintaan saya</h2>
            {permintaanTampil.map((r) => (
              <Kartu1 key={r.id} className="flex flex-col gap-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 text-base font-bold leading-5 text-tinta-900">{r.komunitas.name}</p>
                  <Lencana1 varian={STATUS_VARIANT[r.status]} className="shrink-0">{STATUS_LABEL[r.status]}</Lencana1>
                </div>
                {r.status === 'REJECTED' ? (
                  <div className="text-sm text-tinta-700">
                    <p>Ditolak {formatDate(r.resolvedAt ?? r.requestedAt)}. Anda bisa mengajukan lagi atau memilih komunitas lain.</p>
                    {(r as { rejectionReason?: string | null }).rejectionReason ? (
                      <p className="mt-0.5 font-semibold text-bahaya-600">Alasan: {(r as { rejectionReason?: string | null }).rejectionReason}</p>
                    ) : null}
                  </div>
                ) : r.status === 'PENDING' ? (
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm text-tinta-500">Diajukan {formatDate(r.requestedAt)}</p>
                    <button
                      type="button"
                      disabled={withdrawJoinMutation.isPending}
                      onClick={() => setAkanBatal(r)}
                      className="inline-flex min-h-11 items-center text-sm font-bold text-bahaya-600 underline underline-offset-2 disabled:opacity-40"
                    >
                      Batalkan
                    </button>
                  </div>
                ) : null}
              </Kartu1>
            ))}
          </section>
        ) : null}

        <section className="flex flex-col gap-2.5" aria-labelledby="judul-semua">
          <h2 id="judul-semua" className={judulBagian}>{search ? 'Hasil pencarian' : 'Semua komunitas'}</h2>
          {searchQuery.isLoading || sessionStatus === 'loading' ? (
            <MemuatBaris1 jumlah={4} tinggi={88} label="Memuat komunitas" />
          ) : searchQuery.isError && !searchQuery.data ? (
            <KeadaanGagal1 judul="Komunitas belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void searchQuery.refetch()} />
          ) : komunitas.length === 0 ? (
            <KeadaanKosong1
              judul={search ? 'Tidak ada komunitas yang cocok' : 'Belum ada komunitas'}
              keterangan={search ? 'Coba kata lain, misalnya nama kelurahan.' : 'Komunitas yang sudah disetujui akan muncul di sini.'}
            />
          ) : (
            <ul className="flex flex-col gap-2.5">
              {komunitas.map((k) => {
                const myRequest = myRequestByKomunitasId.get(k.id);
                const lokasi = k.kecamatan;
                const foto = (k as { photoUrl?: string | null }).photoUrl;
                return (
                  <li key={k.id}>
                    <Kartu1 className="flex flex-col gap-3 p-4">
                      <Link
                        href={`/app/komunitas/${k.id}`}
                        className="-m-1 flex items-center gap-3.5 rounded-r1-18 p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                      >
                        <span aria-hidden="true" className="flex h-[52px] w-[52px] shrink-0 items-center justify-center overflow-hidden rounded-r1-18 bg-daun-100 text-hutan-700">
                          {foto ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={foto} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <Users className="h-6 w-6" />
                          )}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                          <span className="text-base font-bold leading-5 text-tinta-900">{k.name}</span>
                          <span className="text-xs leading-[15px] text-tinta-500">
                            {lokasi ? `${lokasi} · ` : ''}
                            {formatNumber(k.memberCount)} anggota
                          </span>
                        </span>
                        <ChevronRight className="h-5 w-5 shrink-0 text-tinta-500" aria-hidden="true" />
                      </Link>
                      {komunitasSaya.has(k.id) ? (
                        <Lencana1 varian="terverifikasi" className="self-start">Komunitas Anda</Lencana1>
                      ) : myRequest && myRequest.status !== 'REJECTED' ? (
                        <Lencana1 varian={STATUS_VARIANT[myRequest.status]} className="self-start">{STATUS_LABEL[myRequest.status]}</Lencana1>
                      ) : (
                        <Tombol1 varian="garis" className="h-11" disabled={requestJoinMutation.isPending} onClick={() => setAkanGabung(k)}>
                          Ajukan bergabung
                        </Tombol1>
                      )}
                    </Kartu1>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <DialogKonfirmasi1
        buka={!!akanGabung}
        onTutup={() => {
          setAkanGabung(null);
          setRtRw('');
        }}
        judul={akanGabung ? `Ajukan bergabung ke ${akanGabung.name}?` : ''}
        isi={<IsiDialogGabung1 pesan="Permintaan Anda dikirim ke Pengurus komunitas untuk disetujui." rtRw={rtRw} onUbah={setRtRw} />}
        labelYa="Ajukan bergabung"
        sibuk={requestJoinMutation.isPending}
        onYa={() => {
          if (akanGabung) requestJoinMutation.mutate({ komunitasId: akanGabung.id, rtRw: rtRw.trim() });
          setAkanGabung(null);
          setRtRw('');
        }}
      />
      <DialogBahaya1
        buka={!!akanBatal}
        onTutup={() => setAkanBatal(null)}
        judul="Batalkan permintaan bergabung?"
        isi={akanBatal ? `Permintaan Anda ke ${akanBatal.komunitas.name} akan ditarik. Anda bisa mengajukan lagi nanti.` : ''}
        labelYa="Batalkan permintaan"
        labelBatal="Kembali"
        sibuk={withdrawJoinMutation.isPending}
        onYa={() => {
          if (akanBatal) withdrawJoinMutation.mutate(akanBatal.komunitas.id);
          setAkanBatal(null);
        }}
      />
    </div>
  );
}
