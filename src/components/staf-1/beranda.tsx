'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, ChartColumn, ClipboardCheck, Coins, Info, Leaf, Package, Receipt, Settings, UserPlus, Users, UserCog, Wallet } from 'lucide-react';
import { PengurusRewardRedemptions } from '@/components/hadiah/pengurus-redemptions-section';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import { Banner1, KeadaanGagal1, KeadaanKosong1, Lencana1, Tombol1 } from '@/components/pwa-1/elemen';
import { BarisSetoran1 } from '@/components/pwa-1/baris-setoran';
import { SpandukPasang1 } from '@/components/pwa-1/pasang';
import { useActiveMembership, useBolehCatatPenarikan } from '@/hooks/use-active-membership';
import { useAntrean, usePencairanBelumAktif } from '@/hooks/use-antrean';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { depositDate, isSameDay } from '@/lib/contribution';
import { bagianWib, formatDate, formatKg, formatNumber } from '@/lib/format';
import { ApiError } from '@/lib/api-client';
import { WAITING_POLL_MS } from '@/lib/query-keys';
import type { CashSettlementEntry, PaginatedData, SettlementCandidate, WasteCatalogItemSummary, WasteTransactionSummary } from '@green-community/types';
import { initialsOf } from '@/lib/utils';
import { rupiah1 } from '@/components/anggota-1/umum';
import { KartuOlahanBeranda1 } from './olahan';
import { KartuProduksiOlahanBeranda1 } from './olahan-pengurus';
import { AngkaHero1, BarisAntrean1, HeroStaf1, JudulBlok1, SapaanStaf1, UbinPintasan1, tanggalLokal1 } from './umum';

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function tanggalPanjang1(d: Date): string {
  // Tanggal WIB, bukan tanggal lokal proses (server Next bisa UTC; lewat tengah malam WIB tanggalnya berbeda).
  const w = bagianWib(d);
  return `${HARI[w.hari]}, ${w.tanggal} ${BULAN[w.bulan].slice(0, 3)} ${w.tahun}`;
}

/** "Diubah 17 Nov" (frame 76996, ubin Daftar harga). */
function tanggalPendekId1(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso));
}

/**
 * Kartu "Langkah awal" (Pengurus 1.0 Home / Komunitas baru 77958): tiga langkah (katalog, profil, ajak warga) dengan bilah kemajuan.
 * Status langkah dari data nyata: katalog (GET waste-catalog), profil (deskripsi dan foto komunitas), anggota (selalu Belum selama kartu tampil).
 */
function KartuLangkahAwal1({ adaKatalog, profilLengkap }: { adaKatalog: boolean; profilLengkap: boolean }) {
  const router = useRouter();
  const langkah = [
    { judul: 'Tambah item katalog di Harga dan Poin', selesai: adaKatalog, aksi: 'Tambah item', href: '/app/daftar-harga', primer: true },
    { judul: 'Lengkapi profil komunitas (deskripsi dan foto)', selesai: profilLengkap, aksi: 'Lengkapi profil', href: '/app/kelola/pengaturan/profil', primer: true },
    { judul: 'Ajak warga bergabung', selesai: false, aksi: 'Ajak warga', href: '/app/anggota', primer: false }
  ];
  const jumlahSelesai = langkah.filter((l) => l.selesai).length;
  return (
    <section aria-label="Langkah awal" className="flex flex-col gap-[14px] rounded-r1-20 bg-kartu p-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-[17px] font-bold leading-[21px] text-tinta-900">Langkah awal</h2>
        <p className="text-sm text-tinta-500">Selesaikan tiga langkah agar siap dipakai.</p>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold text-hutan-700">{jumlahSelesai} dari 3 langkah selesai</p>
        <div role="progressbar" aria-valuemin={0} aria-valuemax={3} aria-valuenow={jumlahSelesai} aria-label="Kemajuan langkah awal" className="h-2 overflow-hidden rounded-full bg-pasir-200">
          <div className="h-full rounded-full bg-daun-600" style={{ width: `${(jumlahSelesai / 3) * 100}%` }} />
        </div>
      </div>
      {langkah.map((l, i) => (
        <div key={l.judul} className="flex flex-col gap-3 rounded-r1-16 bg-krem-50 p-3">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${l.selesai ? 'bg-daun-600 text-white' : 'bg-kartu text-tinta-900'}`}>
              {l.selesai ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="text-[15px] font-bold leading-[19px] text-tinta-900">{l.judul}</p>
              <span>
                <Lencana1 varian={l.selesai ? 'terverifikasi' : 'menunggu'}>{l.selesai ? 'Selesai' : 'Belum'}</Lencana1>
              </span>
            </div>
          </div>
          {!l.selesai ? (
            <Tombol1 varian={l.primer ? 'primer' : 'garis'} onClick={() => router.push(l.href)}>
              {l.aksi}
            </Tombol1>
          ) : null}
        </div>
      ))}
    </section>
  );
}

/**
 * Bagian kosong Setoran (Pengurus 1.0 Komunitas baru 77958, node 79893): kartu Kosong (ikon daun, "Belum ada setoran") + tombol garis "Catat setoran pertama".
 * Tombol ke alur Catat Pengurus yang sama dengan FAB menu bawah (/app/pendataan).
 */
function KosongSetoran1() {
  const router = useRouter();
  return (
    <section aria-label="Setoran" className="flex flex-col gap-3">
      <KeadaanKosong1 judul="Belum ada setoran" keterangan="Sesi terakhir dan grafik muncul setelah warga mulai menyetor." ikon={<Leaf className="h-6 w-6 text-daun-600" />} />
      <Tombol1 varian="garis" onClick={() => router.push('/app/pendataan')}>
        Catat setoran pertama
      </Tombol1>
    </section>
  );
}

function MemuatBeranda1() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">Memuat beranda</span>
      <div className="h-[260px] rounded-b-r1-28 bg-hutan-900/90 motion-safe:animate-pulse" />
      <div className="flex flex-col gap-3 px-4">
        <div className="h-[88px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />
        <div className="h-[160px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />
      </div>
    </div>
  );
}

/** Daftar setoran komunitas: dipakai bersama Beranda Petugas (hari ini, setoran terakhir) dan hitungan antrean. */
function useSetoranKomunitas(aktif: boolean) {
  const api = useApi();
  const { membership } = useActiveMembership();
  return useQuery({
    queryKey: ['waste-transactions', membership?.komunitasId, 'recent'],
    queryFn: () => api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', { query: { komunitasId: membership?.komunitasId, page: 1, pageSize: 100 } }),
    enabled: !!membership?.komunitasId && aktif
  });
}

/** Jumlah setoran SUBMITTED; kunci sama dengan lencana menu bawah dan antrean Pengurus sehingga satu permintaan dipakai bersama. */
function useJumlahMenunggu(aktif: boolean) {
  const api = useApi();
  const { membership } = useActiveMembership();
  return useQuery({
    queryKey: ['riwayat-setoran', membership?.membershipId, 'menunggu-jumlah'],
    queryFn: () => api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', { query: { komunitasId: membership?.komunitasId, status: 'SUBMITTED', pageSize: 1 } }),
    enabled: !!membership?.komunitasId && aktif,
    refetchInterval: WAITING_POLL_MS
  });
}

// Avatar Setoran terakhir (Petugas 1.0 node 44782, 44793, 44804): tiga pasangan latar dan teks bergantian.
const AVATAR_TERAKHIR = ['bg-daun-100 text-hutan-900', 'bg-langit-100 text-langit-700', 'bg-limau-100 text-limau-900'];

function SetoranTerakhir1({ items, mode }: { items: WasteTransactionSummary[]; mode: WasteTransactionSummary['rewardDisplay'] | undefined }) {
  const router = useRouter();
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <div className="flex min-h-11 items-center justify-between">
        <JudulBlok1>Setoran terakhir</JudulBlok1>
        <Link href="/app/verifikasi" className="inline-flex min-h-11 items-center px-1 text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
          Lihat semua
        </Link>
      </div>
      {items.map((t, i) => {
        const rupiah = showsRupiah(mode ?? t.rewardDisplay) ? t.totalValue : null;
        const poin = showsPoints(mode ?? t.rewardDisplay) && t.status === 'VERIFIED' ? `${formatNumber(t.pointsAwarded)} poin` : null;
        const nama = t.anggotaName ?? 'Anggota';
        return (
          <BarisSetoran1
            key={t.id}
            nama={nama}
            avatar={{ inisial: initialsOf(nama), kelas: AVATAR_TERAKHIR[i % AVATAR_TERAKHIR.length] }}
            sub={[formatDate(depositDate(t)), `${formatKg(t.totalWeightKg)} kg`, poin].filter(Boolean).join(' · ')}
            nilai={rupiah !== null && rupiah !== undefined ? rupiah1(Number(rupiah)) : null}
            lencana={{ label: t.status === 'VERIFIED' ? 'Terverifikasi' : t.status === 'REJECTED' ? 'Ditolak' : 'Menunggu verifikasi', varian: t.status === 'VERIFIED' ? 'terverifikasi' : t.status === 'REJECTED' ? 'ditolak' : 'menunggu' }}
            ariaLabel={`Setoran ${nama}, ${formatKg(t.totalWeightKg)} kg`}
            onKlik={() => router.push('/app/verifikasi')}
          />
        );
      })}
    </section>
  );
}

/**
 * Beranda Petugas 1.0 (Home 32965, Rupiah saja 44957, Poin saja 44814, Memuat 33081, Gagal 33130). Angka dari setoran komunitas (waste-transactions);
 * kartu Sesi berjalan (draf) tidak ada di BE, jadi tidak ditampilkan (BUTUH BE). Kartu Hasil olahan ringkas (147528) dari modul processing;
 * jalan masuk Statistik (45131) dari tautan "Lihat statistik" di kartu Ringkasan hari ini, Jenis olahan (146610) dari judul kartu Hasil olahan; Jalan pintas tetap empat ubin.
 * Blok Jelajah tidak ada di frame Home Petugas, jadi tidak ditampilkan.
 */
export function BerandaPetugas1() {
  const { membership } = useActiveMembership();
  // Catat penarikan hanya Pengurus (keputusan 2a): Petugas murni tidak melihat ubinnya.
  const bolehPenarikan = useBolehCatatPenarikan();
  const { data: komunitas } = useKomunitasDetail(membership?.komunitasId);
  const mode = komunitas?.rewardDisplay;
  const setoran = useSetoranKomunitas(true);
  const menunggu = useJumlahMenunggu(true);

  if (setoran.isError) {
    return (
      <div className="flex flex-col gap-4 px-5 pt-6">
        <KeadaanGagal1 judul="Data belum bisa dimuat" keterangan="Sesi dan setoran belum bisa diambil. Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void setoran.refetch()} />
      </div>
    );
  }
  if (setoran.isLoading || !membership) return <MemuatBeranda1 />;

  const hariIni = (setoran.data?.items ?? []).filter((t) => t.status === 'VERIFIED' && isSameDay(depositDate(t)));
  const kgHariIni = hariIni.reduce((s, t) => s + Number(t.totalWeightKg), 0);
  const wargaSetor = new Set(hariIni.map((t) => t.anggotaName).filter(Boolean)).size;
  const jumlahMenunggu = menunggu.data?.total ?? 0;
  const terakhir = (setoran.data?.items ?? []).slice(0, 3);
  const adaRupiah = mode ? showsRupiah(mode) : true;

  return (
    <div className="flex flex-col gap-4 pb-6">
      <HeroStaf1 dekor>
        <SapaanStaf1 peranLabel="Petugas" komunitas={membership.komunitasName} />
        <div className="flex flex-col">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-limau-400">Ringkasan hari ini</p>
          <p className="text-sm text-white">{tanggalPanjang1(new Date())}</p>
        </div>
        <div className="flex gap-3">
          <AngkaHero1 label="Sampah masuk" angka={formatKg(kgHariIni)} satuan="kg" ikon={<Package className="h-6 w-6" />} />
          <AngkaHero1 label="Warga setor" angka={formatNumber(wargaSetor)} ikon={<Users className="h-6 w-6" />} />
        </div>
        <p className="text-sm text-hutan-100">Hanya setoran terverifikasi yang dihitung</p>
        <div className="flex gap-[10px]">
          <Link href="/app/pendataan/kertas" className="flex h-12 flex-1 items-center justify-center rounded-full bg-limau-400 px-3 text-[15px] font-bold text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
            Input dari kertas
          </Link>
          <Link href="/app/scan-qr" className="flex h-12 flex-1 items-center justify-center rounded-full border-[1.5px] border-white px-3 text-[15px] font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
            Catat langsung
          </Link>
        </div>
      </HeroStaf1>

      <div className="flex flex-col gap-4 px-4">
        {jumlahMenunggu > 0 ? (
          <Banner1 varian="peringatan" judul="Perlu tindakan">
            <p>{formatNumber(jumlahMenunggu)} setoran menunggu verifikasi. Setoran atas nama Anda sendiri tidak bisa Anda verifikasi.</p>
            <Link href="/app/verifikasi" className="mt-3 flex h-11 items-center justify-center rounded-full bg-kuning-900 px-4 text-[15px] font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2">
              Buka Verifikasi
            </Link>
          </Banner1>
        ) : null}

        <SpandukPasang1 dalamAlur />
        <section className="flex flex-col gap-2">
          <JudulBlok1>Jalan pintas</JudulBlok1>
          <div className="flex gap-[10px]">
            <UbinPintasan1 href="/app/verifikasi" ikon={<Check className="h-6 w-6" />} label="Verifikasi" lencana={jumlahMenunggu} latar="bg-kuning-100" />
            <UbinPintasan1 href="/app/rekap" ikon={<Receipt className="h-6 w-6" />} label="Rekap sesi" latar="bg-langit-100" />
          </div>
          <div className="flex gap-[10px]">
            <UbinPintasan1 href="/app/anggota" ikon={<Users className="h-6 w-6" />} label="Anggota" latar="bg-daun-100" />
            {adaRupiah && bolehPenarikan ? (
              <UbinPintasan1 href="/app/pendataan/penarikan" ikon={<Wallet className="h-6 w-6" />} label="Catat penarikan" latar="bg-limau-100" />
            ) : (
              // Petugas 1.0 Home / Poin saja (frame 44814, Ubin Statistik 48680): ubin ke-4 menjadi Statistik (daun/100) karena tidak ada penarikan.
              <UbinPintasan1 href="/app/pendataan/statistik" ikon={<ChartColumn className="h-6 w-6" />} label="Statistik" latar="bg-daun-100" />
            )}
          </div>
        </section>

        <KartuOlahanBeranda1 />

        <SetoranTerakhir1 items={terakhir} mode={mode} />
      </div>
    </div>
  );
}

interface SesiTimbang {
  date: string;
  memberCount: number;
  transactionCount: number;
  /** BE 59ecdf6: angka utama sesi hanya setoran terverifikasi; verifiedCount = jumlah setoran terverifikasi. */
  verifiedCount?: number;
  totalWeightKg: number;
  totalValue: number;
  /** Poin sesi (BE 6cec852); tidak ada di BE lama. */
  totalPoints?: number;
  checked: boolean;
}

interface DaftarSesi {
  summary: { sessionCount: number; transactionCount: number; totalWeightKg: number; totalPcs: number; totalValue: number };
  items: SesiTimbang[];
}

/** Usia ringkas untuk baris Perlu tindakan ("hari ini", "kemarin", "3 hari lalu"). */
function usiaHari1(iso: string | null | undefined): string {
  if (!iso) return '';
  const hari = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
  return hari === 0 ? 'hari ini' : hari === 1 ? 'kemarin' : `${hari} hari lalu`;
}

/** Grafik "Setoran 7 hari" (Pengurus 1.0 Poin saja 78759; keputusan frame: hanya di mode Poin saja). Kg per hari dari weigh-sessions 7 hari terakhir. */
function GrafikTujuhHari1({ komunitasId }: { komunitasId: string }) {
  const api = useApi();
  const hariIni = new Date();
  const awal = new Date();
  awal.setDate(awal.getDate() - 6);
  const dari = tanggalLokal1(awal);
  const sampai = tanggalLokal1(hariIni);
  const q = useQuery({
    queryKey: ['weigh-sessions', komunitasId, 'tujuh-hari', dari, sampai],
    queryFn: () => api<DaftarSesi>(`/komunitas/${komunitasId}/weigh-sessions`, { query: { from: dari, to: sampai } }),
    enabled: !!komunitasId
  });
  if (q.isLoading) return <div role="status" aria-busy="true" className="h-[220px] rounded-r1-24 bg-krem-200 motion-safe:animate-pulse"><span className="sr-only">Memuat grafik setoran 7 hari</span></div>;
  if (q.isError || !q.data) return null;
  const hari = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(awal);
    d.setDate(awal.getDate() + i);
    const kunci = tanggalLokal1(d);
    const sesi = q.data.items.find((x) => x.date === kunci);
    return { kunci, label: ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][d.getDay()], kg: Number(sesi?.totalWeightKg ?? 0), setoran: sesi?.verifiedCount ?? sesi?.transactionCount ?? 0, hariIni: i === 6 };
  });
  const maks = Math.max(...hari.map((h) => h.kg), 0);
  const totalKg = hari.reduce((s2, h) => s2 + h.kg, 0);
  const totalSetoran = hari.reduce((s2, h) => s2 + h.setoran, 0);
  return (
    <section aria-label="Setoran 7 hari" className="flex flex-col gap-3 rounded-r1-24 border border-pasir-200 bg-kartu p-4">
      <h2 className="text-[17px] font-bold leading-[21px] text-tinta-900">Setoran 7 hari (kg per hari)</h2>
      <ul className="flex h-[160px] items-end justify-between gap-2">
        {hari.map((h) => (
          <li key={h.kunci} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" aria-label={`${h.label}: ${formatKg(h.kg)} kg`}>
            <span className={`text-xs ${h.hariIni ? 'font-bold' : ''} text-tinta-900`}>{formatKg(h.kg)}</span>
            <span aria-hidden="true" className={`w-full max-w-[28px] rounded-t-md ${h.kg > 0 ? 'bg-daun-600' : 'bg-krem-200'}`} style={{ height: maks > 0 ? `${Math.max(h.kg > 0 ? 6 : 2, (h.kg / maks) * 100)}px` : '2px' }} />
            <span className={`text-xs ${h.hariIni ? 'font-bold text-tinta-900' : 'text-tinta-500'}`}>{h.label}</span>
          </li>
        ))}
      </ul>
      <p className="text-sm font-bold text-hutan-700">
        {formatDate(dari)} sampai {formatDate(sampai)} · Total {formatKg(totalKg)} kg · {formatNumber(totalSetoran)} setoran
      </p>
    </section>
  );
}

/**
 * Beranda Pengurus 1.0 (Home 76996, varian 79026 Rupiah saja, 78759 Poin saja, 78492 Pencairan belum aktif, 78225 Semua beres, 79293 Memuat, 79560 Gagal).
 * Angka bulan ini dari GET komunitas/:id/monthly-summary dan weigh-sessions; "nasabah aktif" belum dipakai di desain Home ini.
 */
export function BerandaPengurus1() {
  const api = useApi();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const { data: komunitas } = useKomunitasDetail(komunitasId);
  const mode = komunitas?.rewardDisplay;
  const adaRupiah = mode ? showsRupiah(mode) : true;
  const adaPoin = mode ? showsPoints(mode) : false;
  // Pencairan belum aktif di server (78492) berbeda dari komunitas Poin saja (78759, `pencairanAktif` false dari antrean BE).
  const pencairanBelumAktif = usePencairanBelumAktif();
  const antrean = useAntrean();
  // Setoran Bank: kandidat belum diselesaikan (kunci sama dengan layar Setoran Bank dan kartu di bawah) untuk baris Perlu tindakan.
  const kandidatBank = useQuery({
    queryKey: ['cash-settlements', komunitasId, 'eligible'],
    queryFn: () => api<SettlementCandidate[]>(`/komunitas/${komunitasId}/cash-settlements/eligible`),
    enabled: !!komunitasId && adaRupiah
  });

  const awalBulan = (() => {
    const d = new Date();
    d.setDate(1);
    return tanggalLokal1(d);
  })();

  const ringkasan = useQuery({
    queryKey: ['komunitas-monthly-summary', komunitasId],
    // BE 59ecdf6: totalWeightKg dan transactionCount kini hanya setoran terverifikasi (+ totalValue dan pending terpisah).
    queryFn: () => api<{ totalWeightKg: number; transactionCount: number; totalValue?: number; pending?: { count: number; weightKg: number; value: number } }>(`/komunitas/${komunitasId}/monthly-summary`),
    enabled: !!komunitasId
  });
  const sesi = useQuery({
    queryKey: ['weigh-sessions', komunitasId, awalBulan, tanggalLokal1()],
    queryFn: () => api<DaftarSesi>(`/komunitas/${komunitasId}/weigh-sessions`, { query: { from: awalBulan, to: tanggalLokal1() } }),
    enabled: !!komunitasId
  });
  const anggota = useQuery({
    queryKey: ['komunitas-members', komunitasId, 'all'],
    queryFn: () => api<PaginatedData<{ role: 'PENGURUS' | 'PETUGAS' | 'ANGGOTA'; status: string; user: { id: string } }>>(`/komunitas/${komunitasId}/members`, { query: { page: 1, pageSize: 300 } }),
    enabled: !!komunitasId
  });

  // Komunitas baru (77958): belum ada setoran sama sekali (total semua waktu, kunci sama dengan Beranda Petugas) dan anggota aktif <= 1.
  const semuaSetoran = useSetoranKomunitas(true);
  const aktifAnggotaJumlah = (anggota.data?.items ?? []).filter((m) => m.status === 'ACTIVE').length;
  const komunitasBaru = semuaSetoran.isSuccess && semuaSetoran.data.total === 0 && anggota.isSuccess && aktifAnggotaJumlah <= 1;
  const katalog = useQuery({
    queryKey: ['waste-catalog', komunitasId, 'staf-1'],
    queryFn: () => api<PaginatedData<WasteCatalogItemSummary>>('/waste-catalog', { query: { komunitasId, pageSize: 100 } }),
    enabled: !!komunitasId && komunitasBaru
  });

  const tandaiCek = useMutation({
    mutationFn: (tanggal: string) => api(`/komunitas/${komunitasId}/weigh-sessions/${tanggal}/check`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['weigh-sessions'] });
      toast.success('Sesi ditandai sudah dicek');
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Gagal menandai sesi')
  });

  if (ringkasan.isError || sesi.isError) {
    return (
      <div className="flex flex-col gap-4 px-5 pt-6">
        <KeadaanGagal1
          judul="Beranda belum bisa dimuat"
          keterangan="Periksa sambungan internet Anda, lalu coba lagi."
          onCobaLagi={() => {
            void ringkasan.refetch();
            void sesi.refetch();
          }}
        />
      </div>
    );
  }
  if (ringkasan.isLoading || sesi.isLoading || !membership) return <MemuatBeranda1 />;

  const items = sesi.data?.items ?? [];
  const sesiTerakhir = items.length > 0 ? [...items].sort((a, b) => b.date.localeCompare(a.date))[0] : null;
  const sudahDicek = items.filter((s) => s.checked).length;
  const sekarang = new Date();
  // Perlu tindakan = antrean gabungan BE (counts + oldestCreatedAt + items tertua dulu). Pencairan tidak dihitung bila belum aktif atau Poin saja.
  const dataAntrean = antrean.data;
  const poinSaja = !!dataAntrean && !dataAntrean.pencairanAktif && (komunitas === undefined || !adaRupiah);
  // Audit L1: pencairan hanya urusan Pengurus; Petugas tidak melihat antrean dan tautan pencairan.
  const sembunyiPencairan = poinSaja || pencairanBelumAktif || membership.role !== 'PENGURUS';
  const cacah = dataAntrean?.counts;
  const nSetoran = cacah?.setoran ?? 0;
  const nPencairan = sembunyiPencairan ? 0 : (cacah?.pencairan ?? 0);
  const nBergabung = cacah?.bergabung ?? 0;
  const nKoreksi = cacah?.koreksi ?? 0;
  // Baris Setoran Bank (250618): hanya mode rupiah dan ada kandidat; mendesak bila yang tertua > ambang komunitas (bawaan 14 hari).
  const kandidat = adaRupiah ? (kandidatBank.data ?? []) : [];
  const nBank = kandidat.length;
  const tertuaBank = nBank > 0 ? Math.min(...kandidat.map((c) => new Date(c.createdAt).getTime())) : null;
  const umurBank = tertuaBank === null ? 0 : Math.max(0, Math.floor((Date.now() - tertuaBank) / 86_400_000));
  const mendesakBank = umurBank > (komunitas?.cashSettlementReminderDays ?? 14);
  const kgBank = kandidat.reduce((t, c) => t + (c.totalWeightKg ?? 0), 0);
  const rpBank = kandidat.reduce((t, c) => t + (c.estimatedAmount ?? 0), 0);
  const jumlahTugas = nSetoran + nPencairan + nBergabung + nKoreksi + (nBank > 0 ? 1 : 0);
  const itemAntrean = dataAntrean?.items ?? [];
  const daftarPencairan = itemAntrean.filter((i) => i.kind === 'PENCAIRAN');
  const totalPencairan = daftarPencairan.reduce((s2, i) => s2 + (i.amount ?? 0), 0);
  const bergabungPertama = itemAntrean.find((i) => i.kind === 'BERGABUNG');
  const koreksiPertama = itemAntrean.find((i) => i.kind === 'KOREKSI');
  const atasNamaPetugas = itemAntrean.filter((i) => i.kind === 'SETORAN' && i.flags.atasNamaPetugas);
  const namaPetugasSendiri = atasNamaPetugas[0]?.title.split(' ')[0];
  const aktifAnggota = (anggota.data?.items ?? []).filter((m) => m.status === 'ACTIVE');
  const hitungOrang = (peran: 'ANGGOTA' | 'PETUGAS') => new Set(aktifAnggota.filter((m) => m.role === peran).map((m) => m.user.id)).size;

  return (
    <div className="flex flex-col gap-4 pb-6">
      <HeroStaf1 dekor="pengurus">
        <SapaanStaf1 peranLabel="Pengurus" komunitas={membership.komunitasName} />
        <div className="flex flex-col">
          <p className="text-sm font-bold uppercase text-limau-400">Ringkasan bulan ini</p>
          <p className="text-sm text-white">
            {BULAN[sekarang.getMonth()]} {sekarang.getFullYear()} · sampai {tanggalPanjang1(sekarang).split(',')[0]}, {sekarang.getDate()} {BULAN[sekarang.getMonth()].slice(0, 3)}
          </p>
        </div>
        <div className="flex gap-3">
          <AngkaHero1
            label="Bulan ini"
            angka={formatNumber(ringkasan.data?.transactionCount ?? 0)}
            satuan="setoran"
            sub={`${formatKg(ringkasan.data?.totalWeightKg ?? 0)} kg · ${formatNumber(sesi.data?.summary.sessionCount ?? 0)} sesi`}
          />
          <AngkaHero1 label="Sesi dicek" angka={formatNumber(sudahDicek)} satuan={`dari ${formatNumber(items.length)} sesi`} />
        </div>
      </HeroStaf1>

      <div className="flex flex-col gap-4 px-4">
        {antrean.isError ? (
          <Banner1 varian="galat">
            Antrean belum bisa dimuat.{' '}
            <button type="button" onClick={() => void antrean.refetch()} className="min-h-11 font-bold underline">
              Coba lagi
            </button>
          </Banner1>
        ) : !dataAntrean ? (
          <div role="status" aria-busy="true" className="h-[120px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse">
            <span className="sr-only">Memuat antrean</span>
          </div>
        ) : (
          <section aria-label="Perlu tindakan" className={jumlahTugas === 0 ? undefined : 'flex flex-col gap-2 rounded-r1-20 bg-kuning-100 p-[14px]'}>
            {jumlahTugas === 0 && komunitasBaru ? (
              // 78014 "kartu Belum ada tindakan" (Komunitas baru): kartu putih radius 20, avatar ikon centang daun/100, judul 16/700 + teks 14.
              <div className="flex items-center gap-[14px] rounded-r1-20 border border-krem-200 bg-kartu p-4 shadow-r1-kartu">
                <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-daun-100 text-hutan-700">
                  <Check className="h-6 w-6" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className="text-base font-bold leading-5 text-tinta-900">Belum ada yang perlu ditangani</p>
                  <p className="text-sm text-tinta-500">Setoran dan permintaan warga akan muncul di sini.</p>
                </div>
              </div>
            ) : jumlahTugas === 0 ? (
              <Banner1 varian="sukses" judul="Semua beres">
                <p>Tidak ada setoran, pencairan, atau permintaan yang menunggu Anda.</p>
              </Banner1>
            ) : (
              <>
                <div>
                  <p className="text-sm font-bold text-kuning-900">Perlu tindakan</p>
                  <p className="text-base font-bold text-kuning-900">{formatNumber(jumlahTugas)} hal menunggu Anda</p>
                  {dataAntrean.oldestCreatedAt ? <p className="text-sm text-kuning-900">Yang tertua masuk {usiaHari1(dataAntrean.oldestCreatedAt)}</p> : null}
                </div>
                {nSetoran > 0 ? (
                  <BarisAntrean1
                    href="/app/verifikasi"
                    ikon={<Check className="h-6 w-6" />}
                    judul={`${formatNumber(nSetoran)} setoran menunggu verifikasi`}
                    sub={atasNamaPetugas.length > 0 ? `${formatNumber(atasNamaPetugas.length)} atas nama Petugas ${namaPetugasSendiri}: hanya Anda yang bisa memprosesnya` : undefined}
                  />
                ) : null}
                {nPencairan > 0 ? (
                  <BarisAntrean1
                    href="/app/kelola/pencairan"
                    ikon={<Wallet className="h-6 w-6" />}
                    judul={`${formatNumber(nPencairan)} pengajuan pencairan`}
                    sub={`Total ${rupiah1(totalPencairan)} · yang tertua ${usiaHari1(daftarPencairan[0]?.createdAt)}`}
                  />
                ) : null}
                {nBergabung > 0 ? (
                  <BarisAntrean1
                    href="/app/kelola/bergabung"
                    ikon={<UserPlus className="h-6 w-6" />}
                    judul={`${formatNumber(nBergabung)} permintaan bergabung`}
                    sub={bergabungPertama ? `${bergabungPertama.title} · ${usiaHari1(bergabungPertama.createdAt)}` : undefined}
                  />
                ) : null}
                {nKoreksi > 0 ? (
                  <BarisAntrean1
                    href="/app/pendataan/koreksi/pengajuan"
                    ikon={<ClipboardCheck className="h-6 w-6" />}
                    judul={`${formatNumber(nKoreksi)} pengajuan koreksi`}
                    sub={koreksiPertama ? `Diajukan ${koreksiPertama.title} · ${usiaHari1(koreksiPertama.createdAt)}` : undefined}
                  />
                ) : null}
                {nBank > 0 ? (
                  <BarisAntrean1
                    href="/app/pendataan/setoran-bank"
                    ikon={<Coins className="h-6 w-6" />}
                    judul={`${formatNumber(nBank)} setoran belum diselesaikan ke bank`}
                    sub={`${rupiah1(rpBank)} · ${formatKg(kgBank)} kg · yang tertua ${usiaHari1(new Date(tertuaBank!).toISOString())}`}
                    mendesak={mendesakBank}
                  />
                ) : null}
              </>
            )}
          </section>
        )}
        {poinSaja ? (
          <div role="status" className="flex items-center gap-3 rounded-r1-20 border border-krem-200 bg-kartu p-[14px]">
            <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-langit-100 text-langit-700">
              <Info className="h-6 w-6" />
            </span>
            <p className="min-w-0 flex-1 text-sm font-semibold text-tinta-900">Komunitas Anda memakai Poin, jadi pencairan rupiah tidak ditampilkan.</p>
          </div>
        ) : pencairanBelumAktif ? (
          <Banner1 varian="info" judul="Pencairan belum aktif">
            Pencairan tabungan belum diaktifkan di komunitas Anda. Hubungi admin bila perlu.
          </Banner1>
        ) : null}
        <SpandukPasang1 dalamAlur />

        {komunitasBaru ? <KartuLangkahAwal1 adaKatalog={(katalog.data?.total ?? katalog.data?.items.length ?? 0) > 0} profilLengkap={!!komunitas?.description?.trim() && !!komunitas?.photoUrl} /> : null}

        <section className="flex flex-col gap-2">
          <JudulBlok1>Aksi cepat</JudulBlok1>
          <div className="flex gap-[10px]">
            {adaRupiah ? (
              pencairanBelumAktif ? (
                // 78492: Catat penarikan redup "Belum aktif" (buku tabungan rupiah mati di server).
                <div aria-disabled="true" className="flex min-h-[72px] min-w-0 flex-1 items-center gap-3 rounded-r1-20 border border-pasir-200 bg-krem-200 p-3 text-tinta-700">
                  <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-kartu">
                    <Wallet className="h-6 w-6" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold leading-[17px]">Catat penarikan</span>
                    <span className="block text-sm">Belum aktif</span>
                  </span>
                </div>
              ) : (
                <UbinPintasan1 href="/app/pendataan/penarikan" ikon={<Wallet className="h-6 w-6" />} label="Catat penarikan" />
              )
            ) : null}
            <UbinPintasan1 href="/app/rekap" ikon={<Receipt className="h-6 w-6" />} label="Rekap sesi" sub={sesiTerakhir ? undefined : 'Belum ada sesi'} />
            {!adaRupiah ? <div className="min-w-0 flex-1" /> : null}
          </div>
        </section>

        <KartuProduksiOlahanBeranda1 />

        <section className="flex flex-col gap-2">
          <JudulBlok1>Kelola</JudulBlok1>
          <div className="flex gap-[10px]">
            <UbinPintasan1 href="/app/anggota" ikon={<Users className="h-6 w-6" />} label="Anggota" sub={`${formatNumber(hitungOrang('ANGGOTA'))} anggota`} />
            <UbinPintasan1 href="/app/anggota?peran=petugas" ikon={<UserCog className="h-6 w-6" />} label="Petugas" sub={
                komunitas?.petugasCount !== undefined && typeof komunitas.maxPetugas === 'number'
                  ? `${formatNumber(komunitas.petugasCount)} dari ${formatNumber(komunitas.maxPetugas)}`
                  : `${formatNumber(hitungOrang('PETUGAS'))} orang`
              }
            />
          </div>
          <div className="flex gap-[10px]">
            <UbinPintasan1
              href="/app/daftar-harga"
              ikon={<Coins className="h-6 w-6" />}
              label="Daftar harga"
              sub={komunitas?.lastPriceChangeAt ? `Diubah ${tanggalPendekId1(komunitas.lastPriceChangeAt)}` : undefined}
            />
            <UbinPintasan1 href="/app/kelola/pengaturan" ikon={<Settings className="h-6 w-6" />} label="Pengaturan komunitas" />
          </div>
          {adaRupiah && komunitasId ? (
            <div className="flex gap-[10px]">
              <UbinSetoranBank1 komunitasId={komunitasId} />
              <div aria-hidden="true" className="min-w-0 flex-1" />
            </div>
          ) : null}
        </section>

        {komunitasBaru ? <KosongSetoran1 /> : null}

        {sesiTerakhir && !komunitasBaru ? (
          <section className="flex flex-col gap-[10px] rounded-r1-24 border border-pasir-200 bg-kartu p-4">
            <h2 className="text-[17px] font-bold leading-[21px] text-tinta-900">Sesi terakhir</h2>
            <p className="text-sm text-tinta-500">{formatDate(sesiTerakhir.date)}</p>
            <p className="text-[22px] font-bold leading-[27px] text-hutan-700">
              {formatNumber(sesiTerakhir.memberCount)} nasabah · {formatKg(sesiTerakhir.totalWeightKg)} kg
            </p>
            {adaRupiah || (adaPoin && sesiTerakhir.totalPoints !== undefined) ? (
              <p className="text-sm text-tinta-500">
                {[adaRupiah ? rupiah1(sesiTerakhir.totalValue) : null, adaPoin && sesiTerakhir.totalPoints !== undefined ? `${formatNumber(sesiTerakhir.totalPoints)} pts` : null].filter(Boolean).join(' · ')}
              </p>
            ) : null}
            <div>
              <Lencana1 varian={sesiTerakhir.checked ? 'terverifikasi' : 'menunggu'}>{sesiTerakhir.checked ? 'Sudah dicek' : 'Belum dicek'}</Lencana1>
            </div>
            {!sesiTerakhir.checked ? (
              <Tombol1 disabled={tandaiCek.isPending} onClick={() => tandaiCek.mutate(sesiTerakhir.date)}>
                {tandaiCek.isPending ? 'Menyimpan...' : 'Tandai sudah dicek'}
              </Tombol1>
            ) : null}
          </section>
        ) : null}

        {komunitasId ? <PengurusRewardRedemptions komunitasId={komunitasId} /> : null}

        {/* Keputusan frame 78759: grafik Setoran 7 hari hanya di mode Poin saja. Pasar, Peringkat, Jelajah, Panduan, dan Feed ada di menu Lainnya (79903). */}
        {komunitasId && mode === 'POINTS' ? <GrafikTujuhHari1 komunitasId={komunitasId} /> : null}

      </div>
    </div>
  );
}

/**
 * Ubin "Setoran Bank" di grup Kelola Beranda Pengurus (keputusan pemilik 10 Des: kartu besar Setoran Bank dihapus karena duplikat
 * dengan baris "Perlu tindakan"; yang tersisa hanya akses + info kapan terakhir dijual). Sub dari penyelesaian CONFIRMED terbaru
 * (GET cash-settlements, kunci query sama dengan layar Setoran Bank).
 */
function UbinSetoranBank1({ komunitasId }: { komunitasId: string }) {
  const api = useApi();
  const riwayat = useQuery({
    queryKey: ['cash-settlements', komunitasId, 'list'],
    queryFn: () => api<CashSettlementEntry[]>(`/komunitas/${komunitasId}/cash-settlements`)
  });
  const terakhir = (riwayat.data ?? []).filter((s) => s.status === 'CONFIRMED').sort((a, b) => b.confirmedAt.localeCompare(a.confirmedAt))[0];
  const sub = !riwayat.isSuccess ? undefined : terakhir ? `Terakhir dijual ${tanggalPendekId1(terakhir.confirmedAt)}` : 'Belum pernah dijual';
  return <UbinPintasan1 href="/app/pendataan/setoran-bank" ikon={<Package className="h-6 w-6" />} label="Setoran Bank" sub={sub} />;
}
