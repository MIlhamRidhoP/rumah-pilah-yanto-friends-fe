'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Check, Wallet } from 'lucide-react';
import { showsRupiah } from '@/components/payout/cash-payout-row';
import { AksiBawah1, Banner1, BarisAnggota1, BidangCari1, JudulLangkah1, KeadaanGagal1, KeadaanKosong1, Tombol1 } from '@/components/pwa-1';
import { AppBarDetail1, kelasDialog, kelasLabel1, kelasIsian1, rupiah1 } from '@/components/anggota-1/umum';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { useCatatPenarikan } from '@/hooks/use-penarikan';
import { useSavingsBalance } from '@/hooks/use-savings';
import { ApiError } from '@/lib/api-client';
import { cn, displayName, initialsOf } from '@/lib/utils';
import { formatNumber } from '@/lib/format';
import { galatBatasPencairan, PESAN_DITANGGUHKAN, petunjukBatasPencairan } from '@/lib/batas-pencairan';
import { useDaftarAnggota, useIdPenggunaSaya, type BarisAnggota } from './anggota';
import { IsiDialog } from '@/components/ui/isi-dialog';

/*
 * Catat penarikan Petugas 1.0 (halaman 32388, section 8 "Catat penarikan"): Anggota lama bebas 39737, Anggota baru belum memenuhi syarat 40301,
 * Nominal melebihi saldo 40377, Tidak bisa untuk diri sendiri 40453, Konfirmasi 47764, Berhasil 40529, Memuat 40939, Gagal 40990.
 * Ukuran dari node: konten padding 12/16/16/16 jarak 8; kartu anggota (radius 16, padding 14, jarak 12, garis pasir/200, avatar 44);
 * field nominal (tinggi 68, radius 16, garis 2, angka 30/700); ringkasan hutan/100 (radius 16, padding 16, jarak 8); dialog 318 radius 28 padding 22.
 * Frame "Lainnya / Mode Poin saja|Rupiah saja|Normal" adalah menu Lainnya, bukan layar ini: mode Poin saja memakai keadaan "tidak tersedia" buatan sendiri.
 * Payload, requestId, invalidasi, dan pesan galat BE: sama dengan dialog lama (hook bersama useCatatPenarikan).
 */

const MAKS_DIGIT = 12;

function Avatar({ nama }: { nama: string }) {
  return (
    <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[22px] bg-daun-100 text-sm font-bold text-hutan-700">
      {initialsOf(nama)}
    </span>
  );
}

/** Kartu anggota (node 39747): putih, radius 16, padding 14, jarak 12; nama 15/700, kode 12, keterangan 13/600 hutan/700; lencana daun/100. */
function KartuAnggota1({ nama, kode, keterangan, lencana }: { nama: string; kode: string; keterangan: string; lencana: string }) {
  return (
    <div className="flex items-center gap-3 rounded-r1-16 border border-pasir-200 bg-kartu p-[14px]">
      <Avatar nama={nama} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-[15px] font-bold leading-[18px] text-hutan-900">{nama}</p>
        <p className="text-xs leading-[15px] text-tinta-500">{kode}</p>
        <p className="text-[13px] font-semibold leading-4 text-hutan-700">{keterangan}</p>
      </div>
      <span className="inline-flex h-[25px] shrink-0 items-center whitespace-nowrap rounded-full bg-daun-100 px-3 text-xs font-bold text-hutan-700">{lencana}</span>
    </div>
  );
}

/** Ringkasan (node 39760): hutan/100, radius 16, padding 16, jarak 8; baris terakhir label 14/700 dan nilai 16/700. */
function Ringkasan1({ baris, akhir }: { baris: { label: string; nilai: string }[]; akhir: { label: string; nilai: string; galat?: boolean } }) {
  return (
    <dl className="flex flex-col gap-2 rounded-r1-16 bg-hutan-100 p-4">
      {baris.map((b) => (
        <div key={b.label} className="flex items-center justify-between gap-2">
          <dt className="text-sm text-tinta-900">{b.label}</dt>
          <dd className="text-sm font-semibold text-hutan-900">{b.nilai}</dd>
        </div>
      ))}
      <div className="flex items-center justify-between gap-2">
        <dt className="text-sm font-bold text-hutan-900">{akhir.label}</dt>
        <dd className={cn('text-base font-bold', akhir.galat ? 'text-bahaya-600' : 'text-hutan-700')}>{akhir.nilai}</dd>
      </div>
    </dl>
  );
}

/** Kartu syarat tarik anggota baru (node 40632): putih, radius 16, padding 16, jarak 8; jalur 10 krem/200 dengan isi limau/400. */
function KartuSyarat1({ minimal, terpenuhi }: { minimal: number; terpenuhi: number }) {
  const sisa = Math.max(0, minimal - terpenuhi);
  const persen = minimal > 0 ? Math.min(100, Math.round((terpenuhi / minimal) * 100)) : 0;
  return (
    <section aria-label="Syarat tarik anggota baru" className="flex flex-col gap-2 rounded-r1-16 border border-pasir-200 bg-kartu p-4">
      <p className="text-[13px] font-semibold leading-4 text-tinta-500">Syarat tarik anggota baru (diatur Pengurus)</p>
      <p className="text-base font-bold leading-5 text-hutan-900">
        Syarat: {formatNumber(minimal)}× setor. Progres {formatNumber(terpenuhi)}/{formatNumber(minimal)}
      </p>
      <div role="progressbar" aria-label="Kemajuan setoran terverifikasi" aria-valuemin={0} aria-valuemax={minimal} aria-valuenow={Math.min(terpenuhi, minimal)} className="h-2.5 overflow-hidden rounded-[5px] bg-krem-200">
        <div className="h-full rounded-[5px] bg-limau-400" style={{ width: `${persen}%` }} />
      </div>
      <p className="text-[13px] leading-4 text-tinta-900">Tinggal {formatNumber(sisa)}× setor lagi.</p>
    </section>
  );
}

function BannerInfo1({ children }: { children: React.ReactNode }) {
  return (
    <Banner1 varian="info" role="status">
      <p className="font-bold">{children}</p>
    </Banner1>
  );
}

function BannerGalat1({ children }: { children: React.ReactNode }) {
  return (
    <Banner1 varian="galat" role="alert">
      <p className="text-[13px] font-bold leading-4">{children}</p>
    </Banner1>
  );
}

/** Memuat (frame 40939): batang label, kartu 80, batang label, blok input 68, kartu 102, blok banner 56. */
function MemuatPenarikan1() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-2 px-4 pb-4 pt-3">
      <span className="sr-only">Memuat data penarikan</span>
      <div className="h-3.5 w-20 rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-20 rounded-r1-24 bg-kartu p-3.5">
        <div className="h-[54px] rounded-r1-14 bg-krem-200 motion-safe:animate-pulse" />
      </div>
      <div className="h-3.5 w-[120px] rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-[68px] rounded-r1-18 bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-[102px] rounded-r1-24 bg-kartu p-3.5">
        <div className="h-[76px] rounded-r1-14 bg-krem-200 motion-safe:animate-pulse" />
      </div>
      <div className="h-14 rounded-r1-18 bg-krem-200 motion-safe:animate-pulse" />
    </div>
  );
}

/** Dialog / Konfirmasi (node 47870): lebar 318, radius 28, padding 22, jarak 12; judul 18/700, isi 13 tinta/500, tombol utama 48 dan Batal outline krem/200. */
function DialogKonfirmasiPenarikan1({ buka, onTutup, isi, onYa, sibuk }: { buka: boolean; onTutup: () => void; isi: string; onYa: () => void; sibuk: boolean }) {
  return (
    <DialogPrimitive.Root open={buka} onOpenChange={(o) => (!o && !sibuk ? onTutup() : undefined)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-lapisan" />
        <IsiDialog
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => {
            if (sibuk) e.preventDefault();
          }}
          className={cn(kelasDialog, 'max-w-[318px] items-center p-[22px] text-center shadow-r1-sheet')}
        >
          <DialogPrimitive.Title className="text-lg font-bold leading-[22px]">Catat penarikan?</DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-[13px] leading-4 text-tinta-500">{isi}</DialogPrimitive.Description>
          <Tombol1 disabled={sibuk} onClick={onYa} className="mt-1 h-12">
            {sibuk ? 'Mencatat…' : 'Ya, catat'}
          </Tombol1>
          <Tombol1 varian="garis" disabled={sibuk} onClick={onTutup} className="h-12 border-[1.5px] border-krem-200 text-tinta-900">
            Batal
          </Tombol1>
        </IsiDialog>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

const kelasTombolBawah = 'h-12 aria-disabled:text-tinta-500';

interface GalatKirim {
  /** true = jaringan putus atau server bermasalah (frame Gagal 40990); false = BE menolak dengan pesan (ditampilkan di formulir). */
  jaringan: boolean;
  pesan: string;
}

interface HasilTercatat {
  nama: string;
  kode: string;
  jumlah: number;
  sebelum: number;
  sesudah: number;
  lama: boolean;
}

/**
 * Catat penarikan (rute /app/pendataan/penarikan, opsional ?anggota=<membershipId>). Pilih anggota, saldo dan status Anggota lama/baru dari
 * GET savings/:id/balance (withdrawRule), nominal dan catatan, konfirmasi, hasil. Mode imbalan Poin saja: tidak tersedia (tanpa formulir).
 */
export function CatatPenarikan1({ anggotaAwal }: { anggotaAwal?: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const { data: komunitas, isLoading: memuatKomunitas } = useKomunitasDetail(membership?.komunitasId);
  const mode = komunitas?.rewardDisplay;
  const adaRupiah = mode ? showsRupiah(mode) : true;
  const idSaya = useIdPenggunaSaya();
  const daftar = useDaftarAnggota();

  const [terpilih, setTerpilih] = useState<string | null>(anggotaAwal ?? null);
  const [dariDaftar, setDariDaftar] = useState(false);
  const [kataCari, setKataCari] = useState('');
  const [teksNominal, setTeksNominal] = useState('');
  const [catatan, setCatatan] = useState('');
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [galat, setGalat] = useState<GalatKirim | null>(null);
  const [hasil, setHasil] = useState<HasilTercatat | null>(null);

  const anggotaAktif = useMemo(() => (daftar.data?.items ?? []).filter((m) => m.role === 'ANGGOTA' && m.status === 'ACTIVE'), [daftar.data]);
  const baris: BarisAnggota | undefined = terpilih ? anggotaAktif.find((m) => m.id === terpilih) : undefined;
  const sendiri = !!baris && !!idSaya && baris.user.id === idSaya;

  const saldo = useSavingsBalance(adaRupiah && baris && !sendiri ? baris.id : undefined);
  const { mutation, draftBaru } = useCatatPenarikan(baris?.id);

  // Draf baru setiap anggota dipilih: requestId baru dan isian kosong; requestId tetap sama untuk percobaan ulang pada draf yang sama.
  useEffect(() => {
    draftBaru();
    setTeksNominal('');
    setCatatan('');
    setKonfirmasi(false);
    setGalat(null);
    setHasil(null);
    mutation.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terpilih, draftBaru]);

  const nama = baris ? displayName(baris.user.name) : '';
  const kode = baris ? `${baris.memberCode ?? '-'}${baris.rtRw ? ` · ${baris.rtRw}` : ''}` : '';
  const data = saldo.data;
  const saldoNilai = data?.balance;
  const aturan = data?.withdrawRule;
  const jumlah = teksNominal === '' ? 0 : Number(teksNominal);
  const nominalAda = jumlah > 0;
  const melebihi = nominalAda && saldoNilai !== undefined && saldoNilai >= 0 && jumlah > saldoNilai;
  const syaratBelum = !!aturan && !aturan.eligible;
  const minus = data?.negative ?? (saldoNilai !== undefined && saldoNilai < 0);
  const sakelarMati = data?.ledgerWriteEnabled === false;
  const kosong = saldoNilai !== undefined && !minus && saldoNilai <= 0;
  const alasanBlokir = sakelarMati
    ? 'Pencatatan penarikan belum aktif di server, jadi belum bisa dicatat di sini.'
    : minus
      ? 'Saldo minus karena ada koreksi setoran. Penarikan belum bisa dicatat sampai saldo kembali positif.'
      : syaratBelum && aturan
        ? `Penarikan ditolak: anggota baru belum memenuhi syarat ${formatNumber(aturan.minDeposits)}× setor.`
        : kosong
          ? 'Saldo kosong, belum ada yang bisa ditarik.'
          : null;
  // Batas pencairan komunitas dan penangguhan (BE tahap 2): FE hanya pengantar, BE tetap menolak (400/423).
  const petunjukBatas = petunjukBatasPencairan(komunitas?.withdrawMinAmount, komunitas?.withdrawMaxAmount);
  const galatBatas = galatBatasPencairan(jumlah, komunitas?.withdrawMinAmount, komunitas?.withdrawMaxAmount);
  const ditangguhkan = !!komunitas?.suspendedAt;
  const bisaKirim = !!data && !!baris && nominalAda && !alasanBlokir && !melebihi && !galatBatas && !ditangguhkan;

  function kirim() {
    if (!baris || saldoNilai === undefined || !bisaKirim) return;
    const idBaris = baris.id;
    const sebelum = saldoNilai;
    const lama = !aturan?.isNewMember;
    setGalat(null);
    mutation.mutate(
      { amount: jumlah, note: catatan },
      {
        onSuccess: (r) => {
          setKonfirmasi(false);
          void queryClient.invalidateQueries({ queryKey: ['staff-member-savings-balance', idBaris] });
          setHasil({ nama, kode, jumlah, sebelum, sesudah: r.balance, lama });
        },
        onError: (err) => {
          setKonfirmasi(false);
          const status = err instanceof ApiError ? err.status : 0;
          const jaringan = status === 0 || status >= 500;
          setGalat({ jaringan, pesan: err instanceof ApiError ? err.message : 'Penarikan gagal dicatat. Periksa koneksi lalu coba lagi.' });
          // BE menolak karena aturan: saldo dan syarat bisa sudah berubah, muat ulang agar layar sama dengan server.
          if (!jaringan) void saldo.refetch();
        }
      }
    );
  }

  function kembali() {
    if (dariDaftar && terpilih) {
      setTerpilih(null);
      return;
    }
    router.back();
  }

  const judul = 'Catat penarikan';

  // ---- Memuat awal ----
  if (!membership || memuatKomunitas || daftar.isLoading) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={kembali} />
        <MemuatPenarikan1 />
      </>
    );
  }

  // ---- Mode Poin saja: tanpa penarikan rupiah ----
  if (!adaRupiah) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={() => router.push('/app')} />
        <div className="px-4 pt-3">
          <KeadaanKosong1
            judul="Penarikan tidak tersedia"
            keterangan="Komunitas ini memakai mode imbalan Poin saja, jadi tidak ada tabungan rupiah untuk ditarik. Mode diatur Pengurus."
            ikon={<Wallet className="h-6 w-6 text-daun-600" />}
            aksi={<Tombol1 onClick={() => router.push('/app')}>Kembali ke Beranda</Tombol1>}
          />
        </div>
      </>
    );
  }

  if (daftar.isError && !daftar.data) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={kembali} />
        <div className="px-4 pt-3">
          <KeadaanGagal1 judul="Daftar anggota belum bisa dimuat" keterangan={daftar.error instanceof ApiError && daftar.error.status === 403 ? 'Anda tidak punya akses ke daftar anggota komunitas ini.' : 'Koneksi terputus. Periksa internet, lalu coba lagi.'} onCobaLagi={() => void daftar.refetch()} />
        </div>
      </>
    );
  }

  // ---- Berhasil (frame 40529) ----
  if (hasil) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={() => router.push('/app')} />
        <div className="flex flex-col gap-2 px-4 pb-4 pt-3">
          <div role="status" className="flex items-center gap-3 pb-2">
            <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-daun-100 text-hutan-700">
              <Check className="h-6 w-6" />
            </span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <h2 className="text-lg font-bold leading-[22px] text-hutan-900">Penarikan sudah dicatat</h2>
              <p className="text-sm text-tinta-900">
                {rupiah1(hasil.jumlah)} untuk {hasil.nama}
              </p>
            </div>
          </div>
          <KartuAnggota1 nama={hasil.nama} kode={hasil.kode} keterangan={`Saldo ${rupiah1(hasil.sesudah)}`} lencana={hasil.lama ? 'Anggota lama' : 'Anggota baru'} />
          <Ringkasan1
            baris={[
              { label: 'Saldo sebelumnya', nilai: rupiah1(hasil.sesudah + hasil.jumlah) },
              { label: 'Ditarik', nilai: `− ${rupiah1(hasil.jumlah)}` }
            ]}
            akhir={{ label: 'Saldo sekarang', nilai: rupiah1(hasil.sesudah) }}
          />
        </div>
        <AksiBawah1>
          <Tombol1 className="h-12" onClick={() => router.push('/app')}>
            Selesai
          </Tombol1>
        </AksiBawah1>
      </>
    );
  }

  // ---- Pilih anggota ----
  if (!baris) {
    const kata = kataCari.trim().toLowerCase();
    // L17/T11: diri sendiri tidak ditawarkan di daftar pilihan (penarikan atas nama sendiri ditolak).
    const cocok = anggotaAktif.filter((m) => m.user.id !== idSaya && (!kata || m.user.name.toLowerCase().includes(kata) || (m.memberCode ?? '').toLowerCase().includes(kata)));
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={() => router.back()} />
        <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
          <JudulLangkah1 judul="Pilih anggota" petunjuk="Pilih anggota yang akan menarik tabungan rupiah." />
          {terpilih ? <BannerGalat1>Anggota tidak ditemukan di komunitas ini, atau sudah tidak aktif. Pilih anggota lain.</BannerGalat1> : null}
          <BidangCari1 id="cari-anggota-penarikan" nilai={kataCari} onUbah={setKataCari} placeholder="Cari nama atau kode anggota" label="Cari nama atau kode anggota" galat={kata !== '' && cocok.length === 0} />
          {kata !== '' && cocok.length === 0 ? <Banner1 varian="galat">Anggota tidak ditemukan. Cek nama atau kode di kartu anggota.</Banner1> : null}
          {cocok.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {cocok.map((m) => (
                <li key={m.id}>
                  <BarisAnggota1
                    nama={`${displayName(m.user.name)}${m.user.id === idSaya ? ' (Anda)' : ''}`}
                    kode={`${m.memberCode ?? '-'}${m.rtRw ? ` · ${m.rtRw}` : ''}`}
                    onPilih={() => {
                      setDariDaftar(true);
                      setTerpilih(m.id);
                    }}
                  />
                </li>
              ))}
            </ul>
          ) : null}
          {kata === '' && anggotaAktif.length === 0 ? <Banner1 varian="info">Komunitas ini belum punya anggota aktif.</Banner1> : null}
        </div>
      </>
    );
  }

  // ---- Tidak bisa untuk diri sendiri (frame 40453) ----
  if (sendiri) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={kembali} />
        <div className="flex flex-col gap-2 px-4 pb-4 pt-3">
          <p className="text-sm font-semibold text-hutan-900">Anggota</p>
          <KartuAnggota1 nama={nama} kode={kode} keterangan="Akun Anda sendiri" lencana="Anda" />
          <BannerGalat1>Anda tidak bisa mencatat penarikan untuk diri sendiri</BannerGalat1>
          <p className="text-sm text-tinta-900">Pilih anggota lain, atau minta Pengurus mencatat penarikan Anda.</p>
        </div>
        <AksiBawah1>
          <Tombol1
            className={kelasTombolBawah}
            onClick={() => {
              setDariDaftar(false);
              setTerpilih(null);
            }}
          >
            Pilih anggota lain
          </Tombol1>
        </AksiBawah1>
      </>
    );
  }

  // ---- Memuat saldo / Gagal muat saldo ----
  if (saldo.isLoading || (!data && !saldo.isError)) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={kembali} />
        <MemuatPenarikan1 />
      </>
    );
  }
  if (!data) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={kembali} />
        <div className="px-4 pt-3">
          <KeadaanGagal1 judul="Saldo belum bisa dimuat" keterangan="Periksa sambungan internet, lalu coba lagi. Belum ada penarikan yang dicatat." onCobaLagi={() => void saldo.refetch()} />
        </div>
      </>
    );
  }

  // ---- Gagal kirim: jaringan putus atau server bermasalah (frame 40990) ----
  if (galat?.jaringan) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={() => setGalat(null)} />
        <div className="px-4 pt-3">
          <KeadaanGagal1
            judul="Penarikan belum tercatat"
            keterangan={`${galat.pesan} Coba lagi; penarikan yang sama tidak akan tercatat dua kali.`}
            onCobaLagi={() => {
              setGalat(null);
              setKonfirmasi(true);
            }}
          />
        </div>
      </>
    );
  }

  // ---- Formulir (frame 39737, 40301, 40377) ----
  const adaGalatNominal = melebihi || !!galatBatas;
  const labelUtama = syaratBelum ? 'Belum bisa mencatat penarikan' : 'Catat penarikan';
  const tampilNominal = teksNominal === '' ? '' : `Rp ${formatNumber(jumlah)}`;
  const sisaSetelah = (saldoNilai ?? 0) - jumlah;

  return (
    <>
      <AppBarDetail1 judul={judul} onKembali={kembali} />
      <div className="flex flex-col gap-2 px-4 pb-4 pt-3">
        {galat && !galat.jaringan ? <BannerGalat1>{galat.pesan}</BannerGalat1> : null}
        {ditangguhkan ? <BannerGalat1>{PESAN_DITANGGUHKAN}</BannerGalat1> : null}

        <p className="text-sm font-semibold text-hutan-900">Anggota</p>
        <KartuAnggota1 nama={nama} kode={kode} keterangan={`Saldo ${rupiah1(saldoNilai ?? 0)}`} lencana={aturan?.isNewMember ? 'Anggota baru' : 'Anggota lama'} />

        <label htmlFor="nominal-penarikan" className="mt-2 text-sm font-semibold text-hutan-900">
          Nominal penarikan
        </label>
        <div
          className={cn(
            'flex h-[68px] items-center rounded-r1-16 border-2 px-4 focus-within:ring-2 focus-within:ring-hutan-700 focus-within:ring-offset-2',
            adaGalatNominal ? 'border-bahaya-600 bg-bahaya-50' : 'border-hutan-700 bg-kartu'
          )}
        >
          <input
            id="nominal-penarikan"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Rp 0"
            value={tampilNominal}
            disabled={!!alasanBlokir}
            onChange={(e) => {
              setTeksNominal(e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAKS_DIGIT));
              setGalat(null);
            }}
            aria-invalid={adaGalatNominal}
            aria-describedby={adaGalatNominal ? 'nominal-galat' : 'nominal-petunjuk'}
            className={cn('min-w-0 flex-1 bg-transparent text-[30px] font-bold leading-9 placeholder:text-tinta-500 focus:outline-none disabled:text-tinta-500', adaGalatNominal ? 'text-bahaya-600' : 'text-hutan-900')}
          />
        </div>
        {adaGalatNominal ? (
          <p id="nominal-galat" role="alert" className="text-[13px] font-semibold leading-4 text-bahaya-600">
            {melebihi ? `Nominal melebihi saldo ${rupiah1(saldoNilai ?? 0)}` : galatBatas}
          </p>
        ) : (
          <p id="nominal-petunjuk" className="text-xs leading-[15px] text-tinta-500">
            {petunjukBatas ?? 'Isi nominal dalam rupiah, tanpa titik atau koma.'}
          </p>
        )}

        {syaratBelum && aturan ? <KartuSyarat1 minimal={aturan.minDeposits} terpenuhi={aturan.verifiedDeposits} /> : null}

        {!syaratBelum && nominalAda && !alasanBlokir ? (
          <Ringkasan1
            baris={[
              { label: 'Saldo sekarang', nilai: rupiah1(saldoNilai ?? 0) },
              { label: 'Ditarik', nilai: `− ${rupiah1(jumlah)}` }
            ]}
            akhir={{ label: 'Saldo setelah penarikan', nilai: sisaSetelah < 0 ? `minus ${rupiah1(-sisaSetelah)}` : rupiah1(sisaSetelah), galat: sisaSetelah < 0 }}
          />
        ) : null}

        <div className="mt-1 flex flex-col gap-1.5">
          <label htmlFor="catatan-penarikan" className={kelasLabel1}>
            Catatan (opsional)
          </label>
          <input id="catatan-penarikan" maxLength={300} value={catatan} onChange={(e) => setCatatan(e.target.value)} aria-describedby="catatan-petunjuk" disabled={!!alasanBlokir} className={kelasIsian1} />
          <p id="catatan-petunjuk" className="text-xs leading-[15px] text-tinta-500">
            Terlihat oleh anggota di Buku Tabungannya. Jangan tulis data pribadi orang lain.
          </p>
        </div>

        {alasanBlokir ? (
          <BannerGalat1>{alasanBlokir}</BannerGalat1>
        ) : melebihi ? (
          <BannerInfo1>Kurangi nominal, paling besar {rupiah1(saldoNilai ?? 0)}.</BannerInfo1>
        ) : (
          <BannerInfo1>Anggota lama bebas menarik. Syarat tarik diatur Pengurus.</BannerInfo1>
        )}
      </div>

      <AksiBawah1>
        <Tombol1 className={kelasTombolBawah} disabled={!bisaKirim} onClick={() => setKonfirmasi(true)}>
          {labelUtama}
        </Tombol1>
      </AksiBawah1>

      <DialogKonfirmasiPenarikan1
        buka={konfirmasi}
        onTutup={() => setKonfirmasi(false)}
        sibuk={mutation.isPending}
        onYa={kirim}
        isi={`Catat penarikan ${rupiah1(jumlah)} untuk ${nama}? Saldo jadi ${rupiah1(sisaSetelah)}.`}
      />
    </>
  );
}
