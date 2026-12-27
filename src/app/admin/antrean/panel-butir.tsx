'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AdminAnomalyBulkInput, AdminAnomalyBulkResult, AdminQueueItem, AnomalyReason } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { formatDate, formatNumber, formatRupiah } from '@/lib/format';
import { labelKunciData, labelNilaiData } from '@/lib/label-mentah';
import { AreaIsian, DialogAlasanAdmin, Isian, Lencana, PanelSamping, PilihanIsian, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { KUNCI_ANTREAN } from '@/components/admin-shell-1/antrean';
import { HREF_JENIS, KUNCI_DAFTAR_ANTREAN, LABEL_JENIS, LABEL_KEPARAHAN, LABEL_KIND, butirKeReview, pengaju, pesanGalat, umurLabel } from './data';

const ALASAN: { value: AnomalyReason; label: string }[] = [
  { value: 'DATA_BENAR', label: 'Data benar' },
  { value: 'SUDAH_DITANGANI', label: 'Sudah ditangani' },
  { value: 'SALAH_DETEKSI', label: 'Salah deteksi' },
  { value: 'LAINNYA', label: 'Lainnya' }
];

const LABEL_KUNCI: Record<string, string> = {
  memberName: 'Anggota',
  recorderName: 'Dicatat oleh',
  weightKg: 'Berat (kg)',
  value: 'Nilai (Rp)',
  totalValue: 'Nilai (Rp)',
  rewardName: 'Hadiah',
  pointsSpent: 'Poin',
  method: 'Cara penyerahan',
  kecamatan: 'Kecamatan',
  kelurahan: 'Kelurahan',
  status: 'Status',
  targetType: 'Jenis target',
  reportReason: 'Alasan laporan',
  weighedAt: 'Tanggal timbang',
  createdAt: 'Dibuat',
  // Rentang berat setoran yang biasa bagi anggota (rentangBiasaKg.bawah dan .atas).
  bawah: 'Berat biasa terendah (kg)',
  atas: 'Berat biasa tertinggi (kg)'
};

/** ID internal tidak berguna bagi Admin di panel ini; setorannya dibuka lewat tombol di bawah. */
const KUNCI_TEKNIS = /^id$|Id$/;

const nilaiTeks = (v: unknown, kunci?: string): string => {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'number') return formatNumber(v);
  if (typeof v === 'boolean') return v ? 'Ya' : 'Tidak';
  // R-3: enum (PENDING, OLAHAN, POST, ...) dan kode bergaris bawah dipetakan ke label Indonesia.
  if (typeof v === 'string' && kunci && /At$/.test(kunci) && !Number.isNaN(Date.parse(v))) return formatDate(v);
  if (typeof v === 'string') return labelNilaiData(kunci, v);
  if (Array.isArray(v)) return v.length ? v.map((x) => nilaiTeks(x)).join('; ') : '—';
  const o = v as Record<string, unknown>;
  // Baris setoran yang jenisnya tidak ada di katalog (KODE_TIDAK_DI_KATALOG): "Botol 2,5 kg (mirip Plastik Botol)".
  if (typeof o.material === 'string') {
    const mirip = o.jenisTerdekat as { name?: string } | null | undefined;
    return `${o.material} ${nilaiTeks(o.qty)} ${String(o.uom ?? '').toLowerCase()}`.trim() + (mirip?.name ? ` (mirip ${mirip.name})` : '');
  }
  return Object.entries(o)
    .filter(([k]) => !KUNCI_TEKNIS.test(k))
    .map(([k, x]) => `${LABEL_KUNCI[k] ?? labelKunciData(k)}: ${nilaiTeks(x, k)}`)
    .join(', ');
};

/** Pasangan label dan nilai datar dari data mentah butir (objek bersarang diratakan satu tingkat). */
function rincian(data: Record<string, unknown>): { label: string; nilai: string }[] {
  const hasil: { label: string; nilai: string }[] = [];
  const baca = (o: Record<string, unknown>, awalan = '') => {
    for (const [k, v] of Object.entries(o)) {
      if (['kind', 'refType', 'tingkat'].includes(k) || KUNCI_TEKNIS.test(k)) continue;
      if (v && typeof v === 'object' && !Array.isArray(v) && !awalan) baca(v as Record<string, unknown>, `${k}.`);
      else {
        const label = LABEL_KUNCI[k] ?? labelKunciData(`${awalan}${k}`);
        // Setoran ganda membawa dua objek dengan kunci yang sama: sebut setoran yang mana.
        const setoran = awalan === 'pertama.' ? 'Setoran pertama' : awalan === 'kedua.' ? 'Setoran kedua' : null;
        hasil.push({ label: setoran ? `${setoran}: ${label.toLowerCase()}` : label, nilai: nilaiTeks(v, k) });
      }
    }
  };
  baca(data);
  return hasil;
}

function Kartu({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-r1-12 bg-krem-50 p-3">
      <h3 className="text-xs font-semibold text-tinta-700">{judul}</h3>
      {children}
    </section>
  );
}

const tautanPrimer =
  'inline-flex h-11 items-center justify-center rounded-r1-12 bg-hutan-900 px-4 text-sm font-semibold text-white hover:bg-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2';

export interface PanelButirProps {
  butir: AdminQueueItem | null;
  /** Butir sebelum dan sesudah di halaman daftar saat ini (tombol Sebelumnya / Berikutnya). */
  sebelumnya?: AdminQueueItem;
  berikutnya?: AdminQueueItem;
  onGanti: (b: AdminQueueItem) => void;
  onTutup: () => void;
}

/**
 * Panel samping butir antrean (frame 256369 anomali, 181633 setoran, 183216 pendaftaran, 184892 penukaran, 187417 moderasi).
 * Anomali: Ditinjau/Diabaikan lewat POST /admin/anomalies/review-bulk (satu butir). Setoran: Verifikasi (PATCH /waste-transactions/:id/status)
 * dan Tolak (alasan Admin 5..300, C8). Pendaftaran, penukaran, dan moderasi: aksinya ada di halaman asal, panel menautkannya.
 */
export function PanelButir({ butir, sebelumnya, berikutnya, onGanti, onTutup }: PanelButirProps) {
  const api = useApi();
  const qc = useQueryClient();
  const [keputusan, setKeputusan] = React.useState<'DITINJAU' | 'DIABAIKAN'>('DITINJAU');
  const [alasan, setAlasan] = React.useState<AnomalyReason>('DATA_BENAR');
  const [teksAlasan, setTeksAlasan] = React.useState('');
  const [galat, setGalat] = React.useState<string | undefined>();
  const [dialogTolak, setDialogTolak] = React.useState(false);

  React.useEffect(() => {
    setKeputusan('DITINJAU');
    setAlasan('DATA_BENAR');
    setTeksAlasan('');
    setGalat(undefined);
    setDialogTolak(false);
  }, [butir?.id]);

  const segarkan = () => {
    void qc.invalidateQueries({ queryKey: KUNCI_DAFTAR_ANTREAN });
    void qc.invalidateQueries({ queryKey: KUNCI_ANTREAN });
  };

  const tinjau = useMutation({
    mutationFn: (b: AdminQueueItem) => {
      const body: AdminAnomalyBulkInput = {
        items: [butirKeReview(b)],
        action: keputusan,
        ...(keputusan === 'DIABAIKAN' ? { reason: alasan, reasonText: alasan === 'LAINNYA' ? teksAlasan.trim() : undefined } : {})
      };
      return api<AdminAnomalyBulkResult>('/admin/anomalies/review-bulk', { method: 'POST', body });
    },
    onSuccess: (hasil) => {
      if (hasil.gagal > 0) {
        setGalat(hasil.hasil.find((h) => !h.ok)?.error ?? 'Butir ini tidak bisa ditinjau.');
        return;
      }
      tampilkanToastBerhasil(keputusan === 'DITINJAU' ? 'Anomali ditandai ditinjau' : 'Anomali diabaikan', 'Pengurus akan melihat label "Ditinjau Admin".');
      segarkan();
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menyimpan keputusan anomali.'))
  });

  const verifikasi = useMutation({
    mutationFn: (b: AdminQueueItem) => api(`/waste-transactions/${b.refId}/status`, { method: 'PATCH', body: { status: 'VERIFIED' } }),
    onSuccess: () => {
      tampilkanToastBerhasil('Setoran diverifikasi', 'Tercatat di jejak audit.');
      segarkan();
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal memverifikasi setoran.'))
  });

  const tolak = useMutation({
    mutationFn: ({ b, reason }: { b: AdminQueueItem; reason: string }) =>
      api(`/waste-transactions/${b.refId}/status`, { method: 'PATCH', body: { status: 'REJECTED', reason } }),
    onSuccess: () => {
      tampilkanToastBerhasil('Setoran ditolak', 'Pengurus diberi tahu. Tercatat di jejak audit.');
      setDialogTolak(false);
      segarkan();
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menolak setoran.'))
  });

  const b = butir;
  const anomali = b?.jenis === 'ANOMALI';
  const setoran = b?.jenis === 'SETORAN_MENUNGGU';
  const memproses = tinjau.isPending || verifikasi.isPending || tolak.isPending;
  const kurangAlasan = keputusan === 'DIABAIKAN' && alasan === 'LAINNYA' && teksAlasan.trim().length === 0;
  const dataMentah = b ? ((anomali ? ((b.data as { title?: Record<string, unknown> }).title ?? {}) : b.data) as Record<string, unknown>) : {};
  const baris = b ? rincian(dataMentah) : [];

  return (
    <>
      <PanelSamping
        buka={b !== null}
        onBukaBerubah={(buka) => (buka ? undefined : onTutup())}
        judul={b ? (anomali ? 'Tinjau anomali' : b.jenis === 'SETORAN_MENUNGGU' ? 'Tinjau setoran' : `Tinjau ${LABEL_JENIS[b.jenis].toLowerCase()}`) : 'Butir antrean'}
        keterangan={b ? `${b.komunitasName ?? 'Tanpa komunitas'} · ${anomali && b.kind ? LABEL_KIND[b.kind] : LABEL_JENIS[b.jenis]}` : undefined}
        footer={
          b ? (
            <>
              <div className="mr-auto flex gap-2">
                <Tombol varian="sekunder" disabled={!sebelumnya} onClick={() => sebelumnya && onGanti(sebelumnya)}>
                  Sebelumnya
                </Tombol>
                <Tombol varian="sekunder" disabled={!berikutnya} onClick={() => berikutnya && onGanti(berikutnya)}>
                  Berikutnya
                </Tombol>
              </div>
              {anomali ? (
                <Tombol disabled={memproses || kurangAlasan} onClick={() => tinjau.mutate(b)}>
                  {tinjau.isPending ? 'Menyimpan…' : 'Simpan'}
                </Tombol>
              ) : setoran ? (
                <>
                  <Tombol varian="bahayaGaris" disabled={memproses} onClick={() => setDialogTolak(true)}>
                    Tolak
                  </Tombol>
                  <Tombol disabled={memproses} onClick={() => verifikasi.mutate(b)}>
                    {verifikasi.isPending ? 'Memverifikasi…' : 'Verifikasi'}
                  </Tombol>
                </>
              ) : (
                <Link href={HREF_JENIS[b.jenis as Exclude<typeof b.jenis, 'ANOMALI'>]} className={tautanPrimer}>
                  Buka halaman {LABEL_JENIS[b.jenis]}
                </Link>
              )}
            </>
          ) : undefined
        }
      >
        {b ? (
          <div className="flex flex-col gap-4">
            <div className={b.keparahan === 'TINGGI' ? 'flex flex-wrap items-center gap-2 rounded-r1-12 bg-bahaya-100 p-3' : 'flex flex-wrap items-center gap-2 rounded-r1-12 bg-kuning-100 p-3'}>
              <Lencana varian={b.keparahan === 'TINGGI' ? 'bahaya' : b.keparahan === 'SEDANG' ? 'peringatan' : 'netral'}>{LABEL_KEPARAHAN[b.keparahan]}</Lencana>
              <p className="text-sm font-semibold text-tinta-900">{b.judul}</p>
              <p className="text-xs text-tinta-700">menunggu {umurLabel(b.umurJam)}</p>
            </div>
            <Kartu judul="Ringkasan">
              <p className="text-sm font-semibold text-tinta-900">{b.ringkasan}</p>
              <p className="text-xs text-tinta-700">
                Diajukan oleh {pengaju(b)}. {new Date(b.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })}.
              </p>
            </Kartu>
            {setoran && typeof (b.data as { value?: unknown }).value === 'number' ? (
              <Kartu judul="Nilai setoran">
                <p className="text-sm font-semibold text-tinta-900">Rp {formatRupiah((b.data as { value: number }).value)}</p>
              </Kartu>
            ) : null}
            {baris.length > 0 ? (
              <Kartu judul="Data butir">
                <dl className="flex flex-col gap-1">
                  {baris.map((r, i) => (
                    <div key={`${r.label}-${i}`} className="flex flex-wrap gap-x-2">
                      <dt className="text-xs font-semibold text-tinta-700">{r.label}</dt>
                      <dd className="min-w-0 break-words text-xs text-tinta-900">{r.nilai}</dd>
                    </div>
                  ))}
                </dl>
              </Kartu>
            ) : null}
            {anomali ? (
              <fieldset className="flex flex-col gap-3" disabled={memproses}>
                <legend className="mb-2 text-sm font-bold text-hutan-900">Keputusan</legend>
                <div role="tablist" aria-label="Keputusan anomali" className="flex gap-1 rounded-[14px] bg-krem-50 p-1">
                  {(['DITINJAU', 'DIABAIKAN'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      role="tab"
                      aria-selected={keputusan === k}
                      onClick={() => setKeputusan(k)}
                      className={`flex h-11 flex-1 items-center justify-center rounded-[10px] text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 ${keputusan === k ? 'bg-hutan-900 font-semibold text-white' : 'text-tinta-700 hover:bg-krem-200'}`}
                    >
                      {k === 'DITINJAU' ? 'Ditinjau' : 'Diabaikan'}
                    </button>
                  ))}
                </div>
                {keputusan === 'DIABAIKAN' ? (
                  <>
                    <Isian id="alasan-anomali" label="Alasan">
                      <PilihanIsian id="alasan-anomali" value={alasan} onChange={(e) => setAlasan(e.target.value as AnomalyReason)}>
                        {ALASAN.map((a) => (
                          <option key={a.value} value={a.value}>
                            {a.label}
                          </option>
                        ))}
                      </PilihanIsian>
                    </Isian>
                    {alasan === 'LAINNYA' ? (
                      <Isian id="alasan-anomali-teks" label="Jelaskan (maks 200 karakter)">
                        <AreaIsian id="alasan-anomali-teks" maxLength={200} value={teksAlasan} onChange={(e) => setTeksAlasan(e.target.value)} />
                      </Isian>
                    ) : null}
                  </>
                ) : null}
                <p className="text-xs text-tinta-700">Anomali yang ditinjau Admin tampil ke Pengurus dengan label &quot;Ditinjau Admin&quot;.</p>
              </fieldset>
            ) : null}
            {!anomali && !setoran ? (
              <Link href={`/admin/komunitas/${b.komunitasId ?? ''}`} className={b.komunitasId ? 'text-sm font-semibold text-hutan-700 underline' : 'hidden'}>
                Lihat komunitas
              </Link>
            ) : null}
            {galat ? (
              <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm text-bahaya-600">
                {galat}
              </p>
            ) : null}
          </div>
        ) : null}
      </PanelSamping>

      <DialogAlasanAdmin
        buka={dialogTolak}
        onBukaBerubah={setDialogTolak}
        judul="Tolak setoran ini?"
        objek={b ? `${b.ringkasan} · ${b.komunitasName ?? ''}` : undefined}
        labelAksi="Tolak setoran"
        sedangMemproses={tolak.isPending}
        galat={galat}
        onKonfirmasi={(reason) => b && tolak.mutate({ b, reason })}
      />
    </>
  );
}
