'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import type { PaginatedData } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { useUnduhEkspor } from '@/hooks/use-unduh-ekspor';
import { formatDate, formatNumber } from '@/lib/format';
import { DialogFormulir, DialogKonfirmasiBerisiko, Isian, KeadaanGagal, KeadaanKosong, KolomIsian, Lencana, MemuatTabel, PilihanIsian, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { labelNilaiData } from '@/lib/label-mentah';
import { pesanGalat } from './data';

export type FormatLaporan = 'csv' | 'xlsx' | 'pdf';
export const BAGIAN_LAPORAN: { id: string; label: string }[] = [
  { id: 'lengkap', label: 'Laporan lengkap' },
  { id: 'ringkasan', label: 'Ringkasan periode' },
  { id: 'per-komunitas', label: 'Perbandingan komunitas' },
  { id: 'per-jenis', label: 'Komposisi per jenis' },
  { id: 'penjualan', label: 'Penjualan' },
  { id: 'olahan', label: 'Olahan' },
  { id: 'pasar-pesanan', label: 'Pesanan Pasar' },
  { id: 'olahan-catatan', label: 'Catatan olahan' }
];
export const FORMAT_LAPORAN: { id: FormatLaporan; label: string }[] = [
  { id: 'xlsx', label: 'Excel' },
  { id: 'csv', label: 'CSV' },
  { id: 'pdf', label: 'PDF' }
];
const MAKS = 50;

/** Satu laporan tersimpan (GET /admin/saved-reports). Filter hanya kunci yang diizinkan BE: dateFrom, dateTo, komunitasId, rincian, status, typeId, search. */
export interface LaporanTersimpan {
  id: string;
  nama: string;
  bagian: string;
  filter: Record<string, string>;
  format: FormatLaporan;
  createdAt: string;
  updatedAt: string;
}

export const KUNCI_TERSIMPAN = ['admin-saved-reports'];
export const labelBagian = (id: string) => BAGIAN_LAPORAN.find((b) => b.id === id)?.label ?? id;

const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function uraiTanggal(s?: string) {
  const m = s ? /^(\d{4})-(\d{2})-(\d{2})/.exec(s) : null;
  return m ? { t: Number(m[3]), b: Number(m[2]) - 1, y: Number(m[1]) } : null;
}
/**
 * Periode tersimpan sebagai TANGGAL TETAP ("Periode: 1–13 Des 2026"). KEPUTUSAN 13 Des: BE hanya menerima kunci dateFrom, dateTo, komunitasId,
 * rincian, status, typeId, search, jadi periode relatif (Bulan ini / 30 hari terakhir) tidak bisa disimpan sebagai penanda; tanggal beku
 * ditampilkan apa adanya agar tidak menyesatkan. Periode relatif menunggu keputusan pemilik + dukungan BE (kunci `periode`).
 */
export function labelPeriodeTetap(f: Record<string, string>): string {
  const a = uraiTanggal(f.dateFrom);
  const z = uraiTanggal(f.dateTo);
  if (!a && !z) return 'Periode bawaan (bulan berjalan saat dijalankan)';
  const tgl = (d: NonNullable<typeof a>) => `${d.t} ${BULAN_PENDEK[d.b]} ${d.y}`;
  if (a && z) {
    if (a.b === z.b && a.y === z.y) return `Periode tetap: ${a.t === z.t ? a.t : `${a.t}–${z.t}`} ${BULAN_PENDEK[z.b]} ${z.y}`;
    return `Periode tetap: ${tgl(a)} – ${tgl(z)}`;
  }
  return a ? `Periode tetap: sejak ${tgl(a)}` : `Periode tetap: sampai ${tgl(z!)}`;
}

/** Ringkasan filter tersimpan untuk dibaca manusia. */
export function ringkasFilter(f: Record<string, string>): string {
  const bagian = [
    labelPeriodeTetap(f),
    f.komunitasId ? 'Satu komunitas' : 'Semua komunitas',
    f.rincian ? `Rincian per ${({ komunitas: 'komunitas', jenis: 'jenis sampah', periode: 'periode' } as Record<string, string>)[f.rincian] ?? f.rincian}` : '',
    f.status ? `Status ${labelNilaiData('status', f.status)}` : '',
    f.search ? `Cari "${f.search}"` : ''
  ];
  return bagian.filter(Boolean).join(' · ');
}

/** Dialog Simpan sebagai laporan (frame 303178) dan Ubah: nama 1-80, bagian, format. Filter datang dari halaman pemanggil (Laporan) atau dari data tersimpan. */
export function DialogSimpanLaporan({
  buka,
  onBukaBerubah,
  awal,
  filter,
  judul = 'Simpan sebagai laporan',
  onSelesai
}: {
  buka: boolean;
  onBukaBerubah: (b: boolean) => void;
  /** Isi awal; bila ada `id`, dialog mengubah laporan itu (PATCH), selain itu membuat baru (POST). */
  awal: { id?: string; nama?: string; bagian: string; format?: FormatLaporan };
  filter: Record<string, string>;
  judul?: string;
  onSelesai?: () => void;
}) {
  const api = useApi();
  const qc = useQueryClient();
  const [nama, setNama] = React.useState('');
  const [bagian, setBagian] = React.useState(awal.bagian);
  const [format, setFormat] = React.useState<FormatLaporan>(awal.format ?? 'xlsx');
  const [galat, setGalat] = React.useState<string | undefined>();
  React.useEffect(() => {
    if (buka) {
      setNama(awal.nama ?? '');
      setBagian(awal.bagian);
      setFormat(awal.format ?? 'xlsx');
      setGalat(undefined);
    }
  }, [buka, awal.nama, awal.bagian, awal.format]);
  const simpan = useMutation({
    mutationFn: () =>
      awal.id
        ? api(`/admin/saved-reports/${awal.id}`, { method: 'PATCH', body: { nama: nama.trim(), bagian, format } })
        : api('/admin/saved-reports', { method: 'POST', body: { nama: nama.trim(), bagian, format, filter } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KUNCI_TERSIMPAN });
      tampilkanToastBerhasil(awal.id ? 'Laporan tersimpan diperbarui' : 'Laporan disimpan', 'Jalankan dari Pengaturan, tab Laporan tersimpan.');
      onBukaBerubah(false);
      onSelesai?.();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menyimpan laporan.'))
  });
  const panjang = nama.trim().length;
  return (
    <DialogFormulir
      buka={buka}
      onBukaBerubah={onBukaBerubah}
      judul={judul}
      objek={ringkasFilter(filter)}
      labelSimpan={awal.id ? 'Simpan perubahan' : 'Simpan laporan'}
      onSimpan={() => simpan.mutate()}
      simpanNonaktif={panjang < 1 || panjang > 80}
      sedangMemproses={simpan.isPending}
      galat={galat}
    >
      <Isian id="laporan-nama" label="Nama laporan (1–80 karakter)">
        <KolomIsian id="laporan-nama" maxLength={80} value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Contoh: Setoran bulanan Antapani" />
      </Isian>
      <Isian id="laporan-bagian" label="Bagian laporan">
        <PilihanIsian id="laporan-bagian" value={bagian} onChange={(e) => setBagian(e.target.value)}>
          {BAGIAN_LAPORAN.map((b) => (
            <option key={b.id} value={b.id}>
              {b.label}
            </option>
          ))}
        </PilihanIsian>
      </Isian>
      <Isian id="laporan-format" label="Format berkas">
        <PilihanIsian id="laporan-format" value={format} onChange={(e) => setFormat(e.target.value as FormatLaporan)}>
          {FORMAT_LAPORAN.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </PilihanIsian>
      </Isian>
      <p className="rounded-r1-12 bg-krem-50 p-3 text-xs text-tinta-900">Yang disimpan: bagian, format, dan filter di atas. Periode disimpan sebagai tanggal tetap (bukan periode relatif yang ikut bergeser); untuk periode lain, simpan ulang dari halaman Laporan.</p>
    </DialogFormulir>
  );
}

/** Tab "Laporan tersimpan" (frame 301950): daftar milik sendiri (maks 50) dengan Jalankan (GET /reports/export memakai filter tersimpan), Ubah, Hapus. */
export function TabLaporanTersimpan() {
  const api = useApi();
  const qc = useQueryClient();
  const unduh = useUnduhEkspor();
  const { status } = useSession();
  const q = useQuery({ queryKey: KUNCI_TERSIMPAN, queryFn: () => api<PaginatedData<LaporanTersimpan>>('/admin/saved-reports', { query: { page: 1, pageSize: 100 } }), enabled: status === 'authenticated' });
  const [ubah, setUbah] = React.useState<LaporanTersimpan | null>(null);
  const [hapus, setHapus] = React.useState<LaporanTersimpan | null>(null);
  const [galatHapus, setGalatHapus] = React.useState<string | undefined>();
  const [jalan, setJalan] = React.useState<string | null>(null);
  const [galatJalan, setGalatJalan] = React.useState<{ id: string; pesan: string } | null>(null);

  const hapusLaporan = useMutation({
    mutationFn: (id: string) => api(`/admin/saved-reports/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KUNCI_TERSIMPAN });
      tampilkanToastBerhasil('Laporan tersimpan dihapus');
      setHapus(null);
    },
    onError: (err) => setGalatHapus(pesanGalat(err, 'Gagal menghapus laporan.'))
  });

  async function jalankan(l: LaporanTersimpan) {
    setJalan(l.id);
    setGalatJalan(null);
    try {
      const hasil = await unduh('/reports/export', { bagian: l.bagian, format: l.format, ...l.filter }, { namaCadangan: `${l.nama}.${l.format}` });
      tampilkanToastBerhasil('Laporan dijalankan', hasil.jumlah != null ? `${formatNumber(hasil.jumlah)} baris. Tercatat di Jejak audit.` : 'Tercatat di Jejak audit.');
    } catch (err) {
      setGalatJalan({ id: l.id, pesan: pesanGalat(err, 'Laporan gagal dijalankan. Coba lagi.') });
    } finally {
      setJalan(null);
    }
  }

  const daftar = q.data?.items ?? [];
  return (
    <section aria-label="Laporan tersimpan" className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-lg font-bold text-hutan-900">Laporan tersimpan</h2>
        <p className="text-xs text-tinta-700">
          Preset ekspor milik Anda (maksimal {MAKS}). Dibuat dari tombol Simpan sebagai laporan di halaman Laporan. Menjalankan mengunduh berkas sesuai filter yang tersimpan.
        </p>
      </div>
      {q.isPending ? (
        <MemuatTabel baris={3} label="Memuat laporan tersimpan" />
      ) : q.isError ? (
        <KeadaanGagal className="p-6" keterangan={pesanGalat(q.error, 'Laporan tersimpan belum bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : daftar.length === 0 ? (
        <KeadaanKosong judul="Belum ada laporan tersimpan" keterangan="Buka halaman Laporan, atur filter, lalu pilih Simpan sebagai laporan." />
      ) : (
        <>
          <p className="text-xs text-tinta-700">
            {formatNumber(daftar.length)} dari {MAKS} laporan.
          </p>
          <ul className="flex flex-col gap-2">
            {daftar.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-3 rounded-r1-12 border border-krem-200 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-tinta-900">{l.nama}</p>
                  <p className="truncate text-xs text-tinta-700">
                    {labelBagian(l.bagian)} · {ringkasFilter(l.filter)} · diperbarui {formatDate(l.updatedAt)}
                  </p>
                  {galatJalan?.id === l.id ? (
                    <p role="alert" className="text-xs font-semibold text-bahaya-600">
                      {galatJalan.pesan}
                    </p>
                  ) : null}
                </div>
                <Lencana varian="netral">{l.format.toUpperCase()}</Lencana>
                <Tombol aria-label={`Jalankan laporan ${l.nama}`} disabled={jalan !== null} onClick={() => void jalankan(l)}>
                  {jalan === l.id ? 'Menyiapkan…' : 'Jalankan'}
                </Tombol>
                <Tombol varian="sekunder" aria-label={`Ubah laporan ${l.nama}`} onClick={() => setUbah(l)}>
                  Ubah
                </Tombol>
                <Tombol
                  varian="bahayaGaris"
                  aria-label={`Hapus laporan ${l.nama}`}
                  onClick={() => {
                    setGalatHapus(undefined);
                    setHapus(l);
                  }}
                >
                  Hapus
                </Tombol>
              </li>
            ))}
          </ul>
        </>
      )}
      {ubah ? (
        <DialogSimpanLaporan buka onBukaBerubah={(b) => !b && setUbah(null)} awal={{ id: ubah.id, nama: ubah.nama, bagian: ubah.bagian, format: ubah.format }} filter={ubah.filter} judul="Ubah laporan tersimpan" />
      ) : null}
      {hapus ? (
        <DialogKonfirmasiBerisiko
          buka
          onBukaBerubah={(b) => !b && setHapus(null)}
          judul="Hapus laporan tersimpan?"
          objek={hapus.nama}
          ringkasan={[{ label: 'Bagian', nilai: labelBagian(hapus.bagian) }]}
          peringatan={{ judul: 'Tidak dapat dibatalkan', isi: 'Hanya preset yang dihapus. Berkas yang sudah diunduh dan data laporan tidak terpengaruh.' }}
          labelBahaya="Hapus laporan"
          onKonfirmasi={() => hapusLaporan.mutate(hapus.id)}
          sedangMemproses={hapusLaporan.isPending}
          galat={galatHapus}
        />
      ) : null}
    </section>
  );
}
