'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Info } from 'lucide-react';
import { toast } from 'sonner';
import { Banner1, BarisRincian1, KartuHasil1, KeadaanGagal1, KeadaanKosong1, Lencana1, MemuatBaris1, TabSub1, Tombol1 } from '@/components/pwa-1/elemen';
import { DialogAlasan1, DialogKonfirmasi1, SheetBawah1 } from '@/components/pwa-1/sheet';
import { AppBarDetail1, rupiah1 } from '@/components/anggota-1/umum';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { useSavingsConfig } from '@/hooks/use-savings';
import { ApiError } from '@/lib/api-client';
import { formatDateTime, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { PESAN_DITANGGUHKAN, petunjukBatasPencairan } from '@/lib/batas-pencairan';
import { WAITING_POLL_MS } from '@/lib/query-keys';
import type { KomunitasJoinRequestSummary } from '@green-community/types';
import { AvatarInisial1, LABEL_PERAN, kunciAnggota, useDaftarAnggota } from './anggota';
import { waktuRelatif1 } from './umum';
import { IsiDialog } from '@/components/ui/isi-dialog';

/** Layar yang hanya boleh dibuka peran tertentu: BE tetap menegakkan hak akses; ini hanya pesan ramah. */
function TanpaHak1({ judul, untuk }: { judul: string; untuk: string }) {
  return (
    <div>
      <AppBarDetail1 judul={judul} />
      <div className="px-5">
        <KeadaanKosong1 judul={`Layar ini untuk ${untuk}`} keterangan="Anda tidak punya akses ke layar ini di komunitas yang sedang aktif." />
      </div>
    </div>
  );
}

type TabBergabung = 'menunggu' | 'ditolak' | 'undangan';

interface Undangan {
  id: string;
  email: string;
  role: 'PENGURUS' | 'PETUGAS' | 'ANGGOTA';
  status: string;
  expiresAt: string;
  createdAt: string;
}

/** Baris permintaan dari BE; rejectionReason ikut dikirim BE walau belum ada di tipe bersama. */
type Permintaan = KomunitasJoinRequestSummary & { rejectionReason?: string | null };

type HasilGabung = { jenis: 'terima' | 'tolak'; permintaan: Permintaan; alasan?: string; waktu: string };

const kapital = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

/** Alasan baku Tolak (Pengurus 1.0 85734/85641): tiga baku + Lainnya; alasan dikirim BE sebagai teks (1..300). */
const ALASAN_BAKU = ['Di luar wilayah RT/RW komunitas', 'Kuota anggota sementara penuh', 'Data pendaftaran belum lengkap'] as const;
const LAINNYA = 'Lainnya (tulis sendiri)';

/** Dialog tolak permintaan (Pengurus 1.0 85734 terisi, 85641 kosong setelah ditekan): dialog tengah 358, radius 28, pilihan radio 56, catatan, bilah aksi Batal/Tolak. */
function DialogTolakGabung1({ permintaan, sibuk, onTutup, onKirim }: { permintaan: Permintaan | null; sibuk: boolean; onTutup: () => void; onKirim: (alasan: string) => void }) {
  // Tanpa pra-pilih: hanya alasan yang dipilih Pengurus yang terkirim (bug: alasan pertama ikut terkirim walau tidak dipilih).
  const [pilihan, setPilihan] = useState<string | null>(null);
  const [catatan, setCatatan] = useState('');
  const [disentuh, setDisentuh] = useState(false);
  useEffect(() => {
    if (permintaan) {
      setPilihan(null);
      setCatatan('');
      setDisentuh(false);
    }
  }, [permintaan]);
  const lainnya = pilihan === LAINNYA;
  const kosong = (lainnya || pilihan === null) && catatan.trim().length === 0;
  function kirim() {
    setDisentuh(true);
    if (kosong) return;
    const teks = lainnya || pilihan === null ? catatan.trim() : catatan.trim() ? `${pilihan} — ${catatan.trim()}` : pilihan;
    onKirim(teks.slice(0, 300));
  }
  return (
    <DialogPrimitive.Root open={!!permintaan} onOpenChange={(o) => (!o ? onTutup() : undefined)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-lapisan" />
        <IsiDialog className="fixed left-1/2 top-1/2 z-[60] flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[358px] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 overflow-y-auto rounded-r1-28 bg-kartu px-4 pt-6 font-r1 text-tinta-900 shadow-r1-dialog focus-visible:outline-none [&>*]:shrink-0">
          <DialogPrimitive.Title className="text-lg font-bold text-tinta-900">Tolak permintaan {permintaan?.user.name}?</DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-sm text-tinta-500">Pilih alasan penolakan atau tulis alasan sendiri. Alasan ini akan ditampilkan ke pemohon.</DialogPrimitive.Description>
          <div role="radiogroup" aria-label="Alasan penolakan" className="flex flex-col">
            {[...ALASAN_BAKU, LAINNYA].map((a) => (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={pilihan === a}
                onClick={() => setPilihan(a)}
                className="flex h-14 items-center gap-3 px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
              >
                <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-kartu border-2', pilihan === a ? 'border-hutan-700' : 'border-pasir-200')}>
                  {pilihan === a ? <span className="h-3.5 w-3.5 rounded-full bg-hutan-700" /> : null}
                </span>
                <span className="min-w-0 flex-1 text-[15px] font-bold text-tinta-900">{a}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="catatan-tolak-gabung" className="text-sm font-bold text-tinta-900">
              {lainnya || pilihan === null ? 'Alasan (wajib bila tidak memilih di atas)' : 'Catatan tambahan (opsional)'}
            </label>
            <textarea
              id="catatan-tolak-gabung"
              value={catatan}
              maxLength={300}
              rows={2}
              placeholder="Mis. Mohon lengkapi RT/RW dan nomor HP."
              aria-invalid={(disentuh && kosong) || undefined}
              onChange={(e) => setCatatan(e.target.value)}
              className={cn(
                'min-h-[52px] w-full resize-none rounded-[18px] border bg-kartu px-[18px] py-3.5 text-[15px] text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                disentuh && kosong ? 'border-bahaya-600 bg-bahaya-50' : 'border-pasir-200'
              )}
            />
            {disentuh && kosong ? (
              <p role="alert" className="text-sm font-bold text-bahaya-600">
                {pilihan === null ? 'Pilih satu alasan atau tulis alasan sendiri' : 'Alasan wajib diisi'}
              </p>
            ) : (
              <p className="text-sm text-tinta-500">Maksimal 300 karakter.</p>
            )}
          </div>
          <div className="sticky bottom-0 -mx-4 flex gap-2.5 bg-kartu px-4 pb-5 pt-3 shadow-r1-bilah">
            <Tombol1 varian="garis" onClick={onTutup} className="w-32 shrink-0 px-2">
              Batal
            </Tombol1>
            <Tombol1 varian="bahaya" disabled={sibuk} onClick={kirim} className="flex-1 border-bahaya-600 bg-bahaya-600 px-7 text-white hover:bg-bahaya-600">
              Tolak
            </Tombol1>
          </div>
        </IsiDialog>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/**
 * Permintaan bergabung (Pengurus 1.0 Bergabung: Daftar menunggu 85129, Sudah diproses 86385, Gagal 86292, Memuat 86199, Kosong 86106, Riwayat ditolak 86013,
 * Undangan menunggu 85827, Konfirmasi batalkan undangan 89491, Detail permintaan 87852, Tolak alasan 85734/85641, Konfirmasi terima 85548, Tolak berhasil 88442, Terima berhasil 88364).
 * GET/PATCH komunitas/:id/join-requests dan GET/DELETE komunitas/:id/invitations. Tolak wajib beralasan (BE 400); permintaan yang sudah diproses ditolak BE dengan 409.
 */
export function BergabungStaf1() {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  // BE GET join-requests (daftar staf) tidak menyertakan objek komunitas; nama diambil dari detail komunitas.
  const { data: detailKomunitas } = useKomunitasDetail(komunitasId);
  const namaKomunitas = detailKomunitas?.name ?? 'komunitas ini';
  const pengurus = membership?.role === 'PENGURUS';
  const [tab, setTab] = useState<TabBergabung>('menunggu');
  const [detail, setDetail] = useState<Permintaan | null>(null);
  const [terima, setTerima] = useState<Permintaan | null>(null);
  const [tolak, setTolak] = useState<Permintaan | null>(null);
  const [batalkan, setBatalkan] = useState<Undangan | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sudahDiproses, setSudahDiproses] = useState<Permintaan | null>(null);
  const [hasil, setHasil] = useState<HasilGabung | null>(null);

  const menunggu = useQuery({
    queryKey: ['join-requests', komunitasId],
    queryFn: () => api<Permintaan[]>(`/komunitas/${komunitasId}/join-requests`, { query: { status: 'PENDING' } }),
    enabled: !!komunitasId && pengurus,
    refetchInterval: WAITING_POLL_MS
  });
  const ditolak = useQuery({
    queryKey: ['join-requests', komunitasId, 'rejected'],
    queryFn: () => api<Permintaan[]>(`/komunitas/${komunitasId}/join-requests`, { query: { status: 'REJECTED' } }),
    enabled: !!komunitasId && pengurus
  });
  const undangan = useQuery({
    queryKey: ['komunitas-invitations', komunitasId],
    queryFn: () => api<Undangan[]>(`/komunitas/${komunitasId}/invitations`),
    enabled: !!komunitasId && pengurus
  });
  const daftarAnggota = useDaftarAnggota();

  const selesai = useMutation({
    mutationFn: ({ permintaan, status, reason }: { permintaan: Permintaan; status: 'APPROVED' | 'REJECTED'; reason?: string }) =>
      api(`/komunitas/${komunitasId}/join-requests/${permintaan.id}`, { method: 'PATCH', body: { status, ...(reason ? { reason } : {}) } }),
    onSuccess: (_d, v) => {
      void queryClient.invalidateQueries({ queryKey: ['join-requests', komunitasId] });
      void queryClient.invalidateQueries({ queryKey: ['antrean'] });
      if (v.status === 'APPROVED') void queryClient.invalidateQueries({ queryKey: kunciAnggota(komunitasId) });
      setTerima(null);
      setTolak(null);
      setDetail(null);
      setGalat(null);
      setSudahDiproses(null);
      setHasil({ jenis: v.status === 'APPROVED' ? 'terima' : 'tolak', permintaan: v.permintaan, alasan: v.reason, waktu: new Date().toISOString() });
    },
    onError: (e, v) => {
      setTerima(null);
      setTolak(null);
      setDetail(null);
      setGalat(e instanceof ApiError ? e.message : 'Gagal memperbarui permintaan');
      // Frame 86385: kartu tetap tampil dengan tombol nonaktif bila BE menjawab 409 (sudah diproses).
      if (e instanceof ApiError && e.status === 409) {
        setSudahDiproses(v.permintaan);
        void queryClient.invalidateQueries({ queryKey: ['antrean'] });
      }
    }
  });
  const batalUndangan = useMutation({
    mutationFn: (id: string) => api(`/komunitas/${komunitasId}/invitations/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['komunitas-invitations', komunitasId] });
      toast.success('Undangan dibatalkan');
      setBatalkan(null);
    },
    onError: (e) => {
      setBatalkan(null);
      setGalat(e instanceof ApiError ? e.message : 'Gagal membatalkan undangan');
    }
  });

  if (!pengurus) return <TanpaHak1 judul="Permintaan bergabung" untuk="Pengurus" />;

  // Layar hasil penuh tanpa menu bawah (Terima berhasil 88364, Tolak berhasil 88442).
  if (hasil) {
    const { permintaan: p } = hasil;
    const kode = daftarAnggota.data?.items.find((b) => b.role === 'ANGGOTA' && b.user.id === p.user.id)?.memberCode;
    const sayaLabel = `${session?.user?.name ?? 'Anda'} (${LABEL_PERAN.PENGURUS})`;
    const waktu = `${new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(hasil.waktu))} · ${new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' }).format(new Date(hasil.waktu)).replace(':', '.')}`;
    return (
      <div>
        <AppBarDetail1 judul="Permintaan bergabung" tanpaKembali />
        <div className="px-5 pb-6">
          {hasil.jenis === 'terima' ? (
            <KartuHasil1
              varian="sukses"
              judul="Permintaan diterima"
              keterangan={`${p.user.name} kini Anggota ${(p.komunitas?.name ?? namaKomunitas)}. Kode anggota dibuat otomatis.`}
              aksi={<Tombol1 onClick={() => router.push('/app/antrean')}>Kembali ke Antrean</Tombol1>}
            >
              <div className="flex flex-col gap-2">
                <BarisRincian1 label="Anggota baru">{p.user.name}</BarisRincian1>
                {kode ? <BarisRincian1 label="Kode anggota">{kode}</BarisRincian1> : null}
                <BarisRincian1 label="Diterima oleh">{sayaLabel}</BarisRincian1>
                <BarisRincian1 label="Waktu">{waktu}</BarisRincian1>
              </div>
            </KartuHasil1>
          ) : (
            <KartuHasil1
              varian="ditolak"
              judul="Permintaan ditolak"
              keterangan={`Alasan dikirim ke ${p.user.name} lewat notifikasi. ${p.user.name} boleh mengajukan permintaan lagi.`}
              aksi={
                <div className="flex flex-col gap-3">
                  <Tombol1 onClick={() => router.push('/app/antrean')}>Kembali ke Antrean</Tombol1>
                  <Tombol1
                    varian="garis"
                    onClick={() => {
                      setHasil(null);
                      setTab('ditolak');
                    }}
                  >
                    Lihat riwayat ditolak
                  </Tombol1>
                </div>
              }
            >
              <div className="flex flex-col gap-2">
                <BarisRincian1 label="Pemohon">{p.user.name}</BarisRincian1>
                {p.rtRw ? <BarisRincian1 label="RT/RW">{p.rtRw}</BarisRincian1> : null}
                <BarisRincian1 label="Alasan">{hasil.alasan}</BarisRincian1>
                <BarisRincian1 label="Ditolak oleh">{sayaLabel}</BarisRincian1>
              </div>
            </KartuHasil1>
          )}
        </div>
      </div>
    );
  }

  const daftarUndangan = (undangan.data ?? []).filter((u) => u.status === 'PENDING');
  const aktif = tab === 'menunggu' ? menunggu : tab === 'ditolak' ? ditolak : undangan;
  // Kartu yang baru dijawab 409 tetap tampil (tombol nonaktif) sampai daftar dimuat ulang.
  const daftarMenunggu = menunggu.data ?? [];
  const terpaku = sudahDiproses && !daftarMenunggu.some((r) => r.id === sudahDiproses.id) ? sudahDiproses : null;
  const daftarTab: Permintaan[] = tab === 'menunggu' ? (terpaku ? [terpaku, ...daftarMenunggu] : daftarMenunggu) : ditolak.data ?? [];

  return (
    <div>
      <AppBarDetail1 judul="Permintaan bergabung" />
      <div className="flex flex-col gap-3 px-5 pb-6">
        <TabSub1
          label="Jenis permintaan"
          nilai={tab}
          onUbah={setTab}
          pilihan={[
            { id: 'menunggu', label: `Menunggu (${menunggu.data?.length ?? 0})` },
            { id: 'ditolak', label: `Ditolak (${ditolak.data?.length ?? 0})` },
            { id: 'undangan', label: `Undangan (${daftarUndangan.length})` }
          ]}
        />
        {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}

        {aktif.isLoading ? (
          <MemuatBaris1 label="Memuat permintaan" tinggi={120} jumlah={3} />
        ) : aktif.isError ? (
          <KeadaanGagal1 judul="Permintaan belum bisa dimuat" keterangan="Periksa sambungan internet Anda, lalu coba lagi." onCobaLagi={() => void aktif.refetch()} />
        ) : tab === 'undangan' ? (
          daftarUndangan.length === 0 ? (
            <KeadaanKosong1 judul="Tidak ada undangan menunggu" keterangan="Undangan yang belum diterima calon anggota tampil di sini." />
          ) : (
            daftarUndangan.map((u) => (
              <div key={u.id} className="flex flex-col gap-2 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
                <p className="truncate text-base font-bold text-tinta-900">{u.email}</p>
                <p className="text-sm text-tinta-500">
                  Sebagai {LABEL_PERAN[u.role]} · berlaku sampai {formatDateTime(u.expiresAt)}
                </p>
                <Tombol1 varian="bahaya" onClick={() => setBatalkan(u)}>
                  Batalkan undangan
                </Tombol1>
              </div>
            ))
          )
        ) : daftarTab.length === 0 ? (
          <KeadaanKosong1
            judul={tab === 'menunggu' ? 'Tidak ada permintaan menunggu' : 'Belum ada yang ditolak'}
            keterangan={tab === 'menunggu' ? 'Permintaan bergabung dari calon anggota tampil di sini.' : 'Permintaan yang Anda tolak tampil di sini.'}
          />
        ) : (
          daftarTab.map((r) => {
            const selesaiDiproses = sudahDiproses?.id === r.id;
            return (
              // Kartu / Pengajuan (94729): putih radius 20, padding 16, jarak 12; baris data krem/50 radius 14 padding 12.
              <div key={r.id} className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
                <button
                  type="button"
                  onClick={() => setDetail(r)}
                  aria-label={`Lihat rincian permintaan ${r.user.name}`}
                  className="flex flex-col gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                >
                  <span className="flex items-center gap-3">
                    <AvatarInisial1 nama={r.user.name} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-bold text-tinta-900">{r.user.name}</span>
                      <span className="block truncate text-sm text-tinta-500">{tab === 'ditolak' ? `Ditolak ${r.resolvedAt ? waktuRelatif1(r.resolvedAt) : ''}`.trim() : (r.komunitas?.name ?? namaKomunitas)}</span>
                    </span>
                  </span>
                  <span className="flex items-center justify-between gap-3 rounded-r1-14 bg-krem-50 p-3">
                    <span className="min-w-0">
                      <span className="block text-sm text-tinta-500">{tab === 'ditolak' ? `Alasan: ${r.rejectionReason ?? '-'}` : 'Ingin bergabung sebagai Anggota'}</span>
                      <span className="block truncate text-xl font-bold leading-6 text-tinta-900">{r.rtRw || 'RT/RW belum diisi'}</span>
                    </span>
                    {tab === 'menunggu' ? <Lencana1 varian="menunggu">{kapital(waktuRelatif1(r.requestedAt))}</Lencana1> : null}
                  </span>
                </button>
                {tab === 'menunggu' ? (
                  <div className="flex gap-3">
                    <Tombol1 varian="bahaya" className="flex-1 px-4" disabled={selesai.isPending || selesaiDiproses} onClick={() => setTolak(r)}>
                      Tolak
                    </Tombol1>
                    <Tombol1 className="h-12 flex-1 px-4" disabled={selesai.isPending || selesaiDiproses} onClick={() => setTerima(r)}>
                      Terima
                    </Tombol1>
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>

      {/* Sheet / Rincian permintaan (87852): kartu pemohon, banner info, Tolak/Terima, Tutup. */}
      <SheetBawah1 buka={!!detail} onTutup={() => setDetail(null)} judul={detail?.user.name ?? 'Rincian permintaan'} judulTersembunyi>
        {detail ? (
          <>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-[14px] rounded-r1-24 border border-pasir-200 bg-kartu p-5">
                <div className="flex items-center gap-3.5">
                  <AvatarInisial1 nama={detail.user.name} ukuran={56} />
                  <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
                    <p className="max-w-full truncate text-lg font-bold text-tinta-900">{detail.user.name}</p>
                    <Lencana1 varian={detail.status === 'REJECTED' ? 'ditolak' : 'menunggu'}>
                      {detail.status === 'REJECTED' ? 'Ditolak' : `Menunggu · ${waktuRelatif1(detail.requestedAt)}`}
                    </Lencana1>
                  </div>
                </div>
                <BarisInfoGabung label="Email" nilai={detail.user.email} />
                <BarisInfoGabung label="RT/RW" nilai={detail.rtRw || 'Belum diisi'} />
                <BarisInfoGabung label="Diajukan" nilai={new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(detail.requestedAt))} />
                <BarisInfoGabung label="Komunitas" nilai={(detail.komunitas?.name ?? namaKomunitas)} />
              </div>
              {detail.status === 'PENDING' ? (
                <>
                  <Banner1 varian="info">{`Jika diterima, ${detail.user.name} langsung menjadi Anggota komunitas ini. Kode anggota dibuat otomatis.`}</Banner1>
                  <div className="flex gap-3">
                    <Tombol1
                      varian="bahaya"
                      className="flex-1 px-4"
                      disabled={selesai.isPending || sudahDiproses?.id === detail.id}
                      onClick={() => {
                        setTolak(detail);
                        setDetail(null);
                      }}
                    >
                      Tolak
                    </Tombol1>
                    <Tombol1
                      className="h-12 flex-1 px-4"
                      disabled={selesai.isPending || sudahDiproses?.id === detail.id}
                      onClick={() => {
                        setTerima(detail);
                        setDetail(null);
                      }}
                    >
                      Terima
                    </Tombol1>
                  </div>
                </>
              ) : null}
            </div>
            <Tombol1 varian="teks" onClick={() => setDetail(null)}>
              Tutup
            </Tombol1>
          </>
        ) : null}
      </SheetBawah1>

      <DialogKonfirmasi1
        sejajar
        buka={!!terima}
        onTutup={() => setTerima(null)}
        judul={terima ? `Terima ${terima.user.name}?` : 'Terima permintaan?'}
        isi={terima ? `${terima.rtRw ? `${terima.rtRw}. ` : ''}Akan menjadi Anggota ${(terima.komunitas?.name ?? namaKomunitas)}. Kode anggota dibuat otomatis.` : ''}
        labelYa="Ya, terima"
        labelBatal="Batal"
        sibuk={selesai.isPending}
        onYa={() => terima && selesai.mutate({ permintaan: terima, status: 'APPROVED' })}
      />
      <DialogTolakGabung1 permintaan={tolak} sibuk={selesai.isPending} onTutup={() => setTolak(null)} onKirim={(alasan) => tolak && selesai.mutate({ permintaan: tolak, status: 'REJECTED', reason: alasan })} />
      <DialogKonfirmasi1
        sejajar
        aksiBahaya
        buka={!!batalkan}
        onTutup={() => setBatalkan(null)}
        judul="Batalkan undangan?"
        isi={batalkan ? `Undangan untuk ${batalkan.email} akan dibatalkan. Anda bisa mengundang lagi lewat Tambah anggota.` : ''}
        labelYa="Ya, batalkan"
        labelBatal="Batal"
        sibuk={batalUndangan.isPending}
        onYa={() => batalkan && batalUndangan.mutate(batalkan.id)}
      />
    </div>
  );
}

/** Baris label-nilai kartu pemohon (87869): label 14/400 tinta/500, nilai 14/600 tinta/900, rata kanan. */
function BarisInfoGabung({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="shrink-0 text-tinta-500">{label}</span>
      <span className="min-w-0 break-words text-right font-semibold text-tinta-900">{nilai}</span>
    </div>
  );
}

interface Pengajuan {
  id: string;
  membershipId: string;
  amount: number;
  /** Saldo tabungan rupiah anggota saat ini (BE: balanceAfter baris ledger terakhir; 0 bila belum ada). */
  balance?: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  note: string | null;
  rejectionReason: string | null;
  createdAt: string;
  processedAt: string | null;
  anggotaName?: string;
  /** Opsional: kode anggota bila BE menyertakannya (baris riwayat). */
  memberCode?: string | null;
}

/** Alasan Setujui terkunci bila saldo anggota kurang dari nominal (frame 90688/90572); sama dengan antrean.tsx. Pemeriksaan akhir tetap di BE. */
function alasanSaldoKurang(p: Pengajuan): string | undefined {
  if (typeof p.balance === 'number' && p.balance < p.amount) {
    return `Saldo tidak cukup: saldo ${p.anggotaName ?? 'Anggota'} ${rupiah1(p.balance)}, pengajuan ${rupiah1(p.amount)}.`;
  }
  return undefined;
}

type TabPencairan = 'menunggu' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

const LABEL_STATUS: Record<Pengajuan['status'], string> = { PENDING: 'Menunggu', APPROVED: 'Disetujui', REJECTED: 'Ditolak', CANCELLED: 'Dibatalkan' };

/**
 * Pengajuan pencairan (Pengurus 1.0 Pencairan: Daftar menunggu 88713, Riwayat 91860, Belum aktif 91721, Gagal 91605, Memuat 91470, Kosong 91358,
 * Tolak alasan 90228/90109, Konfirmasi setujui 89831, Setujui berhasil 89879, Tolak berhasil 90450). UANG: hanya memanggil endpoint yang ada
 * (GET savings/komunitas/:id/withdrawal-requests dan PATCH savings/withdrawal-requests/:id/resolve), tanpa mengubah logika; galat "Saldo tidak cukup"
 * dan "Syarat belum terpenuhi" ditampilkan apa adanya dari BE. Bila ledgerWriteEnabled mati, tampilan "Belum aktif" tanpa tombol aksi.
 */
export function PencairanStaf1() {
  const api = useApi();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const staf = membership?.role === 'PENGURUS' || membership?.role === 'PETUGAS';
  const { data: konfig } = useSavingsConfig();
  const aktifServer = konfig?.ledgerWriteEnabled ?? true;
  const { data: komunitas } = useKomunitasDetail(komunitasId);
  const petunjukBatas = petunjukBatasPencairan(komunitas?.withdrawMinAmount, komunitas?.withdrawMaxAmount);
  const [tab, setTab] = useState<TabPencairan>('menunggu');
  const [setuju, setSetuju] = useState<Pengajuan | null>(null);
  const [tolak, setTolak] = useState<Pengajuan | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  const antrean = useQuery({
    queryKey: ['savings-withdrawal-requests-komunitas', komunitasId],
    queryFn: () => api<Pengajuan[]>(`/savings/komunitas/${komunitasId}/withdrawal-requests`, { query: { status: 'PENDING' } }),
    enabled: !!komunitasId && staf && aktifServer
  });
  const riwayat = useQuery({
    queryKey: ['savings-withdrawal-requests-komunitas', komunitasId, 'riwayat'],
    queryFn: () => api<Pengajuan[]>(`/savings/komunitas/${komunitasId}/withdrawal-requests`),
    enabled: !!komunitasId && staf && aktifServer && tab !== 'menunggu'
  });

  const proses = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: 'APPROVED' | 'REJECTED'; reason?: string }) =>
      api(`/savings/withdrawal-requests/${id}/resolve`, { method: 'PATCH', body: { status, ...(reason ? { reason } : {}) } }),
    onSuccess: (_d, v) => {
      void queryClient.invalidateQueries({ queryKey: ['savings-withdrawal-requests-komunitas', komunitasId] });
      void queryClient.invalidateQueries({ queryKey: ['antrean'] });
      void queryClient.invalidateQueries({ queryKey: ['savings-balance'] });
      void queryClient.invalidateQueries({ queryKey: ['savings-ledger'] });
      setSetuju(null);
      setTolak(null);
      setGalat(null);
      toast.success(v.status === 'APPROVED' ? 'Pencairan disetujui dan dicatat di buku tabungan' : 'Pengajuan pencairan ditolak');
    },
    onError: (e) => {
      setSetuju(null);
      setTolak(null);
      setGalat(e instanceof ApiError ? e.message : 'Gagal memproses pengajuan pencairan');
    }
  });

  if (!staf) return <TanpaHak1 judul="Pengajuan pencairan" untuk="Pengurus dan Petugas" />;

  const aktif = tab === 'menunggu' ? antrean : riwayat;
  const daftar = tab === 'menunggu' ? antrean.data ?? [] : (riwayat.data ?? []).filter((p) => p.status === tab);

  return (
    <div>
      <AppBarDetail1 judul="Pengajuan pencairan" />
      <div className="flex flex-col gap-3 px-5 pb-6">
        {!aktifServer ? (
          <KeadaanKosong1 judul="Pencairan tabungan belum aktif" keterangan="Tabungan rupiah belum diaktifkan di komunitas ini, jadi pengajuan belum bisa disetujui." />
        ) : (
          <>
            <TabSub1
              besar
              label="Pengajuan pencairan"
              nilai={tab}
              onUbah={setTab}
              pilihan={[
                { id: 'menunggu', label: 'Menunggu' },
                { id: 'APPROVED', label: 'Disetujui' },
                { id: 'REJECTED', label: 'Ditolak' },
                { id: 'CANCELLED', label: 'Dibatalkan' }
              ]}
            />
            {komunitas?.suspendedAt ? <Banner1 varian="galat">{PESAN_DITANGGUHKAN}</Banner1> : null}
            {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}
            {petunjukBatas ? <p className="text-sm text-tinta-500">Batas pencairan: {petunjukBatas}.</p> : null}
            {aktif.isLoading ? (
              <MemuatBaris1 label="Memuat pengajuan pencairan…" tinggi={120} jumlah={3} />
            ) : aktif.isError ? (
              <KeadaanGagal1 judul="Pengajuan pencairan belum bisa dimuat" keterangan="Data pengajuan tidak hilang. Ini masalah koneksi, coba lagi sebentar lagi." onCobaLagi={() => void aktif.refetch()} />
            ) : daftar.length === 0 ? (
              <KeadaanKosong1 judul={tab === 'menunggu' ? 'Semua beres' : 'Belum ada riwayat'} keterangan={tab === 'menunggu' ? 'Tidak ada pengajuan pencairan yang menunggu. Pengajuan baru dari anggota akan muncul di sini.' : `Pengajuan berstatus ${LABEL_STATUS[tab].toLowerCase()} tampil di sini.`} />
            ) : (
              daftar.map((p) =>
                p.status !== 'PENDING' ? (
                  // Baris riwayat (Riwayat 91860): kartu putih radius 20 garis pasir, padding 16, jarak 4; nama + nominal, lalu "kode · tanggal" + badge status.
                  <div key={p.id} className="flex flex-col gap-1 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 truncate text-base font-bold text-tinta-900">{p.anggotaName ?? 'Anggota'}</p>
                      <p className="shrink-0 text-base font-bold text-hutan-900">{rupiah1(p.amount)}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 truncate text-sm text-tinta-500">{[p.memberCode, formatDateTime(p.processedAt ?? p.createdAt)].filter(Boolean).join(' · ')}</p>
                      <Lencana1 className="shrink-0" varian={p.status === 'APPROVED' ? 'terverifikasi' : p.status === 'REJECTED' ? 'ditolak' : 'netral'}>{LABEL_STATUS[p.status]}</Lencana1>
                    </div>
                    {p.rejectionReason ? <p className="pt-1 text-sm text-tinta-700">Alasan: {p.rejectionReason}</p> : null}
                  </div>
                ) : (
                <div key={p.id} className="flex flex-col gap-2 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-base font-bold text-tinta-900">{p.anggotaName ?? 'Anggota'}</p>
                      <p className="text-[22px] font-bold leading-[27px] text-hutan-700">{rupiah1(p.amount)}</p>
                    </div>
                    <Lencana1 varian={p.status === 'PENDING' ? 'menunggu' : p.status === 'APPROVED' ? 'terverifikasi' : p.status === 'REJECTED' ? 'ditolak' : 'netral'}>{LABEL_STATUS[p.status]}</Lencana1>
                  </div>
                  {p.note ? <p className="text-sm text-tinta-700">Catatan: {p.note}</p> : null}
                  {p.rejectionReason ? <p className="text-sm text-tinta-700">Alasan: {p.rejectionReason}</p> : null}
                  <p className="text-sm text-tinta-500">
                    Diajukan {formatDateTime(p.createdAt)}
                    {p.processedAt ? ` · diproses ${formatDateTime(p.processedAt)}` : ''}
                  </p>
                  {p.status === 'PENDING' && alasanSaldoKurang(p) ? (
                    <p role="status" className="flex items-start gap-2 text-sm leading-[17px] text-tinta-500">
                      <Info className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />
                      <span>{alasanSaldoKurang(p)}</span>
                    </p>
                  ) : null}
                  {p.status === 'PENDING' ? (
                    <div className="flex gap-3 pt-1">
                      <Tombol1 varian="bahaya" className="flex-1 px-4" disabled={proses.isPending} onClick={() => setTolak(p)}>
                        Tolak
                      </Tombol1>
                      <Tombol1 className="flex-1 px-4 aria-disabled:text-tinta-500" disabled={proses.isPending || !!alasanSaldoKurang(p)} onClick={() => setSetuju(p)}>
                        Setujui
                      </Tombol1>
                    </div>
                  ) : null}
                </div>
                )
              )
            )}
            {tab === 'menunggu' && (antrean.data?.length ?? 0) > 0 ? <p className="text-center text-sm text-tinta-500">{formatNumber(antrean.data!.length)} pengajuan menunggu Anda</p> : null}
          </>
        )}
      </div>

      <DialogKonfirmasi1
        buka={!!setuju}
        onTutup={() => setSetuju(null)}
        judul={setuju ? `Setujui pencairan ${rupiah1(setuju.amount)}?` : 'Setujui pencairan?'}
        // Frame 95626: "Saldo sesudah: Rp ..." = balance dari GET savings/komunitas/:id/withdrawal-requests dikurangi nominal; tanpa balance kalimat itu tidak tampil.
        isi={setuju ? `${setuju.anggotaName ?? 'Anggota'} tercatat menarik ${rupiah1(setuju.amount)} dari tabungan.${typeof setuju.balance === 'number' ? ` Saldo sesudah: ${rupiah1(setuju.balance - setuju.amount)}.` : ''} Uang diserahkan langsung di luar aplikasi.` : ''}
        labelYa="Ya, setujui"
        sibuk={proses.isPending}
        onYa={() => setuju && proses.mutate({ id: setuju.id, status: 'APPROVED' })}
      />
      <DialogAlasan1
        buka={!!tolak}
        onTutup={() => setTolak(null)}
        judul={tolak ? `Tolak pengajuan ${tolak.anggotaName ?? 'Anggota'}?` : 'Tolak pengajuan pencairan?'}
        isi={tolak ? `Tulis alasan agar ${tolak.anggotaName ?? 'Anggota'} tahu kenapa pengajuannya ditolak. Alasan ikut dikirim ke anggota.` : ''}
        labelField="Alasan penolakan"
        aksiPadat
        placeholder="Mis. kas tunai belum tersedia"
        maksimum={300}
        labelAksi="Tolak"
        sibuk={proses.isPending}
        onKirim={(alasan) => tolak && proses.mutate({ id: tolak.id, status: 'REJECTED', reason: alasan })}
      />
    </div>
  );
}
