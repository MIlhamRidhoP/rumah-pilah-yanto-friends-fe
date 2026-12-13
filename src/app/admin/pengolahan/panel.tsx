'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { formatNumber } from '@/lib/format';
import {
  AreaIsian,
  DialogAlasanAdmin,
  DialogFormulir,
  DialogInformasi,
  Isian,
  KolomIsian,
  KotakDampak,
  Lencana,
  PanelSamping,
  PilihanIsian,
  Tombol,
  tampilkanToastBerhasil
} from '@/components/admin-1';
import { pesanGalat, tanggalSingkat } from '../event/data';
import { kg2, useJenisOlahan, type CatatanOlahan } from './data';

export interface NavigasiPanel {
  posisi: string;
  onSebelumnya?: () => void;
  onBerikutnya?: () => void;
}

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-krem-200 py-3 last:border-b-0">
      <dt className="shrink-0 text-xs font-semibold text-tinta-700">{label}</dt>
      <dd className="min-w-0 text-right text-sm text-tinta-900">{children}</dd>
    </div>
  );
}

function segarkan(qc: ReturnType<typeof useQueryClient>) {
  void qc.invalidateQueries({ queryKey: ['admin-pengolahan-catatan'] });
  void qc.invalidateQueries({ queryKey: ['admin-pengolahan-laporan'] });
  void qc.invalidateQueries({ queryKey: ['dashboard-olahan'] });
}

/** Dialog Koreksi (frame 294166): PATCH /komunitas/:id/processing-records/:id dengan alasan 5-300; hanya isian yang berubah dikirim. */
function DialogKoreksi({ catatan, onTutup }: { catatan: CatatanOlahan; onTutup: () => void }) {
  const api = useApi();
  const qc = useQueryClient();
  const jenis = useJenisOlahan(catatan.komunitasId);
  const [typeId, setTypeId] = React.useState(catatan.typeId);
  const [jumlah, setJumlah] = React.useState(String(catatan.quantityKg));
  const [tanggal, setTanggal] = React.useState(catatan.recordedOn);
  const [note, setNote] = React.useState(catatan.note ?? '');
  const [alasan, setAlasan] = React.useState('');
  const [galat, setGalat] = React.useState<string | undefined>();

  const jumlahAngka = Number(jumlah.replace(',', '.'));
  const body: Record<string, unknown> = {};
  if (typeId !== catatan.typeId) body.typeId = typeId;
  if (Number.isFinite(jumlahAngka) && jumlahAngka !== catatan.quantityKg) body.quantityKg = jumlahAngka;
  if (tanggal !== catatan.recordedOn) body.recordedOn = tanggal;
  if (note.trim() !== (catatan.note ?? '')) body.note = note.trim() === '' ? null : note.trim();
  const berubah = Object.keys(body).length > 0;
  const jumlahSah = Number.isFinite(jumlahAngka) && jumlahAngka >= 0.01 && jumlahAngka <= 100000;
  const alasanSah = alasan.trim().length >= 5;

  const koreksi = useMutation({
    mutationFn: () => api(`/komunitas/${catatan.komunitasId}/processing-records/${catatan.id}`, { method: 'PATCH', body: { ...body, reason: alasan.trim() } }),
    onSuccess: () => {
      segarkan(qc);
      tampilkanToastBerhasil('Catatan olahan dikoreksi', 'Pengurus diberi tahu. Tercatat di jejak audit.');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal mengoreksi catatan olahan.'))
  });

  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Koreksi catatan olahan"
      objek={`${catatan.typeName} · ${catatan.komunitasName} · ${tanggalSingkat(catatan.recordedOn)}`}
      labelSimpan="Simpan koreksi"
      onSimpan={() => koreksi.mutate()}
      simpanNonaktif={!berubah || !jumlahSah || !alasanSah}
      sedangMemproses={koreksi.isPending}
      galat={galat}
    >
      {catatan.jumlahProduk > 0 ? (
        <KotakDampak nada="kuning" judul="Sudah dipakai produk Pasar">
          {kg2(catatan.usedKg)} dipakai {formatNumber(catatan.jumlahProduk)} produk. Jenis tidak dapat diubah dan jumlah tidak boleh di bawah {kg2(catatan.usedKg)}.
        </KotakDampak>
      ) : null}
      <Isian id="koreksi-jenis" label="Jenis olahan">
        <PilihanIsian id="koreksi-jenis" value={typeId} disabled={catatan.jumlahProduk > 0} onChange={(e) => setTypeId(e.target.value)}>
          {(jenis.data ?? [{ id: catatan.typeId, name: catatan.typeName, unit: catatan.unit, active: true }]).map((j) => (
            <option key={j.id} value={j.id}>
              {j.name}
            </option>
          ))}
        </PilihanIsian>
      </Isian>
      <Isian id="koreksi-jumlah" label="Jumlah (kg)" bantuan="Maksimal 2 angka desimal, 0,01 sampai 100.000.">
        <KolomIsian id="koreksi-jumlah" inputMode="decimal" value={jumlah} onChange={(e) => setJumlah(e.target.value)} aria-invalid={!jumlahSah} />
      </Isian>
      <Isian id="koreksi-tanggal" label="Tanggal produksi">
        <KolomIsian id="koreksi-tanggal" type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
      </Isian>
      <Isian id="koreksi-catatan" label="Catatan (opsional)">
        <AreaIsian id="koreksi-catatan" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </Isian>
      <Isian id="koreksi-alasan" label="Alasan koreksi (wajib, 5–300 karakter)" bantuan="Pengurus komunitas diberi tahu dan koreksi tercatat di jejak audit.">
        <AreaIsian id="koreksi-alasan" rows={3} maxLength={300} value={alasan} onChange={(e) => setAlasan(e.target.value)} />
      </Isian>
    </DialogFormulir>
  );
}

/** Dialog Hapus (frame 294543): DELETE dengan {reason}. Catatan yang tertaut produk dijawab 409 oleh BE (frame 294920 "tidak bisa hapus"). */
function DialogHapus({ catatan, onTutup }: { catatan: CatatanOlahan; onTutup: () => void }) {
  const api = useApi();
  const qc = useQueryClient();
  const [galat, setGalat] = React.useState<string | undefined>();
  const hapus = useMutation({
    mutationFn: (reason: string) => api(`/komunitas/${catatan.komunitasId}/processing-records/${catatan.id}`, { method: 'DELETE', body: { reason } }),
    onSuccess: () => {
      segarkan(qc);
      tampilkanToastBerhasil('Catatan olahan dihapus', 'Pengurus diberi tahu. Tercatat di jejak audit.');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menghapus catatan olahan.'))
  });
  if (catatan.jumlahProduk > 0) {
    return (
      <DialogInformasi buka onBukaBerubah={(b) => !b && onTutup()} judul="Catatan tidak bisa dihapus" objek={`${catatan.typeName} · ${catatan.komunitasName}`}>
        <KotakDampak nada="kuning" judul="Sudah dipakai produk Pasar">
          Catatan ini dipakai {formatNumber(catatan.jumlahProduk)} produk Pasar ({kg2(catatan.usedKg)}). Nonaktifkan atau ubah produknya lewat Pengurus lebih dulu, lalu hapus catatan ini.
        </KotakDampak>
      </DialogInformasi>
    );
  }
  return (
    <DialogAlasanAdmin
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Hapus catatan olahan?"
      objek={`${catatan.typeName} · ${catatan.komunitasName} · ${tanggalSingkat(catatan.recordedOn)}`}
      ringkasan={[
        { label: 'Jumlah', nilai: kg2(catatan.quantityKg) },
        { label: 'Dicatat oleh', nilai: catatan.dicatatOleh.name }
      ]}
      labelAksi="Hapus catatan"
      onKonfirmasi={(r) => {
        setGalat(undefined);
        hapus.mutate(r);
      }}
      sedangMemproses={hapus.isPending}
      galat={galat}
    />
  );
}

/** Panel catatan olahan (frame 293789): detail, pemakaian Pasar, Koreksi dan Hapus beralasan. */
export function PanelCatatan({ catatan, onTutup, navigasi }: { catatan: CatatanOlahan | null; onTutup: () => void; navigasi: NavigasiPanel }) {
  const [dialog, setDialog] = React.useState<'koreksi' | 'hapus' | null>(null);
  React.useEffect(() => setDialog(null), [catatan?.id]);
  const c = catatan;
  return (
    <>
      <PanelSamping
        buka={Boolean(c)}
        onBukaBerubah={(b) => !b && onTutup()}
        judul={c ? `${c.typeName}, ${kg2(c.quantityKg)}` : 'Catatan olahan'}
        keterangan={c ? `${c.komunitasName} · ${tanggalSingkat(c.recordedOn)}` : undefined}
        lencana={c ? c.jumlahProduk > 0 ? <Lencana varian="daun">Dipakai Pasar</Lencana> : <Lencana varian="netral">Belum dipakai</Lencana> : undefined}
        footer={
          <>
            <div className="mr-auto flex items-center gap-2">
              <Tombol varian="sekunder" aria-label="Sebelumnya" disabled={!navigasi.onSebelumnya} onClick={navigasi.onSebelumnya}>
                Sebelumnya
              </Tombol>
              <Tombol varian="sekunder" aria-label="Berikutnya" disabled={!navigasi.onBerikutnya} onClick={navigasi.onBerikutnya}>
                Berikutnya
              </Tombol>
              {navigasi.posisi ? <span className="text-xs text-tinta-700">{navigasi.posisi}</span> : null}
            </div>
            <Tombol varian="bahayaGaris" onClick={() => setDialog('hapus')}>
              Hapus
            </Tombol>
            <Tombol onClick={() => setDialog('koreksi')}>Koreksi</Tombol>
          </>
        }
      >
        {c ? (
          <div className="flex flex-col gap-4">
            <dl className="flex flex-col">
              <Baris label="Jenis olahan">{c.typeName}</Baris>
              <Baris label="Jumlah">{kg2(c.quantityKg)}</Baris>
              <Baris label="Dipakai produk Pasar">
                {kg2(c.usedKg)} · {formatNumber(c.jumlahProduk)} produk
              </Baris>
              <Baris label="Sisa">{kg2(c.sisaKg)}</Baris>
              <Baris label="Tanggal produksi">{tanggalSingkat(c.recordedOn)}</Baris>
              <Baris label="Dicatat oleh">
                {c.dicatatOleh.name}
                {c.dicatatOleh.memberCode ? ` (${c.dicatatOleh.memberCode})` : ''}
              </Baris>
              <Baris label="Komunitas">
                <Link href={`/admin/komunitas/${c.komunitasId}`} className="font-semibold text-hutan-700 underline-offset-2 hover:underline">
                  {c.komunitasName}
                </Link>
              </Baris>
              {c.note ? <Baris label="Catatan">{c.note}</Baris> : null}
              {c.correctedAt ? <Baris label="Terakhir dikoreksi">{tanggalSingkat(c.correctedAt)}</Baris> : null}
            </dl>
            <KotakDampak nada="daun" judul="Koreksi dan hapus beralasan">
              Pengurus komunitas diberi tahu dan tindakan tercatat di jejak audit. Catatan yang sudah dipakai produk Pasar tidak dapat dihapus.
            </KotakDampak>
          </div>
        ) : null}
      </PanelSamping>
      {c && dialog === 'koreksi' ? <DialogKoreksi catatan={c} onTutup={() => setDialog(null)} /> : null}
      {c && dialog === 'hapus' ? <DialogHapus catatan={c} onTutup={() => setDialog(null)} /> : null}
    </>
  );
}
