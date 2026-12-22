'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Info } from 'lucide-react';
import {
  AppBarDetail1,
  Banner1,
  BarisAnggota1,
  BidangCari1,
  JudulLangkah1,
  KeadaanGagal1,
  LangkahCatat1,
  MemuatBaris1,
  Tombol1
} from '@/components/pwa-1';
import { QrCameraScanner } from '@/components/scan/qr-camera-scanner';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useOnline } from '@/hooks/use-online';
import { daftarSalinan, pulihkanSalinan, type CatatDraft } from '@/lib/catat-draf';
import { saveScannedMember } from '@/lib/scan-handoff';
import { formatQty } from '@/lib/format';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { cn, displayName } from '@/lib/utils';

/*
 * Pilih anggota (langkah 1 dari 4 alur Catat): Petugas 1.0 section 3 (kamera dulu; frame 33182, 33655, 33706, 33757, 33808, 33859, 33910)
 * dan Pengurus 1.0 section 8 (daftar dulu; frame 96425, 97852, 97913, 96501, 96560, 96852). Data dan endpoint tidak berubah:
 * POST /qr/scan, GET /komunitas/:id/members, riwayat "Terakhir dipakai" di localStorage, hasil lewat scan-handoff ke /app/pendataan/catat.
 */

interface ScanResult {
  membershipId: string;
  memberCode: string;
  komunitasName: string;
  isGuest: boolean;
  rtRw: string | null;
  user: { id: string; name: string };
}

interface MemberRow {
  id: string;
  role: 'PENGURUS' | 'PETUGAS' | 'ANGGOTA';
  memberCode: string | null;
  rtRw: string | null;
  status: string;
  user: { id: string; name: string; email: string };
}

const RECENTS_PREFIX = 'scan-qr-recents:';
const MAX_RECENTS = 20;

function getRecents(komunitasId: string | undefined): string[] {
  if (!komunitasId) return [];
  try {
    const raw = window.localStorage.getItem(RECENTS_PREFIX + komunitasId);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function pushRecent(komunitasId: string | undefined, membershipId: string) {
  if (!komunitasId) return;
  const next = [membershipId, ...getRecents(komunitasId).filter((id) => id !== membershipId)].slice(0, MAX_RECENTS);
  window.localStorage.setItem(RECENTS_PREFIX + komunitasId, JSON.stringify(next));
}

interface PilihanAnggota {
  membershipId: string;
  memberCode: string | null;
  komunitasName: string;
  isGuest: boolean;
  name: string;
  rtRw?: string | null;
  /** user.id anggota, untuk mengenali setoran atas nama sendiri. */
  userId: string;
}

/** Sorotan kecocokan (frame 97852): huruf yang cocok tebal, hijau, bergaris bawah. */
function Sorot({ teks, kata }: { teks: string; kata: string }) {
  const i = kata ? teks.toLowerCase().indexOf(kata.toLowerCase()) : -1;
  if (i < 0) return <>{teks}</>;
  return (
    <>
      {teks.slice(0, i)}
      <span className="font-extrabold text-hutan-700 underline">{teks.slice(i, i + kata.length)}</span>
      {teks.slice(i + kata.length)}
    </>
  );
}

type Layar =
  | { jenis: 'utama' }
  | { jenis: 'komunitas-lain'; nama: string; kode: string; komunitas: string }
  | { jenis: 'diri-sendiri'; pilihan: PilihanAnggota }
  | { jenis: 'izin-kamera' };

export default function ScanQrPage() {
  const router = useRouter();
  const api = useApi();
  const { data: session } = useSession();
  const { membership } = useActiveMembership();
  const pengurus = membership?.role === 'PENGURUS';
  const online = useOnline();
  const judulApp = pengurus ? 'Catat setoran' : 'Catat langsung';

  const [mode, setMode] = useState<'pindai' | 'cari'>(pengurus ? 'cari' : 'pindai');
  const [modeDiset, setModeDiset] = useState(false);
  const [layar, setLayar] = useState<Layar>({ jenis: 'utama' });
  const [kamera, setKamera] = useState(false);
  const [kataCari, setKataCari] = useState('');
  const [recents, setRecents] = useState<string[]>([]);
  const lastScannedRef = useRef<string | null>(null);
  const scannedViaCameraRef = useRef(false);
  // UP10: galat 404 dari ketikan manual dijelaskan sebagai kode anggota, bukan QR.
  const manualLookupRef = useRef(false);

  // Peran baru diketahui setelah sesi dimuat: Pengurus memulai dari daftar sampai pengguna memilih sendiri.
  useEffect(() => {
    if (!modeDiset && membership) setMode(membership.role === 'PENGURUS' ? 'cari' : 'pindai');
  }, [membership, modeDiset]);

  useEffect(() => {
    setRecents(getRecents(membership?.komunitasId));
  }, [membership?.komunitasId]);

  // Setoran yang belum terkirim (sinyal putus lalu aplikasi ditutup): ditawarkan lagi di sini.
  const userId = session?.user?.id;
  const [belumTerkirim, setBelumTerkirim] = useState<CatatDraft[]>([]);
  useEffect(() => {
    setBelumTerkirim(userId && membership?.komunitasId ? daftarSalinan(userId, membership.komunitasId) : []);
  }, [userId, membership?.komunitasId]);

  function lanjutkanDraf(d: CatatDraft) {
    if (userId && membership?.komunitasId) pulihkanSalinan(userId, membership.komunitasId, d.anggota.membershipId);
    saveScannedMember(d.anggota);
    router.push('/app/pendataan/catat');
  }

  function gantiMode(m: 'pindai' | 'cari') {
    setModeDiset(true);
    setMode(m);
    lastScannedRef.current = null;
  }

  function lanjutkan(p: PilihanAnggota) {
    if (!p.isGuest) pushRecent(membership?.komunitasId, p.membershipId);
    if (userId && membership?.komunitasId) pulihkanSalinan(userId, membership.komunitasId, p.membershipId);
    saveScannedMember({
      membershipId: p.membershipId,
      memberCode: p.memberCode ?? '',
      komunitasName: p.komunitasName,
      isGuest: p.isGuest,
      name: p.name,
      rtRw: p.rtRw ?? null
    });
    router.push('/app/pendataan/catat');
  }

  function pilih(p: PilihanAnggota) {
    // Setoran atas nama sendiri tetap boleh, tetapi menunggu verifikasi staf lain (aturan BE assertCanVerify): beri tahu dulu.
    if (session?.user?.id && p.userId === session.user.id) {
      setLayar({ jenis: 'diri-sendiri', pilihan: p });
      return;
    }
    lanjutkan(p);
  }

  const mutation = useMutation({
    mutationFn: (value: string) => api<ScanResult>('/qr/scan', { method: 'POST', body: { code: value.trim(), komunitasId: membership?.komunitasId } }),
    onSuccess: (data) => {
      if (scannedViaCameraRef.current) navigator.vibrate?.(80);
      scannedViaCameraRef.current = false;
      // BE hanya menerima penerima dari komunitas yang sama (assertDepositRecipient): anggota komunitas lain tidak bisa dipilih.
      if (data.isGuest) {
        setLayar({ jenis: 'komunitas-lain', nama: data.user.name, kode: data.memberCode, komunitas: data.komunitasName });
        return;
      }
      pilih({
        membershipId: data.membershipId,
        memberCode: data.memberCode,
        komunitasName: data.komunitasName,
        isGuest: data.isGuest,
        name: data.user.name,
        rtRw: data.rtRw,
        userId: data.user.id
      });
    },
    onError: () => {
      lastScannedRef.current = null;
      scannedViaCameraRef.current = false;
    }
  });

  function handleCameraScan(decodedText: string) {
    if (decodedText === lastScannedRef.current) return;
    manualLookupRef.current = false;
    lastScannedRef.current = decodedText;
    scannedViaCameraRef.current = true;
    mutation.mutate(decodedText);
  }

  const membersQuery = useQuery({
    queryKey: ['members', membership?.komunitasId, 'scan-list'],
    queryFn: () => api<{ items: MemberRow[] }>(`/komunitas/${membership?.komunitasId}/members`, { query: { pageSize: 300 } }),
    enabled: !!membership
  });

  const anggotaAktif = useMemo(
    () => (membersQuery.data?.items ?? []).filter((m) => m.role === 'ANGGOTA' && m.status === 'ACTIVE'),
    [membersQuery.data]
  );
  const kata = kataCari.trim();
  const { terakhir, lainnya, jumlahCocok } = useMemo(() => {
    const q = kata.toLowerCase();
    const cocok = anggotaAktif.filter((m) => !q || m.user.name.toLowerCase().includes(q) || (m.memberCode ?? '').toLowerCase().includes(q));
    const byId = new Map(cocok.map((m) => [m.id, m]));
    const terakhir = q ? [] : recents.map((id) => byId.get(id)).filter((m): m is MemberRow => !!m);
    const idTerakhir = new Set(terakhir.map((m) => m.id));
    return { terakhir, lainnya: cocok.filter((m) => !idTerakhir.has(m.id)), jumlahCocok: cocok.length };
  }, [anggotaAktif, kata, recents]);

  const jadikanPilihan = (m: MemberRow): PilihanAnggota => ({
    membershipId: m.id,
    memberCode: m.memberCode,
    komunitasName: membership?.komunitasName ?? '',
    isGuest: false,
    name: m.user.name,
    rtRw: m.rtRw,
    userId: m.user.id
  });

  const galatServer =
    mutation.isError &&
    (mutation.error instanceof ApiError && mutation.error.status === 404 && manualLookupRef.current
      ? 'Kode anggota tidak ditemukan. Periksa lagi kodenya.'
      : mutation.error instanceof ApiError && mutation.error.status === 403
        ? 'Anda tidak punya akses untuk mencari anggota.'
        : mutation.error instanceof ApiError
        ? mutation.error.message
        : 'Anggota tidak ditemukan');


  // ---- layar penuh khusus ----
  if (layar.jenis === 'izin-kamera') {
    const langkah = ['Ketuk ikon gembok di samping alamat aplikasi, lalu buka Izin.', 'Pilih Kamera, lalu ubah ke Izinkan.', 'Kembali ke sini dan ketuk Coba lagi.'];
    return (
      <>
        <AppBarDetail1 judul={judulApp} onKembali={() => router.push('/app')} />
        <LangkahCatat1 no={1} nama="Pilih anggota" />
        <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
          <JudulLangkah1 judul="Kamera belum diizinkan" petunjuk="Aplikasi perlu kamera untuk membaca QR. Ikuti tiga langkah ini, atau cari anggota lewat nama." />
          <ol className="flex flex-col gap-3 rounded-r1-16 bg-kartu p-4">
            {langkah.map((t, i) => (
              <li key={t} className="flex items-start gap-3 text-base text-tinta-900">
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-hutan-700 text-sm font-bold text-white">
                  {i + 1}
                </span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
          <Tombol1
            onClick={() => {
              setKamera(true);
              setLayar({ jenis: 'utama' });
              gantiMode('pindai');
            }}
          >
            Coba lagi
          </Tombol1>
          <Tombol1
            varian="garis"
            onClick={() => {
              setLayar({ jenis: 'utama' });
              gantiMode('cari');
            }}
          >
            Cari nama atau kode
          </Tombol1>
        </div>
      </>
    );
  }

  if (layar.jenis === 'komunitas-lain') {
    return (
      <>
        <AppBarDetail1 judul={judulApp} onKembali={() => setLayar({ jenis: 'utama' })} />
        <LangkahCatat1 no={1} nama="Pilih anggota" />
        <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
          <JudulLangkah1 judul="Anggota tidak bisa dipilih" />
          <Banner1 varian="galat">Anggota ini terdaftar di komunitas lain. Setoran harus dicatat di komunitasnya.</Banner1>
          <div className="flex flex-col gap-1 rounded-r1-16 border border-pasir-200 bg-kartu p-4">
            <p className="text-lg font-bold text-tinta-900">{displayName(layar.nama)}</p>
            <p className="text-sm text-tinta-500">{layar.kode}</p>
            <p className="text-sm font-bold text-kuning-900">{layar.komunitas}</p>
          </div>
          <Tombol1
            onClick={() => {
              lastScannedRef.current = null;
              mutation.reset();
              setLayar({ jenis: 'utama' });
            }}
          >
            Pindai anggota lain
          </Tombol1>
        </div>
      </>
    );
  }

  if (layar.jenis === 'diri-sendiri') {
    const lain = KOMUNITAS_ROLE_LABEL[pengurus ? 'PETUGAS' : 'PENGURUS'];
    return (
      <>
        <AppBarDetail1 judul={judulApp} onKembali={() => setLayar({ jenis: 'utama' })} />
        <LangkahCatat1 no={1} nama="Pilih anggota" />
        <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
          {/* Pengurus 1.0 frame 96852 (node 97516): kartu langit/100 radius 24, padding 24, garis pasir/200; lingkar ikon 72 putih bergaris 4 pasir/200; isi tinta/500. */}
          <div role="status" className={cn('flex flex-col items-center text-center', pengurus ? 'gap-2.5 rounded-r1-24 border border-pasir-200 bg-langit-100 p-6' : 'gap-3 rounded-r1-20 bg-langit-100 p-8')}>
            <span className={cn('flex items-center justify-center rounded-full text-langit-700', pengurus ? 'h-[72px] w-[72px] border-4 border-pasir-200 bg-kartu' : 'h-14 w-14 bg-kartu')} aria-hidden="true">
              <Info className={pengurus ? 'h-6 w-6' : 'h-7 w-7'} />
            </span>
            <h2 className="text-base font-bold leading-5 text-langit-700">Untuk diri sendiri</h2>
            <p className={cn('max-w-[300px] text-sm', pengurus ? 'max-w-[280px] text-tinta-500' : 'text-langit-700')}>
              {pengurus
                ? 'Setoran ini atas nama Anda. Setoran menunggu verifikasi Pengurus atau Petugas lain; Anda tidak bisa memverifikasi setoran sendiri.'
                : `Setoran ini atas nama Anda. Setoran menunggu verifikasi ${lain}; Anda tidak bisa memverifikasi setoran sendiri.`}
            </p>
          </div>
          <Tombol1 onClick={() => lanjutkan(layar.pilihan)}>Lanjutkan</Tombol1>
          <Tombol1 varian="garis" onClick={() => setLayar({ jenis: 'utama' })}>
            Pilih anggota lain
          </Tombol1>
        </div>
      </>
    );
  }

  // ---- layar utama ----
  const memuatDaftar = membersQuery.isLoading || (!membership && !membersQuery.data);
  const gagalDaftar = membersQuery.isError && !membersQuery.data;
  // Audit L4: 403 (tidak punya akses) dibedakan dari galat jaringan; audit M4: offline bukan "tidak ditemukan".
  const galatDaftar = membersQuery.error;
  const daftarDilarang = gagalDaftar && galatDaftar instanceof ApiError && galatDaftar.status === 403;
  const tanpaKoneksi = !online || (gagalDaftar && galatDaftar instanceof ApiError && galatDaftar.status === 0);
  const tidakDitemukan = !memuatDaftar && !gagalDaftar && kata !== '' && jumlahCocok === 0 && online;
  const pesanGalatCari = `Kode ${kata.toUpperCase()} tidak ditemukan. Cek kode di kartu anggota atau cari nama.`;

  const barisAnggota = (m: MemberRow) => (
    <li key={m.id}>
      <BarisAnggota1
        nama={
          <>
            <Sorot teks={displayName(m.user.name)} kata={kata} />
            {session?.user?.id === m.user.id ? ' (Anda)' : ''}
          </>
        }
        kode={`${m.memberCode ?? '-'}${m.rtRw ? ` · ${m.rtRw}` : ''}`}
        onPilih={() => pilih(jadikanPilihan(m))}
      />
    </li>
  );

  return (
    <>
      <AppBarDetail1 judul={judulApp} onKembali={() => router.push('/app')} />
      <LangkahCatat1 no={1} nama="Pilih anggota" />

      <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
        {belumTerkirim.length > 0 ? (
          <section aria-label="Setoran belum terkirim" className="flex flex-col gap-3 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
            <h2 className="text-base font-bold text-tinta-900">Setoran belum terkirim</h2>
            {belumTerkirim.map((d) => (
              <div key={d.anggota.membershipId} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-bold text-tinta-900">{d.anggota.name}</p>
                  <p className="text-sm text-tinta-500">
                    {Object.entries(d.qtyByItem)
                      .map(([id, qty]) => `${d.itemsById?.[id]?.name ?? 'Sampah'} ${formatQty(qty, d.itemsById?.[id]?.uom ?? 'KG')} ${(d.itemsById?.[id]?.uom ?? 'KG').toLowerCase()}`)
                      .join(', ')}
                  </p>
                </div>
                <Tombol1 varian="garis" className="h-11 w-auto shrink-0 px-4" aria-label={`Lanjutkan setoran ${d.anggota.name}`} onClick={() => lanjutkanDraf(d)}>
                  Lanjutkan
                </Tombol1>
              </div>
            ))}
          </section>
        ) : null}
        {mode === 'pindai' ? (
          <>
            <JudulLangkah1 judul="Pindai QR di kartu anggota" petunjuk="Arahkan kamera ke kode QR. Hasilnya muncul sendiri." />
            <QrCameraScanner
              key={kamera ? 'ulang' : 'awal'}
              onScan={handleCameraScan}
              paused={mutation.isPending}
              mulaiAktif={kamera}
              onGalatKamera={() => setLayar({ jenis: 'izin-kamera' })}
            />
            {mutation.isPending ? <MemuatBaris1 label="Mencari anggota..." jumlah={1} tinggi={56} /> : null}
            {galatServer ? (
              <Banner1 varian="galat">
                {galatServer}
              </Banner1>
            ) : null}
            <Tombol1 varian="garis" className="border-[1.5px] border-daun-600" onClick={() => gantiMode('cari')}>
              Cari nama atau kode
            </Tombol1>
            <p className="text-sm text-tinta-500">Kartu rusak atau kamera sulit membaca? Ketik nama atau kode di kartu, misalnya kode yang tercetak di bawah QR.</p>
          </>
        ) : (
          <>
            <JudulLangkah1 judul={pengurus ? 'Pilih anggota' : 'Cari anggota'} />
            <BidangCari1
              id="cari-anggota"
              nilai={kataCari}
              onUbah={(v) => {
                setKataCari(v);
                mutation.reset();
              }}
              placeholder="Cari nama atau kode anggota"
              label="Cari nama atau kode anggota"
              galat={tidakDitemukan}
            />
            {pengurus ? (
              <Tombol1 varian="garis" className="border-[1.5px] border-daun-600" onClick={() => gantiMode('pindai')}>
                Pindai QR anggota
              </Tombol1>
            ) : null}

            {memuatDaftar ? <MemuatBaris1 label="Mencari anggota..." jumlah={4} tinggi={68} /> : null}
            {daftarDilarang ? (
              <KeadaanGagal1 judul="Anda tidak punya akses" keterangan="Akun Anda tidak boleh melihat daftar anggota komunitas ini. Hubungi Pengurus bila ini keliru." onCobaLagi={() => void membersQuery.refetch()} />
            ) : gagalDaftar ? (
              <KeadaanGagal1
                judul={tanpaKoneksi ? 'Tidak ada koneksi' : pengurus ? 'Daftar anggota gagal dimuat' : 'Pencarian anggota gagal'}
                keterangan={
                  tanpaKoneksi
                    ? 'Koneksi terputus. Periksa internet, lalu coba lagi. Data yang sudah Anda isi tidak hilang.'
                    : galatDaftar instanceof ApiError
                      ? `${galatDaftar.message} Coba lagi sebentar lagi.`
                      : 'Daftar anggota belum bisa dimuat. Coba lagi.'
                }
                onCobaLagi={() => void membersQuery.refetch()}
              />
            ) : null}
            {!online && !gagalDaftar && kata !== '' && jumlahCocok === 0 ? (
              <Banner1 varian="galat">Tidak ada koneksi. Anggota belum bisa dicari; hasil kosong ini bukan berarti anggotanya tidak ada.</Banner1>
            ) : null}

            {!memuatDaftar && !gagalDaftar && kata !== '' && jumlahCocok > 0 ? (
              <p className="text-sm font-medium text-tinta-500">
                {pengurus ? `${jumlahCocok} hasil untuk "${kata}"` : `${jumlahCocok} anggota di ${membership?.komunitasName ?? ''}`}
              </p>
            ) : null}

            {tidakDitemukan ? (
              <>
                <Banner1 varian="galat">{pesanGalatCari}</Banner1>
                {galatServer ? <Banner1 varian="galat">{galatServer}</Banner1> : null}
                <Tombol1 onClick={() => gantiMode('pindai')}>{pengurus ? 'Pindai QR anggota' : 'Pindai QR lagi'}</Tombol1>
                <Tombol1
                  varian="garis"
                  disabled={mutation.isPending}
                  onClick={() => {
                    lastScannedRef.current = null;
                    scannedViaCameraRef.current = false;
                    manualLookupRef.current = true;
                    // UP10: kode anggota selalu huruf besar tanpa spasi (generateMemberCode).
                    mutation.mutate(kata.toUpperCase());
                  }}
                >
                  {mutation.isPending ? 'Mencari...' : 'Cek kode ini'}
                </Tombol1>
              </>
            ) : null}

            {!memuatDaftar && !gagalDaftar && jumlahCocok > 0 ? (
              <div className="flex flex-col gap-3">
                {terakhir.length > 0 ? (
                  <Fragment>
                    <h2 className="text-sm font-bold text-tinta-900">Terakhir dipakai</h2>
                    <ul className="flex flex-col gap-3">{terakhir.map(barisAnggota)}</ul>
                    {lainnya.length > 0 ? <h2 className="text-sm font-bold text-tinta-900">Semua anggota aktif</h2> : null}
                  </Fragment>
                ) : null}
                <ul className="flex flex-col gap-3">{lainnya.map(barisAnggota)}</ul>
              </div>
            ) : null}

            {!memuatDaftar && !gagalDaftar && kata === '' && anggotaAktif.length === 0 ? (
              <Banner1 varian="info">Komunitas ini belum punya anggota aktif.</Banner1>
            ) : null}

            {!pengurus ? (
              <Tombol1 varian="garis" className="border-[1.5px] border-daun-600" onClick={() => gantiMode('pindai')}>
                Kembali ke pindai QR
              </Tombol1>
            ) : null}
          </>
        )}
      </div>
    </>
  );
}
