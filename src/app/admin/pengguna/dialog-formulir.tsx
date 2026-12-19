'use client';

import { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { ADMIN_PASSWORD_HINT, adminPasswordProblem, isAdminPasswordValid } from '@/lib/admin-password';
import { GLOBAL_ROLE_LABEL, KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { AreaIsian, DialogFormulir, Isian, KolomIsian, KotakDampak, PilihanIsian, tampilkanToastBerhasil } from '@/components/admin-1';
import { KomunitasRole, type KomunitasSummary, type UserSummary } from '@green-community/types';
import { KolomSandi } from './dialog-aksi';
import {
  kodeAnggota,
  keanggotaanPenempatan,
  keanggotaanUtama,
  MAKS_ALASAN,
  MIN_ALASAN,
  namaKomunitas,
  opsiKomunitas,
  pesanGalat,
  teksPeranKomunitas,
  URUTAN_PERAN,
  useDaftarKomunitas,
  useStafLain
} from './data';

const SEGARKAN = ['users', 'users-stats', 'users-team', 'admin-team', 'users-deleted', 'komunitas-all', 'komunitas-members-staf'];

export function useSegarkan() {
  const queryClient = useQueryClient();
  return () => {
    for (const k of SEGARKAN) queryClient.invalidateQueries({ queryKey: [k] });
    queryClient.invalidateQueries({ queryKey: ['nav-count', 'komunitas'] });
  };
}

/** Pilihan satu dari tiga peran komunitas (tombol 44, terpilih hutan/900 dengan tanda centang). Label dari KOMUNITAS_ROLE_LABEL. */
export function PilihPeran({ nilai, onUbah }: { nilai: KomunitasRole; onUbah: (r: KomunitasRole) => void }) {
  return (
    <div role="radiogroup" aria-label="Peran di komunitas" className="flex gap-3">
      {URUTAN_PERAN.map((r) => {
        const terpilih = r === nilai;
        return (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={terpilih}
            onClick={() => onUbah(r)}
            className={cn(
              'flex h-11 min-w-0 flex-1 items-center justify-center gap-1 rounded-r1-12 border px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2',
              terpilih ? 'border-transparent bg-hutan-900 font-semibold text-white' : 'border-tinta-500 bg-kartu text-tinta-900 hover:bg-krem-50'
            )}
          >
            {terpilih ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
            <span className="truncate">{KOMUNITAS_ROLE_LABEL[r]}</span>
          </button>
        );
      })}
    </div>
  );
}

const CATATAN_ANGGOTA = `${KOMUNITAS_ROLE_LABEL.PENGURUS} dan ${KOMUNITAS_ROLE_LABEL.PETUGAS} otomatis juga terdaftar sebagai ${KOMUNITAS_ROLE_LABEL.ANGGOTA} di komunitasnya.`;

/* ----------------------------- Tambah pengguna (182272) ----------------------------- */

/** POST /users/community-account (Admin A2-D5): akun baru dengan sandi awal yang wajib diganti saat masuk pertama; kuota staf dihormati. Galat BE: 409 kuota penuh, 400 email ganda, 403 di luar wilayah. */
export function DialogTambahPengguna({ buka, onBukaBerubah }: { buka: boolean; onBukaBerubah: (b: boolean) => void }) {
  if (!buka) return null;
  return <IsiTambah onBukaBerubah={onBukaBerubah} />;
}
function IsiTambah({ onBukaBerubah }: { onBukaBerubah: (b: boolean) => void }) {
  const api = useApi();
  const segarkan = useSegarkan();
  const daftar = useDaftarKomunitas(true);
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', komunitasId: '', role: KomunitasRole.ANGGOTA });
  const [galat, setGalat] = useState<string | undefined>();
  const [lihat, setLihat] = useState(false);
  const ubah = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  const simpan = useMutation({
    mutationFn: () =>
      api<{ id?: string }>('/users/community-account', {
        method: 'POST',
        body: { name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim() || undefined, komunitasId: f.komunitasId, role: f.role, initialPassword: f.password }
      }),
    onSuccess: () => {
      segarkan();
      tampilkanToastBerhasil('Pengguna ditambahkan', 'Sandi awal wajib diganti saat masuk pertama. Tercatat di Jejak audit.');
      onBukaBerubah(false);
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menambah pengguna.'))
  });

  const masalahSandi = adminPasswordProblem(f.password);
  const lengkap = f.name.trim() && f.email.trim() && isAdminPasswordValid(f.password) && f.komunitasId;
  return (
    <DialogFormulir
      buka
      onBukaBerubah={onBukaBerubah}
      judul="Tambah pengguna"
      objek="Akun baru di sebuah komunitas"
      labelSimpan="Tambah pengguna"
      simpanNonaktif={!lengkap}
      onSimpan={() => simpan.mutate()}
      sedangMemproses={simpan.isPending}
      galat={galat}
    >
      <Isian id="tp-nama" label="Nama (wajib)">
        <KolomIsian id="tp-nama" value={f.name} maxLength={120} onChange={(e) => ubah('name', e.target.value)} placeholder="Nama lengkap" />
      </Isian>
      <Isian id="tp-email" label="Email (wajib)" bantuan="Harus belum dipakai akun lain.">
        <KolomIsian id="tp-email" type="email" value={f.email} onChange={(e) => ubah('email', e.target.value)} placeholder="nama@email.com" />
      </Isian>
      <Isian id="tp-telepon" label="Nomor telepon (opsional)">
        <KolomIsian id="tp-telepon" inputMode="tel" value={f.phone} onChange={(e) => ubah('phone', e.target.value)} placeholder="Contoh: 081234567890" />
      </Isian>
      <Isian id="tp-sandi" label="Sandi awal (wajib)" bantuan={masalahSandi ?? `${ADMIN_PASSWORD_HINT}. Sampaikan lewat jalur aman; pengguna wajib menggantinya saat masuk pertama.`}>
        <KolomSandi id="tp-sandi" value={f.password} onChange={(v) => ubah('password', v)} placeholder={ADMIN_PASSWORD_HINT} lihat={lihat} onLihat={() => setLihat((v) => !v)} />
      </Isian>
      <Isian id="tp-komunitas" label="Komunitas (wajib)">
        <PilihanIsian id="tp-komunitas" value={f.komunitasId} onChange={(e) => ubah('komunitasId', e.target.value)}>
          <option value="">Pilih komunitas</option>
          {(daftar.data?.items ?? []).map((k) => (
            <option key={k.id} value={k.id}>
              {opsiKomunitas(k)}
            </option>
          ))}
        </PilihanIsian>
      </Isian>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-bold text-hutan-900">Peran di komunitas (wajib)</p>
        <PilihPeran nilai={f.role} onUbah={(r) => ubah('role', r)} />
        <p className="text-xs text-tinta-700">{CATATAN_ANGGOTA}</p>
      </div>
    </DialogFormulir>
  );
}

/* ----------------------------- Buat akun admin (183868) ----------------------------- */

/** Hanya Super Admin: POST /users (otomatis Admin Wilayah), lalu POST /users/:id/global-role untuk cakupan wilayah. */
export function DialogBuatAkunAdmin({ buka, onBukaBerubah }: { buka: boolean; onBukaBerubah: (b: boolean) => void }) {
  if (!buka) return null;
  return <IsiBuatAdmin onBukaBerubah={onBukaBerubah} />;
}
function IsiBuatAdmin({ onBukaBerubah }: { onBukaBerubah: (b: boolean) => void }) {
  const api = useApi();
  const segarkan = useSegarkan();
  const daftar = useDaftarKomunitas(true);
  const kecamatan = useKecamatan(daftar.data?.items);
  const [f, setF] = useState({ name: '', email: '', password: '', wilayah: '' });
  const [lihat, setLihat] = useState(false);
  const [dibuatId, setDibuatId] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | undefined>();

  const simpan = useMutation({
    mutationFn: async () => {
      let id = dibuatId;
      if (!id) {
        const akun = await api<{ id: string }>('/users', { method: 'POST', body: { name: f.name.trim(), email: f.email.trim(), password: f.password } });
        id = akun.id;
        setDibuatId(id);
      }
      await api(`/users/${id}/global-role`, { method: 'POST', body: { role: 'REGIONAL_ADMIN', regionScope: f.wilayah } });
    },
    onSuccess: () => {
      segarkan();
      tampilkanToastBerhasil('Akun admin dibuat', 'Akun langsung aktif dan tercatat di Jejak audit.');
      onBukaBerubah(false);
    },
    onError: (err) => {
      if (dibuatId) segarkan();
      setGalat(pesanGalat(err, 'Gagal membuat akun admin.'));
    }
  });

  const masalahSandi = adminPasswordProblem(f.password);
  const lengkap = f.name.trim() && f.email.trim() && isAdminPasswordValid(f.password) && f.wilayah;
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => {
        if (!b && dibuatId) segarkan();
        onBukaBerubah(b);
      }}
      judul="Buat akun admin"
      objek="Khusus Super Admin"
      labelSimpan={dibuatId ? 'Coba simpan wilayah' : 'Buat akun admin'}
      simpanNonaktif={!lengkap}
      onSimpan={() => simpan.mutate()}
      sedangMemproses={simpan.isPending}
      galat={galat ? (dibuatId ? `Akun sudah dibuat, tetapi wilayah belum tersimpan: ${galat}` : galat) : undefined}
    >
      <Isian id="ba-nama" label="Nama (wajib)" bantuan="Maksimal 120 karakter.">
        <KolomIsian id="ba-nama" value={f.name} maxLength={120} disabled={!!dibuatId} onChange={(e) => setF((s) => ({ ...s, name: e.target.value }))} placeholder="Nama lengkap" />
      </Isian>
      <Isian id="ba-email" label="Email (wajib)" bantuan="Harus belum dipakai akun lain.">
        <KolomIsian id="ba-email" type="email" value={f.email} disabled={!!dibuatId} onChange={(e) => setF((s) => ({ ...s, email: e.target.value }))} placeholder="nama@email.com" />
      </Isian>
      <Isian id="ba-sandi" label="Kata sandi (wajib)" bantuan={masalahSandi ?? `${ADMIN_PASSWORD_HINT}. Sampaikan lewat jalur aman.`}>
        <KolomSandi id="ba-sandi" value={f.password} onChange={(v) => setF((s) => ({ ...s, password: v }))} placeholder={ADMIN_PASSWORD_HINT} lihat={lihat} onLihat={() => setLihat((v) => !v)} />
      </Isian>
      <div className="flex flex-col gap-0.5">
        <p className="text-xs text-tinta-700">Peran</p>
        <p className="text-sm font-semibold text-tinta-900">{GLOBAL_ROLE_LABEL.REGIONAL_ADMIN}</p>
      </div>
      <Isian id="ba-wilayah" label="Cakupan wilayah (wajib)" bantuan="Pilih kecamatan; Admin Wilayah hanya melihat data wilayahnya.">
        <PilihanIsian id="ba-wilayah" value={f.wilayah} onChange={(e) => setF((s) => ({ ...s, wilayah: e.target.value }))}>
          <option value="">Pilih kecamatan</option>
          {kecamatan.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </PilihanIsian>
      </Isian>
      <p className="text-xs text-tinta-700">Hanya Super Admin yang dapat membuat akun admin. Akun langsung aktif tanpa kode OTP dan tercatat di Jejak audit.</p>
    </DialogFormulir>
  );
}

function useKecamatan(items: Pick<KomunitasSummary, 'kecamatan'>[] | undefined): string[] {
  return useMemo(() => {
    const set = new Map<string, string>();
    for (const k of items ?? []) {
      const nama = k.kecamatan?.trim();
      if (nama && !set.has(nama.toLowerCase())) set.set(nama.toLowerCase(), nama);
    }
    return [...set.values()].sort((a, b) => a.localeCompare(b, 'id'));
  }, [items]);
}

/* ----------------------------- Ubah wilayah (247968) ----------------------------- */

/** POST /users/:id/global-role {role: REGIONAL_ADMIN, regionScope} (upsert). Wilayah saat ini tidak ada di GET /users (BUTUH BE), jadi tidak ditampilkan. */
export function DialogUbahWilayah({ user, onTutup }: { user: UserSummary | null; onTutup: () => void }) {
  if (!user) return null;
  return <IsiWilayah key={user.id} user={user} onTutup={onTutup} />;
}
function IsiWilayah({ user, onTutup }: { user: UserSummary; onTutup: () => void }) {
  const api = useApi();
  const segarkan = useSegarkan();
  const daftar = useDaftarKomunitas(true);
  const kecamatan = useKecamatan(daftar.data?.items);
  const [wilayah, setWilayah] = useState('');
  const [galat, setGalat] = useState<string | undefined>();
  const simpan = useMutation({
    mutationFn: () => api(`/users/${user.id}/global-role`, { method: 'POST', body: { role: 'REGIONAL_ADMIN', regionScope: wilayah } }),
    onSuccess: () => {
      segarkan();
      tampilkanToastBerhasil('Wilayah admin diubah', 'Tercatat di Jejak audit.');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal mengubah wilayah admin.'))
  });
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Ubah wilayah admin"
      objek={`${user.name} · ${user.email}`}
      labelSimpan="Simpan wilayah"
      simpanNonaktif={!wilayah}
      onSimpan={() => simpan.mutate()}
      sedangMemproses={simpan.isPending}
      galat={galat}
    >
      <Isian id="uw-wilayah" label="Cakupan wilayah (wajib)" bantuan="Pilih kecamatan; Admin Wilayah hanya melihat data wilayahnya.">
        <PilihanIsian id="uw-wilayah" value={wilayah} onChange={(e) => setWilayah(e.target.value)}>
          <option value="">Pilih kecamatan</option>
          {kecamatan.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </PilihanIsian>
      </Isian>
      <KotakDampak nada="kuning" judul="Dampak perubahan">
        Admin ini hanya melihat data kecamatan baru. Data wilayah lama tidak berubah dan riwayat tetap di Jejak audit.
      </KotakDampak>
    </DialogFormulir>
  );
}

/* ----------------------------- Ubah peran (186389) ----------------------------- */

/** PATCH /users/:id/membership {komunitasId|null, role|null}. Keanggotaan lama dinonaktifkan oleh BE, tidak dihapus. */
export function DialogUbahPeran({ user, onTutup }: { user: UserSummary | null; onTutup: () => void }) {
  if (!user) return null;
  return <IsiPeran key={user.id} user={user} onTutup={onTutup} />;
}
function IsiPeran({ user, onTutup }: { user: UserSummary; onTutup: () => void }) {
  const api = useApi();
  const segarkan = useSegarkan();
  const daftar = useDaftarKomunitas(true);
  const sekarang = keanggotaanPenempatan(user);
  const [komunitasId, setKomunitasId] = useState(sekarang?.komunitasId ?? '');
  const [role, setRole] = useState<KomunitasRole>(sekarang?.role ?? KomunitasRole.ANGGOTA);
  const [galat, setGalat] = useState<string | undefined>();
  const [alasan, setAlasan] = useState('');
  const utama = keanggotaanUtama(user);
  const staf = useStafLain(utama?.komunitasId, utama?.role, user.id);

  const simpan = useMutation({
    // Admin A2: alasan 5..300 wajib (dicek BE).
    mutationFn: () => api(`/users/${user.id}/membership`, { method: 'PATCH', body: { komunitasId: komunitasId || null, role: komunitasId ? role : null, reason: alasan.trim() } }),
    onSuccess: () => {
      segarkan();
      tampilkanToastBerhasil('Penempatan dan peran disimpan', 'Tercatat di Jejak audit.');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menyimpan penempatan dan peran.'))
  });

  const berubah = komunitasId !== (sekarang?.komunitasId ?? '') || (komunitasId !== '' && role !== sekarang?.role);
  const stafPeran = utama ? (KOMUNITAS_ROLE_LABEL[utama.role] ?? utama.role) : '';
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Ubah penempatan dan peran"
      objek={[user.name, kodeAnggota(user)].filter(Boolean).join(' · ')}
      labelSimpan="Simpan peran"
      simpanNonaktif={!berubah || alasan.trim().length < MIN_ALASAN}
      onSimpan={() => simpan.mutate()}
      sedangMemproses={simpan.isPending}
      galat={galat}
    >
      <div className="flex flex-col gap-0.5">
        <p className="text-xs text-tinta-700">Peran saat ini</p>
        <p className="text-sm font-semibold text-tinta-900">
          {teksPeranKomunitas(user)}
          {namaKomunitas(user) ? ` di ${namaKomunitas(user)}` : ''}
        </p>
      </div>
      <Isian id="up-komunitas" label="Komunitas" bantuan="Pilih komunitas, atau Tanpa komunitas untuk mengeluarkan dari semua komunitas.">
        <PilihanIsian id="up-komunitas" value={komunitasId} onChange={(e) => setKomunitasId(e.target.value)}>
          <option value="">Tanpa komunitas</option>
          {(daftar.data?.items ?? []).map((k) => (
            <option key={k.id} value={k.id}>
              {opsiKomunitas(k)}
            </option>
          ))}
        </PilihanIsian>
      </Isian>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-bold text-hutan-900">Peran di komunitas</p>
        <div className={cn(!komunitasId && 'pointer-events-none opacity-60')} aria-disabled={!komunitasId}>
          <PilihPeran nilai={role} onUbah={setRole} />
        </div>
        <p className="text-xs text-tinta-700">{CATATAN_ANGGOTA}</p>
      </div>
      {utama && staf.perlu ? (
        <div className="flex flex-col gap-0.5">
          <p className="text-xs text-tinta-700">
            {stafPeran} aktif lain di {utama.komunitasName}
          </p>
          <p className="text-sm font-semibold text-tinta-900">
            {staf.memuat ? 'Memeriksa…' : staf.gagal ? 'Jumlah tidak dapat dimuat.' : staf.jumlah === 0 ? 'Tidak ada' : `${staf.jumlah} orang: ${staf.lain.slice(0, 3).join(', ')}${staf.jumlah > 3 ? `, dan ${staf.jumlah - 3} lainnya` : ''}`}
          </p>
        </div>
      ) : null}
      <Isian id="up-alasan" label={`Alasan (wajib, ${MIN_ALASAN}–${MAKS_ALASAN} karakter)`} bantuan={`${alasan.length}/${MAKS_ALASAN} karakter. Tercatat di Jejak audit.`}>
        <AreaIsian id="up-alasan" value={alasan} maxLength={MAKS_ALASAN} placeholder="Tulis alasan perubahan" onChange={(e) => setAlasan(e.target.value)} />
      </Isian>
      <KotakDampak nada="kuning" judul="Dampak perubahan">
        Keanggotaan lama dinonaktifkan, tidak dihapus. Riwayat tetap tersimpan. Ditolak bila komunitas jadi tanpa {KOMUNITAS_ROLE_LABEL.PENGURUS} atau {KOMUNITAS_ROLE_LABEL.PETUGAS} aktif.
      </KotakDampak>
    </DialogFormulir>
  );
}

/* ----------------------------- Ubah profil (188075) ----------------------------- */

/** PATCH /users/:id {name, email, phone|null}. Peran dan status punya endpoint sendiri. */
export function DialogUbahProfil({ user, onTutup }: { user: UserSummary | null; onTutup: () => void }) {
  if (!user) return null;
  return <IsiProfil key={user.id} user={user} onTutup={onTutup} />;
}
function IsiProfil({ user, onTutup }: { user: UserSummary; onTutup: () => void }) {
  const api = useApi();
  const segarkan = useSegarkan();
  const [nama, setNama] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [telepon, setTelepon] = useState(user.phone ?? '');
  const [galat, setGalat] = useState<string | undefined>();
  const simpan = useMutation({
    mutationFn: () => api(`/users/${user.id}`, { method: 'PATCH', body: { name: nama.trim(), email: email.trim(), phone: telepon.trim() || null } }),
    onSuccess: () => {
      segarkan();
      tampilkanToastBerhasil('Profil disimpan', 'Tercatat di Jejak audit.');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menyimpan profil.'))
  });
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Ubah profil"
      objek={[user.name, kodeAnggota(user)].filter(Boolean).join(' · ')}
      labelSimpan="Simpan profil"
      simpanNonaktif={!nama.trim() || !email.trim()}
      onSimpan={() => simpan.mutate()}
      sedangMemproses={simpan.isPending}
      galat={galat}
    >
      <Isian id="pr-nama" label="Nama (wajib)" bantuan="Maksimal 120 karakter.">
        <KolomIsian id="pr-nama" value={nama} maxLength={120} onChange={(e) => setNama(e.target.value)} />
      </Isian>
      <Isian id="pr-email" label="Email untuk masuk (wajib)" bantuan="Harus belum dipakai akun lain.">
        <KolomIsian id="pr-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Isian>
      <Isian id="pr-telepon" label="Nomor telepon (opsional)" bantuan="Nomor Indonesia. Kosongkan untuk menghapus.">
        <KolomIsian id="pr-telepon" inputMode="tel" value={telepon} onChange={(e) => setTelepon(e.target.value)} placeholder="Contoh: 081234567890" />
      </Isian>
      <KotakDampak nada="daun" judul="Peran dan status">
        Tidak berubah dari sini. Perubahan profil tercatat di Jejak audit.
      </KotakDampak>
    </DialogFormulir>
  );
}
