'use client';

import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { formatDate, formatKg, formatNumber } from '@/lib/format';
import { VERIFICATION_STATUS_LABEL } from '@/lib/labels';
import { invalidateDomains, invalidateNavCount } from '@/lib/query-keys';
import {
  AreaIsian,
  DialogFormulir,
  DialogInformasi,
  DialogKonfirmasiBerisiko,
  Isian,
  KotakDampak,
  RingkasanDialog,
  Tombol,
  tampilkanToastBerhasil
} from '@/components/admin-1';
import { VerificationStatus } from '@green-community/types';
import { WASTE_FACILITY_LABEL } from '@/lib/labels';
import { labelUmur, MAKS_ALASAN, MIN_ALASAN, pesanGalat, umurHari, useDataKomunitas, type BarisKomunitas, type CekHapus } from './data';

export type JenisAksi = 'periksa' | 'setujui' | 'tolak' | 'tangguhkan' | 'pulihkan' | 'hapus';
export interface AksiKomunitas {
  jenis: JenisAksi;
  row: BarisKomunitas;
}

/*
 * Dialog Komunitas Admin 1.0 (section 150469): periksa pendaftaran 179548, setujui 163914, tolak 165394, tangguhkan 167601,
 * pulihkan 169704, hapus 170277. Endpoint: POST /komunitas/:id/verify, /suspend, /unsuspend, DELETE /komunitas/:id.
 * Alasan: tolak wajib (BE), hapus wajib (desain; BE menyimpannya di audit dan Komunitas terhapus), tangguhkan dan setujui opsional (BE).
 */
export function DialogAksiKomunitas({ aksi, onUbah, onTerhapus }: { aksi: AksiKomunitas | null; onUbah: (a: AksiKomunitas | null) => void; /** Dipanggil setelah komunitas berhasil dihapus, mis. untuk meninggalkan halaman detailnya. */ onTerhapus?: () => void }) {
  if (!aksi) return null;
  return <IsiDialog key={`${aksi.jenis}:${aksi.row.id}`} aksi={aksi} onUbah={onUbah} onTerhapus={onTerhapus} />;
}

function objekKomunitas(row: BarisKomunitas) {
  return `${row.name} · Kec. ${row.kecamatan}`;
}

function IsiDialog({ aksi, onUbah, onTerhapus }: { aksi: AksiKomunitas; onUbah: (a: AksiKomunitas | null) => void; onTerhapus?: () => void }) {
  const { row, jenis } = aksi;
  const api = useApi();
  const queryClient = useQueryClient();
  const idCentang = useId();
  const { detail, pengurus, bulan } = useDataKomunitas(row.id);
  const [diperiksa, setDiperiksa] = useState(false);
  const [catatan, setCatatan] = useState('');
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState<string | undefined>();
  // Admin A2: syarat hapus (delete-check) dimuat hanya untuk dialog Hapus.
  const cek = useQuery({
    queryKey: ['komunitas-delete-check', row.id],
    queryFn: () => api<CekHapus>(`/komunitas/${row.id}/delete-check`),
    enabled: jenis === 'hapus'
  });

  const tutup = () => onUbah(null);
  const pendaftar = pengurus[0]?.user.name ?? row.contactName ?? '—';
  const umur = umurHari(row.createdAt);
  const diajukan = `${formatDate(row.createdAt)}, ${umur === 0 ? 'hari ini' : `menunggu ${labelUmur(umur)}`}`;
  const statusLabel = VERIFICATION_STATUS_LABEL[row.verificationStatus] ?? row.verificationStatus;
  const setoranBulan = bulan.data
    ? `${formatNumber(bulan.data.transactionCount)} setoran · ${formatKg(bulan.data.totalWeightKg)} kg (bulan ini)`
    : '—';

  function sesudah(judul: string, hapus = false) {
    queryClient.invalidateQueries({ queryKey: ['komunitas-list'] });
    queryClient.invalidateQueries({ queryKey: ['komunitas-all'] });
    queryClient.invalidateQueries({ queryKey: ['komunitas-stats-admin'] });
    // Komunitas yang baru dihapus tidak dimuat ulang (404); datanya hanya ditandai basi.
    const refetchType = hapus ? 'none' : 'active';
    queryClient.invalidateQueries({ queryKey: ['admin-komunitas-profile', row.id], refetchType });
    queryClient.invalidateQueries({ queryKey: ['komunitas-detail', row.id], refetchType });
    queryClient.invalidateQueries({ queryKey: ['komunitas-deleted'] });
    queryClient.invalidateQueries({ queryKey: ['komunitas-scope-options'] });
    void invalidateNavCount(queryClient, 'komunitas');
    if (hapus) void invalidateDomains(queryClient, 'setoran');
    tampilkanToastBerhasil(judul, 'Tercatat di jejak audit.');
    tutup();
    if (hapus) onTerhapus?.();
  }

  const verifikasi = useMutation({
    mutationFn: (body: { status: VerificationStatus; note?: string }) => api(`/komunitas/${row.id}/verify`, { method: 'POST', body }),
    onSuccess: (_d, body) => sesudah(body.status === VerificationStatus.APPROVED ? 'Komunitas disetujui' : 'Pendaftaran ditolak'),
    onError: (err) => setGalat(pesanGalat(err, 'Gagal memperbarui status pendaftaran.'))
  });
  const tangguhkan = useMutation({
    mutationFn: (body: { reason: string }) => api(`/komunitas/${row.id}/suspend`, { method: 'POST', body }),
    onSuccess: () => sesudah('Komunitas ditangguhkan'),
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menangguhkan komunitas.'))
  });
  const pulihkan = useMutation({
    mutationFn: (body: { reason: string }) => api(`/komunitas/${row.id}/unsuspend`, { method: 'POST', body }),
    onSuccess: () => sesudah('Komunitas dipulihkan'),
    onError: (err) => setGalat(pesanGalat(err, 'Gagal memulihkan komunitas.'))
  });
  const hapus = useMutation({
    mutationFn: (body: { reason: string }) => api(`/komunitas/${row.id}`, { method: 'DELETE', body }),
    onSuccess: () => sesudah('Komunitas dihapus', true),
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menghapus komunitas.'))
  });

  const bukaDialog = (buka: boolean) => {
    if (!buka) tutup();
  };

  if (jenis === 'periksa') {
    const d = detail.data;
    return (
      <DialogInformasi
        buka
        onBukaBerubah={bukaDialog}
        judul="Periksa pendaftaran"
        objek={objekKomunitas(row)}
        aksi={
          <>
            <Tombol varian="bahayaGaris" onClick={() => onUbah({ jenis: 'tolak', row })}>
              Tolak
            </Tombol>
            <Tombol disabled={!diperiksa} aria-describedby={!diperiksa ? `${idCentang}-ket` : undefined} onClick={() => onUbah({ jenis: 'setujui', row })}>
              Setujui…
            </Tombol>
          </>
        }
      >
        <RingkasanDialog
          baris={[
            { label: 'Nama komunitas', nilai: row.name },
            { label: 'Kecamatan', nilai: row.kecamatan },
            { label: 'Kelurahan', nilai: d?.kelurahan || '—' },
            { label: 'Alamat', nilai: d?.address || '—' },
            { label: 'Narahubung', nilai: d?.contactName || row.contactName || '—' },
            { label: 'Pendaftar', nilai: pendaftar },
            { label: 'Fasilitas', nilai: d ? (d.facilities.length ? d.facilities.map((f) => WASTE_FACILITY_LABEL[f] ?? f).join(', ') : 'Belum dipilih') : '—' },
            { label: 'Diajukan', nilai: diajukan },
            { label: 'Status', nilai: statusLabel }
          ]}
        />
        <label htmlFor={idCentang} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-r1-12 px-3 text-sm text-tinta-900">
          <input
            id={idCentang}
            type="checkbox"
            checked={diperiksa}
            onChange={(e) => setDiperiksa(e.target.checked)}
            className="h-[18px] w-[18px] shrink-0 accent-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          />
          Data pendaftaran sudah diperiksa
        </label>
        <p id={`${idCentang}-ket`} className="text-xs text-tinta-700">
          Setujui aktif setelah dicentang, lalu minta konfirmasi. Tolak meminta alasan.
        </p>
      </DialogInformasi>
    );
  }

  if (jenis === 'setujui') {
    return (
      <DialogFormulir
        buka
        onBukaBerubah={bukaDialog}
        judul="Setujui komunitas ini?"
        objek={objekKomunitas(row)}
        labelSimpan="Setujui komunitas"
        onSimpan={() => {
          setGalat(undefined);
          verifikasi.mutate({ status: VerificationStatus.APPROVED, note: catatan.trim() || undefined });
        }}
        sedangMemproses={verifikasi.isPending}
        galat={galat}
      >
        <RingkasanDialog
          baris={[
            { label: 'Pendaftar', nilai: pendaftar },
            { label: 'Diajukan', nilai: diajukan },
            { label: 'Status', nilai: `${statusLabel} menjadi ${VERIFICATION_STATUS_LABEL.APPROVED}` }
          ]}
        />
        <KotakDampak nada="kuning" judul="Tidak bisa dikembalikan">
          Setelah disetujui, status tidak bisa kembali ke Ditinjau atau Ditolak. Untuk menghentikan sementara, gunakan Tangguhkan.
        </KotakDampak>
        <Isian id={`${idCentang}-catatan`} label="Catatan (opsional)" bantuan={`${catatan.length}/${MAKS_ALASAN} karakter. Keputusan tercatat di jejak audit.`}>
          <AreaIsian id={`${idCentang}-catatan`} value={catatan} maxLength={MAKS_ALASAN} placeholder="Tulis catatan" onChange={(e) => setCatatan(e.target.value)} />
        </Isian>
        <KotakDampak nada="daun" judul="Setelah disetujui">
          Pengurus diberi tahu dan daftar harga acuan disalin ke katalog komunitas. Catatan hanya tersimpan di jejak audit.
        </KotakDampak>
      </DialogFormulir>
    );
  }

  if (jenis === 'tolak') {
    return (
      <DialogKonfirmasiBerisiko
        buka
        onBukaBerubah={bukaDialog}
        judul="Tolak pendaftaran komunitas ini?"
        objek={objekKomunitas(row)}
        ringkasan={[
          { label: 'Pendaftar', nilai: pendaftar },
          { label: 'Diajukan', nilai: diajukan },
          { label: 'Status', nilai: `${statusLabel} menjadi ${VERIFICATION_STATUS_LABEL.REJECTED}` }
        ]}
        peringatan={{
          judul: 'Dampak penolakan',
          isi: 'Komunitas belum bisa dioperasikan dan sesi masuk anggotanya diakhiri. Pengurus dapat memperbaiki data lalu mengajukan ulang dengan akun yang sama.'
        }}
        alasan={{
          label: `Alasan penolakan (wajib, ${MIN_ALASAN}–${MAKS_ALASAN} karakter)`,
          placeholder: 'Jelaskan apa yang perlu diperbaiki',
          nilai: alasan,
          onUbah: setAlasan,
          maksimum: MAKS_ALASAN,
          minimum: MIN_ALASAN,
          bantuan: 'Terlihat oleh Pengurus dan tercatat di jejak audit.'
        }}
        labelBahaya="Tolak pendaftaran"
        onKonfirmasi={() => {
          setGalat(undefined);
          verifikasi.mutate({ status: VerificationStatus.REJECTED, note: alasan.trim() });
        }}
        sedangMemproses={verifikasi.isPending}
        galat={galat}
      />
    );
  }

  const ringkasanKomunitas = [
    { label: 'Pengurus', nilai: pengurus.length ? pengurus.map((m) => m.user.name).join(', ') : '—' },
    { label: 'Anggota', nilai: `${formatNumber(row.memberCount)} orang` }
  ];

  if (jenis === 'tangguhkan') {
    return (
      <DialogKonfirmasiBerisiko
        buka
        onBukaBerubah={bukaDialog}
        judul="Tangguhkan komunitas ini?"
        objek={objekKomunitas(row)}
        ringkasan={[...ringkasanKomunitas, { label: 'Setoran', nilai: setoranBulan }]}
        peringatan={{
          judul: 'Yang berhenti sementara',
          isi: 'Penerimaan, verifikasi, koreksi, dan penghapusan setoran, termasuk setoran yang masih menunggu, serta aktivitas Pasar. Komunitas tidak dihitung di peringkat, dasbor, dan laporan kota. Keanggotaan tetap, dan komunitas bisa dipulihkan.'
        }}
        alasan={{
          label: `Alasan (wajib, ${MIN_ALASAN}–${MAKS_ALASAN} karakter)`,
          placeholder: 'Tulis alasan penangguhan',
          nilai: alasan,
          onUbah: setAlasan,
          maksimum: MAKS_ALASAN,
          minimum: MIN_ALASAN,
          bantuan: 'Pengurus diberi tahu dan tindakan tercatat di jejak audit.'
        }}
        labelBahaya="Tangguhkan komunitas"
        onKonfirmasi={() => {
          setGalat(undefined);
          tangguhkan.mutate({ reason: alasan.trim() });
        }}
        sedangMemproses={tangguhkan.isPending}
        galat={galat}
      />
    );
  }

  if (jenis === 'pulihkan') {
    return (
      <DialogFormulir
        buka
        onBukaBerubah={bukaDialog}
        judul="Pulihkan komunitas ini?"
        objek={objekKomunitas(row)}
        labelSimpan="Pulihkan komunitas"
        simpanNonaktif={alasan.trim().length < MIN_ALASAN}
        onSimpan={() => {
          setGalat(undefined);
          pulihkan.mutate({ reason: alasan.trim() });
        }}
        sedangMemproses={pulihkan.isPending}
        galat={galat}
      >
        <RingkasanDialog baris={[...ringkasanKomunitas, { label: 'Status', nilai: 'Ditangguhkan menjadi Aktif' }]} />
        <KotakDampak nada="daun" judul="Setelah dipulihkan">
          Setoran dan aktivitas Pasar bisa dijalankan lagi. Komunitas kembali dihitung di peringkat, dasbor, dan laporan kota. Pengurus dan Petugas aktif
          diberi tahu, dan tindakan ini tercatat di jejak audit.
        </KotakDampak>
        <Isian id={`${idCentang}-alasan`} label={`Alasan (wajib, ${MIN_ALASAN}–${MAKS_ALASAN} karakter)`} bantuan={`${alasan.length}/${MAKS_ALASAN} karakter.`}>
          <AreaIsian id={`${idCentang}-alasan`} value={alasan} maxLength={MAKS_ALASAN} placeholder="Tulis alasan pemulihan" onChange={(e) => setAlasan(e.target.value)} />
        </Isian>
      </DialogFormulir>
    );
  }

  // Frame 268736: syarat hapus belum terpenuhi.
  if (cek.data && !cek.data.bisaDihapus) {
    return (
      <DialogInformasi
        buka
        onBukaBerubah={bukaDialog}
        judul="Tidak bisa dihapus"
        objek={objekKomunitas(row)}
        aksi={
          <Tombol varian="sekunder" onClick={tutup}>
            Mengerti
          </Tombol>
        }
      >
        <p className="text-sm text-tinta-900">Komunitas ini belum memenuhi syarat berikut. Selesaikan dulu, lalu coba hapus lagi.</p>
        <ul aria-label="Syarat hapus komunitas" className="flex flex-col gap-2">
          {cek.data.syarat.map((sy) => (
            <li key={sy.kode} className="flex items-start gap-3 rounded-r1-12 bg-krem-50 p-3">
              <span className={sy.ok ? 'text-sm font-bold text-hutan-700' : 'text-sm font-bold text-bahaya-600'}>{sy.ok ? 'Terpenuhi' : 'Belum'}</span>
              <span className="min-w-0 flex-1 text-sm text-tinta-900">
                {sy.label}
                {!sy.ok && typeof sy.nilai === 'number' ? ` (${formatNumber(sy.nilai)})` : ''}
              </span>
            </li>
          ))}
        </ul>
      </DialogInformasi>
    );
  }

  return (
    <DialogKonfirmasiBerisiko
      buka
      onBukaBerubah={bukaDialog}
      judul="Hapus komunitas ini?"
      objek={objekKomunitas(row)}
      ringkasan={[...ringkasanKomunitas, { label: 'Setoran', nilai: setoranBulan }]}
      peringatan={{
        judul: 'Hanya bisa dipulihkan Super Admin dalam 30 hari',
        isi: 'Pemulihan lewat halaman Komunitas terhapus; sesudah 30 hari tidak bisa lagi. Komunitas hilang dari daftar dan peringkat, semua keanggotaan aktif dinonaktifkan, dan permintaan bergabung yang menunggu dihapus. Riwayat setoran, poin, dan audit tetap disimpan. Hapus ditolak bila masih ada saldo tabungan, saldo poin, atau pesanan Pasar berjalan.'
      }}
      alasan={{
        label: `Alasan (wajib, ${MIN_ALASAN}–${MAKS_ALASAN} karakter)`,
        placeholder: 'Tulis alasan penghapusan',
        nilai: alasan,
        onUbah: setAlasan,
        maksimum: MAKS_ALASAN,
        minimum: MIN_ALASAN,
        bantuan: 'Tampil di Komunitas terhapus dan jejak audit, tidak dikirim ke anggota.'
      }}
      info={{ label: 'Notifikasi ke anggota', isi: "Anggota menerima pesan berjudul 'Komunitas dinonaktifkan'." }}
      labelBahaya="Hapus komunitas"
      onKonfirmasi={() => {
        setGalat(undefined);
        hapus.mutate({ reason: alasan.trim() });
      }}
      sedangMemproses={hapus.isPending}
      galat={galat}
    />
  );
}
