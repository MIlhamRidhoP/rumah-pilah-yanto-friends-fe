'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { isSuperAdminUser, type MfaStatus } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { ADMIN_PASSWORD_HINT, adminPasswordProblem, isAdminPasswordValid } from '@/lib/admin-password';
import { formatDate } from '@/lib/format';
import { logout } from '@/lib/session-end';
import { cn } from '@/lib/utils';
import { Isian, JudulHalaman, KeadaanGagal, KolomIsian, Lencana, MemuatTabel, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { KolomSandi } from '../pengguna/dialog-aksi';
import { pesanGalat } from './data';
import { FotoProfilAdmin } from './foto-profil';
import { DialogAktifkan2FA, DialogKodeAutentikator, DialogKodePemulihan } from './dialog-mfa';
import { KartuTimAdmin } from './tim-admin';
import { TabBawaan } from './bawaan';
import { TabLaporanTersimpan } from './laporan-tersimpan';
import { IsiAturanAnomali, useAturanAnomali } from '../antrean/panel-aturan';
import { useStatusSesiStabil } from '@/hooks/use-sesi-siap';

/**
 * Pengaturan Admin 1.0 (section 150480): lima tab. Bawaan komunitas baru 301446 + dialog simpan 171167 (lama ke baru + alasan; Super Admin saja,
 * Admin Wilayah baca saja), Aturan anomali 301698 (isi sama dengan panel Antrean; GET/PUT /admin/anomaly-rules), Laporan tersimpan 301950
 * (Jalankan/Ubah/Hapus; /admin/saved-reports), Profil dan akun, Tim admin 302454 (cabut diri sendiri nonaktif), tablet 303935. Dialog lain: cabut admin
 * 169355, Aktifkan 2FA 188929, Kode pemulihan 190456, Tambah admin 191996, Memuat 224071, Kosong 224462, Gagal 224816, Berhasil 225170 (toast), Admin Wilayah 232659.
 * Endpoint profil: /auth/me (GET lewat sesi, PATCH nama), PATCH /auth/change-password, /auth/mfa/*, GET /users?roleFilter=ADMIN, POST /users,
 * POST /users/:id/global-role, DELETE /users/:id/global-role/:role. Tab Kuota akun belum digambar (tidak dibuat).
 * Ubah kata sandi dipertahankan dari halaman lama (tidak ada frame desainnya; memakai bahasa visual yang sama).
 */

type Bagian = 'bawaan' | 'anomali' | 'laporan' | 'profil' | 'tim';

const BAGIAN: { id: Bagian; label: string }[] = [
  { id: 'bawaan', label: 'Bawaan komunitas baru' },
  { id: 'anomali', label: 'Aturan anomali' },
  { id: 'laporan', label: 'Laporan tersimpan' },
  { id: 'profil', label: 'Profil dan akun' },
  { id: 'tim', label: 'Tim admin' }
];

/** Tab Aturan anomali (frame 301698): isi yang sama dengan panel Aturan anomali di Antrean, sebagai kartu. */
function TabAnomali() {
  const ctl = useAturanAnomali(true);
  const { d, simpan, superAdmin } = ctl;
  return (
    <section aria-label="Aturan anomali" className="flex flex-col gap-4 rounded-r1-20 bg-kartu p-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-lg font-bold text-hutan-900">Aturan anomali</h2>
        <p className="text-xs text-tinta-700">Ambang bawaan global untuk semua komunitas.</p>
      </div>
      <IsiAturanAnomali ctl={ctl} />
      {d && superAdmin ? (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <Tombol varian="sekunder" className="mr-auto" onClick={ctl.kembalikanBawaan}>
            Kembalikan bawaan
          </Tombol>
          <Tombol disabled={simpan.isPending || ctl.tidakSah} onClick={() => simpan.mutate()}>
            {simpan.isPending ? 'Menyimpan…' : 'Simpan aturan'}
          </Tombol>
        </div>
      ) : null}
    </section>
  );
}

function BarisPengaturan({ judul, keterangan, children }: { judul: string; keterangan?: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-tinta-900">{judul}</p>
        {keterangan ? <p className="text-xs text-tinta-700">{keterangan}</p> : null}
      </div>
      {children}
    </div>
  );
}

function KartuProfil() {
  const api = useApi();
  const { data: session, update } = useSession();
  const superAdmin = isSuperAdminUser(session?.user);
  const wilayah = superAdmin ? 'Semua wilayah' : session?.user?.regionScope?.trim() || 'Belum ditentukan';
  const [nama, setNama] = useState(session?.user?.name ?? '');
  const [galat, setGalat] = useState<string | undefined>();
  useEffect(() => {
    if (session?.user?.name) setNama(session.user.name);
  }, [session?.user?.name]);

  const simpanNama = useMutation({
    mutationFn: () => api<{ name: string }>('/auth/me', { method: 'PATCH', body: { name: nama.trim() } }),
    onSuccess: async (baru) => {
      await update({ name: baru.name });
      setGalat(undefined);
      tampilkanToastBerhasil('Nama profil diperbarui');
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal memperbarui nama.'))
  });
  const berubah = nama.trim().length >= 2 && nama.trim() !== (session?.user?.name ?? '').trim();

  return (
    <section aria-label="Profil" className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-hutan-900">Profil</h2>
        <Lencana varian="hutan">{superAdmin ? 'Super Admin' : 'Admin Wilayah'}</Lencana>
      </div>
      <FotoProfilAdmin />
      <form
        className="flex flex-col gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (berubah && !simpanNama.isPending) simpanNama.mutate();
        }}
      >
        <label htmlFor="admin-nama-sendiri" className="text-sm font-semibold text-tinta-900">
          Nama
        </label>
        <div className="flex flex-wrap gap-3">
          <KolomIsian id="admin-nama-sendiri" className="min-w-[200px] flex-1" value={nama} maxLength={120} onChange={(e) => setNama(e.target.value)} placeholder="Nama lengkap Anda" />
          <Tombol type="submit" disabled={!berubah || simpanNama.isPending}>
            {simpanNama.isPending ? 'Menyimpan…' : 'Simpan nama'}
          </Tombol>
        </div>
        {galat ? (
          <p role="alert" className="text-xs font-semibold text-bahaya-600">
            {galat}
          </p>
        ) : null}
      </form>
      <BarisPengaturan judul="Email" keterangan={session?.user?.email ?? '—'} />
      <BarisPengaturan judul="Wilayah operasional" keterangan={wilayah} />
    </section>
  );
}

function KartuKataSandi() {
  const api = useApi();
  const [saatIni, setSaatIni] = useState('');
  const [baru, setBaru] = useState('');
  const [ulang, setUlang] = useState('');
  const [lihat, setLihat] = useState(false);
  const [galat, setGalat] = useState<string | undefined>();
  const ubah = useMutation({
    mutationFn: () => api<{ changed: true }>('/auth/change-password', { method: 'PATCH', body: { currentPassword: saatIni, newPassword: baru } }),
    onSuccess: async () => {
      tampilkanToastBerhasil('Kata sandi berhasil diubah', 'Silakan masuk kembali dengan kata sandi baru.');
      setSaatIni('');
      setBaru('');
      setUlang('');
      // Sama seperti Keluar: cabut sesi di server, buang cache lokal, lalu signOut.
      await logout('/login');
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal mengganti kata sandi.'))
  });
  const beda = ulang.length > 0 && ulang !== baru;
  const bisa = saatIni.length > 0 && isAdminPasswordValid(baru) && ulang === baru && !ubah.isPending;
  return (
    <form
      aria-label="Ubah kata sandi"
      className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (bisa) ubah.mutate();
      }}
    >
      <div className="flex flex-col gap-0.5">
        <h2 className="text-lg font-bold text-hutan-900">Ubah kata sandi</h2>
        <p className="text-xs text-tinta-700">Setelah kata sandi diganti, semua sesi aktif akan diminta masuk kembali.</p>
      </div>
      <Isian id="sandi-saat-ini" label="Kata sandi saat ini">
        <KolomIsian id="sandi-saat-ini" type={lihat ? 'text' : 'password'} autoComplete="current-password" value={saatIni} onChange={(e) => setSaatIni(e.target.value)} placeholder="Masukkan kata sandi saat ini" />
      </Isian>
      <Isian id="sandi-baru-admin" label="Kata sandi baru" bantuan={adminPasswordProblem(baru) ?? ADMIN_PASSWORD_HINT}>
        <KolomSandi id="sandi-baru-admin" value={baru} onChange={setBaru} placeholder={ADMIN_PASSWORD_HINT} lihat={lihat} onLihat={() => setLihat((v) => !v)} />
      </Isian>
      <Isian id="sandi-ulang-admin" label="Konfirmasi kata sandi baru" bantuan={beda ? 'Konfirmasi kata sandi tidak cocok.' : undefined}>
        <KolomIsian id="sandi-ulang-admin" type={lihat ? 'text' : 'password'} autoComplete="new-password" aria-invalid={beda} value={ulang} onChange={(e) => setUlang(e.target.value)} placeholder="Ulangi kata sandi baru" />
      </Isian>
      {galat ? (
        <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
          {galat}
        </p>
      ) : null}
      <div>
        <Tombol type="submit" disabled={!bisa}>
          {ubah.isPending ? 'Menyimpan…' : 'Ubah kata sandi'}
        </Tombol>
      </div>
    </form>
  );
}

function KartuVerifikasi() {
  const api = useApi();
  const status = useStatusSesiStabil();
  const [dialog, setDialog] = useState<'aktifkan' | 'nonaktif' | 'ulang' | null>(null);
  const [kode, setKode] = useState<string[] | null>(null);
  const mfa = useQuery({
    queryKey: ['mfa-status'],
    queryFn: () => api<MfaStatus>('/auth/mfa/status'),
    enabled: status === 'authenticated'
  });
  const s = mfa.data;
  return (
    <section aria-label="Verifikasi dua langkah" className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-hutan-900">Verifikasi dua langkah</h2>
        {s ? <Lencana varian={s.enabled ? 'sukses' : 'peringatan'}>{s.enabled ? 'Aktif' : 'Belum aktif'}</Lencana> : null}
      </div>
      {mfa.isPending ? (
        <p role="status" className="py-2 text-sm text-tinta-700">
          Memuat status verifikasi…
        </p>
      ) : mfa.isError || !s ? (
        <KeadaanGagal className="p-6" keterangan={pesanGalat(mfa.error, 'Status verifikasi belum bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void mfa.refetch()} />
      ) : (
        <BarisPengaturan
          judul="2FA"
          keterangan={
            s.enabled
              ? `Aktif${s.enabledAt ? ` sejak ${formatDate(s.enabledAt)}` : ''} · ${s.recoveryCodesRemaining} kode pemulihan tersisa.`
              : `Kode tambahan saat masuk, selain kata sandi.${s.mandatory ? ' Wajib untuk akun admin.' : ''}`
          }
        >
          <div className="flex flex-wrap gap-3">
            {s.enabled ? (
              <>
                <Tombol varian="sekunder" onClick={() => setDialog('ulang')}>
                  Buat ulang kode pemulihan
                </Tombol>
                {!s.mandatory ? (
                  <Tombol varian="bahayaGaris" onClick={() => setDialog('nonaktif')}>
                    Nonaktifkan
                  </Tombol>
                ) : null}
              </>
            ) : (
              <Tombol onClick={() => setDialog('aktifkan')}>Aktifkan 2FA</Tombol>
            )}
          </div>
        </BarisPengaturan>
      )}
      {dialog === 'aktifkan' ? (
        <DialogAktifkan2FA
          onTutup={() => setDialog(null)}
          onKode={(k) => {
            setDialog(null);
            setKode(k);
          }}
        />
      ) : null}
      {dialog === 'nonaktif' || dialog === 'ulang' ? (
        <DialogKodeAutentikator
          mode={dialog}
          onTutup={() => setDialog(null)}
          onKode={(k) => {
            setDialog(null);
            setKode(k);
          }}
        />
      ) : null}
      {kode ? <DialogKodePemulihan kode={kode} onSelesai={() => setKode(null)} /> : null}
    </section>
  );
}

export default function PengaturanPage() {
  // useSearchParams (tab aktif di URL) perlu batas Suspense agar build tidak gagal.
  return (
    <Suspense fallback={null}>
      <Pengaturan />
    </Suspense>
  );
}

function Pengaturan() {
  const status = useStatusSesiStabil();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  // Tab aktif disimpan di URL (?tab=bawaan|anomali|laporan|profil|tim); nilai tak dikenal jatuh ke tab pertama.
  const tabUrl = sp.get('tab');
  const bagian: Bagian = BAGIAN.find((b) => b.id === tabUrl)?.id ?? 'bawaan';
  const daftarTab = useRef<(HTMLButtonElement | null)[]>([]);
  const setBagian = (id: Bagian) => {
    const p = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : sp.toString());
    p.set('tab', id);
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };
  // Papan ketik tab vertikal: panah atas/bawah, Home, End memindahkan fokus dan memilih tab (roving tabindex).
  const tombolKunci = (e: React.KeyboardEvent, indeks: number) => {
    let ke = -1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') ke = (indeks + 1) % BAGIAN.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') ke = (indeks - 1 + BAGIAN.length) % BAGIAN.length;
    else if (e.key === 'Home') ke = 0;
    else if (e.key === 'End') ke = BAGIAN.length - 1;
    if (ke < 0) return;
    e.preventDefault();
    setBagian(BAGIAN[ke].id);
    daftarTab.current[ke]?.focus();
  };
  const judul = (
    <JudulHalaman
      remahRoti={
        <nav aria-label="Remah roti">
          Admin <span aria-hidden="true">/</span> Pengaturan
        </nav>
      }
      judul="Pengaturan"
      subjudul="Bawaan komunitas baru, aturan anomali, laporan tersimpan, profil dan keamanan akun, serta tim admin."
    />
  );
  if (status === 'loading') {
    return (
      <>
        {judul}
        <MemuatTabel label="Memuat pengaturan" baris={4} />
      </>
    );
  }
  const item = (id: Bagian, label: string, indeks: number) => (
    <button
      key={id}
      ref={(el) => {
        daftarTab.current[indeks] = el;
      }}
      type="button"
      role="tab"
      id={`tab-pengaturan-${id}`}
      aria-selected={bagian === id}
      aria-controls="panel-pengaturan"
      tabIndex={bagian === id ? 0 : -1}
      onClick={() => setBagian(id)}
      onKeyDown={(e) => tombolKunci(e, indeks)}
      className={cn(
        'flex h-11 items-center rounded-r1-12 px-4 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
        bagian === id ? 'bg-hutan-900 font-semibold text-white' : 'text-tinta-700 hover:bg-krem-50'
      )}
    >
      {label}
    </button>
  );
  return (
    <>
      {judul}
      <div className="flex flex-col items-start gap-6 min-[1200px]:flex-row">
        <div
          role="tablist"
          aria-orientation="vertical"
          aria-label="Bagian pengaturan"
          className="flex w-full flex-col gap-1 rounded-r1-20 bg-kartu p-3 min-[1200px]:w-[232px] min-[1200px]:shrink-0"
        >
          {BAGIAN.map((b, i) => item(b.id, b.label, i))}
        </div>
        <div role="tabpanel" id="panel-pengaturan" aria-labelledby={`tab-pengaturan-${bagian}`} className="flex w-full min-w-0 flex-1 flex-col gap-6">
          {bagian === 'bawaan' ? <TabBawaan /> : null}
          {bagian === 'anomali' ? <TabAnomali /> : null}
          {bagian === 'laporan' ? <TabLaporanTersimpan /> : null}
          {bagian === 'profil' ? (
            <>
              <KartuProfil />
              <KartuVerifikasi />
              <KartuKataSandi />
            </>
          ) : null}
          {bagian === 'tim' ? <KartuTimAdmin /> : null}
        </div>
      </div>
    </>
  );
}
