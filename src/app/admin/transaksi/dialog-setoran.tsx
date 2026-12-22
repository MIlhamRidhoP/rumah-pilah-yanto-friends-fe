'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AreaIsian,
  DialogFormulir,
  DialogInformasi,
  DialogKonfirmasiBerisiko,
  Isian,
  KolomIsian,
  KotakDampak,
  PilihanIsian,
  RingkasanDialog
} from '@/components/admin-1';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import type { RewardDisplay } from '@green-community/types';
import { labelAksiRamah } from '@/lib/label-aksi-audit';
import { formatDate, formatDateTime, formatKg, formatRupiah } from '@/lib/format';
import { barisDampakKoreksi, type PratinjauKoreksi } from '@/app/app/pendataan/koreksi/[id]/pratinjau';
import { TRANSACTION_STATUS_LABEL, WASTE_FACILITY_LABEL, wasteTypeLabel } from '@/lib/labels';
import { COLLECTION_WASTE_TYPES } from '@/lib/waste-types';
import { galatBeratSetoran } from '@/lib/weighings';
import { recorderLabel } from '@/components/payout/self-recorded-notice';
import type { WasteFacility, WasteTransactionLogEntry } from '@green-community/types';
import { hargaTercatat, labelUmur, peranVerifikator, rincianTimbangan, tanggalPanjang, umurHari, type DetailSetoran, type NilaiBerbeda } from './helpers';

/*
 * Dialog Setoran Admin 1.0 (section 150471): verifikasi 166606, tolak 246273, koreksi 168497, hapus 170710, jejak lengkap 171684.
 * Semua dialog bersifat presentasional; pemanggilan endpoint dan pesan galat BE ada di page.tsx.
 */

const MAKS_ALASAN_BE = 300;
/** C8 (Admin A1): alasan Admin 5..300 karakter untuk tolak, koreksi, dan hapus setoran. */
const MIN_ALASAN_ADMIN = 5;
const MAKS_CATATAN_BE = 500;

function namaPencatat(d: DetailSetoran): string {
  return d.selfReported ? 'Lapor mandiri' : (recorderLabel(d) ?? '—');
}

function objekSetoran(d: DetailSetoran): string {
  return [d.anggotaName ?? (d.selfReported ? 'Lapor mandiri' : 'Tanpa anggota'), d.komunitasName].join(' · ');
}

function ringkasanSetoran(d: DetailSetoran) {
  return [
    { label: 'Setoran', nilai: `${wasteTypeLabel(d)} ${formatKg(d.totalWeightKg)} kg (${rincianTimbangan(d)})` },
    { label: 'Nilai tercatat', nilai: hargaTercatat(d) },
    { label: 'Dicatat', nilai: `${namaPencatat(d)} · timbang ${formatDate(d.weighedAt ?? d.createdAt)}` },
    { label: 'Status', nilai: TRANSACTION_STATUS_LABEL[d.status] ?? d.status }
  ];
}

interface DialogDasar {
  buka: boolean;
  onBukaBerubah: (buka: boolean) => void;
  detail: DetailSetoran;
  sedangMemproses: boolean;
  galat?: string;
}

/**
 * Dialog verifikasi (frame 166606). PATCH /waste-transactions/:id/status VERIFIED.
 * Bila setoran terkena pemisahan tugas (verifikasiOleh terisi) Admin wajib beralasan 5..300 (frame 275232 "Verifikasi Admin dengan alasan").
 */
export function DialogVerifikasi({
  detail,
  estimasiPoin,
  onKonfirmasi,
  alasan,
  onAlasanBerubah,
  ...dasar
}: DialogDasar & { estimasiPoin: number; onKonfirmasi: () => void; alasan: string; onAlasanBerubah: (v: string) => void }) {
  const adaAnggota = Boolean(detail.anggotaName);
  const perluAlasan = Boolean(detail.verifikasiOleh);
  const peran = peranVerifikator(detail.verifikasiOleh);
  const alasanValid = alasan.trim().length >= MIN_ALASAN_ADMIN;
  const idAlasan = useId();
  const baris = [
    ...ringkasanSetoran(detail).slice(0, 3),
    { label: 'Status', nilai: `${TRANSACTION_STATUS_LABEL.SUBMITTED} menjadi ${TRANSACTION_STATUS_LABEL.VERIFIED}` },
    { label: 'Poin', nilai: `Sekitar ${estimasiPoin.toLocaleString('id-ID')} poin, dihitung server dari berat sesuai aturan poin` },
    ...(adaAnggota ? [{ label: 'Tabungan', nilai: `+ Rp ${formatRupiah(Number(detail.totalValue))} untuk ${detail.anggotaName}, bila buku tabungan aktif` }] : []),
    ...(adaAnggota ? [{ label: 'Pemberitahuan', nilai: `${detail.anggotaName} menerima “Setoran diverifikasi”` }] : [])
  ];
  return (
    <DialogFormulir
      buka={dasar.buka}
      onBukaBerubah={dasar.onBukaBerubah}
      judul={perluAlasan ? 'Verifikasi setoran dengan alasan?' : 'Verifikasi setoran ini?'}
      objek={objekSetoran(detail)}
      labelSimpan="Verifikasi setoran"
      onSimpan={onKonfirmasi}
      simpanNonaktif={perluAlasan && !alasanValid}
      sedangMemproses={dasar.sedangMemproses}
      galat={dasar.galat}
    >
      <RingkasanDialog baris={baris} />
      {perluAlasan ? (
        <KotakDampak nada="kuning" judul="Pemisahan tugas">
          Setoran ini seharusnya diverifikasi {peran} komunitas. Sebagai Admin Anda boleh memverifikasinya dengan alasan wajib. Pengurus komunitas diberi tahu dan tercatat di jejak audit.
        </KotakDampak>
      ) : (
        <KotakDampak nada="kuning" judul="Setelah diverifikasi">
          Setoran tidak bisa ditolak lagi, hanya dikoreksi atau dihapus. Pengurus komunitas diberi tahu bahwa Admin memverifikasinya.
        </KotakDampak>
      )}
      {perluAlasan ? (
        <Isian
          id={idAlasan}
          label={`Alasan (wajib, ${MIN_ALASAN_ADMIN}–${MAKS_ALASAN_BE} karakter)`}
          bantuan={alasan.length > 0 && !alasanValid ? `Minimal ${MIN_ALASAN_ADMIN} karakter.` : `${alasan.length}/${MAKS_ALASAN_BE} karakter.`}
        >
          <AreaIsian id={idAlasan} value={alasan} maxLength={MAKS_ALASAN_BE} placeholder="Tulis alasan verifikasi oleh Admin" onChange={(e) => onAlasanBerubah(e.target.value)} />
        </Isian>
      ) : null}
    </DialogFormulir>
  );
}

/**
 * Dialog 409 "Nilai katalog berbeda" (frame 274787). BE menghentikan verifikasi karena harga katalog berubah sejak setoran dicatat;
 * "Pakai nilai katalog" mengirim ulang dengan keputusanNilai PAKAI_KATALOG, "Batal" menutup dialog tanpa mengubah apa pun.
 */
export function DialogNilaiBerbeda({
  buka,
  onBukaBerubah,
  detail,
  nilai,
  sedangMemproses,
  galat,
  onPakaiKatalog
}: {
  buka: boolean;
  onBukaBerubah: (buka: boolean) => void;
  detail: DetailSetoran;
  nilai: NilaiBerbeda;
  sedangMemproses: boolean;
  galat?: string;
  onPakaiKatalog: () => void;
}) {
  const selisihRp = nilai.rupiah.katalog - nilai.rupiah.lama;
  const selisihTeks = `${selisihRp >= 0 ? '+' : '\u2212'}Rp ${formatRupiah(Math.abs(selisihRp))}`;
  const poinTeks = nilai.poin.berubah ? `poin ${formatRupiah(nilai.poin.lama)} menjadi ${formatRupiah(nilai.poin.katalog)}` : 'poin tidak berubah';
  return (
    <DialogFormulir
      buka={buka}
      onBukaBerubah={onBukaBerubah}
      judul="Nilai katalog berbeda"
      objek={objekSetoran(detail)}
      labelSimpan="Pakai nilai katalog"
      onSimpan={onPakaiKatalog}
      sedangMemproses={sedangMemproses}
      galat={galat}
    >
      <KotakDampak nada="kuning" judul="Verifikasi dihentikan (409)">
        Harga katalog berubah sejak setoran dicatat. Nilai tercatat berbeda dari nilai katalog pada tanggal timbang.
      </KotakDampak>
      <RingkasanDialog
        baris={[
          { label: 'Nilai tercatat (lama)', nilai: `Rp ${formatRupiah(nilai.rupiah.lama)}` },
          { label: 'Nilai katalog (baru)', nilai: `Rp ${formatRupiah(nilai.rupiah.katalog)}` },
          { label: 'Selisih nilai dan poin', nilai: `${selisihTeks} · ${poinTeks}` }
        ]}
      />
      <p className="text-sm text-tinta-900">
        Pakai nilai katalog untuk menghitung ulang nilai dan poin lalu memverifikasi. Pilih Batal bila nilai tercatat perlu dikoreksi lebih dulu. Pengurus komunitas diberi tahu; tercatat di jejak audit.
      </p>
    </DialogFormulir>
  );
}

/**
 * Dialog "Ingatkan Petugas" (panel 273897). POST /waste-transactions/remind { transactionId, note? }; dikirim sekali per 24 jam per setoran.
 * Penerima: Petugas/Pengurus yang berwenang memverifikasi setoran ini.
 */
export function DialogIngatkan({
  buka,
  onBukaBerubah,
  detail,
  sedangMemproses,
  galat,
  onKirim
}: {
  buka: boolean;
  onBukaBerubah: (buka: boolean) => void;
  detail: DetailSetoran;
  sedangMemproses: boolean;
  galat?: string;
  onKirim: (catatan: string) => void;
}) {
  const [catatan, setCatatan] = useState('');
  const idCatatan = useId();
  const peran = peranVerifikator(detail.verifikasiOleh);
  return (
    <DialogFormulir
      buka={buka}
      onBukaBerubah={onBukaBerubah}
      judul="Ingatkan Petugas?"
      objek={objekSetoran(detail)}
      labelSimpan="Kirim pengingat"
      onSimpan={() => onKirim(catatan.trim())}
      sedangMemproses={sedangMemproses}
      galat={galat}
    >
      <KotakDampak nada="daun" judul="Yang terjadi">
        {peran ? `${peran} komunitas` : 'Petugas dan Pengurus komunitas'} menerima pemberitahuan bahwa setoran ini menunggu verifikasi. Pengingat hanya bisa dikirim sekali per 24 jam untuk setoran ini.
      </KotakDampak>
      <Isian id={idCatatan} label="Catatan (opsional)" bantuan={`${catatan.length}/200 karakter. Ikut dalam isi pemberitahuan.`}>
        <AreaIsian id={idCatatan} value={catatan} maxLength={200} placeholder="Mis. Mohon diverifikasi hari ini" onChange={(e) => setCatatan(e.target.value)} />
      </Isian>
    </DialogFormulir>
  );
}

/** Dialog tolak (frame 246273). PATCH /waste-transactions/:id/status REJECTED dengan alasan (wajib di BE). */
export function DialogTolak({
  detail,
  alasan,
  onAlasanBerubah,
  onKonfirmasi,
  ...dasar
}: DialogDasar & { alasan: string; onAlasanBerubah: (v: string) => void; onKonfirmasi: () => void }) {
  const adaAnggota = Boolean(detail.anggotaName);
  const baris = [
    ...ringkasanSetoran(detail).slice(0, 3),
    { label: 'Status', nilai: `${TRANSACTION_STATUS_LABEL.SUBMITTED} menjadi ${TRANSACTION_STATUS_LABEL.REJECTED}` },
    { label: 'Poin, tabungan', nilai: 'Tidak bertambah karena ditolak' },
    ...(adaAnggota ? [{ label: 'Pemberitahuan', nilai: `${detail.anggotaName} diberi tahu setoran ditolak` }] : [])
  ];
  return (
    <DialogKonfirmasiBerisiko
      buka={dasar.buka}
      onBukaBerubah={dasar.onBukaBerubah}
      judul="Tolak setoran ini?"
      objek={objekSetoran(detail)}
      ringkasan={baris}
      peringatan={{
        judul: 'Setoran ditolak dan tidak dihitung',
        isi: `Setoran ${wasteTypeLabel(detail)} ${formatKg(detail.totalWeightKg)} kg senilai Rp ${formatRupiah(Number(detail.totalValue))} tidak masuk ke poin dan tabungan. Pencatat setoran melihat alasan penolakan; jejak audit tetap tersimpan.`
      }}
      alasan={{
        label: 'Alasan penolakan (wajib)',
        placeholder: 'Tulis alasan penolakan',
        nilai: alasan,
        onUbah: onAlasanBerubah,
        maksimum: MAKS_ALASAN_BE,
        minimum: MIN_ALASAN_ADMIN,
        bantuan: `Wajib, ${MIN_ALASAN_ADMIN}–${MAKS_ALASAN_BE} karakter. Dikirim ke pencatat setoran dan Pengurus, tercatat di jejak audit.`,
        wajib: true
      }}
      labelBahaya="Tolak setoran"
      onKonfirmasi={onKonfirmasi}
      sedangMemproses={dasar.sedangMemproses}
      galat={dasar.galat}
    />
  );
}

/** Dialog hapus (frame 170710). DELETE /waste-transactions/:id dengan body `{ reason }` (alasan wajib di UI, maks 300; BE menyimpannya). */
export function DialogHapus({
  detail,
  alasan,
  onAlasanBerubah,
  onKonfirmasi,
  ...dasar
}: DialogDasar & { alasan: string; onAlasanBerubah: (v: string) => void; onKonfirmasi: () => void }) {
  const adaAnggota = Boolean(detail.anggotaName);
  const verified = detail.status === 'VERIFIED';
  const baris = [
    ...ringkasanSetoran(detail),
    {
      label: 'Poin, tabungan',
      nilai: verified ? 'Poin dan tabungan yang sudah diterima anggota dibalik (dikurangi)' : 'Tidak berubah karena belum diverifikasi'
    },
    ...(adaAnggota ? [{ label: 'Pemberitahuan', nilai: `${detail.anggotaName} diberi tahu setoran dihapus` }] : [])
  ];
  return (
    <DialogKonfirmasiBerisiko
      buka={dasar.buka}
      onBukaBerubah={dasar.onBukaBerubah}
      judul="Hapus setoran ini?"
      objek={objekSetoran(detail)}
      ringkasan={baris}
      peringatan={{
        judul: 'Setoran hilang dari daftar',
        isi: `Setoran ${wasteTypeLabel(detail)} ${formatKg(detail.totalWeightKg)} kg senilai Rp ${formatRupiah(Number(detail.totalValue))} tidak bisa dipulihkan dari aplikasi. Jejak audit tetap tersimpan.`
      }}
      alasan={{
        label: 'Alasan hapus (wajib)',
        placeholder: 'Tulis alasan hapus',
        nilai: alasan,
        onUbah: onAlasanBerubah,
        maksimum: MAKS_ALASAN_BE,
        minimum: MIN_ALASAN_ADMIN,
        bantuan: `Wajib, ${MIN_ALASAN_ADMIN}–${MAKS_ALASAN_BE} karakter. Tersimpan bersama setoran, Pengurus diberi tahu, tercatat di jejak audit.`,
        wajib: true
      }}
      labelBahaya="Hapus setoran"
      onKonfirmasi={onKonfirmasi}
      sedangMemproses={dasar.sedangMemproses}
      galat={dasar.galat}
    />
  );
}

/** Dialog tandai dibayar tunai / batalkan penanda (PATCH /waste-transactions/:id/cash-paid), menggantikan konfirmasi lama CashPayoutRow. */
export function DialogBayarTunai({
  detail,
  jumlah,
  onKonfirmasi,
  ...dasar
}: DialogDasar & { jumlah: string; onKonfirmasi: () => void }) {
  const sudahDibayar = Boolean(detail.cashPaidAt);
  if (sudahDibayar) {
    return (
      <DialogKonfirmasiBerisiko
        buka={dasar.buka}
        onBukaBerubah={dasar.onBukaBerubah}
        judul={`Batalkan penanda bayar ${jumlah}?`}
        objek={objekSetoran(detail)}
        peringatan={{
          judul: 'Setoran kembali belum dibayar',
          isi: 'Anggota menerima notifikasi bahwa pembayarannya dibatalkan.'
        }}
        labelBahaya="Ya, batalkan penanda"
        onKonfirmasi={onKonfirmasi}
        sedangMemproses={dasar.sedangMemproses}
        galat={dasar.galat}
      />
    );
  }
  return (
    <DialogFormulir
      buka={dasar.buka}
      onBukaBerubah={dasar.onBukaBerubah}
      judul={`Tandai ${jumlah} sudah dibayar?`}
      objek={objekSetoran(detail)}
      labelSimpan="Ya, sudah dibayar"
      onSimpan={onKonfirmasi}
      sedangMemproses={dasar.sedangMemproses}
      galat={dasar.galat}
    >
      <KotakDampak nada="kuning" judul="Pastikan uang sudah diserahkan">
        Anggota akan menerima notifikasi bahwa uang setoran ini sudah dibayarkan.
      </KotakDampak>
    </DialogFormulir>
  );
}

function jenisOpsi(saatIni: WasteFacility) {
  const ada = COLLECTION_WASTE_TYPES.some((wt) => wt.wasteType === saatIni);
  return [
    ...COLLECTION_WASTE_TYPES.map((wt) => ({ value: wt.wasteType as WasteFacility, label: WASTE_FACILITY_LABEL[wt.wasteType] ?? wt.wasteType })),
    // Jenis yang sudah tidak ada di COLLECTION_WASTE_TYPES tetap bisa dipilih agar nilai lama tidak hilang.
    ...(ada ? [] : [{ value: saatIni, label: WASTE_FACILITY_LABEL[saatIni] ?? saatIni }])
  ];
}

const hariIniWib = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });

interface IsiKoreksi {
  jenisBaris: Record<string, WasteFacility>;
  qtyBaris: Record<string, string>;
  jenisLama: WasteFacility;
  beratLama: string;
  tanggal: string;
  catatan: string;
}

function isiAwal(d: DetailSetoran): IsiKoreksi {
  return {
    jenisBaris: Object.fromEntries(d.lines.map((l) => [l.id, l.wasteType])),
    qtyBaris: Object.fromEntries(d.lines.map((l) => [l.id, String(Number(l.qty))])),
    jenisLama: d.wasteType,
    beratLama: String(Number(d.totalWeightKg)),
    tanggal: new Date(d.weighedAt ?? d.createdAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }),
    catatan: d.notes ?? ''
  };
}

const angkaValid = (v: string) => v.trim() !== '' && Number.isFinite(Number(v)) && Number(v) >= 0;

/**
 * Dialog koreksi (frame 168497). PATCH /waste-transactions/:id/correct.
 * Dua mode lama dipertahankan: per item (setoran dengan rincian barang) dan sederhana (setoran lama tanpa rincian).
 * Tanggal timbang hanya bisa diubah saat SUBMITTED; pada VERIFIED terkunci (BE menolak).
 */
export function DialogKoreksi({
  detail,
  onSimpan,
  ...dasar
}: DialogDasar & { onSimpan: (body: Record<string, unknown>) => void }) {
  // Isi awal dibekukan saat dialog dibuka (komponen dipasang hanya selama dialog terbuka), sehingga muat-ulang detail tidak mengubah pembanding.
  const [awal] = useState(() => isiAwal(detail));
  const [isi, setIsi] = useState<IsiKoreksi>(awal);
  const [alasan, setAlasan] = useState('');
  const idDasar = useId();
  const sederhana = detail.lines.length === 0;
  const menunggu = detail.status === 'SUBMITTED';

  const angkaSah = sederhana ? angkaValid(isi.beratLama) : detail.lines.every((l) => angkaValid(isi.qtyBaris[l.id] ?? ''));
  // BE menolak total berat 0 dan > 5.000 kg per setoran (baris OUTPUT bersatuan KG, sama dengan berat yang disimpan server).
  const beratTotal = sederhana
    ? Number(isi.beratLama)
    : detail.lines.reduce((s, l) => (l.uom === 'KG' && (l.direction ?? 'OUTPUT') === 'OUTPUT' ? s + Number(isi.qtyBaris[l.id] ?? 0) : s), 0);
  const galatBeratTotal = angkaSah ? galatBeratSetoran(beratTotal) : null;
  const valid = angkaSah && !galatBeratTotal;
  const berubah = JSON.stringify(isi) !== JSON.stringify(awal);
  const alasanValid = alasan.trim().length >= MIN_ALASAN_ADMIN;

  const api = useApi();

  function susunBody(): Record<string, unknown> {
    const weighedAtPatch =
      menunggu && isi.tanggal && isi.tanggal !== awal.tanggal ? { weighedAt: `${isi.tanggal}T12:00:00+07:00` } : {};
    const catatan = isi.catatan || undefined;
    // Keputusan tim No. 85: koreksi sederhana (jenis, berat, tanggal) untuk setoran lama tanpa rincian barang.
    if (sederhana) {
      return { wasteType: isi.jenisLama, totalWeightKg: Math.max(0, Number(isi.beratLama)), notes: catatan, reason: alasan.trim(), ...weighedAtPatch };
    }
    // Membawa catalogItemId dan direction supaya server bisa menilai baris dengan katalog dan baris INPUT tidak berubah jadi OUTPUT.
    const lines = detail.lines.map((l) => ({
      ...(l.catalogItemId ? { catalogItemId: l.catalogItemId } : {}),
      ...(l.direction ? { direction: l.direction } : {}),
      material: l.material,
      wasteType: isi.jenisBaris[l.id] ?? l.wasteType,
      qty: Math.max(0, Number(isi.qtyBaris[l.id])),
      uom: l.uom,
      unitPrice: Number(l.unitPrice)
    }));
    // Pratinjau saja: server menurunkan berat total dari baris OUTPUT bersatuan KG.
    const totalWeightKg = lines.filter((l) => l.uom === 'KG' && (l.direction ?? 'OUTPUT') === 'OUTPUT').reduce((s, l) => s + l.qty, 0);
    return { lines, notes: catatan, totalWeightKg, reason: alasan.trim(), ...weighedAtPatch };
  }

  // Pratinjau dampak (POST /:id/correct/preview): saldo sebelum -> sesudah; ditolak bila minus. Ditunda 400 ms setelah isian berhenti berubah.
  const bodyPratinjau = useMemo(
    () => (berubah && valid ? susunBody() : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isi, berubah, valid]
  );
  const [bodyTunda, setBodyTunda] = useState<Record<string, unknown> | null>(null);
  useEffect(() => {
    const t = window.setTimeout(() => setBodyTunda(bodyPratinjau), 400);
    return () => window.clearTimeout(t);
  }, [bodyPratinjau]);
  const pratinjau = useQuery({
    queryKey: ['admin-koreksi-pratinjau', detail.id, JSON.stringify(bodyTunda)],
    queryFn: () => api<PratinjauKoreksi>(`/waste-transactions/${detail.id}/correct/preview`, { method: 'POST', body: bodyTunda }),
    enabled: bodyTunda !== null,
    retry: false
  });
  const ditolak = pratinjau.data?.wouldBeRejected ?? null;
  const mode: RewardDisplay | undefined = detail.depositRewardDisplay ?? detail.rewardDisplay;
  const barisDampak = pratinjau.data ? barisDampakKoreksi(pratinjau.data, mode, detail.anggotaName ?? 'anggota') : [];

  function simpan() {
    onSimpan(susunBody());
  }

  return (
    <DialogFormulir
      buka={dasar.buka}
      onBukaBerubah={dasar.onBukaBerubah}
      judul="Koreksi setoran"
      objek={objekSetoran(detail)}
      labelSimpan="Simpan koreksi"
      onSimpan={simpan}
      simpanNonaktif={!berubah || !valid || !alasanValid || Boolean(ditolak)}
      sedangMemproses={dasar.sedangMemproses}
      galat={dasar.galat}
    >
      <RingkasanDialog
        baris={[
          { label: 'Setoran', nilai: `${wasteTypeLabel(detail)} ${formatKg(detail.totalWeightKg)} kg (${rincianTimbangan(detail)})` },
          { label: 'Nilai tercatat', nilai: hargaTercatat(detail) },
          { label: 'Dicatat', nilai: `${namaPencatat(detail)} · ${TRANSACTION_STATUS_LABEL[detail.status] ?? detail.status}` }
        ]}
      />
      <KotakDampak nada="daun" judul="Dampak koreksi">
        {menunggu
          ? 'Nilai dihitung ulang dari harga katalog pada tanggal timbang. Status tetap Menunggu; poin dan tabungan belum berubah. Nilai lama dan baru tercatat di jejak audit.'
          : 'Nilai dihitung ulang dari harga katalog pada tanggal timbang. Poin dan tabungan anggota dihitung ulang sesuai nilai baru; koreksi ditolak bila saldo atau poin anggota menjadi minus. Nilai lama dan baru tercatat di jejak audit.'}
      </KotakDampak>

      {bodyTunda !== null ? (
        <section aria-label="Pratinjau dampak koreksi" aria-live="polite" className="flex flex-col gap-2 rounded-r1-12 bg-krem-50 p-3">
          <h3 className="text-sm font-bold text-hutan-900">Yang akan berubah</h3>
          {pratinjau.isPending ? (
            <p role="status" className="text-xs text-tinta-700">
              Menghitung dampak…
            </p>
          ) : pratinjau.isError ? (
            <p role="alert" className="text-xs font-semibold text-bahaya-600">
              {pratinjau.error instanceof ApiError && pratinjau.error.message ? pratinjau.error.message : 'Pratinjau dampak belum bisa dimuat.'}
            </p>
          ) : (
            <>
              {barisDampak.length === 0 ? <p className="text-xs text-tinta-700">Tidak ada perubahan nilai, poin, atau saldo.</p> : null}
              <ul className="flex flex-col gap-1">
                {barisDampak.map((b) => (
                  <li key={b.label} className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="text-tinta-700">{b.label}</span>
                    <span className={b.bahaya ? 'font-semibold text-bahaya-600' : 'font-semibold text-tinta-900'}>
                      {b.sebelum !== undefined && b.sesudah !== undefined ? `${b.sebelum} → ${b.sesudah}` : b.nilai}
                    </span>
                  </li>
                ))}
              </ul>
              {ditolak ? (
                <p role="alert" className="text-xs font-semibold text-bahaya-600">
                  Koreksi ditolak: {ditolak.message}
                </p>
              ) : null}
            </>
          )}
        </section>
      ) : null}

      {sederhana ? (
        <>
          <Isian id={`${idDasar}-jenis`} label="Jenis sampah" bantuan="Setoran lama tanpa rincian barang (misalnya pindahan buku manual).">
            <PilihanIsian id={`${idDasar}-jenis`} value={isi.jenisLama} onChange={(e) => setIsi((p) => ({ ...p, jenisLama: e.target.value as WasteFacility }))}>
              {jenisOpsi(detail.wasteType).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </PilihanIsian>
          </Isian>
          <Isian id={`${idDasar}-berat`} label="Berat total (kg)">
            <KolomIsian
              id={`${idDasar}-berat`}
              type="number"
              inputMode="decimal"
              step="0.01"
              min={0}
              value={isi.beratLama}
              onChange={(e) => setIsi((p) => ({ ...p, beratLama: e.target.value }))}
            />
          </Isian>
        </>
      ) : (
        detail.lines.map((l) => (
          <fieldset key={l.id} className="flex flex-col gap-3 rounded-r1-12 border border-krem-200 p-3">
            <legend className="px-1 text-sm font-bold text-hutan-900">{l.material}</legend>
            <Isian id={`${idDasar}-${l.id}-jenis`} label="Jenis sampah">
              <PilihanIsian
                id={`${idDasar}-${l.id}-jenis`}
                value={isi.jenisBaris[l.id] ?? l.wasteType}
                onChange={(e) => setIsi((p) => ({ ...p, jenisBaris: { ...p.jenisBaris, [l.id]: e.target.value as WasteFacility } }))}
              >
                {jenisOpsi(l.wasteType).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </PilihanIsian>
            </Isian>
            <Isian id={`${idDasar}-${l.id}-qty`} label={`Jumlah (${l.uom.toLowerCase()})`} bantuan="Maksimal 2 desimal.">
              <KolomIsian
                id={`${idDasar}-${l.id}-qty`}
                type="number"
                inputMode="decimal"
                step="0.01"
                min={0}
                value={isi.qtyBaris[l.id] ?? ''}
                onChange={(e) => setIsi((p) => ({ ...p, qtyBaris: { ...p.qtyBaris, [l.id]: e.target.value } }))}
              />
            </Isian>
          </fieldset>
        ))
      )}

      {galatBeratTotal ? (
        <p role="alert" className="text-sm font-bold text-bahaya-600">
          {galatBeratTotal}.
        </p>
      ) : null}
      <Isian
        id={`${idDasar}-tanggal`}
        label="Tanggal timbang"
        bantuan={menunggu ? 'Bisa diubah selama belum diverifikasi. Tidak boleh di masa depan.' : 'Terkunci karena setoran sudah diverifikasi.'}
      >
        <KolomIsian
          id={`${idDasar}-tanggal`}
          type="date"
          max={hariIniWib()}
          value={isi.tanggal}
          disabled={!menunggu}
          onChange={(e) => setIsi((p) => ({ ...p, tanggal: e.target.value }))}
        />
      </Isian>
      <Isian id={`${idDasar}-catatan`} label="Catatan (opsional)" bantuan={`Maksimal ${MAKS_CATATAN_BE} karakter.`}>
        <AreaIsian
          id={`${idDasar}-catatan`}
          value={isi.catatan}
          maxLength={MAKS_CATATAN_BE}
          placeholder="Tulis catatan koreksi"
          onChange={(e) => setIsi((p) => ({ ...p, catatan: e.target.value }))}
        />
      </Isian>
      <Isian
        id={`${idDasar}-alasan`}
        label={`Alasan koreksi (wajib, ${MIN_ALASAN_ADMIN}–${MAKS_ALASAN_BE} karakter)`}
        bantuan={alasan.length > 0 && !alasanValid ? `Minimal ${MIN_ALASAN_ADMIN} karakter.` : 'Pengurus komunitas diberi tahu dan alasan tercatat di jejak audit.'}
      >
        <AreaIsian id={`${idDasar}-alasan`} value={alasan} maxLength={MAKS_ALASAN_BE} placeholder="Tulis alasan koreksi" onChange={(e) => setAlasan(e.target.value)} />
      </Isian>
    </DialogFormulir>
  );
}

const LABEL_AKSI_LOG: Record<string, string> = {
  WASTE_TRANSACTION_CORRECTED: 'Dikoreksi',
  WASTE_TRANSACTION_STATUS_CHANGED: 'Status diubah',
  WASTE_TRANSACTION_DELETED: 'Dihapus',
  WASTE_TRANSACTION_CASH_PAID: 'Uang dibayar',
  WASTE_TRANSACTION_CASH_UNPAID: 'Pembayaran dibatalkan',
  WASTE_REMINDER_SENT: 'Pengingat dikirim'
};

// Ringkasan diff mentah log: hanya bidang yang benar-benar berubah yang disebut, agar koreksi catatan saja tidak menyiratkan berat berubah.
function uraikanLog(log: WasteTransactionLogEntry): string {
  const d = (log.diff ?? {}) as Record<string, unknown>;
  if (log.action === 'WASTE_TRANSACTION_CORRECTED') {
    const before = d.before as { totalWeightKg?: number; totalValue?: number; wasteType?: string } | undefined;
    const after = d.after as { totalWeightKg?: number; totalValue?: number; wasteType?: string } | undefined;
    const bagian: string[] = [];
    if (before && after) {
      if (before.wasteType !== after.wasteType) {
        bagian.push(`Jenis: ${WASTE_FACILITY_LABEL[before.wasteType ?? ''] ?? before.wasteType} → ${WASTE_FACILITY_LABEL[after.wasteType ?? ''] ?? after.wasteType}`);
      }
      if (before.totalWeightKg !== after.totalWeightKg) {
        bagian.push(`Berat: ${formatKg(Number(before.totalWeightKg))} kg → ${formatKg(Number(after.totalWeightKg))} kg`);
      }
      if (before.totalValue !== after.totalValue) {
        bagian.push(`Nilai: Rp ${formatRupiah(Number(before.totalValue))} → Rp ${formatRupiah(Number(after.totalValue))}`);
      }
    }
    return bagian.length > 0 ? bagian.join(' · ') : 'Catatan atau rincian item diperbarui';
  }
  if (log.action === 'WASTE_TRANSACTION_STATUS_CHANGED') {
    const dari = d.from as string | undefined;
    const ke = d.to as string | undefined;
    const alasan = d.reason as string | null | undefined;
    const dasar = `${TRANSACTION_STATUS_LABEL[dari ?? ''] ?? dari} → ${TRANSACTION_STATUS_LABEL[ke ?? ''] ?? ke}`;
    return alasan ? `${dasar} (alasan: ${alasan})` : dasar;
  }
  if (log.action === 'WASTE_TRANSACTION_CASH_PAID' || log.action === 'WASTE_TRANSACTION_CASH_UNPAID') {
    const kata = log.action === 'WASTE_TRANSACTION_CASH_PAID' ? 'dibayarkan' : 'penanda dibatalkan';
    return `Uang Rp ${formatRupiah(Number(d.cashAmount ?? 0))} ${kata}`;
  }
  if (log.action === 'WASTE_TRANSACTION_DELETED') return 'Setoran dihapus';
  if ((log.action as string) === 'WASTE_REMINDER_SENT') return `Petugas atau Pengurus diingatkan${typeof d.recipients === 'number' ? ` (${d.recipients} penerima)` : ''}`;
  return log.action;
}

function KelompokJejak({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-bold text-hutan-900">{judul}</h3>
      {children}
    </section>
  );
}

const kotakBaris = 'flex flex-col gap-0.5 rounded-r1-12 border border-krem-200 p-3';

/**
 * Jejak lengkap (frame 171684). GET /waste-transactions/:id/logs (terbaru dulu).
 * Baris "Pencatatan" diambil dari data setoran karena pencatatan awal tidak ditulis ke log.
 */
export function DialogJejak({
  buka,
  onBukaBerubah,
  detail,
  logs,
  memuat,
  galat
}: {
  buka: boolean;
  onBukaBerubah: (buka: boolean) => void;
  detail: DetailSetoran;
  logs: WasteTransactionLogEntry[] | undefined;
  memuat: boolean;
  galat?: string;
}) {
  const menunggu = detail.status === 'SUBMITTED';
  const label = TRANSACTION_STATUS_LABEL[detail.status] ?? detail.status;
  const ringkas = menunggu ? `${label} · ${labelUmur(umurHari(detail.createdAt)).toLowerCase()}` : label;
  return (
    <DialogInformasi buka={buka} onBukaBerubah={onBukaBerubah} judul="Jejak lengkap" objek={objekSetoran(detail)}>
      <div className="flex flex-col gap-1 rounded-r1-12 bg-krem-50 p-3">
        <p className="text-sm font-bold text-hutan-900">{ringkas}</p>
        <p className="text-sm text-tinta-900">
          {wasteTypeLabel(detail)} {formatKg(detail.totalWeightKg)} kg ({rincianTimbangan(detail)}) · Rp {formatRupiah(Number(detail.totalValue))}
        </p>
      </div>

      <KelompokJejak judul="Pencatatan">
        <div className={kotakBaris}>
          <p className="text-sm font-semibold text-tinta-900">Setoran dicatat</p>
          <p className="text-xs text-tinta-700">
            {tanggalPanjang(detail.createdAt)} · {namaPencatat(detail)} · {detail.komunitasName}
          </p>
        </div>
      </KelompokJejak>

      <KelompokJejak judul="Riwayat tindakan">
        {memuat ? (
          <p role="status" className="text-sm text-tinta-700">
            Memuat riwayat tindakan…
          </p>
        ) : galat ? (
          <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
            {galat}
          </p>
        ) : logs && logs.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {logs.map((log) => (
              <li key={log.id} className={kotakBaris}>
                <p className="text-sm font-semibold text-tinta-900">{LABEL_AKSI_LOG[log.action] ?? labelAksiRamah(log.action)}</p>
                <p className="text-xs text-tinta-900">{uraikanLog(log)}</p>
                <p className="text-xs text-tinta-700">
                  {formatDateTime(log.createdAt)} · oleh {log.actorName ?? 'Sistem'}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <div className={kotakBaris}>
            <p className="text-sm font-semibold text-tinta-900">Belum ada tindakan</p>
            <p className="text-xs text-tinta-700">Setoran ini belum diverifikasi, ditolak, dikoreksi, atau dihapus.</p>
          </div>
        )}
      </KelompokJejak>

      {!memuat && !galat && (!logs || logs.length === 0) ? (
        <KelompokJejak judul="Yang akan tercatat di sini">
          <div className={kotakBaris}>
            <p className="text-sm font-semibold text-tinta-900">Verifikasi atau penolakan</p>
            <p className="text-xs text-tinta-700">Pelaku, waktu, status lama dan baru, serta alasan penolakan.</p>
          </div>
          <div className={kotakBaris}>
            <p className="text-sm font-semibold text-tinta-900">Koreksi</p>
            <p className="text-xs text-tinta-700">Pelaku, waktu, serta berat, nilai, dan rincian sebelum dan sesudah.</p>
          </div>
          <div className={kotakBaris}>
            <p className="text-sm font-semibold text-tinta-900">Penghapusan</p>
            <p className="text-xs text-tinta-700">Pelaku dan waktu penghapusan.</p>
          </div>
        </KelompokJejak>
      ) : null}
    </DialogInformasi>
  );
}
