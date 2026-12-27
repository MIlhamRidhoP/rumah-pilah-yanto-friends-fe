'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { toast } from 'sonner';
import { Check, ListFilter, Search } from 'lucide-react';
import { Banner1, Chip1, KeadaanGagal1, KeadaanKosong1, Lencana1, MemuatBaris1, TabSub1, Tombol1 } from '@/components/pwa-1/elemen';
import { AppBarTabUtama1 } from '@/components/pwa-1/app-bar';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { ApiError } from '@/lib/api-client';
import { masalahTandaKurung } from '@/lib/nama';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { cn, initialsOf } from '@/lib/utils';
import { formatNumber, formatRupiah } from '@/lib/format';
import type { KomunitasDetail, MemberWithdrawRule } from '@green-community/types';
import { IsiDialog } from '@/components/ui/isi-dialog';

export type PeranAnggota = 'PENGURUS' | 'PETUGAS' | 'ANGGOTA';

export interface BarisAnggota {
  id: string;
  role: PeranAnggota;
  memberCode: string | null;
  rtRw: string | null;
  status: string;
  joinedAt: string;
  user: { id: string; name: string; email: string };
  /** Syarat tarik tabungan dari BE (tanpa saldo). Hanya terisi untuk baris ANGGOTA; bisa null/kosong untuk peran lain. */
  withdrawRule?: MemberWithdrawRule | null;
  /** Dari BE GET members (baris ANGGOTA): penanda anggota lama manual, jumlah setoran terverifikasi, dan ambang komunitas. */
  withdrawExempt?: boolean;
  verifiedDepositCount?: number;
  withdrawMinDeposits?: number;
  /** Saldo rupiah dan poin terkini (BE tahap 5, baris ANGGOTA). */
  balance?: number;
  points?: number;
}

export interface Orang {
  userId: string;
  user: BarisAnggota['user'];
  baris: BarisAnggota[];
  /** Peran yang masih aktif. */
  peranAktif: PeranAnggota[];
  idAnggota?: string;
  /** Dari baris ANGGOTA yang aktif; kosong bila bukan anggota aktif. */
  withdrawRule?: MemberWithdrawRule | null;
  joinedAt: string;
}

/** Anggota baru menurut BE (syarat tarik tabungan belum terpenuhi). Aman untuk baris tanpa withdrawRule. */
export const anggotaBaru = (o: Orang) => o.withdrawRule?.isNewMember === true;

export const LABEL_PERAN = KOMUNITAS_ROLE_LABEL as Record<PeranAnggota, string>;
export const kunciAnggota = (komunitasId: string | undefined) => ['members', komunitasId, 'all'] as const;

export function kelompokkanOrang(baris: BarisAnggota[]): Orang[] {
  const peta = new Map<string, Orang>();
  for (const b of baris) {
    const ada = peta.get(b.user.id);
    if (ada) {
      ada.baris.push(b);
      if (b.role === 'ANGGOTA') ada.idAnggota = b.id;
      if (b.role === 'ANGGOTA' && b.status === 'ACTIVE' && b.withdrawRule) ada.withdrawRule = b.withdrawRule;
      if (b.joinedAt < ada.joinedAt) ada.joinedAt = b.joinedAt;
    } else {
      peta.set(b.user.id, { userId: b.user.id, user: b.user, baris: [b], peranAktif: [], idAnggota: b.role === 'ANGGOTA' ? b.id : undefined, withdrawRule: b.role === 'ANGGOTA' && b.status === 'ACTIVE' ? b.withdrawRule : undefined, joinedAt: b.joinedAt });
    }
  }
  for (const o of peta.values()) o.peranAktif = Array.from(new Set(o.baris.filter((m) => m.status === 'ACTIVE').map((m) => m.role)));
  return Array.from(peta.values());
}

/** GET komunitas/:komunitasId/members (PENGURUS dan PETUGAS). Kunci sama dengan layar lama agar cache dan invalidasi tetap satu. */
/** `aktif=false` (T7): peran Anggota tidak boleh membaca daftar ini (BE 403), jadi pemanggil non-staf mematikannya. */
export function useDaftarAnggota(aktif = true) {
  const api = useApi();
  const { membership } = useActiveMembership();
  return useQuery({
    queryKey: kunciAnggota(membership?.komunitasId),
    queryFn: () => api<{ items: BarisAnggota[]; total: number }>(`/komunitas/${membership?.komunitasId}/members`, { query: { pageSize: 300 } }),
    enabled: !!membership?.komunitasId && membership.role !== 'ANGGOTA' && aktif
  });
}

/** Avatar bulat daun/100 dengan inisial; 40 px (Kartu / Anggota 2, node 104058): inisial 14/700 hutan/700. */
export function AvatarInisial1({ nama, ukuran = 44 }: { nama: string; ukuran?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: ukuran, height: ukuran }}
      className={cn('flex shrink-0 items-center justify-center rounded-full bg-daun-100 font-bold', ukuran <= 40 ? 'text-sm text-hutan-700' : 'text-base text-hutan-900')}
    >
      {initialsOf(nama)}
    </span>
  );
}

/** Kuota akun staf dari GET komunitas/:id (hanya Pengurus). Penuh bila jumlah >= batas; null/tak ada = tanpa batas atau tak diketahui. */
export function kuotaPeran(d: KomunitasDetail | undefined, peran: PeranAnggota): { penuh: boolean; teks?: string; terpakai?: string } {
  if (!d || peran === 'ANGGOTA') return { penuh: false };
  const maks = peran === 'PETUGAS' ? d.maxPetugas : d.maxPengurus;
  const n = peran === 'PETUGAS' ? d.petugasCount : d.pengurusCount;
  if (typeof maks !== 'number' || typeof n !== 'number' || n < maks) return { penuh: false };
  return { penuh: true, teks: `Kuota ${LABEL_PERAN[peran]} penuh (${n} dari ${maks})`, terpakai: `${LABEL_PERAN[peran]} ${n} dari ${maks} terpakai.` };
}

const URUTAN_PERAN: PeranAnggota[] = ['PENGURUS', 'PETUGAS', 'ANGGOTA'];

/** Lencana Peran (Kartu / Anggota 2, Ubah peran): Pengurus hutan/900 teks putih, Petugas langit/100 + langit/700, Anggota limau/100 + limau/900; tinggi 25, padding 4/12, huruf 14/700. */
export function LencanaPeran1({ peran, className }: { peran: PeranAnggota; className?: string }) {
  const warna: Record<PeranAnggota, string> = {
    PENGURUS: 'bg-hutan-900 text-white',
    PETUGAS: 'bg-langit-100 text-langit-700',
    ANGGOTA: 'bg-limau-100 text-limau-900'
  };
  return <span className={cn('inline-flex h-[25px] items-center rounded-full px-3 text-sm font-bold', warna[peran], className)}>{LABEL_PERAN[peran]}</span>;
}

/** Teks bantuan peran di Tambah Anggota (98369) dan hak tiap peran di Ubah peran (102104, 102114, 102124). */
export const HAK_PERAN: Record<PeranAnggota, string> = {
  PENGURUS: 'Mengelola anggota, peran, pencairan, dan pengaturan komunitas. Otomatis juga Petugas dan Anggota.',
  PETUGAS: 'Mencatat dan memverifikasi setoran Anggota. Tidak bisa mengubah peran atau pengaturan. Otomatis juga Anggota.',
  ANGGOTA: 'Menyetor sampah dan melihat saldo serta riwayat milik sendiri.'
};

/** Field / Normal (98286): label 14/700, isian tinggi 52 radius 18 putih bergaris krem/200, bantuan 14. */
function FieldTeks1({ id, label, nilai, onUbah, bantuan, galat, type = 'text', inputMode }: { id: string; label: string; nilai: string; onUbah: (v: string) => void; bantuan: string; galat?: string | null; type?: string; inputMode?: 'email' | 'text' }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-tinta-900">
        {label}
      </label>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        value={nilai}
        onChange={(e) => onUbah(e.target.value)}
        aria-invalid={!!galat || undefined}
        className={cn(
          'h-[52px] w-full rounded-[18px] border bg-kartu px-[18px] text-base text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
          galat ? 'border-bahaya-600 bg-bahaya-50' : 'border-krem-200'
        )}
      />
      {galat ? (
        <p role="alert" className="text-sm font-bold text-bahaya-600">
          {galat}
        </p>
      ) : (
        <p className="text-sm text-tinta-500">{bantuan}</p>
      )}
    </div>
  );
}

/**
 * Layar Tambah Anggota (Pengurus 1.0 section 12: Form 98277, Kuota penuh 102435, galat 98492 dan 98432, Hasil 98559): layar penuh dengan Nama lengkap, Email, Peran
 * (nomor HP, RT/RW, dan sandi manual dihapus; keputusan pemilik 11 Des: email wajib). POST komunitas/:id/members; sandi sementara dari BE tampil sekali.
 */
function TambahAnggotaLayar1({ buka, onTutup, peranAwal }: { buka: boolean; onTutup: () => void; peranAwal: PeranAnggota }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const { data: detail } = useKomunitasDetail(membership?.komunitasId, { enabled: buka });
  const [peran, setPeran] = useState<PeranAnggota>(peranAwal);
  const [form, setForm] = useState({ email: '', name: '' });
  const [disentuh, setDisentuh] = useState(false);
  const [hasil, setHasil] = useState<{ diundang: boolean; sandi?: string; nama: string; email: string; peran: PeranAnggota } | null>(null);
  const [galatServer, setGalatServer] = useState<string | null>(null);

  useEffect(() => {
    if (buka) {
      setPeran(peranAwal);
      setForm({ email: '', name: '' });
      setDisentuh(false);
      setHasil(null);
      setGalatServer(null);
    }
  }, [buka, peranAwal]);

  const emailSah = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim());
  const namaSah = form.name.trim().length > 0 && !masalahTandaKurung(form.name);
  const kuota = kuotaPeran(detail, peran);

  const tambah = useMutation({
    mutationFn: () =>
      api<{ invited?: boolean; tempPassword?: string }>(`/komunitas/${membership?.komunitasId}/members`, {
        method: 'POST',
        body: { email: form.email.trim(), name: form.name.trim(), role: peran }
      }),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: kunciAnggota(membership?.komunitasId) });
      void queryClient.invalidateQueries({ queryKey: ['komunitas-invitations', membership?.komunitasId] });
      void queryClient.invalidateQueries({ queryKey: ['komunitas-detail', membership?.komunitasId] });
      setHasil({ diundang: !!data.invited, sandi: data.tempPassword, nama: form.name.trim(), email: form.email.trim(), peran });
    },
    onError: (e) => setGalatServer(e instanceof ApiError ? e.message : 'Gagal menambahkan anggota')
  });

  function kirim() {
    setDisentuh(true);
    setGalatServer(null);
    if (!emailSah || !namaSah || kuota.penuh) return;
    tambah.mutate();
  }

  return (
    <DialogPrimitive.Root open={buka} onOpenChange={(o) => (!o ? onTutup() : undefined)}>
      <DialogPrimitive.Portal>
        <IsiDialog className="fixed inset-0 z-[55] mx-auto flex max-w-md flex-col overflow-y-auto bg-krem-50 font-r1 text-tinta-900 focus-visible:outline-none">
          <DialogPrimitive.Title className="sr-only">{hasil ? (hasil.diundang ? 'Undangan terkirim' : 'Anggota ditambahkan') : 'Tambah Anggota'}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">Formulir menambahkan anggota ke komunitas.</DialogPrimitive.Description>
          {hasil ? (
            // Hasil (98559): banner peringatan lalu Kartu / Hasil; sandi sementara hanya tampil sekali.
            <div className="flex flex-col gap-4 px-4 pt-4">
              {hasil.sandi ? <Banner1 varian="peringatan">Sandi ini hanya tampil sekali. Setelah layar ini ditutup, sandi tidak akan tampil lagi dan tidak bisa dilihat ulang.</Banner1> : null}
              {/* Kartu / Hasil (node 98567): ikon 56, judul 20/700, ringkasan 14, kotak krem radius 12 padding 12 gap 8, sandi Inter 18/700, tombol 48 (Selesai garis 1,5 daun/600). */}
              <div role="status" className="flex flex-col items-center gap-4 rounded-r1-20 bg-kartu p-5 text-center shadow-r1-kartu">
                <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-full bg-daun-100 text-daun-600">
                  <Check className="h-6 w-6" />
                </span>
                <h2 className="w-full text-xl font-bold leading-6 text-tinta-900">{hasil.diundang ? 'Undangan terkirim' : 'Anggota ditambahkan'}</h2>
                <p className="w-full text-sm text-tinta-500">
                  {hasil.diundang
                    ? 'Akun yang sudah terdaftar harus menerima undangan lebih dulu.'
                    : `Akun baru dibuat untuk ${hasil.email} dan sudah bisa masuk dengan sandi sementara di bawah.`}
                </p>
                <div className="flex w-full flex-col gap-2 rounded-r1-12 bg-krem-50 p-3 text-left">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="shrink-0 text-tinta-500">Anggota</span>
                    <span className="min-w-0 text-right font-bold text-tinta-900">
                      {hasil.nama} · {LABEL_PERAN[hasil.peran]}
                    </span>
                  </div>
                  {hasil.sandi ? (
                    <div className="flex items-center justify-between gap-3">
                      <span className="shrink-0 text-sm text-tinta-500">Sandi sementara</span>
                      <span className="min-w-0 break-all text-right text-lg font-bold leading-[22px] text-tinta-900">{hasil.sandi}</span>
                    </div>
                  ) : null}
                </div>
                <div className="flex w-full flex-col gap-3">
                  {hasil.sandi ? (
                    <Tombol1
                      className="h-12"
                      onClick={() => {
                        void navigator.clipboard?.writeText(hasil.sandi!).then(() => toast.success('Sandi disalin'));
                      }}
                    >
                      Salin sandi sementara
                    </Tombol1>
                  ) : null}
                  <Tombol1 varian={hasil.sandi ? 'garis' : 'primer'} onClick={onTutup} className={cn('h-12', hasil.sandi && 'border-[1.5px] border-daun-600 text-daun-600')}>
                    Selesai
                  </Tombol1>
                </div>
              </div>
            </div>
          ) : (
            <>
              <AppBarDetail1 judul="Tambah Anggota" onKembali={onTutup} />
              <div className="flex flex-col gap-4 px-4 pb-40 pt-4">
                <p className="text-sm text-tinta-500">Email yang belum punya akun dibuatkan akun dengan sandi sementara. Sandi sementara tampil SEKALI di layar berikutnya; salin sebelum menutup.</p>
                <FieldTeks1 id="tambah-nama" label="Nama lengkap" nilai={form.name} onUbah={(v) => setForm({ ...form, name: v.slice(0, 120) })} bantuan="Maksimal 120 karakter." galat={disentuh && !namaSah ? (masalahTandaKurung(form.name) ?? 'Nama wajib diisi') : null} />
                <FieldTeks1
                  id="tambah-email"
                  label="Email"
                  type="email"
                  inputMode="email"
                  nilai={form.email}
                  onUbah={(v) => setForm({ ...form, email: v })}
                  bantuan="Wajib. Dipakai untuk masuk dan mengatur ulang sandi. Periksa ejaannya bersama pemilik email."
                  galat={disentuh && !emailSah ? 'Format email tidak valid' : null}
                />
                <div className="flex flex-col gap-4">
                  <p className="text-sm font-bold text-tinta-900">Peran</p>
                  <div role="group" aria-label="Peran" className="-mt-2 flex flex-wrap gap-2">
                    {URUTAN_PERAN.slice()
                      .reverse()
                      .map((p) => {
                        const penuh = kuotaPeran(detail, p).penuh;
                        return (
                          <button
                            key={p}
                            type="button"
                            aria-pressed={peran === p}
                            disabled={penuh}
                            onClick={() => setPeran(p)}
                            className={cn(
                              'inline-flex h-11 items-center justify-center rounded-full px-4 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:cursor-not-allowed disabled:opacity-50',
                              peran === p ? 'bg-hutan-900 text-krem-50' : 'border border-tinta-500 bg-kartu text-tinta-900'
                            )}
                          >
                            {LABEL_PERAN[p]}
                            {penuh ? ' · Kuota penuh' : ''}
                          </button>
                        );
                      })}
                  </div>
                  {/* Kuota penuh (102435): sebab opsi nonaktif tampil sebagai teks, bukan hanya warna redup. */}
                  {URUTAN_PERAN.filter((p) => kuotaPeran(detail, p).penuh).map((p) => (
                    <p key={p} className="-mt-2 text-sm text-tinta-500">
                      {kuotaPeran(detail, p).terpakai}
                    </p>
                  ))}
                  <p className="-mt-2 text-sm text-tinta-500">
                    {peran === 'ANGGOTA' ? 'Anggota: menabung dan menyetor sampah. Petugas dan Pengurus punya akses kelola.' : `${LABEL_PERAN[peran]}: ${HAK_PERAN[peran]}`}
                  </p>
                </div>
                {kuota.penuh ? (
                  <Banner1 varian="galat">{`Kuota ${LABEL_PERAN[peran]} penuh. Naikkan kuota di Pengaturan atau pilih peran lain.`}</Banner1>
                ) : null}
                {galatServer ? <Banner1 varian="galat">{galatServer}</Banner1> : null}
                <Banner1 varian="info">Orang yang sudah punya akun menerima undangan berlaku 7 hari dan harus menerimanya lebih dulu.</Banner1>
              </div>
              {/* Aksi bawah / Dua tombol (86928): putih, bayangan atas, padding 12/16/20/16, jarak 10. */}
              <div className="fixed inset-x-0 bottom-0 mx-auto flex max-w-md gap-2.5 bg-kartu px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-r1-bilah">
                <Tombol1 varian="garis" onClick={onTutup} className="w-32 shrink-0 px-2">
                  Batal
                </Tombol1>
                <Tombol1 disabled={tambah.isPending} onClick={kirim} className="h-12 flex-1 px-7">
                  {tambah.isPending ? 'Menyimpan...' : 'Tambah Anggota'}
                </Tombol1>
              </div>
            </>
          )}
        </IsiDialog>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

type FilterPeran = 'semua' | PeranAnggota;
type FilterPetugas = 'semua' | 'baru';
type FilterStatus = 'semua' | 'aktif' | 'nonaktif';

/**
 * Daftar anggota Pengurus (Pengurus 1.0 section 10: Daftar 98219, Rupiah 104672, Poin 104559, Filter peran 99855, Cari 99308, tidak ditemukan 99384, Kosong 99460,
 * Gagal 99779, Memuat 99703, Aktif 98622, Nonaktif 98919, dengan peran 98995, kosong terfilter 102824). Kartu / Anggota 2: nama, kode, lencana status; garis; lencana peran;
 * baris nilai: saldo (Rp), poin (pts) dan jumlah setoran dari BE GET members (balance, points, verifiedDepositCount) sesuai mode imbalan komunitas: Rupiah saja tanpa pts, Poin saja tanpa Rp.
 */
function DaftarAnggotaPengurus1() {
  const router = useRouter();
  const daftar = useDaftarAnggota();
  const { membership: keanggotaanSaya } = useActiveMembership();
  const modeImbalan = useKomunitasDetail(keanggotaanSaya?.komunitasId).data?.rewardDisplay;
  const [cari, setCari] = useState('');
  const [filter, setFilter] = useState<FilterPeran>('semua');
  const [status, setStatus] = useState<FilterStatus>('semua');
  const [filterBuka, setFilterBuka] = useState(false);
  const [tambahBuka, setTambahBuka] = useState(false);
  const kotakFilter = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dariUrl = new URLSearchParams(window.location.search).get('peran');
    if (dariUrl === 'petugas') setFilter('PETUGAS');
    if (dariUrl === 'pengurus') setFilter('PENGURUS');
    if (dariUrl === 'anggota') setFilter('ANGGOTA');
  }, []);

  // Popover filter peran (101228): ketuk di luar atau Esc menutup.
  useEffect(() => {
    if (!filterBuka) return;
    const tutup = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent) {
        if (e.key === 'Escape') setFilterBuka(false);
      } else if (kotakFilter.current && !kotakFilter.current.contains(e.target as Node)) setFilterBuka(false);
    };
    document.addEventListener('mousedown', tutup);
    document.addEventListener('keydown', tutup);
    return () => {
      document.removeEventListener('mousedown', tutup);
      document.removeEventListener('keydown', tutup);
    };
  }, [filterBuka]);

  const orang = useMemo(() => kelompokkanOrang(daftar.data?.items ?? []), [daftar.data]);
  const kata = cari.trim().toLowerCase();
  const cocok = (o: Orang) =>
    !kata || o.user.name.toLowerCase().includes(kata) || o.user.email.toLowerCase().includes(kata) || o.baris.some((b) => (b.memberCode ?? '').toLowerCase().includes(kata) || (b.rtRw ?? '').toLowerCase().includes(kata));
  const dasar = orang.filter(cocok).filter((o) => filter === 'semua' || o.peranAktif.includes(filter));
  const jumlahAktif = dasar.filter((o) => o.peranAktif.length > 0).length;
  const jumlahNonaktif = dasar.length - jumlahAktif;
  const tampil = dasar.filter((o) => status === 'semua' || (status === 'aktif' ? o.peranAktif.length > 0 : o.peranAktif.length === 0));
  const filterAktif = filter !== 'semua';

  return (
    <div className="flex flex-col pb-[calc(96px+env(safe-area-inset-bottom))]">
      <AppBarDetail1 judul="Anggota" />
      {/* Jarak appbar ke baris cari 12 (frame 98219: gap layar 12). */}
      <div className="flex flex-col gap-3 px-4 pt-3">
        <div ref={kotakFilter} className="relative flex h-12 items-center gap-2">
          <div className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-[18px] border border-krem-200 bg-kartu px-4 focus-within:ring-2 focus-within:ring-hutan-700">
            <Search className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />
            <label htmlFor="cari-anggota" className="sr-only">
              Cari anggota
            </label>
            <input id="cari-anggota" type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama atau kode anggota" className="min-w-0 flex-1 bg-transparent text-base text-tinta-900 placeholder:text-tinta-500 focus:outline-none" />
          </div>
          <button
            type="button"
            aria-label="Filter peran"
            aria-expanded={filterBuka}
            onClick={() => setFilterBuka((v) => !v)}
            className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-r1-14 border border-krem-200 bg-kartu text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          >
            <ListFilter className="h-5 w-5" aria-hidden="true" />
            {filterAktif ? <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border border-white bg-daun-600" aria-hidden="true" /> : null}
          </button>
          {filterBuka ? (
            <div role="menu" aria-label="Filter peran" className="absolute right-0 top-[56px] z-40 flex w-56 flex-col rounded-r1-16 border border-krem-200 bg-kartu p-1.5 shadow-r1-menu">
              {(['semua', ...URUTAN_PERAN] as FilterPeran[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  role="menuitemradio"
                  aria-checked={filter === p}
                  onClick={() => {
                    setFilter(p);
                    setFilterBuka(false);
                  }}
                  className={cn('flex h-12 items-center justify-between rounded-r1-12 px-3 text-left text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', filter === p ? 'bg-daun-100 font-bold text-hutan-700' : 'font-medium text-tinta-900')}
                >
                  {p === 'semua' ? 'Semua' : LABEL_PERAN[p]}
                  {filter === p ? <Check className="h-5 w-5" aria-hidden="true" /> : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <TabSub1
          label="Status anggota"
          nilai={status}
          onUbah={setStatus}
          besar
          pilihan={[
            { id: 'semua', label: daftar.isLoading || daftar.isError ? 'Semua' : `Semua ${formatNumber(dasar.length)}` },
            { id: 'aktif', label: daftar.isLoading || daftar.isError ? 'Aktif' : `Aktif ${formatNumber(jumlahAktif)}` },
            { id: 'nonaktif', label: daftar.isLoading || daftar.isError ? 'Nonaktif' : `Nonaktif ${formatNumber(jumlahNonaktif)}` }
          ]}
        />
        {filterAktif ? (
          <div className="flex">
            <Chip1 onClick={() => setFilter('semua')} aria-label={`Hapus filter peran ${LABEL_PERAN[filter as PeranAnggota]}`}>
              Peran: {LABEL_PERAN[filter as PeranAnggota]} ×
            </Chip1>
          </div>
        ) : null}

        <div className={cn('flex flex-col gap-3', filterBuka && 'opacity-60')}>
          {daftar.isLoading ? (
            <MemuatBaris1 label="Memuat daftar anggota" tinggi={145} jumlah={3} />
          ) : daftar.isError ? (
            <KeadaanGagal1 judul="Daftar anggota belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void daftar.refetch()} />
          ) : (
            <>
              {tampil.map((o) => {
                const anggotaRow = o.baris.find((b) => b.role === 'ANGGOTA');
                const dasarRow = anggotaRow ?? o.baris[0];
                const aktif = o.peranAktif.length > 0;
                const peranTampil = URUTAN_PERAN.filter((p) => (aktif ? o.peranAktif : o.baris.map((b) => b.role)).includes(p));
                return (
                  <button
                    key={o.userId}
                    type="button"
                    onClick={() => router.push(`/app/anggota/${o.idAnggota ?? o.baris[0].id}`)}
                    className="flex flex-col gap-3 rounded-r1-16 border border-pasir-200 bg-kartu px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                  >
                    <span className="flex items-center gap-3">
                      <AvatarInisial1 nama={o.user.name} ukuran={40} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base font-bold leading-[19px] text-tinta-900">{o.user.name}</span>
                        {dasarRow.memberCode ? <span className="mt-0.5 block truncate text-sm leading-[17px] text-tinta-500">{dasarRow.memberCode}</span> : null}
                      </span>
                      <Lencana1 varian={aktif ? 'terverifikasi' : 'netral'}>{aktif ? 'Aktif' : 'Nonaktif'}</Lencana1>
                    </span>
                    <span aria-hidden="true" className="h-px w-full bg-pasir-200" />
                    <span className="flex flex-wrap gap-1.5">
                      {peranTampil.map((p) => (
                        <LencanaPeran1 key={p} peran={p} />
                      ))}
                    </span>
                    {anggotaRow && (typeof anggotaRow.verifiedDepositCount === 'number' || typeof anggotaRow.balance === 'number' || typeof anggotaRow.points === 'number') ? (
                      <span className={cn('grid gap-2', modeImbalan === 'POINTS' || modeImbalan === 'RUPIAH' ? 'grid-cols-2' : 'grid-cols-3')}>
                        {[
                          modeImbalan !== 'POINTS' ? { label: 'Saldo', nilai: typeof anggotaRow.balance === 'number' ? `Rp ${formatRupiah(anggotaRow.balance)}` : '–' } : null,
                          modeImbalan !== 'RUPIAH' ? { label: 'Poin', nilai: typeof anggotaRow.points === 'number' ? `${formatNumber(anggotaRow.points)} pts` : '–' } : null,
                          { label: 'Setoran', nilai: typeof anggotaRow.verifiedDepositCount === 'number' ? formatNumber(anggotaRow.verifiedDepositCount) : '–' }
                        ].map((c) =>
                          c ? (
                            <span key={c.label} className="flex min-w-0 flex-col items-start gap-0.5">
                              <span className="text-xs leading-[15px] text-tinta-500">{c.label}</span>
                              <span className="w-full truncate text-[15px] font-bold leading-[18px] tabular-nums text-tinta-900">{c.nilai}</span>
                            </span>
                          ) : null
                        )}
                      </span>
                    ) : null}
                  </button>
                );
              })}
              {tampil.length === 0 ? (
                kata ? (
                  <KeadaanKosong1 judul="Anggota tidak ditemukan" keterangan={`Tidak ada anggota dengan nama atau kode "${cari.trim()}". Periksa ejaan atau ganti kata pencarian.`} />
                ) : orang.length > 0 ? (
                  <KeadaanKosong1
                    judul={`Tidak ada ${filterAktif ? LABEL_PERAN[filter as PeranAnggota] : 'anggota'}${status === 'aktif' ? ' aktif' : status === 'nonaktif' ? ' nonaktif' : ''}`}
                    keterangan={filterAktif ? 'Hapus filter peran untuk melihat anggota lainnya.' : 'Tidak ada anggota yang cocok dengan filter ini.'}
                    aksi={
                      filterAktif ? (
                        <Tombol1 varian="garis" onClick={() => setFilter('semua')}>
                          Hapus filter
                        </Tombol1>
                      ) : undefined
                    }
                  />
                ) : (
                  <KeadaanKosong1 judul="Belum ada anggota lain" keterangan="Tambahkan anggota pertama lewat email. Sandi sementara tampil sekali setelah Anda menekan Tambah Anggota." />
                )
              ) : orang.length === 1 && !kata && filter === 'semua' && status === 'semua' ? (
                <KeadaanKosong1 judul="Belum ada anggota lain" keterangan="Tambahkan anggota pertama lewat email. Sandi sementara tampil sekali setelah Anda menekan Tambah Anggota." />
              ) : null}
            </>
          )}
        </div>
      </div>

      {/* Aksi bawah (104782): krem/50 bergaris pasir, padding 16, tombol utama 48; layar penuh tanpa menu bawah (frame 98397: padding 16). */}
      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-pasir-200 bg-krem-50 px-4 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
        <Tombol1 className="h-12" onClick={() => setTambahBuka(true)}>
          Tambah Anggota
        </Tombol1>
      </div>
      <TambahAnggotaLayar1 buka={tambahBuka} onTutup={() => setTambahBuka(false)} peranAwal={filter === 'semua' ? 'ANGGOTA' : filter} />
    </div>
  );
}

/** Daftar anggota staf: Pengurus memakai layar 1.0 Pengurus; Petugas tetap daftar baca-saja. */
export function DaftarAnggotaStaf1() {
  const { membership } = useActiveMembership();
  return membership?.role === 'PENGURUS' ? <DaftarAnggotaPengurus1 /> : <DaftarAnggotaPetugas1 />;
}

/**
 * Daftar anggota Petugas (Petugas 1.0: Daftar 41331, Rupiah saja 41797, Poin saja 41678, Hasil cari 41559, Kosong 43293, Gagal 43354, Memuat 43405), hanya baca.
 * Saldo per anggota tidak ada di daftar dari BE; mode Rupiah/Poin tidak mengubah daftar ini. Daftar Pengurus: DaftarAnggotaPengurus1.
 */
function DaftarAnggotaPetugas1() {
  const router = useRouter();
  const { membership } = useActiveMembership();
  const daftar = useDaftarAnggota();
  const [cari, setCari] = useState('');
  const [filterPetugas, setFilterPetugas] = useState<FilterPetugas>('semua');

  const orang = useMemo(() => kelompokkanOrang(daftar.data?.items ?? []), [daftar.data]);
  const aktif = orang.filter((o) => o.peranAktif.length > 0);
  const kata = cari.trim().toLowerCase();
  const cocok = (o: Orang) =>
    !kata ||
    o.user.name.toLowerCase().includes(kata) ||
    o.user.email.toLowerCase().includes(kata) ||
    o.baris.some((b) => (b.rtRw ?? '').toLowerCase().includes(kata) || (b.memberCode ?? '').toLowerCase().includes(kata));
  const jumlahBaru = aktif.filter(anggotaBaru).length;
  const tampil = aktif.filter((o) => filterPetugas === 'semua' || anggotaBaru(o)).filter(cocok);

  return (
    <div className="flex flex-col gap-3 pb-6">
      <AppBarTabUtama1 judul="Anggota" subjudul={`${membership?.komunitasName ?? 'Komunitas'} · hanya baca`} />
      <div className="flex flex-col gap-3 px-5">
        {/* Field cari (Petugas 1.0 node 41339): tinggi 52, radius 18, putih bergaris pasir/200, padding 16, jarak 10, placeholder 16. */}
        <div className="flex h-[52px] items-center gap-2.5 rounded-[18px] border border-pasir-200 bg-kartu px-[15px] focus-within:ring-2 focus-within:ring-hutan-700">
          <Search className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" />
          <label htmlFor="cari-anggota" className="sr-only">
            Cari anggota
          </label>
          <input id="cari-anggota" type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama atau nomor anggota" className="min-w-0 flex-1 bg-transparent text-base text-tinta-900 placeholder:text-tinta-500 focus:outline-none" />
        </div>

        {/* Filter chip Petugas (Petugas 1.0 node 41331): Semua dan Baru; keputusan pemilik 9 Des, tanpa chip Lama. */}
        <div role="group" aria-label="Filter anggota" className="-mx-5 flex gap-2 overflow-x-auto px-5">
          <Chip1 aktif={filterPetugas === 'semua'} onClick={() => setFilterPetugas('semua')}>
            Semua {formatNumber(aktif.length)}
          </Chip1>
          <Chip1 aktif={filterPetugas === 'baru'} onClick={() => setFilterPetugas('baru')}>
            Baru {formatNumber(jumlahBaru)}
          </Chip1>
        </div>

        {!daftar.isLoading && !daftar.isError && aktif.length > 0 ? (
          <p className="text-[13px] font-medium leading-4 text-tinta-500">
            Menampilkan {formatNumber(tampil.length)} dari {formatNumber(aktif.length)} anggota
          </p>
        ) : null}

        {daftar.isLoading ? (
          <MemuatBaris1 label="Memuat daftar anggota" tinggi={68} />
        ) : daftar.isError ? (
          <KeadaanGagal1 judul="Daftar anggota belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void daftar.refetch()} />
        ) : tampil.length === 0 ? (
          kata ? (
            <KeadaanKosong1 judul="Anggota tidak ditemukan" keterangan="Periksa ejaan nama atau nomor anggota." />
          ) : (
            <KeadaanKosong1 judul="Belum ada anggota" keterangan="Anggota komunitas akan tampil di sini." />
          )
        ) : (
          <ul className="flex flex-col gap-2">
            {tampil.map((o) => {
              const anggotaRow = o.baris.find((b) => b.role === 'ANGGOTA') ?? o.baris[0];
              const sub = [anggotaRow.memberCode, anggotaRow.rtRw].filter(Boolean).join(' · ');
              return (
                <li key={o.userId}>
                  <button
                    type="button"
                    onClick={() => router.push(`/app/anggota/${o.idAnggota ?? o.baris[0].id}`)}
                    className="flex min-h-[68px] w-full items-center gap-3 rounded-r1-16 bg-kartu p-3 text-left shadow-r1-kartu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                  >
                    <AvatarInisial1 nama={o.user.name} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-bold leading-[18px] text-tinta-900">{o.user.name}</span>
                      {sub ? <span className="block truncate text-[13px] leading-4 text-tinta-500">{sub}</span> : null}
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">{anggotaBaru(o) ? <Lencana1 varian="menunggu">Baru</Lencana1> : null}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Hook kecil agar halaman profil tahu id pengguna sendiri tanpa mengimpor session di banyak tempat. */
export function useIdPenggunaSaya(): string | undefined {
  const { data } = useSession();
  return data?.user?.id;
}
