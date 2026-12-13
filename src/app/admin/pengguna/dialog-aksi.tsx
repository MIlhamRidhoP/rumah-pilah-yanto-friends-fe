'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { ADMIN_PASSWORD_HINT, adminPasswordProblem, isAdminPasswordValid } from '@/lib/admin-password';
import { formatDate } from '@/lib/format';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { AreaIsian, DialogFormulir, DialogKonfirmasiBerisiko, Isian, KolomIsian, KotakDampak, RingkasanDialog, tampilkanToastBerhasil } from '@/components/admin-1';
import { type UserSummary } from '@green-community/types';
import {
  kodeAnggota,
  keanggotaanUtama,
  LABEL_STATUS,
  MAKS_ALASAN,
  MIN_ALASAN,
  namaKomunitas,
  pesanGalat,
  sisaHari,
  useStafLain,
  labelPeran,
  type AkunTerhapus
} from './data';

export type AksiAkun =
  | { jenis: 'status'; user: UserSummary; ke: 'ACTIVE' | 'INACTIVE' }
  | { jenis: 'sandi'; user: UserSummary }
  | { jenis: 'hapus'; user: UserSummary }
  | { jenis: 'pulihkan'; akun: AkunTerhapus; jendelaHari: number }
  | { jenis: 'cabut'; user: UserSummary };

/*
 * Dialog Pengguna dan peran 1.0: Nonaktifkan 164403, Atur sandi 165832, Hapus akun 167160, Pulihkan 190845, Cabut akses admin (dari Tim admin 233883).
 * Endpoint: PATCH /users/:id/status, PATCH /users/:id/password, DELETE /users/:id {reason}, POST /users/:id/restore, DELETE /users/:id/global-role/REGIONAL_ADMIN.
 */
export function DialogAksiAkun({ aksi, onTutup }: { aksi: AksiAkun | null; onTutup: () => void }) {
  if (!aksi) return null;
  const kunci = aksi.jenis === 'pulihkan' ? aksi.akun.id : aksi.user.id;
  return <IsiDialog key={`${aksi.jenis}:${kunci}`} aksi={aksi} onTutup={onTutup} />;
}

function objekAkun(u: UserSummary) {
  return [u.name, kodeAnggota(u), labelPeran(u)?.label, namaKomunitas(u)].filter(Boolean).join(' · ');
}

function IsiDialog({ aksi, onTutup }: { aksi: AksiAkun; onTutup: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [galat, setGalat] = useState<string | undefined>();
  const [alasan, setAlasan] = useState('');
  const [sandi, setSandi] = useState('');
  const [ulang, setUlang] = useState('');
  const [lihat, setLihat] = useState(false);

  // Hook dipanggil pada semua jenis agar urutan hook tetap; hanya berlaku untuk dialog berpengguna.
  const pengguna = aksi.jenis === 'pulihkan' ? null : aksi.user;
  const stafM = pengguna ? keanggotaanUtama(pengguna) : null;
  const staf = useStafLain(stafM?.komunitasId, stafM?.role, pengguna?.id ?? '');

  function segarkan() {
    for (const k of ['users', 'users-stats', 'users-deleted', 'users-team', 'admin-team', 'users-export-count']) queryClient.invalidateQueries({ queryKey: [k] });
    queryClient.invalidateQueries({ queryKey: ['komunitas-members-staf'] });
  }
  function selesai(judul: string, keterangan = 'Tercatat di jejak audit.') {
    segarkan();
    tampilkanToastBerhasil(judul, keterangan);
    onTutup();
  }

  const ubahStatus = useMutation({
    // Admin A2: alasan 5..300 wajib untuk Admin (BE menolak tanpa alasan).
    mutationFn: (body: { id: string; status: 'ACTIVE' | 'INACTIVE'; reason: string }) =>
      api(`/users/${body.id}/status`, { method: 'PATCH', body: { status: body.status, reason: body.reason } }),
    onSuccess: (_d, v) => selesai(v.status === 'ACTIVE' ? 'Akun diaktifkan kembali' : 'Akun dinonaktifkan'),
    onError: (err) => setGalat(pesanGalat(err, 'Gagal memperbarui status akun.'))
  });
  const aturSandi = useMutation({
    mutationFn: (v: { id: string; password: string }) => api(`/users/${v.id}/password`, { method: 'PATCH', body: { password: v.password } }),
    onSuccess: () => selesai('Kata sandi diatur', 'Sesi aktif pengguna diakhiri.'),
    onError: (err) => setGalat(pesanGalat(err, 'Gagal mengatur kata sandi.'))
  });
  const hapus = useMutation({
    mutationFn: (v: { id: string; reason: string }) => api(`/users/${v.id}`, { method: 'DELETE', body: { reason: v.reason } }),
    onSuccess: () => selesai('Akun dihapus', 'Bisa dipulihkan Super Admin dalam 30 hari.'),
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menghapus akun.'))
  });
  const pulihkan = useMutation({
    mutationFn: (id: string) => api(`/users/${id}/restore`, { method: 'POST' }),
    onSuccess: () => selesai('Akun dipulihkan'),
    onError: (err) => setGalat(pesanGalat(err, 'Gagal memulihkan akun.'))
  });
  const cabut = useMutation({
    mutationFn: (id: string) => api(`/users/${id}/global-role/REGIONAL_ADMIN`, { method: 'DELETE' }),
    onSuccess: () => selesai('Akses admin dicabut'),
    onError: (err) => setGalat(pesanGalat(err, 'Gagal mencabut akses admin.'))
  });

  const bukaUbah = (buka: boolean) => {
    if (!buka) onTutup();
  };
  const infoStaf = stafM && staf.perlu ? infoDariStaf(stafM, staf, pengguna!) : undefined;

  if (aksi.jenis === 'status') {
    const { user, ke } = aksi;
    if (ke === 'INACTIVE') {
      return (
        <DialogKonfirmasiBerisiko
          buka
          onBukaBerubah={bukaUbah}
          judul={`Nonaktifkan akun ${user.name}?`}
          objek={objekAkun(user)}
          ringkasan={[
            { label: 'Akses', nilai: 'Semua sesi langsung diakhiri' },
            { label: 'Data', nilai: 'Akun, riwayat, dan keanggotaan tidak dihapus' },
            { label: 'Pemulihan', nilai: 'Bisa diaktifkan kembali kapan saja' },
            { label: 'Pencatatan', nilai: 'Tercatat di Jejak audit atas nama Anda' }
          ]}
          peringatan={
            infoStaf
              ? {
                  nada: 'kuning',
                  judul: `Cek ${KOMUNITAS_ROLE_LABEL[stafM!.role]} pengganti`,
                  isi: `${user.name} tidak bisa bekerja sebagai ${KOMUNITAS_ROLE_LABEL[stafM!.role]} selama nonaktif. Pastikan ${stafM!.komunitasName} punya ${KOMUNITAS_ROLE_LABEL[stafM!.role]} lain yang aktif.`
                }
              : undefined
          }
          alasan={{
            label: `Alasan (wajib, ${MIN_ALASAN}–${MAKS_ALASAN} karakter)`,
            placeholder: 'Contoh: akun tidak lagi dipakai',
            nilai: alasan,
            onUbah: setAlasan,
            maksimum: MAKS_ALASAN,
            minimum: MIN_ALASAN,
            bantuan: 'Tersimpan di Jejak audit.'
          }}
          info={infoStaf}
          labelBahaya="Nonaktifkan akun"
          onKonfirmasi={() => ubahStatus.mutate({ id: user.id, status: 'INACTIVE', reason: alasan.trim() })}
          sedangMemproses={ubahStatus.isPending}
          galat={galat}
        />
      );
    }
    return (
      <DialogFormulir
        buka
        onBukaBerubah={bukaUbah}
        judul={`Aktifkan kembali akun ${user.name}?`}
        objek={objekAkun(user)}
        labelSimpan="Aktifkan akun"
        simpanNonaktif={alasan.trim().length < MIN_ALASAN}
        onSimpan={() => ubahStatus.mutate({ id: user.id, status: 'ACTIVE', reason: alasan.trim() })}
        sedangMemproses={ubahStatus.isPending}
        galat={galat}
      >
        <RingkasanDialog
          baris={[
            { label: 'Status sekarang', nilai: LABEL_STATUS[user.status] ?? user.status },
            { label: 'Akses', nilai: 'Pengguna bisa masuk lagi dengan kata sandinya yang sekarang' },
            { label: 'Pencatatan', nilai: 'Tercatat di Jejak audit atas nama Anda' }
          ]}
        />
        <Isian id="alasan-aktif" label={`Alasan (wajib, ${MIN_ALASAN}–${MAKS_ALASAN} karakter)`} bantuan={`${alasan.length}/${MAKS_ALASAN} karakter.`}>
          <AreaIsian id="alasan-aktif" value={alasan} maxLength={MAKS_ALASAN} placeholder="Tulis alasan" onChange={(e) => setAlasan(e.target.value)} />
        </Isian>
      </DialogFormulir>
    );
  }

  if (aksi.jenis === 'sandi') {
    const { user } = aksi;
    const masalah = adminPasswordProblem(sandi);
    const beda = ulang.length > 0 && ulang !== sandi;
    const siap = isAdminPasswordValid(sandi) && ulang === sandi;
    return (
      <DialogFormulir
        buka
        onBukaBerubah={bukaUbah}
        judul="Atur kata sandi baru"
        objek={objekAkun(user)}
        labelSimpan="Atur kata sandi"
        simpanNonaktif={!siap}
        onSimpan={() => aturSandi.mutate({ id: user.id, password: sandi })}
        sedangMemproses={aturSandi.isPending}
        galat={galat}
      >
        <KotakDampak nada="kuning" judul={`Semua sesi ${user.name} akan diakhiri`}>
          {user.name} harus masuk lagi dengan kata sandi baru. Sampaikan langsung kepadanya; sistem tidak mengirim email.
        </KotakDampak>
        <Isian id="sandi-baru" label="Kata sandi baru (wajib)" bantuan={masalah ?? `${ADMIN_PASSWORD_HINT}.`}>
          <KolomSandi id="sandi-baru" value={sandi} onChange={setSandi} placeholder="Ketik kata sandi baru" lihat={lihat} onLihat={() => setLihat((v) => !v)} />
        </Isian>
        <Isian id="sandi-ulang" label="Ulangi kata sandi baru" bantuan={beda ? 'Kata sandi belum sama dengan isian di atas.' : 'Harus sama dengan isian di atas.'}>
          <KolomSandi id="sandi-ulang" value={ulang} onChange={setUlang} placeholder="Ketik ulang kata sandi" lihat={lihat} onLihat={() => setLihat((v) => !v)} />
        </Isian>
      </DialogFormulir>
    );
  }

  if (aksi.jenis === 'hapus') {
    const { user } = aksi;
    return (
      <DialogKonfirmasiBerisiko
        buka
        onBukaBerubah={bukaUbah}
        judul={`Hapus akun ${user.name}?`}
        objek={objekAkun(user)}
        ringkasan={[
          { label: 'Akses', nilai: 'Semua sesi diakhiri; peran admin (bila ada) dicabut' },
          { label: 'Komunitas', nilai: 'Keanggotaan jadi nonaktif; permintaan gabung tertunda dihapus' },
          { label: 'Riwayat', nilai: 'Setoran, poin, dan Jejak audit tetap tersimpan' },
          { label: 'Pemulihan', nilai: '30 hari, hanya oleh Super Admin. Peran dan keanggotaan perlu diatur ulang' }
        ]}
        peringatan={{
          judul: 'Setelah 30 hari data pribadi dapat dianonimkan permanen',
          isi: stafM && staf.perlu ? `Ditolak bila ${user.name} ${KOMUNITAS_ROLE_LABEL[stafM.role]} aktif terakhir. Tunjuk penggantinya lebih dulu.` : 'Akun yang dihapus tidak bisa masuk lagi sampai dipulihkan.'
        }}
        alasan={{
          label: `Alasan penghapusan (wajib, ${MIN_ALASAN}–${MAKS_ALASAN} karakter)`,
          placeholder: 'Contoh: akun ganda',
          nilai: alasan,
          onUbah: setAlasan,
          maksimum: MAKS_ALASAN,
          minimum: MIN_ALASAN,
          bantuan: 'Tersimpan di Jejak audit.'
        }}
        info={infoStaf}
        labelBahaya="Hapus akun"
        onKonfirmasi={() => hapus.mutate({ id: user.id, reason: alasan.trim() })}
        sedangMemproses={hapus.isPending}
        galat={galat}
      />
    );
  }

  if (aksi.jenis === 'cabut') {
    const { user } = aksi;
    return (
      <DialogKonfirmasiBerisiko
        buka
        onBukaBerubah={bukaUbah}
        judul={`Cabut akses admin ${user.name}?`}
        objek={`${user.name} · ${user.email}`}
        ringkasan={[
          { label: 'Akses', nilai: 'Tidak bisa lagi membuka konsol Admin; berlaku pada permintaan berikutnya' },
          { label: 'Akun', nilai: 'Akun dan keanggotaan komunitas tidak dihapus' },
          { label: 'Pencatatan', nilai: 'Tercatat di Jejak audit atas nama Anda' }
        ]}
        labelBahaya="Cabut akses"
        onKonfirmasi={() => cabut.mutate(user.id)}
        sedangMemproses={cabut.isPending}
        galat={galat}
      />
    );
  }

  const { akun, jendelaHari } = aksi;
  const sisa = sisaHari(akun.recoverableUntil);
  return (
    <DialogFormulir
      buka
      onBukaBerubah={bukaUbah}
      judul={`Pulihkan akun ${akun.name}?`}
      objek={`${akun.name} · ${akun.email}`}
      labelSimpan="Pulihkan akun"
      onSimpan={() => pulihkan.mutate(akun.id)}
      sedangMemproses={pulihkan.isPending}
      galat={galat}
    >
      <RingkasanDialog
        baris={[
          { label: 'Dihapus', nilai: formatDate(akun.deletedAt) },
          { label: 'Batas pemulihan', nilai: `${formatDate(akun.recoverableUntil)}, tersisa ${sisa} hari dari ${jendelaHari} hari` },
          { label: 'Status', nilai: 'Terhapus menjadi Aktif' },
          { label: 'Wewenang', nilai: 'Hanya Super Admin' },
          { label: 'Pencatatan', nilai: 'Tercatat di Jejak audit atas nama Anda' }
        ]}
      />
      <KotakDampak nada="kuning" judul="Periksa peran dan keanggotaan">
        Keduanya perlu diatur ulang setelah akun dipulihkan. Lewat {jendelaHari} hari, data pribadi dapat dianonimkan permanen.
      </KotakDampak>
    </DialogFormulir>
  );
}

function infoDariStaf(m: NonNullable<ReturnType<typeof keanggotaanUtama>>, staf: ReturnType<typeof useStafLain>, user: UserSummary) {
  const peran = KOMUNITAS_ROLE_LABEL[m.role] ?? m.role;
  const isi = staf.memuat
    ? 'Memeriksa…'
    : staf.gagal
      ? 'Jumlah tidak dapat dimuat.'
      : staf.jumlah === 0
        ? `Tidak ada. ${user.name} satu-satunya ${peran} aktif di ${m.komunitasName}.`
        : `${staf.jumlah} orang: ${staf.lain.slice(0, 3).join(', ')}${staf.jumlah > 3 ? `, dan ${staf.jumlah - 3} lainnya` : ''}`;
  return { label: `${peran} aktif lain di ${m.komunitasName}`, isi };
}

/** Kolom kata sandi dengan tombol lihat (target 44). */
export function KolomSandi({
  id,
  value,
  onChange,
  placeholder,
  lihat,
  onLihat
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  lihat: boolean;
  onLihat: () => void;
}) {
  return (
    <div className="relative">
      <KolomIsian id={id} type={lihat ? 'text' : 'password'} autoComplete="new-password" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pr-12" />
      <button
        type="button"
        onClick={onLihat}
        aria-label={lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
        aria-pressed={lihat}
        className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-r1-12 text-tinta-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
      >
        {lihat ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
      </button>
    </div>
  );
}
