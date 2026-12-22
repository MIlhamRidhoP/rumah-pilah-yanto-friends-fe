'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ChevronRight, Info, Inbox, Wallet } from 'lucide-react';
import { showsRupiah } from '@/components/payout/cash-payout-row';
import { AksiBawah1, Banner1, BarisRincian1, BidangCari1, KartuHasil1, KeadaanGagal1, KeadaanKosong1, Tombol1 } from '@/components/pwa-1';
import { AppBarDetail1, kelasDialog, kelasIsian1, kelasLabel1, rupiah1 } from '@/components/anggota-1/umum';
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
 * Catat penarikan versi PENGURUS (Pengurus 1.0 section 7, id 82583): Pilih anggota 90346, Poin saja tidak tersedia 91237, Belum ada anggota 92534,
 * Gagal memuat anggota 92515, Memuat 92496, Tidak bisa untuk diri sendiri 91136, Isi nominal 90489, Syarat belum terpenuhi 91053,
 * Saldo tidak cukup 90970, Berhasil 90887, Konfirmasi 90804. Dua langkah ("Langkah 1 dari 2 · Pilih anggota", "Langkah 2 dari 2 · Isi nominal").
 * Layar Petugas tetap staf-1/penarikan.tsx (frame Petugas berbeda). UANG: endpoint, payload, requestId, dan pesan galat BE sama (hook useCatatPenarikan).
 */

/** Bidang opsional yang BE bisa tambahkan pada baris anggota (saldo tabungan); dibaca hanya bila ada. Tanpa itu, saldo baru tampil di langkah 2. */
type BarisDenganSaldo = BarisAnggota & { balance?: number | null };

const MAKS_DIGIT = 12;

function Langkah1({ children }: { children: React.ReactNode }) {
  return <p className="text-sm font-semibold leading-[17px] text-tinta-500">{children}</p>;
}

/** Baris / Antrean (frame 90346): radius 16, padding 12, jarak 12; biasa putih + bayangan kartu tanpa garis, terkunci krem/50 + garis pasir/200; lingkaran ikon 40, teks 16/700 + sub 14. */
function BarisPilih1({ nama, sub, terkunci, onPilih }: { nama: string; sub: string; terkunci?: boolean; onPilih?: () => void }) {
  const isi = (
    <>
      <span
        aria-hidden="true"
        className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', terkunci ? 'bg-langit-100 text-langit-700' : 'bg-daun-100 text-hutan-700')}
      >
        {terkunci ? <Info className="h-6 w-6" /> : <Wallet className="h-6 w-6" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-base font-bold leading-5 text-tinta-900">{nama}</span>
        <span className="whitespace-pre-line text-sm leading-[17px] text-tinta-500">{sub}</span>
      </span>
      {terkunci ? null : <ChevronRight className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />}
    </>
  );
  const kelas = cn('flex min-h-[94px] w-full items-center gap-3 rounded-r1-16 p-3 text-left', terkunci ? 'border border-pasir-200 bg-krem-50' : 'bg-kartu shadow-r1-kartu');
  return terkunci ? (
    <div className={kelas}>{isi}</div>
  ) : (
    <button type="button" onClick={onPilih} className={cn(kelas, 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700')}>
      {isi}
    </button>
  );
}

/** Kartu anggota langkah 2 (node 90499): putih, radius 20, garis pasir/200, padding 14, jarak 12; avatar 44 daun/100; saldo 14/700 hutan/700. */
function KartuAnggotaNominal1({ nama, kode, saldo }: { nama: string; kode: string; saldo?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-r1-20 border border-pasir-200 bg-kartu p-[14px]">
      <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-daun-100 text-sm font-bold text-hutan-700">
        {initialsOf(nama)}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-base font-bold leading-5 text-tinta-900">{nama}</p>
        <p className="text-sm leading-[17px] text-tinta-500">{kode}</p>
        {saldo ? <p className="text-sm font-bold leading-[17px] text-hutan-700">{saldo}</p> : null}
      </div>
    </div>
  );
}

/** Ringkasan (node 90511): daun/100, radius 16, padding 14, jarak 8; baris 14, baris akhir label 14/700 dan nilai 16/700 hutan/700. */
function RingkasanNominal1({ saldo, ditarik, setelah }: { saldo: string; ditarik: string; setelah?: string }) {
  return (
    <dl className="flex flex-col gap-2 rounded-r1-16 bg-daun-100 p-[14px]">
      <div className="flex justify-between text-sm text-tinta-900">
        <dt>Saldo sekarang</dt>
        <dd className="font-semibold">{saldo}</dd>
      </div>
      <div className="flex justify-between text-sm text-tinta-900">
        <dt>Ditarik</dt>
        <dd className="font-semibold">{ditarik}</dd>
      </div>
      {setelah ? (
        <div className="flex items-center justify-between">
          <dt className="text-sm font-bold text-tinta-900">Saldo setelah penarikan</dt>
          <dd className="text-base font-bold text-hutan-700">{setelah}</dd>
        </div>
      ) : null}
    </dl>
  );
}

function MemuatPengurus1() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3 px-4 pb-4 pt-3">
      <span className="sr-only">Memuat daftar anggota</span>
      <div className="h-[17px] w-52 rounded-full bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-[52px] rounded-r1-18 bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-[94px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-[94px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-[94px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />
    </div>
  );
}

/** Dialog / Konfirmasi Sejajar (node 95610): judul "Catat penarikan?", isi, tombol Batal (garis) dan "Ya, catat" sejajar. */
function DialogCatat1({ buka, onTutup, isi, onYa, sibuk }: { buka: boolean; onTutup: () => void; isi: string; onYa: () => void; sibuk: boolean }) {
  return (
    <DialogPrimitive.Root open={buka} onOpenChange={(o) => (!o && !sibuk ? onTutup() : undefined)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-lapisan" />
        <IsiDialog onInteractOutside={(e) => e.preventDefault()} className={cn(kelasDialog, 'z-[60] items-center text-center')}>
          <DialogPrimitive.Title className="text-xl font-bold leading-6">Catat penarikan?</DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-sm text-tinta-500">{isi}</DialogPrimitive.Description>
          <div className="flex w-full gap-3 pt-1">
            <Tombol1 varian="garis" disabled={sibuk} onClick={onTutup} className="h-12 flex-1">
              Batal
            </Tombol1>
            <Tombol1 disabled={sibuk} onClick={onYa} className="h-12 flex-1">
              {sibuk ? 'Mencatat…' : 'Ya, catat'}
            </Tombol1>
          </div>
        </IsiDialog>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

interface HasilTercatat {
  nama: string;
  jumlah: number;
  sebelum: number;
  sesudah: number;
}

/** Catat penarikan Pengurus (rute /app/pendataan/penarikan, opsional ?anggota=<membershipId>). */
export function CatatPenarikanPengurus1({ anggotaAwal }: { anggotaAwal?: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const { data: komunitas, isLoading: memuatKomunitas } = useKomunitasDetail(membership?.komunitasId);
  const adaRupiah = komunitas?.rewardDisplay ? showsRupiah(komunitas.rewardDisplay) : true;
  const idSaya = useIdPenggunaSaya();
  const daftar = useDaftarAnggota();

  const [terpilih, setTerpilih] = useState<string | null>(anggotaAwal ?? null);
  const [kataCari, setKataCari] = useState('');
  const [teksNominal, setTeksNominal] = useState('');
  const [catatan, setCatatan] = useState('');
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [galat, setGalat] = useState<{ jaringan: boolean; pesan: string } | null>(null);
  const [hasil, setHasil] = useState<HasilTercatat | null>(null);

  const anggotaAktif = useMemo(() => (daftar.data?.items ?? []).filter((m) => m.role === 'ANGGOTA' && m.status === 'ACTIVE') as BarisDenganSaldo[], [daftar.data]);
  const baris = terpilih ? anggotaAktif.find((m) => m.id === terpilih) : undefined;
  const sendiri = !!baris && !!idSaya && baris.user.id === idSaya;

  const saldo = useSavingsBalance(adaRupiah && baris && !sendiri ? baris.id : undefined);
  const { mutation, draftBaru } = useCatatPenarikan(baris?.id);

  // Draf baru setiap anggota dipilih: requestId baru dan isian kosong (sama dengan layar Petugas).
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
  const kode = baris?.memberCode ?? '-';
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
        ? `Penarikan butuh minimal ${formatNumber(aturan.minDeposits)} setoran terverifikasi (baru ${formatNumber(aturan.verifiedDeposits)})`
        : kosong
          ? 'Saldo kosong, belum ada yang bisa ditarik.'
          : null;
  // Batas pencairan komunitas dan penangguhan (BE tahap 2): FE hanya pengantar, BE tetap menolak (400/423).
  const petunjukBatas = petunjukBatasPencairan(komunitas?.withdrawMinAmount, komunitas?.withdrawMaxAmount);
  const galatBatas = galatBatasPencairan(jumlah, komunitas?.withdrawMinAmount, komunitas?.withdrawMaxAmount);
  const ditangguhkan = !!komunitas?.suspendedAt;
  const bisaKirim = !!data && !!baris && nominalAda && !alasanBlokir && !melebihi && !galatBatas && !ditangguhkan;
  const sisaSetelah = (saldoNilai ?? 0) - jumlah;

  function kirim() {
    if (!baris || saldoNilai === undefined || !bisaKirim) return;
    const idBaris = baris.id;
    const sebelum = saldoNilai;
    setGalat(null);
    mutation.mutate(
      { amount: jumlah, note: catatan },
      {
        onSuccess: (r) => {
          setKonfirmasi(false);
          void queryClient.invalidateQueries({ queryKey: ['staff-member-savings-balance', idBaris] });
          setHasil({ nama, jumlah, sebelum, sesudah: r.balance });
        },
        onError: (err) => {
          setKonfirmasi(false);
          const status = err instanceof ApiError ? err.status : 0;
          const jaringan = status === 0 || status >= 500;
          setGalat({ jaringan, pesan: err instanceof ApiError ? err.message : 'Penarikan gagal dicatat. Periksa koneksi lalu coba lagi.' });
          if (!jaringan) void saldo.refetch();
        }
      }
    );
  }

  const judul = 'Catat penarikan';
  const keHome = () => router.push('/app');
  const pilihLain = () => setTerpilih(null);

  if (!membership || memuatKomunitas || daftar.isLoading) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={() => router.back()} />
        <MemuatPengurus1 />
      </>
    );
  }

  // Poin saja tidak tersedia (91237).
  if (!adaRupiah) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={() => router.back()} />
        <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
          <Langkah1>Langkah 1 dari 2 · Pilih anggota</Langkah1>
          <KeadaanKosong1 judul="Penarikan rupiah tidak tersedia" keterangan="Komunitas Anda memakai poin saja, jadi pencairan rupiah tidak ditampilkan." ikon={<Inbox className="h-6 w-6 text-daun-600" />} />
        </div>
        <AksiBawah1>
          <Tombol1 className="h-12" onClick={keHome}>
            Kembali ke Home
          </Tombol1>
        </AksiBawah1>
      </>
    );
  }

  // Gagal memuat anggota (92515).
  if (daftar.isError && !daftar.data) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={() => router.back()} />
        <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
          <Langkah1>Langkah 1 dari 2 · Pilih anggota</Langkah1>
          <KeadaanGagal1 judul="Daftar anggota belum bisa dimuat." keterangan="Periksa koneksi Anda lalu coba lagi." onCobaLagi={() => void daftar.refetch()} />
        </div>
      </>
    );
  }

  // Berhasil (90887): Kartu / Hasil Sukses tanpa tombol kembali.
  if (hasil) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={keHome} />
        <div className="px-4 pt-3">
          <KartuHasil1
            varian="sukses"
            judul="Penarikan sudah dicatat"
            keterangan={`Penarikan ${rupiah1(hasil.jumlah)} untuk ${hasil.nama} sudah dicatat di Buku Tabungan.`}
            aksi={
              <Tombol1 className="h-12 w-full" onClick={keHome}>
                Selesai
              </Tombol1>
            }
          >
            <div className="flex flex-col gap-2">
              <BarisRincian1 label="Anggota">{hasil.nama}</BarisRincian1>
              <BarisRincian1 label="Saldo sebelumnya">{rupiah1(hasil.sebelum)}</BarisRincian1>
              <BarisRincian1 label="Ditarik">{`− ${rupiah1(hasil.jumlah)}`}</BarisRincian1>
              <BarisRincian1 label="Saldo sekarang">{rupiah1(hasil.sesudah)}</BarisRincian1>
            </div>
          </KartuHasil1>
        </div>
      </>
    );
  }

  // Langkah 1: pilih anggota (90346, 92534).
  if (!baris) {
    const kata = kataCari.trim().toLowerCase();
    // Bila BE menyertakan saldo per baris, anggota bersaldo nol disembunyikan ("Belum ada anggota dengan saldo"); tanpa itu semua anggota aktif tampil.
    const adaSaldoDiBaris = anggotaAktif.some((m) => typeof m.balance === 'number');
    // L17/T11: pencatat tidak ditawarkan menarik atas namanya sendiri (BE menolak), jadi diri sendiri tidak masuk daftar pilihan.
    const tanpaSaya = anggotaAktif.filter((m) => m.user.id !== idSaya);
    const kandidat = adaSaldoDiBaris ? tanpaSaya.filter((m) => (m.balance ?? 0) > 0) : tanpaSaya;
    const cocok = kandidat.filter((m) => !kata || m.user.name.toLowerCase().includes(kata) || (m.memberCode ?? '').toLowerCase().includes(kata) || (m.rtRw ?? '').toLowerCase().includes(kata));
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={() => router.back()} />
        <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
          <Langkah1>Langkah 1 dari 2 · Pilih anggota</Langkah1>
          {terpilih ? <Banner1 varian="galat">Anggota tidak ditemukan di komunitas ini, atau sudah tidak aktif. Pilih anggota lain.</Banner1> : null}
          {kandidat.length === 0 ? (
            <>
              <KeadaanKosong1 judul="Belum ada anggota dengan saldo" keterangan="Anggota yang punya saldo tabungan akan muncul di sini." ikon={<Inbox className="h-6 w-6 text-daun-600" />} />
            </>
          ) : (
            <>
              <BidangCari1 id="cari-anggota-penarikan" nilai={kataCari} onUbah={setKataCari} placeholder="Cari nama, RT/RW, atau kode anggota" label="Cari nama, RT/RW, atau kode anggota" galat={kata !== '' && cocok.length === 0} />
              {kata !== '' && cocok.length === 0 ? <Banner1 varian="galat">Anggota tidak ditemukan. Cek nama atau kode di kartu anggota.</Banner1> : null}
              <ul className="flex flex-col gap-3">
                {cocok.map((m) => {
                  const kodeBaris = m.memberCode ?? '-';
                  const saldoBaris = typeof m.balance === 'number' ? ` · Saldo ${rupiah1(m.balance)}` : '';
                  const aturanBaris = m.withdrawRule;
                  const terkunci = aturanBaris?.isNewMember === true;
                  return (
                    <li key={m.id}>
                      <BarisPilih1
                        nama={`${displayName(m.user.name)}${m.user.id === idSaya ? ' (Anda)' : ''}`}
                        sub={
                          terkunci && aturanBaris
                            ? `${kodeBaris}${saldoBaris}\nBelum memenuhi syarat: baru ${formatNumber(aturanBaris.verifiedDeposits)} dari ${formatNumber(aturanBaris.minDeposits)} setoran`
                            : `${kodeBaris}${saldoBaris}`
                        }
                        terkunci={terkunci}
                        onPilih={() => setTerpilih(m.id)}
                      />
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
        {kandidat.length === 0 ? (
          <AksiBawah1>
            <Tombol1 className="h-12" onClick={keHome}>
              Kembali ke Home
            </Tombol1>
          </AksiBawah1>
        ) : null}
      </>
    );
  }

  // Tidak bisa untuk diri sendiri (91136).
  if (sendiri) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={pilihLain} />
        <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
          <Langkah1>Langkah 1 dari 2 · Pilih anggota</Langkah1>
          <BarisPilih1 nama={`${nama} (Anda)`} sub={`${kode} · Akun Anda sendiri`} onPilih={pilihLain} />
          <Banner1 varian="galat" role="alert">
            Anda tidak bisa mencatat penarikan untuk diri sendiri.
          </Banner1>
          <p className="text-sm text-tinta-500">Pilih anggota lain, atau minta Petugas atau Pengurus lain mencatat penarikan Anda.</p>
        </div>
        <AksiBawah1>
          <Tombol1 className="h-12" onClick={pilihLain}>
            Pilih anggota lain
          </Tombol1>
        </AksiBawah1>
      </>
    );
  }

  if (saldo.isLoading || (!data && !saldo.isError)) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={pilihLain} />
        <MemuatPengurus1 />
      </>
    );
  }
  if (!data) {
    return (
      <>
        <AppBarDetail1 judul={judul} onKembali={pilihLain} />
        <div className="px-4 pt-3">
          <KeadaanGagal1 judul="Saldo belum bisa dimuat" keterangan="Periksa sambungan internet, lalu coba lagi. Belum ada penarikan yang dicatat." onCobaLagi={() => void saldo.refetch()} />
        </div>
      </>
    );
  }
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

  // Langkah 2: isi nominal (90489, 91053, 90970, 90804).
  const tampilNominal = teksNominal === '' ? '' : `Rp ${formatNumber(jumlah)}`;
  const sisaSyarat = aturan ? Math.max(0, aturan.minDeposits - aturan.verifiedDeposits) : 0;
  return (
    <>
      <AppBarDetail1 judul={judul} onKembali={pilihLain} />
      <div className="flex flex-col gap-3 px-4 pb-28 pt-3">
        <Langkah1>Langkah 2 dari 2 · Isi nominal</Langkah1>
        {galat && !galat.jaringan ? (
          <Banner1 varian="galat" role="alert">
            {galat.pesan}
          </Banner1>
        ) : null}
        {ditangguhkan ? (
          <Banner1 varian="galat" role="alert">
            {PESAN_DITANGGUHKAN}
          </Banner1>
        ) : null}
        <KartuAnggotaNominal1 nama={nama} kode={kode} saldo={`Saldo ${rupiah1(saldoNilai ?? 0)}`} />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="nominal-penarikan" className={kelasLabel1}>
            Nominal penarikan (Rp)
          </label>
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
            aria-invalid={melebihi || !!galatBatas}
            aria-describedby="nominal-bantuan"
            className={cn(kelasIsian1, (melebihi || !!galatBatas) && 'border-bahaya-600')}
          />
          <p id="nominal-bantuan" className={cn('text-sm leading-[17px]', melebihi || galatBatas ? 'font-semibold text-bahaya-600' : 'text-tinta-500')}>
            {melebihi ? `Nominal melebihi saldo. Maksimal ${rupiah1(saldoNilai ?? 0)}.` : (galatBatas ?? petunjukBatas ?? 'Isi nominal dalam rupiah, tanpa titik atau koma.')}
          </p>
        </div>

        {!syaratBelum && nominalAda && !alasanBlokir ? (
          <RingkasanNominal1 saldo={rupiah1(saldoNilai ?? 0)} ditarik={`− ${rupiah1(jumlah)}`} setelah={melebihi ? undefined : sisaSetelah < 0 ? `minus ${rupiah1(-sisaSetelah)}` : rupiah1(sisaSetelah)} />
        ) : null}
        {melebihi ? (
          <Banner1 varian="galat" role="alert">
            Saldo tidak cukup. Saldo {nama} {rupiah1(saldoNilai ?? 0)}, kurang dari nominal {rupiah1(jumlah)}.
          </Banner1>
        ) : null}

        {alasanBlokir ? (
          <>
            <Banner1 varian="galat" role="alert">
              {alasanBlokir}
            </Banner1>
            {syaratBelum && aturan ? (
              <p className="text-sm text-tinta-500">
                Baru {formatNumber(aturan.verifiedDeposits)} dari {formatNumber(aturan.minDeposits)} setoran terverifikasi. Tinggal {formatNumber(sisaSyarat)} setoran lagi.
              </p>
            ) : null}
          </>
        ) : !melebihi ? (
          <>
            <Banner1 varian="info">Syarat jumlah setor tidak berlaku: anggota lama.</Banner1>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="catatan-penarikan" className={kelasLabel1}>
                Catatan (opsional)
              </label>
              <input id="catatan-penarikan" maxLength={300} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Mis. Penarikan tunai November" aria-describedby="catatan-petunjuk" className={kelasIsian1} />
              <p id="catatan-petunjuk" className="text-sm leading-[17px] text-tinta-500">
                Terlihat oleh anggota di Buku Tabungannya. Jangan tulis data pribadi orang lain.
              </p>
            </div>
          </>
        ) : null}
      </div>

      <AksiBawah1>
        <Tombol1 className="h-12 aria-disabled:text-tinta-500" disabled={!bisaKirim} onClick={() => setKonfirmasi(true)}>
          {syaratBelum ? 'Belum bisa mencatat penarikan' : 'Lanjut'}
        </Tombol1>
      </AksiBawah1>

      <DialogCatat1
        buka={konfirmasi}
        onTutup={() => setKonfirmasi(false)}
        sibuk={mutation.isPending}
        onYa={kirim}
        isi={`Catat penarikan ${rupiah1(jumlah)} untuk ${nama}? Saldo jadi ${rupiah1(sisaSetelah)}. Penarikan yang sudah dicatat tidak bisa dibatalkan dari sini.`}
      />
    </>
  );
}

