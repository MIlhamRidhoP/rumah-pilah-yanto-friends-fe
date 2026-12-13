'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import { ChevronRight, Circle, Diamond, Inbox, Triangle } from 'lucide-react';
import type { AnomalyItem, AnomalyKind, AnomalyList, AnomalyReason, AnomalyTingkat, ReviewAnomalyInput } from '@green-community/types';
import { AppBarDetail1, Banner1, Chip1, KeadaanGagal1, KeadaanKosong1, Lencana1, SheetBawah1, TabSub1, Tombol1 } from '@/components/pwa-1';
import { picuCentangSukses1 } from '@/components/pwa-1/centang-sukses';
import { DialogKonfirmasi1 } from '@/components/pwa-1/sheet';
import { TarikSegarkan1 } from '@/components/pwa-1/tarik-segarkan';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { formatKg, formatNumber, formatRupiah } from '@/lib/format';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { TanpaHakPengurus1 } from './monitoring';
import { waktuRelatif1 } from './umum';

/*
 * Anomali Pengurus 1.0 (section 19: Daftar 116349, Detail 116670/117005/119447/119511, Tinjau konfirmasi 117193, Abaikan 117499/119253/117671, Selesai 118857,
 * Pemeriksaan tertunda 118888, Kosong 118107, Memuat 118127, Gagal 118140, Tanpa hak 118158).
 * Data: GET komunitas/:id/anomalies?kind&status (8 aturan dihitung BE; tingkat TINGGI/SEDANG/RENDAH dari BE, bukan lagi dipetakan FE), POST anomalies/review
 * {kind, refId, note?, action?: REVIEWED|DISMISSED, reason?, reasonText?} (DISMISSED wajib alasan; LAINNYA wajib teks), DELETE anomalies/review?kind&refId.
 * aturanGagal tidak kosong = ada aturan yang gagal jalan: banner "Pemeriksaan anomali tertunda" supaya daftar kosong tidak dikira aman. Hanya PENGURUS.
 * Kalimat dirakit FE dari data mentah `title`; angka pembanding (rata-rata anggota, kelipatan, usulan sistem) dihitung BE.
 */

type Kind = AnomalyKind;
type ItemAnomali = AnomalyItem;
type Tingkat = AnomalyTingkat;

const KINDS: Kind[] = ['BERAT_TIDAK_LAZIM', 'SETORAN_GANDA', 'SELISIH_PENYELESAIAN', 'KODE_TIDAK_DI_KATALOG', 'MENUNGGU_LAMA', 'SELISIH_KERTAS', 'KOREKSI_BERULANG', 'PENARIKAN_DITOLAK'];
const LABEL_CHIP: Record<Kind, string> = {
  BERAT_TIDAK_LAZIM: 'Berat',
  SETORAN_GANDA: 'Ganda',
  SELISIH_PENYELESAIAN: 'Selisih',
  KODE_TIDAK_DI_KATALOG: 'Kode baru',
  SELISIH_KERTAS: 'Selisih kertas',
  MENUNGGU_LAMA: 'Menunggu lama',
  KOREKSI_BERULANG: 'Koreksi berulang',
  PENARIKAN_DITOLAK: 'Penarikan ditolak'
};
const LABEL_JUDUL_LAYAR: Record<Kind, string> = {
  BERAT_TIDAK_LAZIM: 'Berat tidak lazim',
  SETORAN_GANDA: 'Setoran ganda',
  SELISIH_PENYELESAIAN: 'Selisih besar',
  KODE_TIDAK_DI_KATALOG: 'Kode belum di katalog',
  SELISIH_KERTAS: 'Selisih total kertas',
  MENUNGGU_LAMA: 'Setoran menunggu lama',
  KOREKSI_BERULANG: 'Koreksi berulang',
  PENARIKAN_DITOLAK: 'Penarikan ditolak'
};
/** Frame 116349: 6 anomali, 4 kartu teratas tampil lalu "Lihat 2 anomali lainnya". */
const BATAS_AWAL = 4;
const URUT_TINGKAT: Record<Tingkat, number> = { TINGGI: 0, SEDANG: 1, RENDAH: 2 };
const TINGKAT_LABEL: Record<Tingkat, string> = { TINGGI: 'Tinggi', SEDANG: 'Sedang', RENDAH: 'Rendah' };
const GAYA_TINGKAT: Record<Tingkat, { garis: string; pil: string; teks: string; Ikon: typeof Circle }> = {
  TINGGI: { garis: 'bg-bahaya-600', pil: 'bg-bahaya-100', teks: 'text-bahaya-600', Ikon: Triangle },
  SEDANG: { garis: 'bg-kuning-700', pil: 'bg-kuning-100', teks: 'text-kuning-900', Ikon: Diamond },
  RENDAH: { garis: 'bg-langit-700', pil: 'bg-langit-100', teks: 'text-langit-700', Ikon: Circle }
};
const ALASAN: { id: AnomalyReason; label: string }[] = [
  { id: 'DATA_BENAR', label: 'Data benar' },
  { id: 'SUDAH_DITANGANI', label: 'Sudah ditangani' },
  { id: 'SALAH_DETEKSI', label: 'Salah deteksi' },
  { id: 'LAINNYA', label: 'Lainnya' }
];

const str = (v: unknown, kosong = '–') => (typeof v === 'string' && v ? v : kosong);
const num = (v: unknown) => (typeof v === 'number' ? v : Number(v ?? 0));
const rp = (v: unknown) => `Rp ${formatRupiah(num(v))}`;
const kg = (v: unknown) => `${formatKg(num(v))} kg`;
const kg2 = (v: unknown) => `${new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num(v))} kg`;
const FMT = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('id-ID', { ...o, timeZone: 'Asia/Jakarta' });
const tglPanjang = (iso: string) => FMT({ weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
const tglRingkas = (iso: string) => `${FMT({ weekday: 'long' }).format(new Date(iso))} ${FMT({ day: 'numeric', month: 'short' }).format(new Date(iso))}`;
const tglHariPendek = (iso: string) => `${FMT({ weekday: 'short' }).format(new Date(iso))}, ${FMT({ day: 'numeric', month: 'short' }).format(new Date(iso))}`;
const jamWib = (iso: string) => FMT({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso)).replace(':', '.');
const persen1 = (v: number) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v);

const labelPeran = (r: unknown) => (typeof r === 'string' && r ? (KOMUNITAS_ROLE_LABEL[r] ?? r) : null);
/** "Nama (Peran)" dari title.pencatat {name, role}; cadangan recorderName. */
function pencatatTeks(t: Record<string, unknown>): string {
  const p = t.pencatat as { name?: string | null; role?: string | null } | null | undefined;
  const nama = p?.name || (typeof t.recorderName === 'string' ? t.recorderName : '') || '';
  if (!nama) return '–';
  const peran = labelPeran(p?.role);
  return peran ? `${nama} (${peran})` : nama;
}

interface BarisData {
  l: string;
  n: string;
  /** Kode jenis (lencana krem di depan nama). */
  chip?: string;
  /** Warna nilai khusus (kelipatan merah, selisih amber). */
  warna?: 'merah' | 'amber';
}
interface Blok {
  judul: string;
  baris: BarisData[];
}
interface Rakitan {
  judul: string;
  sub: string;
  dampak: string;
  headline: string;
  penjelasan: string;
  blok: Blok[];
  tautan: { href: string; label: string } | null;
  /** Tautan tambahan (mis. setoran pertama pada setoran ganda). */
  tautanLain?: { href: string; label: string }[];
}

function jenisBerat(t: Record<string, unknown>): BarisData | null {
  const j = t.jenis as { sku?: string | null; name?: string } | null | undefined;
  return j ? { l: 'Jenis', n: str(j.name), chip: j.sku ?? undefined } : null;
}

/** "4 sampai 6 kg", "4,5 sampai 5,5 kg": angka id-ID tanpa desimal berlebih (frame 116349, 118888). */
const angkaBiasa = (v: number) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(v);
function teksBiasanya(t: Record<string, unknown>, rata: number | null): string | null {
  const r = t.rentangBiasaKg as { bawah?: unknown; atas?: unknown } | null | undefined;
  if (r && typeof r.bawah === 'number' && typeof r.atas === 'number') {
    return r.bawah === r.atas ? `Biasanya sekitar ${angkaBiasa(r.bawah)} kg` : `Biasanya ${angkaBiasa(r.bawah)} sampai ${angkaBiasa(r.atas)} kg`;
  }
  return rata === null ? null : `Biasanya sekitar ${angkaBiasa(rata)} kg`;
}

interface TitikSetoran {
  id: string;
  weighedAt: string;
  createdAt: string;
}
function titikSetoran(v: unknown): TitikSetoran | null {
  const x = v as Partial<TitikSetoran> | null | undefined;
  return x && typeof x.id === 'string' && typeof x.createdAt === 'string' ? { id: x.id, weighedAt: String(x.weighedAt ?? x.createdAt), createdAt: x.createdAt } : null;
}
/** "3 menit", "1 jam 5 menit": jarak waktu dicatat dua setoran. */
function jarakWaktu(a: string, b: string): string {
  const menit = Math.round(Math.abs(new Date(b).getTime() - new Date(a).getTime()) / 60000);
  if (menit < 1) return 'kurang dari 1 menit';
  if (menit < 60) return `${formatNumber(menit)} menit`;
  const jam = Math.floor(menit / 60);
  const sisa = menit % 60;
  return sisa === 0 ? `${formatNumber(jam)} jam` : `${formatNumber(jam)} jam ${formatNumber(sisa)} menit`;
}

function persenSelisih(suggested: number, difference: number) {
  return Math.round((Math.abs(difference) / Math.max(suggested, 1)) * 100);
}

/** Kalimat dari data mentah `title` BE. */
function rakit(it: ItemAnomali): Rakitan {
  const t = it.title;
  const anggota = str(t.memberName);
  const pencatat = pencatatTeks(t);
  const tglTimbang = t.weighedAt ? tglPanjang(String(t.weighedAt)) : '–';
  const dasar: BarisData[] = [
    { l: 'Anggota', n: anggota },
    { l: 'Dicatat oleh', n: pencatat },
    { l: 'Tanggal timbang', n: tglTimbang },
    { l: 'Berat', n: kg2(t.weightKg) },
    { l: 'Nilai katalog', n: rp(t.value) }
  ];
  const tautSetoran = { href: `/app/riwayat/${it.refId}`, label: 'Buka rincian setoran' };
  switch (it.kind) {
    case 'BERAT_TIDAK_LAZIM': {
      const rata = t.rataRataAnggotaKg == null ? null : num(t.rataRataAnggotaKg);
      const kelipatan = t.kelipatan == null ? null : num(t.kelipatan);
      const jenis = jenisBerat(t);
      const dataSetoran: BarisData[] = [dasar[0], dasar[1], dasar[2], ...(jenis ? [jenis] : []), dasar[3], dasar[4]];
      const banding: BarisData[] =
        rata === null
          ? []
          : [
              { l: 'Rata-rata anggota ini', n: `${kg2(rata)} (${formatNumber(num(t.jumlahSetoranAcuan))} setoran)` },
              { l: 'Setoran ini', n: kg2(t.weightKg) },
              ...(kelipatan !== null ? [{ l: 'Kelipatan', n: `${persen1(kelipatan)} kali rata-rata`, warna: 'merah' as const }] : [])
            ];
      return {
        judul: `Berat tidak lazim: ${kg2(t.weightKg)}`,
        sub: `${anggota} · dicatat ${pencatat}`,
        dampak: teksBiasanya(t, rata) ?? `Di atas ambang ${kg(t.thresholdKg)}`,
        headline: `${kg2(t.weightKg)} dalam satu setoran`,
        penjelasan: rata === null ? `Di atas ambang ${kg(t.thresholdKg)} dan belum ada riwayat anggota ini untuk dibandingkan. Sistem hanya menandai; setoran tidak berubah.` : 'Jauh di atas kebiasaan anggota ini. Sistem hanya menandai; setoran tidak berubah.',
        blok: [{ judul: 'Data setoran', baris: dataSetoran }, ...(banding.length > 0 ? [{ judul: 'Perbandingan dengan kebiasaan', baris: banding }] : [])],
        tautan: tautSetoran
      };
    }
    case 'SETORAN_GANDA': {
      const salinan = formatNumber(num(t.copies));
      const pertama = titikSetoran(t.pertama);
      const kedua = titikSetoran(t.kedua);
      const jenis = jenisBerat(t);
      const acuanWaktu = String(t.weighedAt ?? it.occurredAt);
      // Dengan data pertama/kedua (frame 119447): jam dicatat kedua setoran, jenis, selisih waktu, dan tautan ke keduanya.
      if (pertama && kedua) {
        const jarak = jarakWaktu(pertama.createdAt, kedua.createdAt);
        const bandingBaris: BarisData[] = [
          { l: 'Setoran pertama', n: `${kg2(t.weightKg)} · ${jamWib(pertama.createdAt)}` },
          { l: 'Setoran kedua', n: `${kg2(t.weightKg)} · ${jamWib(kedua.createdAt)}` },
          { l: 'Selisih waktu', n: jarak, warna: 'amber' }
        ];
        return {
          judul: `Dugaan setoran ganda: ${jenis ? `${jenis.n} ` : ''}${kg2(t.weightKg)}`,
          sub: `${anggota} · ${salinan} setoran sama persis dalam ${jarak}, ${tglRingkas(acuanWaktu)}`,
          dampak: 'Berat dan nilai sama',
          headline: `${salinan} setoran sama persis dalam ${jarak}`,
          penjelasan: 'Anggota, berat, dan nilai sama. Setoran tidak berubah; periksa lalu koreksi salah satunya bila perlu.',
          blok: [
            {
              judul: 'Data setoran',
              baris: [dasar[0], dasar[1], { l: 'Waktu catat', n: `${tglHariPendek(pertama.createdAt)} · ${jamWib(pertama.createdAt)} dan ${jamWib(kedua.createdAt)}` }, ...(jenis ? [jenis] : []), dasar[3], dasar[4]]
            },
            { judul: 'Perbandingan dua setoran', baris: bandingBaris }
          ],
          tautan: { href: `/app/riwayat/${kedua.id}`, label: 'Buka setoran kedua' },
          tautanLain: [{ href: `/app/riwayat/${pertama.id}`, label: 'Buka setoran pertama' }]
        };
      }
      return {
        judul: `Dugaan setoran ganda: ${kg2(t.weightKg)}`,
        sub: `${anggota} · ${salinan} setoran sama persis pada hari yang sama, ${tglRingkas(acuanWaktu)}`,
        dampak: 'Berat dan nilai sama',
        headline: `${salinan} setoran sama persis pada hari yang sama`,
        penjelasan: 'Anggota, berat, dan nilai sama. Setoran tidak berubah; periksa lalu koreksi salah satunya bila perlu.',
        blok: [
          { judul: 'Data setoran', baris: [dasar[0], dasar[1], { l: 'Waktu catat', n: `${tglHariPendek(acuanWaktu)} · ${jamWib(acuanWaktu)}` }, ...(jenis ? [jenis] : []), dasar[3], dasar[4]] },
          { judul: 'Perbandingan dua setoran', baris: [{ l: 'Setoran ini', n: `${kg2(t.weightKg)} · ${jamWib(acuanWaktu)}` }, { l: 'Jumlah setoran sama', n: salinan }] }
        ],
        tautan: { href: `/app/riwayat/${it.refId}`, label: num(t.copies) === 2 ? 'Buka setoran kedua' : 'Buka rincian setoran' }
      };
    }
    case 'MENUNGGU_LAMA':
      return {
        judul: `Setoran menunggu ${formatNumber(num(t.waitingDays))} hari`,
        sub: `${pencatat} · ${kg2(t.weightKg)}, ${tglRingkas(String(t.weighedAt ?? it.occurredAt))}`,
        dampak: 'Menunggu verifikasi Anda',
        headline: `Setoran menunggu ${formatNumber(num(t.waitingDays))} hari`,
        penjelasan: `Setoran ini belum diverifikasi lebih lama dari batas ${formatNumber(num(t.thresholdDays))} hari yang diatur di Pengaturan.`,
        blok: [{ judul: 'Data setoran', baris: dasar }],
        tautan: tautSetoran
      };
    case 'KOREKSI_BERULANG':
      return t.scope === 'PENCATAT'
        ? {
            judul: `${str(t.recorderName)} mengoreksi ${formatNumber(num(t.corrections))} setoran`,
            sub: `Dalam ${formatNumber(num(t.windowDays))} hari terakhir`,
            dampak: `Batas ${formatNumber(num(t.threshold))} koreksi per pencatat`,
            headline: `${str(t.recorderName)} mengoreksi ${formatNumber(num(t.corrections))} setoran`,
            penjelasan: 'Satu pencatat melakukan koreksi berulang. Periksa Jejak audit untuk rinciannya.',
            blok: [{ judul: 'Data', baris: [{ l: 'Pencatat', n: pencatat }, { l: 'Jumlah koreksi', n: formatNumber(num(t.corrections)) }, { l: 'Jendela', n: `${formatNumber(num(t.windowDays))} hari` }] }],
            tautan: null
          }
        : {
            judul: `Setoran dikoreksi ${formatNumber(num(t.corrections))} kali`,
            sub: `${anggota} · ${kg2(t.weightKg)}`,
            dampak: `Batas ${formatNumber(num(t.threshold))} koreksi per setoran`,
            headline: `Setoran dikoreksi ${formatNumber(num(t.corrections))} kali`,
            penjelasan: 'Satu setoran dikoreksi berkali-kali. Periksa Jejak audit untuk rinciannya.',
            blok: [{ judul: 'Data setoran', baris: [...dasar, { l: 'Jumlah koreksi', n: formatNumber(num(t.corrections)) }] }],
            tautan: tautSetoran
          };
    case 'SELISIH_KERTAS':
      return {
        judul: `Selisih total kertas: ${rp(Math.abs(num(t.difference)))}`,
        sub: `Sesi ${str(t.date)} · kertas ${rp(t.paperTotal)}, sistem ${rp(t.systemTotal)}`,
        dampak: `Toleransi ${rp(t.tolerance)}`,
        headline: `Selisih total kertas: ${rp(Math.abs(num(t.difference)))}`,
        penjelasan: 'Total kertas yang diisi staf berbeda dari total setoran terverifikasi di sistem melebihi toleransi.',
        blok: [{ judul: 'Data', baris: [{ l: 'Tanggal sesi', n: str(t.date) }, { l: 'Total kertas', n: rp(t.paperTotal) }, { l: 'Total sistem', n: rp(t.systemTotal) }, { l: 'Selisih', n: rp(t.difference) }, { l: 'Diisi oleh', n: str(t.updatedByName) }] }],
        tautan: { href: `/app/rekap/${it.refId}`, label: 'Buka rekap sesi' }
      };
    case 'PENARIKAN_DITOLAK':
      return {
        judul: 'Penarikan ditolak: saldo tidak cukup',
        sub: `${anggota} · diajukan ${rp(t.amount)}, saldo ${rp(t.balance)}`,
        dampak: 'Tidak ada saldo berubah',
        headline: 'Penarikan ditolak: saldo tidak cukup',
        penjelasan: 'Penarikan ditolak karena saldo anggota tidak cukup. Sistem hanya mencatat; tidak ada saldo yang berubah.',
        blok: [{ judul: 'Data', baris: [{ l: 'Anggota', n: anggota }, { l: 'Jumlah diajukan', n: rp(t.amount) }, { l: 'Saldo saat itu', n: rp(t.balance) }] }],
        tautan: null
      };
    case 'SELISIH_PENYELESAIAN': {
      const items = (Array.isArray(t.items) ? t.items : []) as { memberName?: string | null; weightKg?: number; suggestedAmount?: number; finalAmount?: number; difference?: number }[];
      const batas = formatNumber(num(t.thresholdPercent));
      const penjelasan = `Melebihi batas ${batas}% pada Setoran Bank. Angka sudah tersimpan; Anda hanya meninjau.`;
      const tautan = { href: '/app/pendataan/setoran-bank', label: 'Buka riwayat Setoran Bank' };
      const tglSelesai = t.weighedAt ? tglPanjang(String(t.weighedAt)) : '–';
      if (items.length === 1) {
        const x = items[0];
        const pct = persenSelisih(num(x.suggestedAmount), num(x.difference));
        const atas = num(x.difference) >= 0;
        return {
          judul: `Selisih besar: ${pct}% dari usulan`,
          sub: `${str(x.memberName, anggota)} · Setoran Bank: usulan ${rp(x.suggestedAmount)}, ditulis ${rp(x.finalAmount)}`,
          dampak: `Selisih ${rp(Math.abs(num(x.difference)))}`,
          headline: `${pct}% di ${atas ? 'atas' : 'bawah'} usulan sistem`,
          penjelasan,
          blok: [
            { judul: 'Data setoran', baris: [{ l: 'Anggota', n: str(x.memberName, anggota) }, { l: 'Dibagikan oleh', n: pencatat }, { l: 'Penyelesaian', n: tglSelesai }, { l: 'Berat', n: kg2(x.weightKg) }, { l: 'Nilai setoran', n: rp(x.finalAmount) }] },
            {
              judul: 'Perbandingan dengan usulan sistem',
              baris: [{ l: 'Usulan sistem', n: rp(x.suggestedAmount) }, { l: 'Dibagikan ke anggota', n: rp(x.finalAmount) }, { l: 'Selisih', n: `${rp(Math.abs(num(x.difference)))} (${pct}%)`, warna: 'amber' }]
            }
          ],
          tautan
        };
      }
      return {
        judul: `Selisih besar: ${formatNumber(num(t.flaggedCount))} setoran`,
        sub: `Setoran Bank · ${str(t.destinationName)}`,
        dampak: `${formatNumber(num(t.flaggedCount))} dari ${formatNumber(num(t.itemCount))} setoran melebihi ${batas}%`,
        headline: `${formatNumber(num(t.flaggedCount))} setoran melebihi usulan sistem`,
        penjelasan,
        blok: [
          { judul: 'Data penyelesaian', baris: [{ l: 'Dibagikan oleh', n: pencatat }, { l: 'Penyelesaian', n: tglSelesai }, { l: 'Tujuan', n: str(t.destinationName) }, { l: 'Total diterima', n: rp(t.totalReceived) }] },
          ...items.map((x) => ({
            judul: `Perbandingan: ${str(x.memberName, 'Anggota')}, ${kg2(x.weightKg)}`,
            baris: [{ l: 'Usulan sistem', n: rp(x.suggestedAmount) }, { l: 'Dibagikan ke anggota', n: rp(x.finalAmount) }, { l: 'Selisih', n: `${rp(Math.abs(num(x.difference)))} (${persenSelisih(num(x.suggestedAmount), num(x.difference))}%)`, warna: 'amber' as const }]
          }))
        ],
        tautan
      };
    }
    case 'KODE_TIDAK_DI_KATALOG': {
      const baris = (Array.isArray(t.lines) ? t.lines : []) as { material?: string; qty?: number; uom?: string; jenisTerdekat?: { id?: string; sku?: string | null; name?: string } | null }[];
      // Jenis katalog terdekat dari BE (frame 119511); null/tidak ada: baris disembunyikan.
      const terdekat = baris.map((b) => b.jenisTerdekat).find((j) => j && typeof j.name === 'string' && j.name);
      const kode = baris.map((b) => str(b.material)).join(', ') || '–';
      const nilai = num(t.value);
      return {
        judul: `Kode ${baris[0] ? str(baris[0].material) : ''} belum ada di katalog`.replace('  ', ' '),
        sub: `${anggota} · dicatat ${pencatat}`,
        dampak: 'Nilai belum bisa dihitung',
        headline: `Kode ${kode} belum ada di katalog`,
        penjelasan: 'Nilai setoran belum bisa dihitung otomatis. Pilih jenis katalog yang sesuai atau tambahkan jenis baru.',
        blok: [
          {
            judul: 'Data setoran',
            baris: [
              dasar[0],
              dasar[1],
              dasar[2],
              { l: 'Jenis', n: 'Tidak ada di katalog', chip: kode },
              dasar[3],
              { l: 'Nilai katalog', n: nilai > 0 ? rp(nilai) : 'Belum bisa dihitung' }
            ]
          },
          { judul: 'Pilihan tindak lanjut', baris: [{ l: 'Kode di setoran', n: kode }, terdekat ? { l: 'Jenis terdekat', n: str(terdekat.name), chip: terdekat.sku ?? undefined } : { l: 'Jenis terdekat', n: 'Belum ada' }, { l: 'Pilihan', n: 'Koreksi atau tambah jenis' }] }
        ],
        tautan: { href: '/app/daftar-harga', label: 'Buka katalog dan harga' }
      };
    }
  }
}

function PilTingkat1({ tingkat }: { tingkat: Tingkat }) {
  const g = GAYA_TINGKAT[tingkat];
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-bold', g.pil, g.teks)}>
      <g.Ikon className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
      {TINGKAT_LABEL[tingkat]}
    </span>
  );
}

/** Teks lencana tab Selesai: "Ditinjau" atau "Diabaikan: {alasan}" (frame 118857). */
function lencanaTinjau(rv: NonNullable<ItemAnomali['reviewed']>): { teks: string; ditinjau: boolean } {
  if (rv.action !== 'DISMISSED') return { teks: 'Ditinjau', ditinjau: true };
  const alasan = rv.reason === 'LAINNYA' ? (rv.reasonText ?? 'lainnya') : (ALASAN.find((a) => a.id === rv.reason)?.label.toLowerCase() ?? 'tanpa alasan');
  return { teks: `Diabaikan: ${alasan}`, ditinjau: false };
}
const barisSelesai = (rv: NonNullable<ItemAnomali['reviewed']>) => `${tglPanjang(rv.at)} · ${rv.byName} (${KOMUNITAS_ROLE_LABEL.PENGURUS})`;

function KartuAnomali1({ it, onBuka, onTandai, onAbaikan }: { it: ItemAnomali; onBuka: () => void; onTandai: () => void; onAbaikan: () => void }) {
  const g = GAYA_TINGKAT[it.tingkat];
  const k = rakit(it);
  if (it.reviewed) {
    const l = lencanaTinjau(it.reviewed);
    return (
      <button type="button" onClick={onBuka} className="flex w-full flex-col gap-2 rounded-r1-20 bg-kartu p-4 text-left shadow-r1-kartu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
        <span className="text-base font-bold leading-5 text-tinta-900">{k.judul}</span>
        <span className="text-sm text-tinta-500">{k.sub}</span>
        <Lencana1 varian={l.ditinjau ? 'terverifikasi' : 'netral'} className="self-start">
          {l.teks}
        </Lencana1>
        <span className="text-sm text-tinta-500">
          {barisSelesai(it.reviewed)}
          {it.reviewed.note ? ` · ${it.reviewed.note}` : ''}
        </span>
      </button>
    );
  }
  return (
    <div className="flex overflow-hidden rounded-r1-20 bg-kartu shadow-r1-kartu">
      <span aria-hidden="true" className={cn('w-1 shrink-0', g.garis)} />
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <PilTingkat1 tingkat={it.tingkat} />
          <span className="text-sm text-tinta-500">{waktuRelatif1(it.occurredAt)}</span>
        </div>
        <button type="button" onClick={onBuka} className="flex flex-col gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
          <span className="text-base font-bold leading-5 text-tinta-900">{k.judul}</span>
          <span className="text-sm text-tinta-500">{k.sub}</span>
          <span className="self-start rounded-full bg-krem-200 px-2.5 py-1 text-sm font-semibold text-tinta-900">{k.dampak}</span>
        </button>
        <div className="flex gap-2 pt-1">
          <Tombol1 varian="garis" className="w-[120px] shrink-0 px-4" onClick={onAbaikan}>
            Abaikan
          </Tombol1>
          <Tombol1 className="h-12 flex-1 px-4" onClick={onTandai}>
            Tandai sudah ditinjau
          </Tombol1>
        </div>
      </div>
    </div>
  );
}

function Detail1({ it, onKembali, onTandai, onAbaikan, onBatal, sibuk }: { it: ItemAnomali; onKembali: () => void; onTandai: () => void; onAbaikan: () => void; onBatal: () => void; sibuk: boolean }) {
  const k = rakit(it);
  return (
    <div>
      <AppBarDetail1 judul={LABEL_JUDUL_LAYAR[it.kind]} onKembali={onKembali} />
      <div className="flex flex-col gap-3 px-4 pb-[calc(120px+env(safe-area-inset-bottom))] pt-1">
        <section className="flex flex-col gap-2 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
          <div className="flex items-center justify-between gap-2">
            <PilTingkat1 tingkat={it.tingkat} />
            <span className="text-sm text-tinta-500">Terdeteksi {waktuRelatif1(it.occurredAt)}</span>
          </div>
          <h2 className="text-xl font-bold leading-6 text-tinta-900">{k.headline}</h2>
          <p className="text-sm text-tinta-500">{k.penjelasan}</p>
        </section>
        {k.blok.map((b) => (
          <section key={b.judul} className="flex flex-col gap-2.5 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
            <h2 className="text-base font-bold leading-5 text-tinta-900">{b.judul}</h2>
            {b.baris.map((r) => (
              <div key={r.l} className="flex items-start justify-between gap-3 text-sm">
                <span className="shrink-0 text-tinta-500">{r.l}</span>
                <span className={cn('flex min-w-0 items-center gap-2 break-words text-right font-bold', r.warna === 'merah' ? 'text-bahaya-600' : r.warna === 'amber' ? 'text-kuning-900' : 'text-tinta-900')}>
                  {r.chip ? <span className="shrink-0 rounded-[8px] bg-krem-200 px-2.5 py-1 text-sm font-bold text-tinta-900">{r.chip}</span> : null}
                  {r.n}
                </span>
              </div>
            ))}
          </section>
        ))}
        {[...(k.tautan ? [k.tautan] : []), ...(k.tautanLain ?? [])].map((tt) => (
          <Link key={tt.href} href={tt.href} className="flex min-h-14 items-center gap-3 border-b border-krem-200 px-1 text-[15px] font-semibold text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-daun-100 text-hutan-700">
              <Inbox className="h-6 w-6" />
            </span>
            <span className="min-w-0 flex-1 text-base font-bold text-tinta-900">{tt.label}</span>
            <ChevronRight className="h-5 w-5 shrink-0 text-tinta-900" aria-hidden="true" />
          </Link>
        ))}
        {it.reviewed ? (
          <Banner1 varian="sukses">
            {it.reviewed.action === 'DISMISSED' ? `${lencanaTinjau(it.reviewed).teks}` : 'Ditandai sudah ditinjau'} oleh {it.reviewed.byName}, {waktuRelatif1(it.reviewed.at)}.{it.reviewed.note ? ` Catatan: ${it.reviewed.note}` : ''}
          </Banner1>
        ) : null}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-md bg-kartu px-4 pb-[calc(20px+env(safe-area-inset-bottom))] pt-3 shadow-r1-bilah-tipis">
        {it.reviewed ? (
          <Tombol1 varian="garis" disabled={sibuk} onClick={onBatal}>
            {sibuk ? 'Memproses…' : 'Batalkan tanda ditinjau'}
          </Tombol1>
        ) : (
          <div className="flex gap-2">
            <Tombol1 varian="garis" className="w-[88px] shrink-0 px-4" disabled={sibuk} onClick={onAbaikan}>
              Abaikan
            </Tombol1>
            <Tombol1 className="h-12 flex-1 px-4" disabled={sibuk} onClick={onTandai}>
              Tandai sudah ditinjau
            </Tombol1>
          </div>
        )}
      </div>
    </div>
  );
}

/** Sheet "Abaikan anomali ini?" (frame 117499 kosong, 119253 Lainnya, 117671 galat): chip alasan wajib; teks wajib bila Lainnya. */
function SheetAbaikan1({ buka, onTutup, onKirim, sibuk, galatServer }: { buka: boolean; onTutup: () => void; onKirim: (r: { reason: AnomalyReason; reasonText?: string }) => void; sibuk: boolean; galatServer: string | null }) {
  const [alasan, setAlasan] = useState<AnomalyReason | null>(null);
  const [teks, setTeks] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  useEffect(() => {
    if (buka) {
      setAlasan(null);
      setTeks('');
      setGalat(null);
    }
  }, [buka]);
  const kirim = () => {
    if (!alasan) return setGalat('Pilih alasan');
    if (alasan === 'LAINNYA' && !teks.trim()) return setGalat('Tulis alasannya');
    setGalat(null);
    onKirim({ reason: alasan, ...(alasan === 'LAINNYA' ? { reasonText: teks.trim() } : {}) });
  };
  const pesan = galat ?? galatServer;
  return (
    <SheetBawah1 buka={buka} onTutup={onTutup} judul="Abaikan anomali ini?" judulTersembunyi rapat>
      <h2 aria-hidden="true" className="text-lg font-bold leading-[22px] text-tinta-900">
        Abaikan anomali ini?
      </h2>
      <p className="text-sm text-tinta-500">Tercatat di Jejak audit atas nama Anda. Anomali tidak dihapus dan tetap bisa dilihat di tab Selesai.</p>
      <p id="alasan-abaikan" className="text-sm font-bold text-tinta-900">
        Alasan (wajib)
      </p>
      <div role="group" aria-labelledby="alasan-abaikan" className="flex flex-wrap gap-2">
        {ALASAN.map((a) => (
          <Chip1
            key={a.id}
            aktif={alasan === a.id}
            onClick={() => {
              setAlasan(a.id);
              setGalat(null);
            }}
            className={alasan === a.id ? 'bg-hutan-900' : undefined}
          >
            {a.label}
          </Chip1>
        ))}
      </div>
      {alasan === 'LAINNYA' ? (
        <textarea
          value={teks}
          onChange={(e) => setTeks(e.target.value)}
          maxLength={200}
          rows={3}
          aria-label="Alasan"
          placeholder="Tulis alasan singkat (wajib untuk Lainnya)"
          className="rounded-r1-14 border-[1.5px] border-garis-kolom bg-kartu px-3 py-2 text-sm text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
        />
      ) : null}
      {pesan ? (
        <p role="alert" className="text-sm font-semibold text-bahaya-600">
          {pesan}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Tombol1 varian="garis" className="flex-1 px-4" onClick={onTutup}>
          Batal
        </Tombol1>
        <Tombol1 className="h-12 flex-1 px-4" disabled={sibuk} onClick={kirim}>
          {sibuk ? 'Memproses…' : 'Abaikan'}
        </Tombol1>
      </div>
    </SheetBawah1>
  );
}

/** Keadaan Memuat (frame 118127): tab tetap, lalu kerangka kartu, bukan pemutar. */
function KerangkaAnomali1() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">Memuat anomali</span>
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-20 rounded-r1-16 bg-krem-200 motion-safe:animate-pulse" />
        ))}
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-[140px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />
      ))}
    </div>
  );
}

/** Anomali Pengurus (rute /app/kelola/anomali). */
export function AnomaliStaf1() {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const kurangiGerak = useReducedMotion();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const pengurus = membership?.role === 'PENGURUS';
  const [tab, setTab] = useState<'open' | 'reviewed'>('open');
  const [kind, setKind] = useState<Kind | ''>('');
  const [dipilihId, setDipilihId] = useState<string | null>(null);
  // Detail layar penuh (116670) tanpa ganti URL: satu entri riwayat agar tombol back perangkat menutup detail, bukan keluar dari halaman.
  const entriDetail = useRef(false);
  useEffect(() => {
    if (!dipilihId) return;
    if (!entriDetail.current) {
      window.history.pushState({ anomaliDetail: true }, '');
      entriDetail.current = true;
    }
    const saatBack = () => {
      entriDetail.current = false;
      setDipilihId(null);
    };
    window.addEventListener('popstate', saatBack);
    return () => window.removeEventListener('popstate', saatBack);
  }, [dipilihId]);
  function tutupDetail() {
    if (entriDetail.current) window.history.back();
    else setDipilihId(null);
  }
  const [konfirmasi, setKonfirmasi] = useState<ItemAnomali | null>(null);
  const [abaikan, setAbaikan] = useState<ItemAnomali | null>(null);
  const [catatan, setCatatan] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [semuaTampil, setSemuaTampil] = useState(false);

  const daftar = useQuery({
    queryKey: ['anomali', komunitasId, tab, kind],
    queryFn: () => api<AnomalyList>(`/komunitas/${komunitasId}/anomalies`, { query: { status: tab, ...(kind ? { kind } : {}) } }),
    enabled: !!komunitasId && pengurus
  });
  const segarkan = () => {
    void queryClient.invalidateQueries({ queryKey: ['anomali'] });
    void queryClient.invalidateQueries({ queryKey: ['anomali-ringkas'] });
    void queryClient.invalidateQueries({ queryKey: ['monitoring'] });
  };
  const tinjau = useMutation({
    mutationFn: ({ it, ...ekstra }: { it: ItemAnomali } & Pick<ReviewAnomalyInput, 'action' | 'reason' | 'reasonText'>) => {
      const body: ReviewAnomalyInput = { kind: it.kind, refId: it.refId, ...ekstra, ...(ekstra.action !== 'DISMISSED' && catatan.trim() ? { note: catatan.trim() } : {}) };
      return api(`/komunitas/${komunitasId}/anomalies/review`, { method: 'POST', body });
    },
    onSuccess: (_d, v) => {
      setKonfirmasi(null);
      setAbaikan(null);
      setCatatan('');
      tutupDetail();
      setGalat(null);
      segarkan();
      // Centang + getar, dan toast agar pembaca layar mendapat kabar (overlay centang aria-hidden).
      toast.success(v.action === 'DISMISSED' ? 'Anomali diabaikan' : 'Anomali ditandai sudah ditinjau');
      picuCentangSukses1();
    },
    onError: (e: Error) => setGalat(e.message)
  });
  const batal = useMutation({
    mutationFn: (it: ItemAnomali) => api(`/komunitas/${komunitasId}/anomalies/review`, { method: 'DELETE', query: { kind: it.kind, refId: it.refId } }),
    onSuccess: () => {
      tutupDetail();
      setGalat(null);
      segarkan();
    },
    onError: (e: Error) => setGalat(e.message)
  });

  const data = daftar.data;
  // Urut: tingkat dari BE (Tinggi dulu), lalu terbaru.
  const items = useMemo(() => [...(data?.items ?? [])].sort((a, b) => URUT_TINGKAT[a.tingkat] - URUT_TINGKAT[b.tingkat] || (a.occurredAt < b.occurredAt ? 1 : -1)), [data]);
  // Daftar menampilkan 4 anomali (BATAS_AWAL) teratas; "Lihat n anomali lainnya" (frame 116349) memperluas. Kembali ke batas saat tab/jenis berganti.
  useEffect(() => setSemuaTampil(false), [tab, kind]);
  const terlihat = semuaTampil ? items : items.slice(0, BATAS_AWAL);
  const dipilih = dipilihId ? items.find((i) => i.id === dipilihId) : undefined;

  if (membership && !pengurus) return <TanpaHakPengurus1 judul="Anomali" keterangan="Anomali hanya bisa dibuka oleh Pengurus komunitas. Hubungi Pengurus bila Anda perlu akses." />;

  const dialog = (
    <DialogKonfirmasi1
      buka={!!konfirmasi}
      onTutup={() => {
        setKonfirmasi(null);
        setCatatan('');
        setGalat(null);
      }}
      judul="Tandai sudah ditinjau?"
      isi={
        <div className="flex flex-col gap-3">
          <p>Anomali ini pindah ke tab Selesai dan tercatat atas nama Anda. Setoran tidak berubah.</p>
          <label className="flex flex-col gap-1 text-left text-[13px] font-bold text-tinta-900">
            Catatan (opsional)
            <textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={300} rows={2} placeholder="Tulis catatan singkat" className="rounded-r1-14 border border-pasir-200 bg-kartu px-3 py-2 text-sm font-normal text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700" />
          </label>
          {galat ? (
            <p role="alert" className="text-sm font-semibold text-bahaya-600">
              {galat}
            </p>
          ) : null}
        </div>
      }
      labelYa={tinjau.isPending ? 'Memproses…' : 'Ya, tandai'}
      onYa={() => konfirmasi && tinjau.mutate({ it: konfirmasi })}
      sibuk={tinjau.isPending}
      sejajar
    />
  );
  const sheetAbaikan = (
    <SheetAbaikan1
      buka={!!abaikan}
      onTutup={() => {
        setAbaikan(null);
        setGalat(null);
      }}
      sibuk={tinjau.isPending}
      galatServer={abaikan ? galat : null}
      onKirim={(r) => abaikan && tinjau.mutate({ it: abaikan, action: 'DISMISSED', ...r })}
    />
  );
  const bukaAbaikan = (it: ItemAnomali) => {
    setGalat(null);
    setAbaikan(it);
  };
  const bukaTandai = (it: ItemAnomali) => {
    setGalat(null);
    setKonfirmasi(it);
  };

  if (dipilih) {
    return (
      <>
        <Detail1 it={dipilih} onKembali={tutupDetail} onTandai={() => bukaTandai(dipilih)} onAbaikan={() => bukaAbaikan(dipilih)} onBatal={() => batal.mutate(dipilih)} sibuk={batal.isPending || tinjau.isPending} />
        {galat && !konfirmasi && !abaikan ? (
          <div className="fixed inset-x-0 bottom-[calc(104px+env(safe-area-inset-bottom))] z-40 mx-auto w-full max-w-md px-4">
            <Banner1 varian="galat" role="alert">
              {galat}
            </Banner1>
          </div>
        ) : null}
        {dialog}
        {sheetAbaikan}
      </>
    );
  }

  // Gagal memuat (frame 118140): tanpa tab, kartu galat dan Coba lagi.
  if (daftar.isError && !data) {
    return (
      <div>
        <AppBarDetail1 judul="Anomali" onKembali={() => router.push('/app/lainnya')} />
        <div className="px-4 pb-8 pt-1">
          <KeadaanGagal1 judul="Anomali gagal dimuat" keterangan="Periksa koneksi Anda lalu coba lagi. Tidak ada setoran yang berubah." onCobaLagi={() => void daftar.refetch()} />
        </div>
      </div>
    );
  }

  const memuat = daftar.isLoading || (!membership && !data);
  // Kosong (frame 118107): hanya tab dan kartu "Tidak ada anomali"; ringkasan dan chip hilang.
  const kosong = !memuat && items.length === 0 && kind === '';

  return (
    <div>
      <TarikSegarkan1 onSegarkan={() => queryClient.invalidateQueries({ queryKey: ['anomali'] })} />
      <AppBarDetail1 judul="Anomali" onKembali={() => router.push('/app/lainnya')} />
      <div className="flex flex-col gap-3 px-4 pb-8 pt-1">
        {data && data.aturanGagal.length > 0 ? (
          <div role="status" className="flex flex-col items-start gap-2 rounded-r1-20 border border-kuning-700 bg-kuning-100 p-4 text-kuning-900">
            <p className="text-base font-bold leading-5">Pemeriksaan anomali tertunda sejak {jamWib(data.diperiksaPada)}</p>
            <p className="text-sm">Daftar di bawah belum tentu terbaru. Tidak adanya anomali baru belum berarti semua setoran wajar.</p>
            <Tombol1 varian="garis" className="w-auto" disabled={daftar.isFetching} onClick={() => void daftar.refetch()}>
              {daftar.isFetching ? 'Memuat…' : 'Muat ulang'}
            </Tombol1>
          </div>
        ) : null}
        {data && !kosong ? (
          <div className="flex gap-3">
            {(['TINGGI', 'SEDANG', 'RENDAH'] as Tingkat[]).map((t) => (
              <div key={t} className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-r1-16 border border-pasir-200 bg-kartu px-2.5 py-3">
                <p className="text-sm text-tinta-500">{TINGKAT_LABEL[t]}</p>
                <p className="text-lg font-bold leading-[22px] text-hutan-700">{formatNumber(data.summaryTingkat[t].open)}</p>
              </div>
            ))}
          </div>
        ) : null}
        <TabSub1 label="Status tinjauan" nilai={tab} pilihan={[{ id: 'open', label: 'Belum ditinjau' }, { id: 'reviewed', label: 'Selesai' }]} besar onUbah={(id) => setTab(id)} />
        {data && !kosong ? (
          <div role="group" aria-label="Jenis anomali" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
            <ChipJenis aktif={kind === ''} label="Semua" jumlah={KINDS.reduce((n, k) => n + data.summary[k][tab], 0)} onClick={() => setKind('')} />
            {KINDS.map((k) => (
              <ChipJenis key={k} aktif={kind === k} label={LABEL_CHIP[k]} jumlah={data.summary[k][tab]} onClick={() => setKind(k)} />
            ))}
          </div>
        ) : null}

        {memuat ? (
          <KerangkaAnomali1 />
        ) : kosong ? (
          <KeadaanKosong1
            judul={tab === 'open' ? 'Tidak ada anomali' : 'Belum ada anomali yang selesai ditinjau'}
            keterangan={tab === 'open' ? `Semua setoran terlihat wajar. Pemeriksaan terakhir ${data ? teksDiperiksa(data.diperiksaPada) : ''}.` : 'Anomali yang sudah Anda tandai akan muncul di sini.'}
          />
        ) : items.length === 0 ? (
          <KeadaanKosong1 judul="Tidak ada anomali jenis ini" keterangan="Pilih jenis lain atau Semua untuk melihat yang lain." />
        ) : (
          <>
            <ul className="flex flex-col gap-3">
              {/* Kartu yang pindah ke tab Selesai keluar dengan menyusut dan memudar; sisanya bergeser halus. Kurangi gerak: hilang langsung. */}
              <AnimatePresence initial={false}>
                {terlihat.map((it) => (
                  <motion.li
                    key={it.id}
                    layout={kurangiGerak ? false : 'position'}
                    exit={kurangiGerak ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0.92, transition: { duration: 0.22, ease: 'easeIn' } }}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                  >
                    <KartuAnomali1 it={it} onBuka={() => setDipilihId(it.id)} onTandai={() => bukaTandai(it)} onAbaikan={() => bukaAbaikan(it)} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            {items.length > terlihat.length ? (
              <button type="button" onClick={() => setSemuaTampil(true)} className="inline-flex min-h-11 min-w-11 items-center self-start px-3 text-sm font-bold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                Lihat {formatNumber(items.length - terlihat.length)} anomali lainnya
              </button>
            ) : null}
            {data?.truncated ? <Banner1 varian="peringatan">Hanya sebagian anomali yang ditampilkan. Persempit lewat jenis anomali.</Banner1> : null}
            <p className="text-center text-sm text-tinta-500">Daftar mencakup 30 hari terakhir ({data?.dari} sampai {data?.sampai}). Sistem hanya menandai; tidak memblokir setoran.</p>
          </>
        )}
      </div>
      {dialog}
      {sheetAbaikan}
    </div>
  );
}

/** "hari ini pukul 10.42" (frame 118107); hari lain memakai tanggal. */
function teksDiperiksa(iso: string): string {
  const hariIni = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  const hari = new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  return `${hari === hariIni ? 'hari ini' : FMT({ day: 'numeric', month: 'short' }).format(new Date(iso))} pukul ${jamWib(iso)}`;
}

/** Chip jenis dengan lencana hitungan (frame 116349): aktif hutan/900 dengan hitungan limau, biasa putih bergaris dengan hitungan krem. */
function ChipJenis({ aktif, label, jumlah, onClick }: { aktif: boolean; label: string; jumlah: number; onClick: () => void }) {
  return (
    <Chip1 aktif={aktif} onClick={onClick} className={aktif ? 'bg-hutan-900' : 'border border-pasir-200'}>
      {label}
      <span className={cn('inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[13px] font-bold', aktif ? 'bg-limau-400 text-hutan-900' : 'bg-krem-200 text-tinta-900')}>{formatNumber(jumlah)}</span>
    </Chip1>
  );
}
