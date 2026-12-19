'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AppBarDetail1,
  Banner1,
  BarisRincian1,
  DialogAlasan1,
  DialogKonfirmasi1,
  KeadaanGagal1,
  KartuPerubahan1,
  KeadaanKosong1,
  Lencana1,
  MemuatBaris1,
  TabSub1,
  Tombol1,
  type VarianLencana1
} from '@/components/pwa-1';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { showsRupiah } from '@/components/payout/cash-payout-row';
import { ApiError } from '@/lib/api-client';
import { formatDate, formatDateTime } from '@/lib/format';
import { invalidateDomains, WAITING_POLL_MS } from '@/lib/query-keys';
import type { CorrectionRequestListResponse, CorrectionRequestStatus, CorrectionRequestView } from '@green-community/types';
import { barisDampakKoreksi, kg2, rp, type PratinjauKoreksi } from '../[id]/pratinjau';
import { useStatusSesiStabil } from '@/hooks/use-sesi-siap';

/*
 * Pengajuan koreksi (koreksi bertingkat, keputusan pemilik 9 Des 2026).
 * - PETUGAS: daftar pengajuan miliknya; "Batalkan" untuk yang masih menunggu.
 * - PENGURUS: semua pengajuan komunitas; "Setujui" (konfirmasi) dan "Tolak" (alasan wajib) untuk yang menunggu dan bukan miliknya.
 * Endpoint: GET /komunitas/:id/correction-requests, POST /correction-requests/:id/{approve,reject,cancel}.
 * Belum ada frame desain khusus: disusun dari komponen 1.0 yang ada (kartu, lencana, tab, dialog).
 */

const ALASAN_MAKS = 300;
const UKURAN_HALAMAN = 20;
/** BE menolak pageSize > 100 (400): "Muat lebih banyak" berhenti di batas ini. */
const UKURAN_MAKS = 100;

const LABEL_STATUS: Record<CorrectionRequestStatus, string> = {
  PENDING: 'Menunggu',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
  CANCELLED: 'Dibatalkan'
};
const VARIAN_STATUS: Record<CorrectionRequestStatus, VarianLencana1> = {
  PENDING: 'menunggu',
  APPROVED: 'terverifikasi',
  REJECTED: 'ditolak',
  CANCELLED: 'netral'
};

type Tab = 'menunggu' | 'riwayat';

function angkaPayload(payload: Record<string, unknown>, kunci: string): number | null {
  const v = payload[kunci];
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
}

function jumlahBaris(payload: Record<string, unknown>): number | null {
  return Array.isArray(payload.lines) ? payload.lines.length : null;
}

export default function PengajuanKoreksiPage() {
  const router = useRouter();
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const sessionStatus = useStatusSesiStabil();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  // R-6: komunitas mode poin saja tidak menampilkan nilai rupiah setoran; mode yang belum termuat dianggap tanpa rupiah.
  const { data: komunitasInfo } = useKomunitasDetail(komunitasId);
  const tampilRupiah = showsRupiah(komunitasInfo?.rewardDisplay);
  const peran = membership?.role;
  const pengurus = peran === 'PENGURUS';
  const staf = pengurus || peran === 'PETUGAS';
  const userId = session?.user?.id;

  const [tab, setTab] = useState<Tab>('menunggu');
  const [batas, setBatas] = useState(UKURAN_HALAMAN);
  const [setujui, setSetujui] = useState<CorrectionRequestView | null>(null);
  const [tolak, setTolak] = useState<CorrectionRequestView | null>(null);
  const [batalkan, setBatalkan] = useState<CorrectionRequestView | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const kembali = () => router.push(pengurus ? '/app/akun' : '/app/lainnya');

  const daftar = useQuery({
    queryKey: ['correction-requests', 'daftar', komunitasId, tab, batas],
    queryFn: () =>
      api<CorrectionRequestListResponse>(`/komunitas/${komunitasId}/correction-requests`, {
        query: { status: tab === 'menunggu' ? 'PENDING' : undefined, page: 1, pageSize: batas }
      }),
    enabled: sessionStatus === 'authenticated' && !!komunitasId && staf,
    placeholderData: (previous) => previous,
    refetchInterval: WAITING_POLL_MS
  });

  const sesudahKeputusan = (pesan: string) => {
    setGalat(null);
    setInfo(pesan);
    void queryClient.invalidateQueries({ queryKey: ['correction-requests'] });
    void queryClient.invalidateQueries({ queryKey: ['antrean'] });
  };
  const gagal = (err: unknown, cadangan: string) => {
    setInfo(null);
    setGalat(err instanceof ApiError ? err.message : cadangan);
  };

  // L9: dialog setujui menampilkan dampak (nilai, poin, saldo) dari pratinjau yang sama dengan koreksi langsung. Hanya Pengurus yang boleh memanggilnya.
  const pratinjauSetuju = useQuery({
    queryKey: ['koreksi-pratinjau-setuju', setujui?.id],
    queryFn: () => api<PratinjauKoreksi>(`/waste-transactions/${setujui?.wasteTransactionId}/correct/preview`, { method: 'POST', body: setujui?.payload }),
    enabled: !!setujui && pengurus,
    retry: false,
    staleTime: 0
  });
  const pSetuju = pratinjauSetuju.data;

  const setujuiMut = useMutation({
    mutationFn: (id: string) => api<CorrectionRequestView>(`/correction-requests/${id}/approve`, { method: 'POST' }),
    onSuccess: () => {
      // Koreksi disetujui = setoran, poin, dan saldo berubah.
      void invalidateDomains(queryClient, 'setoran');
      setSetujui(null);
      sesudahKeputusan('Pengajuan disetujui. Koreksi sudah diterapkan ke setoran.');
    },
    onError: (err) => {
      setSetujui(null);
      gagal(err, 'Gagal menyetujui pengajuan');
      void queryClient.invalidateQueries({ queryKey: ['correction-requests'] });
    }
  });
  const tolakMut = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      api<CorrectionRequestView>(`/correction-requests/${id}/reject`, { method: 'POST', body: { note } }),
    onSuccess: () => {
      setTolak(null);
      sesudahKeputusan('Pengajuan ditolak. Petugas akan melihat alasannya.');
    },
    onError: (err) => {
      setTolak(null);
      gagal(err, 'Gagal menolak pengajuan');
    }
  });
  const batalMut = useMutation({
    mutationFn: (id: string) => api<CorrectionRequestView>(`/correction-requests/${id}/cancel`, { method: 'POST' }),
    onSuccess: () => {
      setBatalkan(null);
      sesudahKeputusan('Pengajuan dibatalkan.');
    },
    onError: (err) => {
      setBatalkan(null);
      gagal(err, 'Gagal membatalkan pengajuan');
      void queryClient.invalidateQueries({ queryKey: ['correction-requests'] });
    }
  });

  const judul = pengurus ? 'Pengajuan koreksi' : 'Pengajuan koreksi saya';

  if (sessionStatus === 'loading' || (sessionStatus === 'authenticated' && !membership)) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={kembali} />
        <div className="px-4">
          <MemuatBaris1 label="Memuat pengajuan" jumlah={3} tinggi={150} />
        </div>
      </>
    );
  }
  if (!staf) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={() => router.push('/app')} />
        <div className="px-4 pt-2">
          <Banner1 varian="info">Pengajuan koreksi hanya untuk Pengurus dan Petugas komunitas.</Banner1>
        </div>
      </>
    );
  }

  const items = daftar.data?.items ?? [];
  const total = daftar.data?.total ?? 0;

  return (
    <>
      <AppBarDetail1 judul={judul} onKembali={kembali} />
      <div className="flex flex-col gap-3 px-4 pb-6 pt-2">
        <TabSub1
          label="Filter pengajuan"
          nilai={tab}
          pilihan={[
            { id: 'menunggu', label: 'Menunggu' },
            { id: 'riwayat', label: 'Semua' }
          ]}
          onUbah={(t) => {
            setTab(t);
            setBatas(UKURAN_HALAMAN);
          }}
        />
        {info ? <Banner1 varian="sukses">{info}</Banner1> : null}
        {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}

        {daftar.isLoading ? <MemuatBaris1 label="Memuat pengajuan" jumlah={3} tinggi={150} /> : null}
        {daftar.isError ? (
          <KeadaanGagal1
            judul="Pengajuan belum bisa dimuat"
            keterangan="Data tidak hilang. Ini masalah koneksi, coba lagi sebentar lagi."
            onCobaLagi={() => void daftar.refetch()}
          />
        ) : null}
        {daftar.isSuccess && items.length === 0 ? (
          <KeadaanKosong1
            judul={tab === 'menunggu' ? 'Tidak ada pengajuan menunggu' : 'Belum ada pengajuan koreksi'}
            keterangan={
              pengurus
                ? 'Pengajuan koreksi dari Petugas untuk setoran terverifikasi akan muncul di sini.'
                : 'Koreksi setoran yang sudah diverifikasi diajukan dari rincian setoran, lalu disetujui Pengurus.'
            }
          />
        ) : null}

        {items.map((k) => {
          const milikSendiri = !!userId && k.requestedBy.id === userId;
          const menunggu = k.status === 'PENDING';
          const beratBaru = angkaPayload(k.payload, 'totalWeightKg');
          const baris = jumlahBaris(k.payload);
          return (
            <article key={k.id} className="flex flex-col gap-3 rounded-r1-20 border border-pasir-200 bg-kartu p-4" aria-label={`Pengajuan koreksi ${k.transaction.anggotaName ?? 'setoran'}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-bold leading-5 text-tinta-900">{k.transaction.anggotaName ?? 'Tanpa nama anggota'}</p>
                  <p className="text-sm text-tinta-500">Setoran {formatDate(k.transaction.date)}</p>
                </div>
                <Lencana1 varian={VARIAN_STATUS[k.status]}>{LABEL_STATUS[k.status]}</Lencana1>
              </div>
              <div className="flex flex-col gap-2 rounded-r1-16 bg-krem-50 p-3">
                {beratBaru !== null ? (
                  <BarisRincian1 label="Berat">
                    {kg2(k.transaction.totalWeightKg)} kg &rarr; {kg2(beratBaru)} kg
                  </BarisRincian1>
                ) : null}
                {baris !== null ? <BarisRincian1 label="Baris diajukan">{baris} item</BarisRincian1> : null}
                {tampilRupiah ? <BarisRincian1 label="Nilai saat ini">{rp(k.transaction.totalValue)}</BarisRincian1> : null}
                {pengurus ? <BarisRincian1 label="Diajukan oleh">{k.requestedBy.name}</BarisRincian1> : null}
                <BarisRincian1 label="Diajukan">{formatDateTime(k.createdAt)}</BarisRincian1>
              </div>
              <div className="text-sm text-tinta-900">
                <p className="font-bold text-hutan-900">Alasan koreksi</p>
                <p>{k.reason}</p>
              </div>
              {k.status === 'REJECTED' && k.decisionNote ? (
                <Banner1 varian="galat" judul={k.decidedBy ? `Ditolak oleh ${k.decidedBy.name}` : 'Ditolak'}>
                  {k.decisionNote}
                </Banner1>
              ) : null}
              {(k.status === 'APPROVED' || k.status === 'CANCELLED') && k.decidedAt ? (
                <p className="text-sm text-tinta-500">
                  {k.status === 'APPROVED' ? 'Disetujui' : 'Dibatalkan'}
                  {k.decidedBy ? ` oleh ${k.decidedBy.name}` : ''} · {formatDateTime(k.decidedAt)}
                </p>
              ) : null}
              {menunggu ? (
                <div className="flex flex-col gap-2">
                  {pengurus && !milikSendiri ? (
                    <div className="flex gap-2">
                      <Tombol1 varian="bahaya" onClick={() => setTolak(k)} className="flex-1 px-2">
                        Tolak
                      </Tombol1>
                      <Tombol1 onClick={() => setSetujui(k)} className="flex-1 px-2">
                        Setujui
                      </Tombol1>
                    </div>
                  ) : null}
                  {milikSendiri ? (
                    <Tombol1 varian="garis" onClick={() => setBatalkan(k)}>
                      Batalkan
                    </Tombol1>
                  ) : null}
                </div>
              ) : null}
            </article>
          );
        })}

        {daftar.isSuccess && items.length < total && batas < UKURAN_MAKS ? (
          <Tombol1 varian="garis" onClick={() => setBatas((b) => Math.min(UKURAN_MAKS, b + UKURAN_HALAMAN))}>
            Muat lebih banyak
          </Tombol1>
        ) : null}
      </div>

      <DialogKonfirmasi1
        buka={!!setujui}
        onTutup={() => setSetujui(null)}
        judul="Setujui koreksi ini?"
        isi={
          setujui ? (
            <div className="flex flex-col gap-3 text-left">
              <p className="text-center">Koreksi setoran {setujui.transaction.anggotaName ?? 'ini'} akan diterapkan. Poin dan saldo anggota ikut dihitung ulang.</p>
              {pratinjauSetuju.isLoading ? <p className="text-center text-tinta-500">Menghitung dampak...</p> : null}
              {pSetuju?.wouldBeRejected ? <Banner1 varian="galat">{pSetuju.wouldBeRejected.message}</Banner1> : null}
              {pSetuju ? <KartuPerubahan1 judul="Yang akan berubah" baris={barisDampakKoreksi(pSetuju, pSetuju.rewardDisplay ?? undefined, setujui.transaction.anggotaName ?? 'anggota')} /> : null}
              {pratinjauSetuju.isError ? <p className="text-center text-tinta-500">Dampak belum bisa dihitung. Anda tetap bisa menyetujui; server memeriksa ulang saat diterapkan.</p> : null}
            </div>
          ) : (
            ''
          )
        }
        labelYa="Ya, setujui"
        sibuk={setujuiMut.isPending}
        onYa={() => setujui && setujuiMut.mutate(setujui.id)}
      />
      <DialogAlasan1
        buka={!!tolak}
        onTutup={() => setTolak(null)}
        judul="Tolak pengajuan ini?"
        isi="Setoran tidak berubah. Petugas akan melihat alasan penolakan Anda."
        labelField="Alasan penolakan"
        placeholder="Mis. berat sudah sesuai timbangan"
        maksimum={ALASAN_MAKS}
        labelAksi="Ya, tolak"
        sibuk={tolakMut.isPending}
        onKirim={(note) => tolak && tolakMut.mutate({ id: tolak.id, note: note.trim() })}
      />
      <DialogKonfirmasi1
        buka={!!batalkan}
        onTutup={() => setBatalkan(null)}
        judul="Batalkan pengajuan ini?"
        isi="Pengajuan ditarik dan tidak lagi menunggu Pengurus. Setoran tidak berubah."
        labelYa="Ya, batalkan"
        labelBatal="Kembali"
        sibuk={batalMut.isPending}
        onYa={() => batalkan && batalMut.mutate(batalkan.id)}
      />
    </>
  );
}
