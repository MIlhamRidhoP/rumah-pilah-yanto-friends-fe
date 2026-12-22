'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, CircleAlert, Info } from 'lucide-react';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import { Banner1, BarisRincian1, KartuHasil1, KeadaanGagal1, Lencana1, MemuatBaris1, TabSub1, Tombol1 } from '@/components/pwa-1/elemen';
import { DialogKonfirmasi1, SheetBawah1 } from '@/components/pwa-1/sheet';
import { AppBarDetail1, rupiah1 } from '@/components/anggota-1/umum';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { useSavingsConfig } from '@/hooks/use-savings';
import { ApiError } from '@/lib/api-client';
import { depositDate } from '@/lib/contribution';
import { formatKg, formatNumber } from '@/lib/format';
import { wasteTypeLabel } from '@/lib/labels';
import { anggotaProfileKey } from '@/lib/query-keys';
import { saveScannedMember } from '@/lib/scan-handoff';
import { cn } from '@/lib/utils';
import type {
  AnggotaPublicProfile,
  MemberDeactivationImpact,
  MemberPasswordResetResult,
  MemberRoleChangeResult,
  PaginatedData,
  PointsBalance,
  SavingsBalance,
  WasteTransactionSummary
} from '@green-community/types';
import { AvatarInisial1, HAK_PERAN, LABEL_PERAN, LencanaPeran1, kuotaPeran, kunciAnggota, useDaftarAnggota, useIdPenggunaSaya, type BarisAnggota, type PeranAnggota } from './anggota';
import { bandingTeks } from '@/lib/banding-teks';

const RANK: Record<PeranAnggota, number> = { ANGGOTA: 1, PETUGAS: 2, PENGURUS: 3 };
const URUTAN_PERAN: PeranAnggota[] = ['PENGURUS', 'PETUGAS', 'ANGGOTA'];

/** Respons PATCH /komunitas/:komunitasId/members/by-user/:userId/status. */
interface HasilStatusAnggotaPerOrang {
  userId: string;
  komunitasId: string;
  status: 'ACTIVE' | 'INACTIVE';
  changedCount: number;
  items: unknown[];
}

type Aksi = { jenis: 'nonaktif' | 'aktif' | 'keluarkan' | 'ditolak'; baris: BarisAnggota } | null;
type HasilProfil =
  | { jenis: 'nonaktif' | 'aktif'; baris: BarisAnggota }
  | { jenis: 'sandi'; sandi: string }
  | { jenis: 'peran'; dari: PeranAnggota; ke: PeranAnggota; jumlah?: string }
  | null;

/** Baris dampak pada Sheet / Aksi risiko (101646): ikon 24 + teks 14, jarak 10. */
function DampakBaris1({ jenis, children }: { jenis: 'bahaya' | 'aman' | 'info'; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 text-sm text-tinta-900">
      {jenis === 'bahaya' ? <CircleAlert className="h-6 w-6 shrink-0 text-bahaya-600" aria-hidden="true" /> : jenis === 'aman' ? <Check className="h-6 w-6 shrink-0 text-daun-600" aria-hidden="true" /> : <Info className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" />}
      <span className="min-w-0 flex-1">{children}</span>
    </div>
  );
}

/** Field isian sheet (Field / Normal dan Field / Galat, 101670 dan 101759): label 14/700, isian tinggi 52 radius 18. */
function FieldAlasan1({ id, label, nilai, onUbah, placeholder, bantuan, galat }: { id: string; label: string; nilai: string; onUbah: (v: string) => void; placeholder: string; bantuan: string; galat?: string | null }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-tinta-900">
        {label}
      </label>
      <input
        id={id}
        value={nilai}
        maxLength={300}
        placeholder={placeholder}
        aria-invalid={!!galat || undefined}
        onChange={(e) => onUbah(e.target.value)}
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

/** Kartu / Angka (101698): putih radius 16 bergaris pasir, padding 12/10, label 14, nilai 18/700 hutan/700, sub 14. */
function KartuAngka1({ label, nilai, sub }: { label: string; nilai: string; sub: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-r1-16 border border-pasir-200 bg-kartu px-2.5 py-3">
      <span className="text-sm text-tinta-500">{label}</span>
      <span className="truncate text-lg font-bold leading-[22px] text-hutan-700">{nilai}</span>
      <span className="text-sm text-tinta-500">{sub}</span>
    </div>
  );
}

function BarisInfo1({ label, nilai }: { label: string; nilai: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="shrink-0 text-tinta-500">{label}</span>
      <span className="min-w-0 break-words text-right font-semibold text-tinta-900">{nilai}</span>
    </div>
  );
}

/**
 * Profil anggota Pengurus 1.0 (section 11): Anggota 98270 (Riwayat) dan Info 98768, Anggota baru 105119, nonaktif 99191, Petugas 99598, Memuat 101166, Gagal 101194,
 * Ubah peran 100150 (+ konfirmasi 100879/102980/102908, kuota penuh 100254, berhasil 100478, galat 100970/101048), Atur ulang sandi 250847/250879/250905;
 * section 12: Nonaktifkan 98706/98857/99072, Aktifkan 99119/99288, Keluarkan 99536/100057/99936. Saldo dan poin dibaca dari endpoint saldo/poin per keanggotaan.
 */
export function ProfilAnggotaStaf1() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const api = useApi();
  const queryClient = useQueryClient();
  const { membership, memberships } = useActiveMembership();
  const idSaya = useIdPenggunaSaya();
  const pengurus = membership?.role === 'PENGURUS';
  const komunitasId = membership?.komunitasId;
  const { data: komunitas } = useKomunitasDetail(komunitasId);
  const mode = komunitas?.rewardDisplay;
  const adaRupiah = mode ? showsRupiah(mode) : true;
  const adaPoin = mode ? showsPoints(mode) : true;
  const { data: konfigTabungan } = useSavingsConfig();
  const tabunganAktif = konfigTabungan?.ledgerWriteEnabled ?? true;
  const [aksi, setAksi] = useState<Aksi>(null);
  const [alasan, setAlasan] = useState('');
  const [mengerti, setMengerti] = useState(false);
  const [disentuh, setDisentuh] = useState(false);
  const [galatAksi, setGalatAksi] = useState<string | null>(null);
  const [galatBE, setGalatBE] = useState<string | null>(null);
  const [tab, setTab] = useState<'riwayat' | 'info'>('riwayat');
  const [hasil, setHasil] = useState<HasilProfil>(null);
  const [resetBuka, setResetBuka] = useState(false);
  const [galatReset, setGalatReset] = useState<string | null>(null);
  const [exemptBuka, setExemptBuka] = useState(false);
  const [ubahPeranBuka, setUbahPeranBuka] = useState(false);
  const [pilihPeran, setPilihPeran] = useState<PeranAnggota | null>(null);
  const [konfirmasiPeran, setKonfirmasiPeran] = useState(false);
  const [galatPeran, setGalatPeran] = useState<string | null>(null);
  // "Tampilkan semua" (node 98557): memuat riwayat penuh di tempat; BE belum punya halaman riwayat per anggota.
  const [semuaRiwayat, setSemuaRiwayat] = useState(false);
  // Setelah Keluarkan berhasil: anggota sudah dihapus, jadi query saldo/poin/profil/riwayatnya dimatikan (tidak diambil ulang, tidak 404).
  const [sudahKeluar, setSudahKeluar] = useState(false);

  const daftar = useDaftarAnggota();
  const orang = kelompokkanOrangLokal(daftar.data?.items ?? [], params.id);
  const barisIni = orang?.baris.find((b) => b.id === params.id);
  const idProfil = sudahKeluar ? undefined : (orang?.idAnggota ?? (barisIni?.role === 'ANGGOTA' ? barisIni.id : undefined));
  const barisAnggota = orang?.baris.find((b) => b.role === 'ANGGOTA');
  const baris = orang?.baris ?? [];
  const aktifRows = baris.filter((b) => b.status === 'ACTIVE');
  const urut = (rows: BarisAnggota[]) => rows.slice().sort((a, b) => RANK[b.role] - RANK[a.role])[0];
  /** Keanggotaan yang diwakili tombol Nonaktifkan, Aktifkan, Keluarkan: peran tertinggi yang aktif, atau tertinggi bila semuanya nonaktif. */
  const barisUtama = aktifRows.length > 0 ? urut(aktifRows) : baris.length > 0 ? urut(baris) : undefined;
  /** Keluarkan menghapus semua baris orang ini di komunitas (BE), jadi dialognya menyebut semua kode. */
  const kodeSemua = baris.map((b) => b.memberCode).filter(Boolean).join(' dan ');
  const nonaktifSemua = !!orang && aktifRows.length === 0;
  const peranTertinggi = barisUtama?.role ?? 'ANGGOTA';
  const stafSaja = peranTertinggi !== 'ANGGOTA';
  const milikSendiri = !!orang && orang.userId === idSaya;

  const profil = useQuery({
    queryKey: anggotaProfileKey(idProfil),
    queryFn: () => api<AnggotaPublicProfile>(`/leaderboard/anggota/${idProfil}/profile`),
    enabled: !!idProfil
  });
  const saldoTabungan = useQuery({
    queryKey: ['staff-member-savings-balance', idProfil],
    queryFn: () => api<SavingsBalance>(`/savings/${idProfil}/balance`),
    enabled: !!idProfil && !!orang && adaRupiah && tabunganAktif
  });
  const saldoPoin = useQuery({
    queryKey: ['staff-member-points-balance', idProfil],
    queryFn: () => api<PointsBalance>(`/points-wallet/${idProfil}/balance`),
    enabled: !!idProfil && !!orang && adaPoin
  });
  const riwayat = useQuery({
    queryKey: ['member-transactions', komunitasId, idProfil, semuaRiwayat ? 'semua' : 'ringkas'],
    queryFn: () => api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', { query: { komunitasId, anggotaMembershipId: idProfil, pageSize: semuaRiwayat ? 100 : 5 } }),
    enabled: !!idProfil && !!komunitasId
  });
  // Pratinjau dampak (BE: saldo, setoran menunggu, pengajuan pencairan menunggu): dibaca saat sheet Nonaktifkan atau Keluarkan ditolak dibuka.
  // BE menganggap orang nonaktif di komunitas bila TIDAK ADA baris ACTIVE. Nonaktifkan mengubah SEMUA baris orang ini sekaligus lewat satu
  // PATCH atomik by-user, jadi pratinjau dampaknya digabung dari semua baris aktif itu (peran tertinggi dulu).
  const idBarisDampak =
    aksi?.jenis === 'nonaktif'
      ? aktifRows.slice().sort((a, b) => RANK[b.role] - RANK[a.role]).map((b) => b.id)
      : aksi
        ? baris.slice().sort((a, b) => RANK[b.role] - RANK[a.role]).map((b) => b.id)
        : [];
  const dampak = useQuery({
    queryKey: ['member-deactivation-impact', komunitasId, idBarisDampak.join(',')],
    queryFn: async (): Promise<MemberDeactivationImpact> => {
      const semua = await Promise.all(idBarisDampak.map((mid) => api<MemberDeactivationImpact>(`/komunitas/${komunitasId}/members/${mid}/deactivation-impact`)));
      const gagal = semua.find((d) => !d.canDeactivate);
      return {
        membershipId: semua[0].membershipId,
        balance: semua.reduce((n, d) => n + d.balance, 0),
        pendingDeposits: semua.reduce((n, d) => n + d.pendingDeposits, 0),
        pendingWithdrawals: semua.reduce((n, d) => n + d.pendingWithdrawals, 0),
        canDeactivate: !gagal,
        ...(gagal?.reason ? { reason: gagal.reason } : {})
      };
    },
    enabled: !!aksi && !!komunitasId && idBarisDampak.length > 0 && (aksi.jenis === 'nonaktif' || aksi.jenis === 'ditolak'),
    staleTime: 0
  });

  function segarkan() {
    void queryClient.invalidateQueries({ queryKey: kunciAnggota(komunitasId) });
    void queryClient.invalidateQueries({ queryKey: ['komunitas-detail', komunitasId] });
    void queryClient.invalidateQueries({ queryKey: ['staff-member-savings-balance'] });
  }
  function tutupAksi() {
    setAksi(null);
    setAlasan('');
    setMengerti(false);
    setDisentuh(false);
    setGalatAksi(null);
  }

  const ubahStatus = useMutation({
    // Satu PATCH atomik untuk SEMUA baris keanggotaan orang ini di komunitas (BE: semua berhasil atau tidak ada yang berubah).
    // Nonaktifkan wajib beralasan (1..300 karakter); Aktifkan kembali mengaktifkan semua baris orang itu.
    mutationFn: ({ status, reason }: { status: 'ACTIVE' | 'INACTIVE'; reason?: string }) => {
      if (!orang?.userId) throw new ApiError('Data anggota belum termuat. Muat ulang halaman lalu coba lagi.', 0);
      return api<HasilStatusAnggotaPerOrang>(`/komunitas/${komunitasId}/members/by-user/${orang.userId}/status`, {
        method: 'PATCH',
        body: { status, ...(status === 'INACTIVE' && reason ? { reason } : {}) }
      });
    },
    onSuccess: (_d, v) => {
      segarkan();
      const b = aksi?.baris ?? barisUtama;
      tutupAksi();
      if (b) setHasil({ jenis: v.status === 'ACTIVE' ? 'aktif' : 'nonaktif', baris: b });
    },
    onError: (e) => setGalatAksi(e instanceof ApiError ? e.message : 'Gagal memperbarui status')
  });
  const keluarkan = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api(`/komunitas/${komunitasId}/members/${id}`, { method: 'DELETE', body: { reason } }),
    onSuccess: () => {
      // Hentikan dulu query turunan anggota yang sudah dihapus (idProfil jadi undefined), lalu buang cache-nya; jangan segarkan saldo.
      const idKeluar = idProfil;
      setSudahKeluar(true);
      if (idKeluar) {
        queryClient.removeQueries({ queryKey: ['staff-member-savings-balance', idKeluar] });
        queryClient.removeQueries({ queryKey: ['staff-member-points-balance', idKeluar] });
        queryClient.removeQueries({ queryKey: anggotaProfileKey(idKeluar) });
        queryClient.removeQueries({ queryKey: ['member-transactions', komunitasId, idKeluar] });
      }
      void queryClient.invalidateQueries({ queryKey: kunciAnggota(komunitasId) });
      void queryClient.invalidateQueries({ queryKey: ['komunitas-detail', komunitasId] });
      toast.success('Dikeluarkan dari komunitas ini');
      tutupAksi();
      router.replace('/app/anggota');
    },
    onError: (e) => {
      // 400/403/409 = ditolak BE (riwayat atau saldo, frame 99936); selain itu galat jaringan (frame 100057): isian dan centang tetap.
      if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 401) {
        setGalatBE(e.message);
        setAksi((a) => (a ? { ...a, jenis: 'ditolak' } : a));
      } else {
        setGalatAksi(e instanceof ApiError ? e.message : 'Gagal mengeluarkan dari komunitas');
      }
    }
  });
  const resetSandi = useMutation({
    mutationFn: (id: string) => api<MemberPasswordResetResult>(`/komunitas/${komunitasId}/members/${id}/reset-password`, { method: 'POST' }),
    onSuccess: (d) => {
      setResetBuka(false);
      setGalatReset(null);
      setHasil({ jenis: 'sandi', sandi: d.temporaryPassword });
    },
    onError: (e) => {
      setResetBuka(false);
      setGalatReset(e instanceof ApiError ? e.message : 'Gagal mengatur ulang sandi');
    }
  });
  const ubahExempt = useMutation({
    mutationFn: ({ id, exempt }: { id: string; exempt: boolean }) => api(`/komunitas/${komunitasId}/members/${id}/withdraw-exempt`, { method: 'PATCH', body: { exempt } }),
    onSuccess: (_d, v) => {
      segarkan();
      setExemptBuka(false);
      toast.success(v.exempt ? 'Ditandai sebagai anggota lama' : 'Dikembalikan sebagai anggota baru');
    },
    onError: (e) => {
      setExemptBuka(false);
      toast.error(e instanceof ApiError ? e.message : 'Gagal mengubah penanda anggota');
    }
  });
  const ubahPeran = useMutation({
    mutationFn: ({ id, role }: { id: string; role: PeranAnggota }) => api<MemberRoleChangeResult>(`/komunitas/${komunitasId}/members/${id}/role`, { method: 'PATCH', body: { role } }),
    onSuccess: (d) => {
      segarkan();
      const stafBaru = d.role !== 'ANGGOTA' ? kuotaTeks(komunitas, d.role, 1) : undefined;
      setKonfirmasiPeran(false);
      setHasil({ jenis: 'peran', dari: d.previousRole, ke: d.role, jumlah: stafBaru });
    },
    onError: (e) => {
      setKonfirmasiPeran(false);
      setGalatPeran(e instanceof ApiError ? e.message : 'Gagal mengubah peran');
    }
  });

  if (daftar.isLoading) {
    return (
      <div>
        <AppBarDetail1 judul="Profil anggota" />
        <div className="px-4">
          <MemuatBaris1 label="Memuat profil anggota" jumlah={3} tinggi={96} />
        </div>
      </div>
    );
  }
  // Halaman membuka layar ini hanya bila anggota ada di daftar komunitas; cadangan bila daftar berubah.
  if (!orang || !barisUtama) {
    return (
      <div>
        <AppBarDetail1 judul="Profil anggota" />
        <div className="px-4">
          <KeadaanGagal1 judul="Profil belum bisa dimuat" keterangan="Anggota tidak ditemukan di komunitas ini, atau sambungan terputus." onCobaLagi={() => void daftar.refetch()} />
        </div>
      </div>
    );
  }

  const nama = orang.user.name;
  const kode = barisAnggota?.memberCode ?? barisUtama.memberCode;
  const namaKomunitas = membership?.komunitasName ?? '';
  const jumlahSetoran = barisAnggota?.verifiedDepositCount ?? profil.data?.transactionCount;
  const minSetoran = barisAnggota?.withdrawMinDeposits ?? 0;
  const anggotaBaruIni = !!barisAnggota && barisAnggota.status === 'ACTIVE' ? barisAnggota.withdrawRule?.isNewMember === true : false;
  const anggotaLamaIni = !!barisAnggota && barisAnggota.status === 'ACTIVE' && barisAnggota.withdrawRule?.isNewMember === false;
  const bisaTarik = !!idProfil && !milikSendiri && adaRupiah && tabunganAktif && barisAnggota?.status === 'ACTIVE' && memberships.some((m) => m.komunitasId === komunitasId && m.role === 'PENGURUS');
  const bisaCatat = !!barisAnggota && barisAnggota.status === 'ACTIVE';
  const jumlahAktif = (p: BarisAnggota['role']) => (daftar.data?.items ?? []).filter((b) => b.role === p && b.status === 'ACTIVE').length;
  const adaRiwayat = barisUtama.role === 'ANGGOTA' && (barisAnggota?.verifiedDepositCount ?? 0) > 0;
  const perluTekan = (peran: PeranAnggota) => LABEL_PERAN[peran];

  /** Alasan tombol Nonaktifkan terkunci (pesan BE sama): diri sendiri, Pengurus atau Petugas terakhir. */
  function alasanTerkunci(b: BarisAnggota): string | undefined {
    if (milikSendiri) return `Anda tidak dapat mengubah peran ${perluTekan(b.role)} milik Anda sendiri.`;
    if (b.status !== 'ACTIVE') return undefined;
    if (b.role === 'PENGURUS' && jumlahAktif('PENGURUS') <= 1) return 'Komunitas harus punya minimal 1 Pengurus aktif. Tambahkan yang baru dulu.';
    if (b.role === 'PETUGAS' && jumlahAktif('PETUGAS') <= 1 && jumlahAktif('PENGURUS') <= 1) return 'Tidak bisa menonaktifkan petugas terakhir. Tambahkan atau aktifkan petugas baru terlebih dahulu.';
    return undefined;
  }
  const terkunci = alasanTerkunci(barisUtama);
  const resetDimatikan = komunitas?.pengurusCanResetPassword === false;
  // Atur ulang sandi hanya untuk Anggota dan Petugas lain (bukan Pengurus, bukan diri sendiri, bukan yang nonaktif).
  const bisaReset = pengurus && !milikSendiri && !nonaktifSemua && peranTertinggi !== 'PENGURUS';
  const targetReset = urut(aktifRows.filter((b) => b.role !== 'PENGURUS')) ?? barisUtama;

  const kuotaPenuhPeran = (p: PeranAnggota) => p !== peranTertinggi && kuotaPeran(komunitas, p).penuh;
  const dampakKuota = (p: PeranAnggota | null) => {
    if (!p) return 'Pilih peran baru untuk melihat dampaknya pada kuota.';
    const bagian: string[] = [];
    if (p !== 'ANGGOTA' && RANK[p] > RANK[peranTertinggi]) bagian.push(`Jumlah ${LABEL_PERAN[p]} menjadi ${kuotaTeks(komunitas, p, 1)}.`);
    if (peranTertinggi !== 'ANGGOTA' && RANK[p] < RANK[peranTertinggi]) bagian.push(`Jumlah ${LABEL_PERAN[peranTertinggi]} menjadi ${kuotaTeks(komunitas, peranTertinggi, -1)}.`);
    return bagian.join(' ') || 'Tidak ada perubahan kuota.';
  };

  function kirimNonaktif() {
    setDisentuh(true);
    if (!aksi || alasan.trim().length === 0 || alasan.trim().length > 300 || (dampak.data && !dampak.data.canDeactivate)) return;
    setGalatAksi(null);
    ubahStatus.mutate({ status: 'INACTIVE', reason: alasan.trim() });
  }
  function kirimKeluarkan() {
    setDisentuh(true);
    if (!aksi || alasan.trim().length === 0 || !mengerti) return;
    setGalatAksi(null);
    keluarkan.mutate({ id: aksi.baris.id, reason: alasan.trim() });
  }

  // Layar hasil penuh (tanpa AppBar profil): Nonaktifkan berhasil 99072, Aktifkan berhasil 99288, Atur ulang sandi hasil 250879.
  if (hasil?.jenis === 'sandi') {
    return (
      <div className="flex flex-col gap-4 px-4 pb-8 pt-4">
        <Banner1 varian="peringatan">Sandi ini hanya tampil sekali. Setelah layar ini ditutup, sandi tidak bisa dilihat ulang.</Banner1>
        <KartuHasil1
          varian="sukses"
          judul="Sandi sudah diatur ulang"
          keterangan={`Berikan sandi ini langsung ke ${nama}. Sandi hanya tampil sekali.`}
          aksi={
            <div className="flex flex-col gap-3">
              <Tombol1
                onClick={() => {
                  void navigator.clipboard?.writeText(hasil.sandi).then(() => toast.success('Sandi disalin'));
                }}
              >
                Salin sandi
              </Tombol1>
              <Tombol1 varian="garis" onClick={() => setHasil(null)}>
                Selesai
              </Tombol1>
            </div>
          }
        >
          <div className="flex flex-col gap-2">
            <BarisRincian1 label="Anggota">{nama}</BarisRincian1>
            <BarisRincian1 label="Sandi sementara">
              <span className="break-all font-mono">{hasil.sandi}</span>
            </BarisRincian1>
          </div>
        </KartuHasil1>
      </div>
    );
  }
  if (hasil?.jenis === 'nonaktif' || hasil?.jenis === 'aktif') {
    const nonaktif = hasil.jenis === 'nonaktif';
    return (
      <div className="flex flex-col gap-4 px-4 pb-8 pt-4">
        <KartuHasil1
          varian="sukses"
          judul={nonaktif ? `${nama} dinonaktifkan` : `${nama} aktif lagi`}
          keterangan={
            nonaktif
              ? 'Anggota tetap bisa masuk untuk melihat saldo & riwayat, tetapi tidak bisa bertransaksi. Setoran yang masih menunggu verifikasi tetap diproses. Riwayat dan saldo tetap tersimpan.'
              : `Akses ${LABEL_PERAN[hasil.baris.role]} di komunitas ini sudah dipulihkan. Orang ini bisa bertransaksi dan dicatatkan setoran lagi.`
          }
          aksi={
            <div className="flex flex-col gap-3">
              <Tombol1 onClick={() => router.replace('/app/anggota')}>Selesai</Tombol1>
              {nonaktif ? (
                <Tombol1
                  varian="garis"
                  className="border-[1.5px] border-daun-600"
                  disabled={ubahStatus.isPending}
                  onClick={() => {
                    ubahStatus.mutate({ status: 'ACTIVE' });
                  }}
                >
                  Urungkan
                </Tombol1>
              ) : (
                <Tombol1 varian="garis" className="border-[1.5px] border-daun-600" onClick={() => setHasil(null)}>
                  Kembali ke profil
                </Tombol1>
              )}
            </div>
          }
        >
          <div className="flex flex-col gap-2">
            <BarisRincian1 label="Status">{nonaktif ? 'Nonaktif' : 'Aktif'}</BarisRincian1>
            {nonaktif && adaRupiah && tabunganAktif && saldoTabungan.data ? <BarisRincian1 label="Saldo tabungan">{rupiah1(saldoTabungan.data.balance)}</BarisRincian1> : null}
            {!nonaktif && adaPoin && saldoPoin.data ? <BarisRincian1 label="Poin">{formatNumber(saldoPoin.data.balance)} pts</BarisRincian1> : null}
            {galatAksi ? <Banner1 varian="galat">{galatAksi}</Banner1> : null}
          </div>
        </KartuHasil1>
      </div>
    );
  }

  // Ubah peran (100150) dan hasilnya (100478): layar penuh dengan AppBar "Ubah peran".
  if (ubahPeranBuka) {
    if (hasil?.jenis === 'peran') {
      return (
        <div>
          <AppBarDetail1 judul="Ubah peran" onKembali={() => { setUbahPeranBuka(false); setHasil(null); setPilihPeran(null); }} />
          <div className="flex flex-col gap-3 px-4 pb-8 pt-1">
            <KartuHasil1
              varian="sukses"
              judul="Peran sudah diubah"
              keterangan={`${nama} sekarang ${LABEL_PERAN[hasil.ke]}. Saldo dan riwayatnya tidak berubah.`}
              aksi={
                <div className="flex flex-col gap-3">
                  <Tombol1
                    onClick={() => {
                      setUbahPeranBuka(false);
                      setHasil(null);
                      setPilihPeran(null);
                    }}
                  >
                    Kembali ke profil
                  </Tombol1>
                  <Tombol1 varian="garis" onClick={() => router.replace('/app/anggota')}>
                    Ke daftar anggota
                  </Tombol1>
                </div>
              }
            >
              <div className="flex flex-col gap-2">
                <BarisRincian1 label="Nama">{nama}</BarisRincian1>
                <BarisRincian1 label="Peran lama">{LABEL_PERAN[hasil.dari]}</BarisRincian1>
                <BarisRincian1 label="Peran baru">{LABEL_PERAN[hasil.ke]}</BarisRincian1>
                {hasil.jumlah ? <BarisRincian1 label={`Jumlah ${LABEL_PERAN[hasil.ke]} sekarang`}>{hasil.jumlah}</BarisRincian1> : null}
              </div>
            </KartuHasil1>
          </div>
        </div>
      );
    }
    const penuhTerpilih = URUTAN_PERAN.find((p) => kuotaPenuhPeran(p) && p !== 'ANGGOTA');
    const baik = pilihPeran !== null && pilihPeran !== peranTertinggi && !kuotaPenuhPeran(pilihPeran) && !milikSendiri && !nonaktifSemua;
    const turun = pilihPeran !== null && RANK[pilihPeran] < RANK[peranTertinggi];
    return (
      <div>
        <AppBarDetail1
          judul="Ubah peran"
          onKembali={() => {
            setUbahPeranBuka(false);
            setPilihPeran(null);
            setGalatPeran(null);
          }}
        />
        <div className="flex flex-col gap-3 px-4 pb-8 pt-1">
          <div className="flex items-center gap-3 rounded-r1-20 border border-pasir-200 bg-kartu p-3">
            <AvatarInisial1 nama={nama} ukuran={48} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-bold text-tinta-900">{nama}</p>
              <p className="truncate text-sm text-tinta-500">
                {[kode, `peran sekarang ${LABEL_PERAN[peranTertinggi]}`].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          <h2 className="text-base font-bold text-tinta-900">Pilih peran baru</h2>
          <div role="radiogroup" aria-label="Pilih peran baru" className="flex flex-col gap-3">
            {URUTAN_PERAN.map((p) => {
              const sekarang = p === peranTertinggi;
              const penuh = kuotaPenuhPeran(p);
              const dipilih = pilihPeran === p;
              const lencana = URUTAN_PERAN.filter((x) => RANK[x] <= RANK[p]);
              return (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={dipilih}
                  aria-disabled={sekarang || penuh || undefined}
                  disabled={sekarang || penuh}
                  onClick={() => {
                    setPilihPeran(p);
                    setGalatPeran(null);
                  }}
                  className={cn(
                    'flex flex-col gap-1 rounded-r1-20 border-[1.5px] px-3.5 pb-3.5 pt-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                    sekarang || penuh ? 'border-pasir-200 bg-krem-50' : dipilih ? 'border-daun-600 bg-daun-100' : 'border-pasir-200 bg-kartu'
                  )}
                >
                  <span className="flex h-11 items-center gap-2">
                    <span className="flex min-w-0 flex-1 items-center gap-3 px-1">
                      <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[2.5px] border-tinta-500', sekarang ? 'bg-krem-200' : 'bg-kartu')}>
                        {/* Radio peran saat ini KOSONG (node 102118: titik tersembunyi); lencana "Peran saat ini" menandainya. Titik hanya untuk pilihan baru. */}
                        {dipilih && !sekarang ? <span className="h-3.5 w-3.5 rounded-full bg-daun-600" /> : null}
                      </span>
                      <span className="text-base font-bold text-tinta-900">{LABEL_PERAN[p]}</span>
                    </span>
                    {sekarang ? <span className="inline-flex h-[27px] items-center rounded-full bg-krem-200 px-3 text-sm font-bold text-tinta-500">Peran saat ini</span> : null}
                    {penuh ? <span className="inline-flex h-[27px] items-center rounded-full bg-krem-200 px-3 text-sm font-bold text-tinta-500">Kuota penuh</span> : null}
                  </span>
                  <span className="flex flex-col gap-1.5 pl-10">
                    <span className="flex flex-wrap gap-1.5">
                      {lencana.map((x) => (
                        <LencanaPeran1 key={x} peran={x} />
                      ))}
                    </span>
                    <span className="text-sm text-tinta-500">{penuh ? `${kuotaPeran(komunitas, p).terpakai} ${HAK_PERAN[p]}` : HAK_PERAN[p]}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {penuhTerpilih ? (
            <Banner1 varian="galat">{`${kuotaPeran(komunitas, penuhTerpilih).teks}. Nonaktifkan seorang ${LABEL_PERAN[penuhTerpilih]} atau naikkan kuota lewat Atur, lalu coba lagi.`}</Banner1>
          ) : null}
          {milikSendiri ? <Banner1 varian="galat">{`Anda tidak dapat mengubah peran ${LABEL_PERAN[peranTertinggi]} milik Anda sendiri.`}</Banner1> : null}
          {nonaktifSemua ? <Banner1 varian="galat">Anggota ini sedang nonaktif. Aktifkan dulu sebelum mengubah peran.</Banner1> : null}
          {galatPeran ? <Banner1 varian="galat">{galatPeran}</Banner1> : null}
          <div className="flex flex-col gap-3 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-tinta-900">Kuota peran</h3>
              <Tombol1 varian="garis" className="w-auto px-7" onClick={() => router.push('/app/kelola/pengaturan')}>
                Atur
              </Tombol1>
            </div>
            {(['PETUGAS', 'PENGURUS'] as const).map((p) => {
              const maks = p === 'PETUGAS' ? komunitas?.maxPetugas : komunitas?.maxPengurus;
              const n = p === 'PETUGAS' ? komunitas?.petugasCount : komunitas?.pengurusCount;
              return (
                <div key={p} className="flex flex-col gap-1.5">
                  <p className="text-[15px] font-bold text-tinta-900">{typeof n === 'number' ? `${LABEL_PERAN[p]} ${formatNumber(n)} ${typeof maks === 'number' ? `dari ${formatNumber(maks)}` : '(tanpa batas)'}` : `${LABEL_PERAN[p]}`}</p>
                  {typeof n === 'number' && typeof maks === 'number' && maks > 0 ? (
                    <div className="h-2.5 w-full overflow-hidden rounded-[5px] bg-krem-200">
                      <div className="h-full bg-daun-600" style={{ width: `${Math.min(100, Math.round((n / maks) * 100))}%` }} />
                    </div>
                  ) : null}
                </div>
              );
            })}
            <p className="text-sm font-bold text-hutan-700">{dampakKuota(pilihPeran)}</p>
          </div>
          <Tombol1 disabled={!baik} onClick={() => setKonfirmasiPeran(true)}>
            Lanjut
          </Tombol1>
          <Tombol1
            varian="garis"
            onClick={() => {
              setUbahPeranBuka(false);
              setPilihPeran(null);
              setGalatPeran(null);
            }}
          >
            Batal
          </Tombol1>
        </div>
        <DialogKonfirmasi1
          sejajar
          aksiBahaya={turun}
          buka={konfirmasiPeran && !!pilihPeran}
          onTutup={() => setKonfirmasiPeran(false)}
          judul={
            !pilihPeran
              ? ''
              : turun
                ? `Turunkan ${nama} menjadi ${LABEL_PERAN[pilihPeran]}?`
                : `Jadikan ${nama} ${LABEL_PERAN[pilihPeran]}?`
          }
          isi={
            !pilihPeran
              ? ''
              : turun
                ? `${nama} ${peranTertinggi === 'PETUGAS' ? 'tidak bisa lagi mencatat atau memverifikasi setoran. Setoran yang menunggu tetap diproses Pengurus.' : 'tidak lagi bisa mengelola komunitas ini. Saldo dan riwayat tidak berubah.'} ${LABEL_PERAN[peranTertinggi]} menjadi ${kuotaTeks(komunitas, peranTertinggi, -1)}.`
                : pilihPeran === 'PENGURUS'
                  ? `${nama} mendapat hak penuh, termasuk mengubah peran dan kuota. Saldo dan riwayat tidak berubah. Pengurus menjadi ${kuotaTeks(komunitas, 'PENGURUS', 1)}.`
                  : `Peran ${LABEL_PERAN[peranTertinggi]} diganti menjadi ${LABEL_PERAN[pilihPeran]}. Saldo dan riwayat tidak berubah. Jumlah ${LABEL_PERAN[pilihPeran]} menjadi ${kuotaTeks(komunitas, pilihPeran, 1)}.`
          }
          labelYa={turun ? 'Ya, turunkan' : 'Ya, ubah'}
          labelBatal="Batal"
          sibuk={ubahPeran.isPending}
          onYa={() => pilihPeran && ubahPeran.mutate({ id: barisUtama.id, role: pilihPeran })}
        />
      </div>
    );
  }

  const pakaiRupiahKartu = adaRupiah && tabunganAktif && !stafSaja;
  const adaKartuAngka = !stafSaja;
  const riwayatTampil = riwayat.data?.items ?? [];

  // Aksi yang tidak ada di frame 98270/98768/99598 tetapi fungsinya dipertahankan: ditempatkan di bawah konten tab/kartu info.
  const tombolReset = (
    <>
      {!nonaktifSemua && bisaReset ? (
      <>
        <Tombol1
          varian="garis"
          disabled={resetDimatikan}
          aria-describedby={resetDimatikan ? 'bantuan-reset-sandi' : undefined}
          onClick={() => {
            setGalatReset(null);
            setResetBuka(true);
          }}
        >
          Atur ulang sandi
        </Tombol1>
        {resetDimatikan ? (
          <p id="bantuan-reset-sandi" className="-mt-1 text-center text-sm text-tinta-500">
            Atur ulang sandi dimatikan di Pengaturan komunitas.
          </p>
        ) : null}
      </>
    ) : null}
    </>
  );
  const tombolCatat =
    !nonaktifSemua && (bisaCatat || bisaTarik) ? (
      <div className="flex flex-col gap-3">
        {bisaCatat ? (
          <Tombol1
            onClick={() => {
              saveScannedMember({ membershipId: barisAnggota!.id, memberCode: barisAnggota!.memberCode, komunitasName: membership?.komunitasName ?? '', isGuest: false, name: nama, rtRw: barisAnggota!.rtRw });
              router.push('/app/pendataan/catat');
            }}
          >
            Catat setoran untuk anggota ini
          </Tombol1>
        ) : null}
        {bisaTarik ? (
          <Tombol1 varian="garis" onClick={() => router.push(`/app/pendataan/penarikan?anggota=${idProfil}`)}>
            Catat penarikan
          </Tombol1>
        ) : null}
      </div>
    ) : null;

  return (
    <div>
      <AppBarDetail1 judul="Profil anggota" />
      <div className="flex flex-col gap-3 px-4 pb-8 pt-1">
        {nonaktifSemua ? (
          <Banner1 varian="peringatan">
            {`Anggota ini nonaktif. Anggota tetap bisa masuk untuk melihat saldo & riwayat, tetapi tidak bisa bertransaksi.${pakaiRupiahKartu && saldoTabungan.data ? ` Saldo ${rupiah1(saldoTabungan.data.balance)} dan riwayat tetap tersimpan.` : ' Riwayat tetap tersimpan.'}`}
          </Banner1>
        ) : null}
        {galatReset ? <Banner1 varian="galat">{galatReset}</Banner1> : null}

        {/* Kartu profil (98478): putih radius 20 bergaris pasir, padding 16, jarak 12. */}
        <div className="flex flex-col gap-3 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
          <div className="flex items-center gap-3.5">
            <AvatarInisial1 nama={nama} ukuran={64} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="break-words text-xl font-bold leading-6 text-tinta-900">{nama}</p>
              <p className="text-sm text-tinta-500">{[kode, namaKomunitas].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Lencana1 varian={nonaktifSemua ? 'ditolak' : 'terverifikasi'}>{nonaktifSemua ? 'Nonaktif' : 'Aktif'}</Lencana1>
            {URUTAN_PERAN.filter((p) => (nonaktifSemua ? baris.map((b) => b.role) : orang.peranAktif).includes(p)).map((p) => (
              <LencanaPeran1 key={p} peran={p} className="h-[27px]" />
            ))}
            {anggotaLamaIni ? <Lencana1 varian="menunggu">Anggota lama</Lencana1> : null}
            {anggotaBaruIni || (nonaktifSemua && barisAnggota?.withdrawRule?.isNewMember) ? <Lencana1>Anggota baru</Lencana1> : null}
          </div>
        </div>

        {adaKartuAngka ? (
          <div className="flex gap-2">
            {pakaiRupiahKartu ? <KartuAngka1 label="Saldo" nilai={saldoTabungan.data ? rupiah1(saldoTabungan.data.balance) : '-'} sub="tabungan" /> : null}
            {adaPoin ? <KartuAngka1 label="Poin" nilai={saldoPoin.data ? formatNumber(saldoPoin.data.balance) : '-'} sub="pts" /> : null}
            <KartuAngka1 label="Setoran" nilai={typeof jumlahSetoran === 'number' ? formatNumber(jumlahSetoran) : '-'} sub="terverifikasi" />
          </div>
        ) : null}

        {/* Kemajuan syarat tarik (105210): hanya untuk Anggota baru; angka dari verifiedDepositCount dan withdrawMinDeposits. */}
        {anggotaBaruIni && minSetoran > 0 ? (
          <div className="flex flex-col gap-1.5 rounded-r1-16 border border-pasir-200 bg-kartu p-4">
            <p className="text-[15px] font-bold text-tinta-900">
              {formatNumber(barisAnggota?.verifiedDepositCount ?? 0)} dari {formatNumber(minSetoran)} setoran terverifikasi
            </p>
            <div
              role="progressbar"
              aria-label="Progres setoran untuk menjadi anggota lama"
              aria-valuemin={0}
              aria-valuemax={minSetoran}
              aria-valuenow={Math.min(barisAnggota?.verifiedDepositCount ?? 0, minSetoran)}
              className="h-2.5 w-full overflow-hidden rounded-[5px] bg-krem-200"
            >
              <div className="h-full rounded-[5px] bg-daun-600" style={{ width: `${Math.min(100, Math.round(((barisAnggota?.verifiedDepositCount ?? 0) / minSetoran) * 100))}%` }} />
            </div>
            <p className="text-sm text-tinta-500">{`Setoran ke-${formatNumber(minSetoran)} terverifikasi menjadikan ${nama} Anggota lama.`}</p>
          </div>
        ) : null}

        {/* Aksi utama (frame 98270/98768/99598/105119): Nonaktif: Aktifkan. Aktif: hanya Ubah peran. Catat setoran/penarikan dan Atur ulang sandi tidak ada di frame; dipindah ke tab Riwayat dan tab Info (fungsi tetap). */}
        {nonaktifSemua ? (
          <Tombol1
            onClick={() => {
              setGalatAksi(null);
              setAksi({ jenis: 'aktif', baris: barisUtama });
            }}
          >
            Aktifkan
          </Tombol1>
        ) : (
          <>
            <Tombol1
              varian="garis"
              disabled={milikSendiri}
              aria-describedby={milikSendiri ? 'bantuan-ubah-peran' : undefined}
              onClick={() => {
                setGalatPeran(null);
                setPilihPeran(null);
                setUbahPeranBuka(true);
              }}
            >
              Ubah peran
            </Tombol1>
            {milikSendiri ? (
              <p id="bantuan-ubah-peran" className="-mt-1 text-center text-sm text-tinta-500">
                {`Anda tidak dapat mengubah peran ${LABEL_PERAN[peranTertinggi]} milik Anda sendiri.`}
              </p>
            ) : null}
          </>
        )}

        {/* Petugas dan Pengurus: kartu hak (99931) dan kartu info (99640), tanpa saldo. Anggota: tab Riwayat dan Info. */}
        {stafSaja ? (
          <>
            <div className="flex flex-col gap-1.5 rounded-r1-16 border border-pasir-200 bg-kartu p-4">
              <p className="text-base font-bold text-tinta-900">Yang bisa dilakukan {LABEL_PERAN[peranTertinggi]}</p>
              <p className="text-sm text-tinta-700">{HAK_PERAN[peranTertinggi]}</p>
            </div>
            <KartuInfo1 orang={orang} kode={kode} barisAnggota={barisAnggota} peran={LABEL_PERAN[peranTertinggi]} nonaktif={nonaktifSemua} />
            {tombolReset}
          </>
        ) : (
          <>
            <TabSub1 label="Profil anggota" nilai={tab} onUbah={setTab} besar pilihan={[{ id: 'riwayat', label: 'Riwayat' }, { id: 'info', label: 'Info' }]} />
            {tab === 'riwayat' ? (
              <>
                <h2 className="text-base font-bold text-tinta-900">{riwayatTampil.length > 0 ? `${formatNumber(riwayatTampil.length)} setoran ${semuaRiwayat ? '' : 'terbaru'}`.trim() : 'Setoran terbaru'}</h2>
                {riwayat.isLoading ? (
                  <MemuatBaris1 label="Memuat riwayat setoran" jumlah={3} tinggi={62} />
                ) : riwayatTampil.length === 0 ? (
                  <p className="rounded-r1-20 border border-pasir-200 bg-kartu p-4 text-sm text-tinta-500">Belum ada setoran.</p>
                ) : (
                  <div className="flex flex-col rounded-r1-20 border border-pasir-200 bg-kartu px-4 py-1">
                    {riwayatTampil.map((t, i) => (
                      <div key={t.id} className={cn('flex items-center justify-between gap-3 py-3', i < riwayatTampil.length - 1 && 'border-b border-pasir-200')}>
                        <div className="min-w-0">
                          <p className="truncate text-[15px] font-bold text-tinta-900">
                            {wasteTypeLabel(t)} · {formatKg(t.totalWeightKg)} kg
                          </p>
                          <p className="text-sm text-tinta-500">{new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).format(depositDate(t))}</p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-0.5">
                          {t.status !== 'VERIFIED' ? (
                            <Lencana1 varian={t.status === 'REJECTED' ? 'ditolak' : 'menunggu'}>{t.status === 'REJECTED' ? 'Ditolak' : 'Menunggu'}</Lencana1>
                          ) : (
                            <>
                              {adaRupiah ? <p className="text-[15px] font-bold text-tinta-900">{rupiah1(t.rupiahValue ?? t.totalValue)}</p> : null}
                              {adaPoin ? <p className="text-sm text-tinta-500">{formatNumber(t.pointsAwarded)} pts</p> : null}
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {/* Tautan "Tampilkan semua (N)" (98557): N = total setoran anggota dari BE; muncul bila ada yang belum terlihat. */}
                {!riwayat.isLoading && riwayat.data && (semuaRiwayat || riwayat.data.total > riwayatTampil.length) ? (
                  <button
                    type="button"
                    onClick={() => setSemuaRiwayat((v) => !v)}
                    className="inline-flex h-11 min-w-[44px] items-center self-start px-3 text-sm font-bold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                  >
                    {semuaRiwayat ? 'Tampilkan lebih sedikit' : `Tampilkan semua (${formatNumber(riwayat.data.total)})`}
                  </button>
                ) : null}
                {tombolCatat}
              </>
            ) : (
              <>
                <KartuInfo1 orang={orang} kode={kode} barisAnggota={barisAnggota} peran="Anggota" nonaktif={nonaktifSemua} penanda={anggotaLamaIni ? 'Anggota lama' : anggotaBaruIni ? 'Anggota baru' : undefined} />
                {/* Ubah manual lama/baru (keputusan pemilik 11 Des, bukan keanggotaan sendiri): PATCH withdraw-exempt. */}
                {barisAnggota && barisAnggota.status === 'ACTIVE' && !milikSendiri ? (
                  <Tombol1 varian="garis" onClick={() => setExemptBuka(true)}>
                    {barisAnggota.withdrawExempt ? 'Kembalikan ke anggota baru' : 'Tandai sebagai anggota lama'}
                  </Tombol1>
                ) : null}
                {tombolReset}
              </>
            )}
          </>
        )}

        {/* Zona berisiko (98698): krem merah muda bergaris merah, radius 20, padding 16. */}
        <div className="flex flex-col gap-2.5 rounded-r1-20 border border-bahaya-300 bg-bahaya-50 p-4">
          <h2 className="text-base font-bold text-bahaya-600">Zona berisiko</h2>
          <p className="text-sm text-tinta-900">
            {nonaktifSemua
              ? adaRiwayat
                ? 'Keluarkan nonaktif: Ada riwayat setoran; anggota nonaktif tetap tersimpan.'
                : 'Keluarkan: keanggotaan dihapus permanen bila belum ada riwayat dan saldo.'
              : adaRiwayat
                ? 'Nonaktifkan: anggota tetap bisa masuk melihat saldo & riwayat, tetapi tidak bisa bertransaksi. Keluarkan nonaktif: Ada riwayat setoran; gunakan Nonaktifkan.'
                : 'Nonaktifkan: anggota tetap bisa masuk melihat saldo & riwayat, tetapi tidak bisa bertransaksi. Keluarkan: keanggotaan dihapus permanen bila belum ada riwayat dan saldo.'}
          </p>
          {terkunci && !nonaktifSemua ? <p className="text-sm text-tinta-500">{terkunci}</p> : null}
          <div className="flex gap-3">
            {nonaktifSemua ? null : (
              <Tombol1
                varian="bahaya"
                className="flex-1 px-4"
                disabled={!!terkunci}
                onClick={() => {
                  setGalatAksi(null);
                  setAksi({ jenis: 'nonaktif', baris: barisUtama });
                }}
              >
                Nonaktifkan
              </Tombol1>
            )}
            <Tombol1
              varian="garis"
              className={cn('flex-1 px-4', (adaRiwayat || !!terkunci) && 'bg-krem-200 text-tinta-500')}
              disabled={adaRiwayat || !!terkunci}
              onClick={() => {
                setGalatAksi(null);
                setGalatBE(null);
                setAksi({ jenis: 'keluarkan', baris: barisUtama });
              }}
            >
              Keluarkan
            </Tombol1>
          </div>
        </div>
      </div>

      {/* Sheet / Aksi risiko Nonaktifkan (101643, alasan kosong 101710). */}
      <SheetBawah1 rapat buka={aksi?.jenis === 'nonaktif'} onTutup={tutupAksi} judul={`Nonaktifkan ${nama}?`}>
        <div className="flex flex-col gap-2.5 rounded-r1-16 bg-krem-50 p-3.5">
          {dampak.data && !dampak.data.canDeactivate ? (
            <DampakBaris1 jenis="bahaya">{dampak.data.reason ?? `Ada ${formatNumber(dampak.data.pendingWithdrawals)} pengajuan pencairan menunggu. Selesaikan dulu sebelum menonaktifkan.`}</DampakBaris1>
          ) : null}
          <DampakBaris1 jenis="bahaya">Anggota tetap bisa masuk untuk melihat saldo & riwayat, tetapi tidak bisa bertransaksi.</DampakBaris1>
          <DampakBaris1 jenis="aman">
            {dampak.data && dampak.data.pendingDeposits > 0 ? `${formatNumber(dampak.data.pendingDeposits)} setoran yang masih menunggu verifikasi tetap diproses.` : 'Setoran yang masih menunggu verifikasi tetap diproses.'}
          </DampakBaris1>
          <DampakBaris1 jenis="info">
            {dampak.data && adaRupiah && tabunganAktif ? `Saldo ${rupiah1(dampak.data.balance)} dan riwayat setoran tetap tersimpan. Bisa diaktifkan lagi kapan saja.` : 'Riwayat setoran tetap tersimpan. Bisa diaktifkan lagi kapan saja.'}
          </DampakBaris1>
        </div>
        <FieldAlasan1 id="alasan-nonaktif" label="Alasan (wajib)" nilai={alasan} onUbah={setAlasan} placeholder="Tulis alasan singkat" bantuan="Contoh: pindah rumah atau tidak lagi aktif." galat={disentuh && alasan.trim().length === 0 ? 'Alasan wajib diisi' : alasan.trim().length > 300 ? 'Alasan maksimal 300 karakter' : null} />
        {galatAksi ? <Banner1 varian="galat">{galatAksi}</Banner1> : null}
        <div className="flex gap-2.5">
          <Tombol1 varian="garis" className="flex-1 px-4" onClick={tutupAksi}>
            Batal
          </Tombol1>
          <Tombol1 varian="bahaya" className="flex-1 border-bahaya-600 bg-bahaya-600 px-4 text-white hover:bg-bahaya-600" disabled={ubahStatus.isPending || (!!dampak.data && !dampak.data.canDeactivate)} onClick={kirimNonaktif}>
            Nonaktifkan
          </Tombol1>
        </div>
      </SheetBawah1>

      {/* Sheet / Aksi risiko Keluarkan (101786): centang "Saya mengerti". */}
      <SheetBawah1 rapat buka={aksi?.jenis === 'keluarkan'} onTutup={tutupAksi} judul={`Keluarkan ${nama}?`}>
        <div className="flex flex-col gap-2.5 rounded-r1-16 bg-krem-50 p-3.5">
          <DampakBaris1 jenis="bahaya">{`Keanggotaan dihapus permanen${baris.length > 1 ? ' untuk semua perannya' : ''}${kodeSemua ? `, termasuk kode ${kodeSemua}` : ''}.`}</DampakBaris1>
          <DampakBaris1 jenis="bahaya">Tindakan ini tidak bisa dibatalkan dari aplikasi.</DampakBaris1>
          <DampakBaris1 jenis="aman">Akun orang ini tidak dihapus.</DampakBaris1>
          <DampakBaris1 jenis="info">Bisa dikeluarkan karena belum ada riwayat setoran atau pesanan Pasar. Anggota yang punya riwayat harus dinonaktifkan.</DampakBaris1>
        </div>
        <FieldAlasan1 id="alasan-keluarkan" label="Alasan (wajib)" nilai={alasan} onUbah={setAlasan} placeholder="Tulis alasan singkat" bantuan="Contoh: salah daftar atau data ganda." galat={disentuh && alasan.trim().length === 0 ? 'Alasan wajib diisi' : null} />
        <button
          type="button"
          role="checkbox"
          aria-checked={mengerti}
          onClick={() => setMengerti((v) => !v)}
          className={cn('flex min-h-[68px] items-center gap-1 rounded-r1-16 border py-2 pl-1 pr-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', mengerti ? 'border-daun-600 bg-daun-100' : 'border-pasir-200 bg-kartu')}
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center">
            <span className={cn('flex h-[26px] w-[26px] items-center justify-center rounded-lg border-2', mengerti ? 'border-daun-600 bg-daun-600 text-white' : 'border-tinta-500 bg-kartu')}>
              {mengerti ? <Check className="h-[18px] w-[18px]" aria-hidden="true" /> : null}
            </span>
          </span>
          <span className="text-[15px] font-bold text-tinta-900">Saya mengerti ini tidak bisa dibatalkan</span>
        </button>
        {disentuh && !mengerti ? (
          <p role="alert" className="-mt-1 text-sm font-bold text-bahaya-600">
            Centang dulu untuk melanjutkan.
          </p>
        ) : null}
        {galatAksi ? <Banner1 varian="galat">{`${nama} belum dikeluarkan. ${galatAksi}`}</Banner1> : null}
        <div className="flex gap-2.5">
          <Tombol1 varian="garis" className="flex-1 px-4" onClick={tutupAksi}>
            Batal
          </Tombol1>
          <Tombol1 varian="bahaya" className="flex-1 border-bahaya-600 bg-bahaya-600 px-4 text-white hover:bg-bahaya-600" disabled={keluarkan.isPending} onClick={kirimKeluarkan}>
            Keluarkan
          </Tombol1>
        </div>
      </SheetBawah1>

      {/* Keluarkan ditolak (101957): pesan BE apa adanya, lalu "Nonaktifkan saja". */}
      <SheetBawah1 rapat buka={aksi?.jenis === 'ditolak'} onTutup={tutupAksi} judul={`${nama} tidak bisa dikeluarkan`}>
        <div className="flex flex-col gap-2.5">
          <Banner1 varian="galat">{galatBE ?? 'Keanggotaan ini tidak bisa dikeluarkan. Nonaktifkan saja agar data historis tetap aman.'}</Banner1>
          <Banner1 varian="info">
            {`${nama} punya ${formatNumber(jumlahSetoran ?? 0)} setoran terverifikasi. Nonaktifkan membuat anggota tetap bisa masuk untuk melihat saldo & riwayat tetapi tidak bisa bertransaksi; riwayat${dampak.data && adaRupiah && tabunganAktif ? ` dan saldo ${rupiah1(dampak.data.balance)}` : ''} tetap tersimpan.`}
          </Banner1>
        </div>
        <div className="flex gap-2.5">
          <Tombol1 varian="garis" className="flex-1 px-4" onClick={tutupAksi}>
            Tutup
          </Tombol1>
          <Tombol1
            className="h-12 flex-1 px-4"
            onClick={() => {
              if (!aksi) return;
              setAlasan('');
              setDisentuh(false);
              setAksi({ jenis: 'nonaktif', baris: aksi.baris });
            }}
          >
            Nonaktifkan saja
          </Tombol1>
        </div>
      </SheetBawah1>

      {/* Aktifkan konfirmasi (99119). */}
      <DialogKonfirmasi1
        sejajar
        buka={aksi?.jenis === 'aktif'}
        onTutup={tutupAksi}
        judul={`Aktifkan ${nama} sebagai ${aksi ? LABEL_PERAN[aksi.baris.role] : ''}?`}
        isi={
          <>
            {`Akses ${aksi ? LABEL_PERAN[aksi.baris.role] : ''} di komunitas ini dipulihkan.`}
            {galatAksi ? <span className="mt-2 block font-bold text-bahaya-600">{galatAksi}</span> : null}
          </>
        }
        labelYa="Ya, aktifkan"
        labelBatal="Batal"
        sibuk={ubahStatus.isPending}
        onYa={() => aksi && ubahStatus.mutate({ status: 'ACTIVE' })}
      />

      {/* Atur ulang sandi konfirmasi (250847). */}
      <DialogKonfirmasi1
        sejajar
        buka={resetBuka}
        onTutup={() => setResetBuka(false)}
        judul={`Atur ulang sandi ${nama}?`}
        isi="Sandi lama tidak bisa dipakai lagi. Anggota harus mengganti sandi sementara saat masuk. Semua perangkat anggota ini akan keluar."
        labelYa="Atur ulang sandi"
        labelBatal="Batal"
        sibuk={resetSandi.isPending}
        onYa={() => resetSandi.mutate(targetReset.id)}
      />

      {/* Penanda anggota lama/baru manual. */}
      <DialogKonfirmasi1
        sejajar
        buka={exemptBuka}
        onTutup={() => setExemptBuka(false)}
        judul={barisAnggota?.withdrawExempt ? `Kembalikan ${nama} ke anggota baru?` : `Tandai ${nama} sebagai anggota lama?`}
        isi={
          barisAnggota?.withdrawExempt
            ? `${nama} kembali mengikuti syarat jumlah setoran terverifikasi sebelum menarik tabungan.`
            : `${nama} dianggap anggota lama dan tidak lagi terkena syarat jumlah setoran sebelum menarik tabungan. Perubahan ini dicatat.`
        }
        labelYa="Ya, ubah"
        labelBatal="Batal"
        sibuk={ubahExempt.isPending}
        onYa={() => barisAnggota && ubahExempt.mutate({ id: barisAnggota.id, exempt: !barisAnggota.withdrawExempt })}
      />
    </div>
  );
}

/** Kartu info (99071 dan 99640): Email, Kode anggota, Wilayah, Bergabung sejak, Peran, Penanda, Status. */
function KartuInfo1({ orang, kode, barisAnggota, peran, nonaktif, penanda }: { orang: { user: BarisAnggota['user']; joinedAt: string }; kode?: string | null; barisAnggota?: BarisAnggota; peran: string; nonaktif: boolean; penanda?: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-r1-16 border border-pasir-200 bg-kartu p-4">
      <BarisInfo1 label="Email" nilai={orang.user.email} />
      {kode ? <BarisInfo1 label="Kode anggota" nilai={kode} /> : null}
      {barisAnggota?.rtRw ? <BarisInfo1 label="Wilayah" nilai={barisAnggota.rtRw} /> : null}
      <BarisInfo1 label="Bergabung sejak" nilai={new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(orang.joinedAt))} />
      <BarisInfo1 label="Peran" nilai={peran} />
      {penanda ? <BarisInfo1 label="Penanda" nilai={penanda} /> : null}
      <BarisInfo1 label="Status" nilai={nonaktif ? 'Nonaktif' : 'Aktif'} />
    </div>
  );
}

/** Teks "n dari maks" untuk kuota staf setelah perubahan `delta`; tanpa batas ditulis jumlahnya saja. */
function kuotaTeks(d: ReturnType<typeof useKomunitasDetail>['data'], peran: PeranAnggota, delta: number): string {
  const n = peran === 'PETUGAS' ? d?.petugasCount : peran === 'PENGURUS' ? d?.pengurusCount : undefined;
  const maks = peran === 'PETUGAS' ? d?.maxPetugas : peran === 'PENGURUS' ? d?.maxPengurus : undefined;
  if (typeof n !== 'number') return '-';
  const baru = Math.max(0, n + delta);
  return typeof maks === 'number' ? `${formatNumber(baru)} dari ${formatNumber(maks)}` : formatNumber(baru);
}

/** Kelompokkan semua baris milik orang yang punya keanggotaan `id` (satu orang bisa punya baris Anggota, Petugas, Pengurus). */
function kelompokkanOrangLokal(items: BarisAnggota[], id: string) {
  const ini = items.find((b) => b.id === id);
  if (!ini) return undefined;
  const baris = items.filter((b) => b.user.id === ini.user.id);
  const anggota = baris.find((b) => b.role === 'ANGGOTA');
  return {
    userId: ini.user.id,
    user: ini.user,
    baris,
    peranAktif: Array.from(new Set(baris.filter((b) => b.status === 'ACTIVE').map((b) => b.role))),
    idAnggota: anggota?.id,
    joinedAt: baris.map((b) => b.joinedAt).sort(bandingTeks)[0]
  };
}
