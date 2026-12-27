'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { BookOpen, Camera, KeyRound, Smartphone, Check, ClipboardCheck, Info, ChevronRight, History, Home, ScrollText, Settings, LayoutDashboard, Loader2, LogOut, Store, Tag, Trash2, UserPlus, Users, Wallet } from 'lucide-react';
import { DeleteAccountDialog } from '@/components/account/delete-account-dialog';
import { MfaSettingsCard } from '@/components/account/mfa-settings-card';
import { RoleSwitcherChip } from '@/components/app-shell/role-switcher-chip';
import { LencanaLevel1, levelUntukPoin } from './lencana-level';
import { Chip1, Tombol1 } from '@/components/pwa-1/elemen';
import { SheetBawah1 } from '@/components/pwa-1/sheet';
import { usePasangAplikasi } from '@/components/pwa-1/pasang';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useTema } from '@/hooks/use-tema';
import type { PilihanTema } from '@/lib/tema';
import { useJumlahPengajuanKoreksi } from '@/hooks/use-correction-requests';
import { useMarketSummary } from '@/hooks/use-market';
import { ApiError } from '@/lib/api-client';
import { ACCEPT_FOTO, periksaFoto, periksaIsiFoto } from '@/lib/foto';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { logout } from '@/lib/session-end';
import { cn, initialsOf } from '@/lib/utils';
import type { MembershipSummary, MyContactInfo, PointsBalance } from '@green-community/types';
import { AppBarDetail1, DialogBahaya1, DialogTigaTombol1, Kartu1, Saklar1, kelasIsian1, kelasLabel1 } from './umum';

function BarisTaut1({ href, ikon, judul, sub, lencana, className }: { href: string; ikon: React.ReactNode; judul: string; sub: string; lencana?: number; className?: string }) {
  return (
    <Link
      href={href}
      className={cn('flex min-h-[76px] items-center gap-3 rounded-r1-22 border border-pasir-200 bg-kartu px-4 py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', className)}
    >
      <span className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-r1-16 bg-daun-100 text-hutan-900">{ikon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold text-tinta-900">{judul}</span>
        <span className="block text-xs text-tinta-500">{sub}</span>
      </span>
      {lencana ? (
        <span role="status" aria-label={`${lencana} aktif`} className="flex h-6 min-w-6 items-center justify-center rounded-full bg-kuning-500 px-1.5 text-xs font-bold text-tinta-900">
          {lencana}
        </span>
      ) : null}
      <ChevronRight className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" />
    </Link>
  );
}

function BarisBantuan1({ href, ikon, judul, sub }: { href?: string; ikon: React.ReactNode; judul: string; sub: string }) {
  const isi = (
    <>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-daun-100 text-hutan-900">{ikon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold text-tinta-900">{judul}</span>
        <span className="block text-xs text-tinta-500">{sub}</span>
      </span>
      {href ? <ChevronRight className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" /> : null}
    </>
  );
  const kelas = 'flex min-h-[58px] items-center gap-3 px-4 py-2';
  return href ? (
    <Link href={href} className={cn(kelas, 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-hutan-700')}>
      {isi}
    </Link>
  ) : (
    <div className={kelas}>{isi}</div>
  );
}

/** Label peran khusus sheet "Ganti peran" (Petugas 1.0 frame 49315): ANGGOTA tampil "Warga". Layar lain tetap memakai KOMUNITAS_ROLE_LABEL. */
const LABEL_GANTI_PERAN: Record<MembershipSummary['role'], string> = { PETUGAS: 'Petugas', PENGURUS: 'Pengurus', ANGGOTA: 'Warga' };

const URUTAN_PERAN: Record<MembershipSummary['role'], number> = { PENGURUS: 0, PETUGAS: 1, ANGGOTA: 2 };

/** Satu baris pilihan sheet "Ganti peran". `tampilan` terisi bila pilihan itu tampilan Petugas milik pemegang PENGURUS (tanpa keanggotaan PETUGAS di DB). */
interface PilihanPeran {
  kunci: string;
  membershipId: string;
  role: MembershipSummary['role'];
  komunitasName: string;
  tampilan?: 'PETUGAS';
}

/** Kartu bento Akses cepat (Petugas 1.0 Akun 45479, node 50166/50178): 143 px lebar isi, ikon bulat 32 daun/100, judul 14, sub 12. */
function KartuAkses1({ ikon, judul, sub, href, onKlik }: { ikon: React.ReactNode; judul: string; sub: string; href?: string; onKlik?: () => void }) {
  const kelas =
    'flex min-h-[108px] flex-1 flex-col items-start gap-1 rounded-r1-24 border border-krem-200 bg-kartu p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700';
  const isi = (
    <>
      <span className="flex h-8 w-full items-center justify-between">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-daun-100 text-hutan-900">{ikon}</span>
        <ChevronRight className="h-6 w-6 text-tinta-500" aria-hidden="true" />
      </span>
      <span className="text-sm font-bold text-tinta-900">{judul}</span>
      <span className="text-xs text-tinta-500">{sub}</span>
    </>
  );
  return href ? (
    <Link href={href} className={kelas}>
      {isi}
    </Link>
  ) : (
    <button type="button" onClick={onKlik} className={kelas}>
      {isi}
    </button>
  );
}

/** Akun Anggota 1.0 (frame 23530, dialog Hapus 73126, dialog Keluar 72997). Alur data sama dengan layar lama. Peran PETUGAS/PENGURUS memakai tata letak yang sama tanpa Level, dengan tautan kelola (Akun Petugas 45479, Akun Pengurus 100237). */
const PILIHAN_TAMPILAN: { nilai: PilihanTema; label: string }[] = [
  { nilai: 'sistem', label: 'Ikuti HP' },
  { nilai: 'terang', label: 'Terang' },
  { nilai: 'gelap', label: 'Gelap' }
];

function GrupTampilan1({ staf }: { staf: boolean }) {
  const { pilihan, setPilihan } = useTema();
  return (
    <div className="flex flex-col gap-2">
      <h2 id="akun-tampilan" className={staf ? 'text-sm font-bold text-tinta-500' : 'text-[15px] font-bold text-tinta-900'}>
        Tampilan
      </h2>
      <div role="radiogroup" aria-labelledby="akun-tampilan" className="flex flex-wrap gap-2">
        {PILIHAN_TAMPILAN.map((p) => (
          <Chip1 key={p.nilai} role="radio" aria-checked={pilihan === p.nilai} aria-pressed={undefined} aktif={pilihan === p.nilai} onClick={() => setPilihan(p.nilai)}>
            {p.label}
          </Chip1>
        ))}
      </div>
    </div>
  );
}

export function AkunAnggota1() {
  const { data: session, update, status: statusSesi } = useSession();
  const api = useApi();
  const queryClient = useQueryClient();
  const inputFoto = useRef<HTMLInputElement>(null);
  const [mengunggah, setMengunggah] = useState(false);
  const [foto, setFoto] = useState<{ file: File; pratinjau: string } | null>(null);
  const { membership, memberships, setActiveMembershipId, bacaSaja } = useActiveMembership();
  const { data: pasar } = useMarketSummary();
  const jumlahPengajuanKoreksi = useJumlahPengajuanKoreksi();
  const { siap: siapPasang, terpasang } = usePasangAplikasi();
  const [dialogKeluar, setDialogKeluar] = useState(false);
  const [dialogHapus, setDialogHapus] = useState(false);
  const [dialogHapusSandi, setDialogHapusSandi] = useState(false);
  const [dialogKeluarKomunitas, setDialogKeluarKomunitas] = useState(false);
  const [sheetPeran, setSheetPeran] = useState(false);
  const router = useRouter();

  const punyaPeranStaf =
    !!membership && memberships.some((m) => m.komunitasId === membership.komunitasId && (m.role === 'PENGURUS' || m.role === 'PETUGAS'));
  // Ganti peran = ganti keanggotaan aktif DALAM komunitas yang sama (mis. Petugas <-> Warga); BE tidak punya "ubah peran" terpisah.
  const peranSekomunitas = membership ? memberships.filter((m) => m.komunitasId === membership.komunitasId) : [];
  // Peran berjenjang (keputusan 12 Des): pemegang PENGURUS otomatis bisa tampil sebagai Petugas tanpa keanggotaan PETUGAS di DB.
  // Pilihan "Petugas" itu memakai keanggotaan PENGURUS yang sama dengan tampilan efektif PETUGAS (pemisahan tugas di BE tetap memakai peran asli).
  const pengurusSekomunitas = peranSekomunitas.find((m) => m.role === 'PENGURUS');
  const adaPetugasNyata = peranSekomunitas.some((m) => m.role === 'PETUGAS');
  const pilihanPeran: PilihanPeran[] = [];
  for (const m of peranSekomunitas) {
    pilihanPeran.push({ kunci: m.membershipId, membershipId: m.membershipId, role: m.role, komunitasName: m.komunitasName });
    if (m === pengurusSekomunitas && !adaPetugasNyata) {
      pilihanPeran.push({ kunci: `${m.membershipId}:PETUGAS`, membershipId: m.membershipId, role: 'PETUGAS' as MembershipSummary['role'], komunitasName: m.komunitasName, tampilan: 'PETUGAS' });
    }
  }
  pilihanPeran.sort((a, b) => URUTAN_PERAN[a.role] - URUTAN_PERAN[b.role]);
  const adaTampilanPetugas = pilihanPeran.some((p) => p.tampilan);
  const bisaGantiPeran = pilihanPeran.length >= 2;
  // Pemilih "Ganti keanggotaan" lintas komunitas hanya perlu bila ada keanggotaan di komunitas LAIN; di dalam satu komunitas sudah ditangani kartu Ganti peran (permintaan pemilik 10 Des: jangan dobel).
  const adaKomunitasLain = !!membership && memberships.some((m) => m.komunitasId !== membership.komunitasId);
  const peranStafTertinggi = (peranSekomunitas.find((m) => m.role === 'PENGURUS') ?? peranSekomunitas.find((m) => m.role === 'PETUGAS'))?.role;
  function pilihPeran(p: PilihanPeran) {
    setSheetPeran(false);
    if (p.membershipId === membership?.membershipId && p.role === membership?.role) return;
    setActiveMembershipId(p.membershipId, p.tampilan);
    router.push('/app');
  }
  // Akun nonaktif (mode baca-saja): keluar komunitas adalah aksi tulis keanggotaan, jadi disembunyikan.
  const bisaKeluarKomunitas = !!membership && !punyaPeranStaf && !bacaSaja;
  const keluarKomunitas = useMutation({
    mutationFn: (komunitasId: string) => api(`/komunitas/${komunitasId}/membership/mine`, { method: 'DELETE' }),
    onSuccess: async () => {
      toast.success(`Anda telah keluar dari ${membership?.komunitasName ?? 'komunitas'}`);
      await update();
      window.location.href = '/app';
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Gagal keluar dari komunitas')
  });

  const { data: saldoPoin } = useQuery({
    queryKey: ['points-balance', membership?.membershipId],
    queryFn: () => api<PointsBalance>(`/points-wallet/${membership?.membershipId}/balance`),
    enabled: !!membership?.membershipId
  });
  const { level: tingkat, indeks: indeksLevel } = levelUntukPoin(saldoPoin?.lifetimePoints ?? saldoPoin?.balance ?? 0);

  const kontak = useQuery({ queryKey: ['my-contact'], queryFn: () => api<MyContactInfo>('/auth/me/contact'), enabled: statusSesi === 'authenticated' });
  const [telepon, setTelepon] = useState('');
  const [teleponPublik, setTeleponPublik] = useState(false);
  useEffect(() => {
    if (kontak.data) {
      setTelepon(kontak.data.phone ?? '');
      setTeleponPublik(kontak.data.phonePublic);
    }
  }, [kontak.data]);
  const berubah = !!kontak.data && (telepon.trim() !== (kontak.data.phone ?? '') || teleponPublik !== kontak.data.phonePublic);
  const simpanKontak = useMutation({
    mutationFn: () => api('/auth/me', { method: 'PATCH', body: { phone: telepon.trim() || null, phonePublic: teleponPublik } }),
    onSuccess: () => {
      toast.success('Kontak diperbarui');
      queryClient.invalidateQueries({ queryKey: ['my-contact'] });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Gagal menyimpan kontak')
  });

  const nama = session?.user?.name ?? '';
  const avatarUrl = session?.user?.avatarUrl;
  const staf = membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS';

  async function pilihFoto(file: File) {
    // Audit N8: berkas bukan gambar atau terlalu besar ditolak di klien (sama dengan form foto produk).
    const galatBerkas = periksaFoto(file) ?? (await periksaIsiFoto(file));
    if (galatBerkas) {
      toast.error(galatBerkas);
      if (inputFoto.current) inputFoto.current.value = '';
      return;
    }
    setFoto({ file, pratinjau: URL.createObjectURL(file) });
    if (inputFoto.current) inputFoto.current.value = '';
  }
  function batalFoto() {
    if (foto) URL.revokeObjectURL(foto.pratinjau);
    setFoto(null);
  }
  async function simpanFoto() {
    if (!foto) return;
    setMengunggah(true);
    try {
      const fd = new FormData();
      fd.append('file', foto.file);
      fd.append('folder', 'avatars');
      const { url } = await api<{ url: string }>('/media/upload', { method: 'POST', body: fd });
      await api('/auth/me', { method: 'PATCH', body: { avatarUrl: url } });
      await update({ avatarUrl: url });
      toast.success('Foto profil berhasil diperbarui');
      batalFoto();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal mengunggah foto, silakan coba lagi');
    } finally {
      setMengunggah(false);
    }
  }
  async function hapusFoto() {
    setMengunggah(true);
    try {
      await api('/auth/me', { method: 'PATCH', body: { avatarUrl: null } });
      await update({ avatarUrl: null });
      toast.success('Foto profil dihapus');
    } catch {
      toast.error('Gagal menghapus foto');
    } finally {
      setMengunggah(false);
    }
  }

  return (
    <div>
      <AppBarDetail1 judul="Akun saya" />
      {/* Frame 23530 (Anggota): isi padding atas 4, jarak 14, garis kartu krem/200. Staf memakai ukuran lama. */}
      <div className={cn('flex flex-col px-5 pb-8', staf ? 'gap-4' : 'gap-3.5 pt-1')}>
        {/* kartu profil (node 23538): hutan/900, radius 32, avatar 80 limau/400, lencana peran kuning/500 */}
        <div className={cn('relative flex flex-col items-center overflow-hidden rounded-r1-32 bg-hutan-900 py-6 text-center text-white', staf ? 'gap-2.5 px-5' : 'gap-2 px-6')}>
          <div className="relative h-[84px] w-[84px]">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-limau-400 text-[34px] font-bold text-hutan-900">
              {foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={foto.pratinjau} alt="Pratinjau foto" className="h-full w-full object-cover" />
              ) : avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt={nama} className="h-full w-full object-cover" />
              ) : (
                initialsOf(nama)
              )}
            </div>
            {!foto ? (
              <button
                type="button"
                aria-label="Ganti foto profil"
                disabled={mengunggah}
                onClick={() => inputFoto.current?.click()}
                className="absolute -bottom-3 -right-4 flex h-11 w-11 items-center justify-center rounded-r1-16 border-[3px] border-hutan-900 bg-kuning-500 text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {mengunggah ? <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" /> : <Camera className="h-6 w-6" aria-hidden="true" />}
              </button>
            ) : null}
            <input ref={inputFoto} type="file" accept={ACCEPT_FOTO} className="hidden" onChange={(e) => e.target.files?.[0] && void pilihFoto(e.target.files[0])} />
          </div>
          {foto ? (
            <>
              <p className="text-xs text-daun-100">Pratinjau foto, belum disimpan</p>
              <div className="flex w-full gap-2">
                <Tombol1 varian="garis" className="flex-1 px-4" disabled={mengunggah} onClick={batalFoto}>
                  Batal
                </Tombol1>
                <Tombol1 className="flex-1 px-4" disabled={mengunggah} onClick={simpanFoto}>
                  {mengunggah ? 'Menyimpan...' : 'Simpan foto'}
                </Tombol1>
              </div>
            </>
          ) : avatarUrl ? (
            <button type="button" disabled={mengunggah} onClick={hapusFoto} className="min-h-11 px-3 text-xs font-semibold text-daun-100 underline underline-offset-2 disabled:opacity-60">
              Hapus foto profil
            </button>
          ) : null}
          <div>
            <p className="text-[22px] font-bold leading-[27px]">{nama}</p>
            <p className="text-[13px] text-daun-100">{session?.user?.email}</p>
          </div>
          <Link href="/app/akun/profil" className="inline-flex min-h-11 items-center px-3 text-[13px] font-bold text-limau-400 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
            Ubah data diri
          </Link>
          {membership ? (
            <>
              <span className="inline-flex h-7 items-center rounded-full bg-kuning-500 px-3 text-[13px] font-bold text-tinta-900">{KOMUNITAS_ROLE_LABEL[membership.role] ?? membership.role}</span>
              <p className="text-[13px] font-bold text-limau-400">{membership.komunitasName}</p>
            </>
          ) : null}
        </div>

        {/* kartu Kontak (node 23554) */}
        <Kartu1 className={cn('flex flex-col gap-3', !staf && 'gap-2.5 border-krem-200 p-[18px]')}>
          <h2 className="text-[17px] font-bold leading-[21px] text-tinta-900">Kontak</h2>
          <p className="text-[13px] leading-4 text-tinta-500">Nomor WhatsApp Anda. Jika Anda menjadi narahubung komunitas, nomor ini bisa ditampilkan di profil publik komunitas.</p>
          <label htmlFor="akun-wa" className={kelasLabel1}>
            Nomor WhatsApp
          </label>
          <input id="akun-wa" type="tel" inputMode="tel" placeholder="08xxxxxxxxxx" value={telepon} onChange={(e) => setTelepon(e.target.value)} className={cn(kelasIsian1, !staf && 'border-krem-200')} />
          {/* Narahubung hanya bermakna bila punya komunitas; akun tanpa komunitas cukup menyimpan nomor. */}
          {membership ? (
          <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p id="akun-publik-label" className={cn('font-bold text-tinta-900', staf ? 'text-[15px]' : 'text-sm')}>
                  Tampilkan sebagai narahubung komunitas
                </p>
                <p id="akun-publik-sub" className={cn('text-tinta-500', staf ? 'text-[13px]' : 'text-xs')}>
                  {telepon.trim() ? 'Nomor hanya muncul di komunitas jika Anda dipilih sebagai narahubung.' : 'Isi nomor WhatsApp dulu untuk mengaktifkan pilihan ini.'}
                </p>
              </div>
              <Saklar1 nyala={teleponPublik} nonaktif={!telepon.trim()} onUbah={setTeleponPublik} aria-labelledby="akun-publik-label" aria-describedby="akun-publik-sub" />
          </div>
          ) : null}
          {berubah ? <p className="text-[13px] font-bold text-kuning-900">Perubahan kontak belum tersimpan.</p> : null}
          {berubah ? (
            <Tombol1 disabled={simpanKontak.isPending} onClick={() => simpanKontak.mutate()}>
              {simpanKontak.isPending ? 'Menyimpan...' : 'Simpan kontak'}
            </Tombol1>
          ) : null}
        </Kartu1>

        {/* Anggota memakai Profil Komunitas 1.0 (/app/komunitas/[id]); staf memakai Profil komunitas 1.0 (/app/kelola/pengaturan/profil); foto, koordinat, kurs, dan lambang ada di Pengaturan komunitas (/app/kelola/pengaturan). */}
        {membership ? <BarisTaut1 href={staf ? '/app/kelola/pengaturan/profil' : `/app/komunitas/${membership.komunitasId}`} ikon={<Home className="h-6 w-6" aria-hidden="true" />} judul="Profil Komunitas" sub="Detail & jenis sampah aktif komunitas" className={cn(!staf && 'border-krem-200 p-3.5')} /> : null}

        {/* Level saya (node 23576): hanya Anggota yang sudah tergabung; staf memakai tautan kelola di bawah. */}
        {membership && !staf ? (
          <Link
            href="/app/level"
            className="flex min-h-[87px] items-center gap-3 rounded-r1-22 border border-krem-200 bg-kartu p-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          >
            <LencanaLevel1 indeks={indeksLevel} />
            <span className="min-w-0 flex-1">
              <span className="block text-base font-bold text-tinta-900">{tingkat.nama}</span>
              <span className="block text-[13px] text-tinta-500">Lihat semua level</span>
            </span>
            <ChevronRight className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" />
          </Link>
        ) : null}

        {/* Akses cepat staf (Petugas 1.0 Akun 45479, Pengurus 1.0 Akun 100237). "Ganti peran" = ganti keanggotaan aktif dalam komunitas yang sama (Petugas 1.0 Ganti peran 49315); bento dua kartu tampil bila ada >= 2 keanggotaan di komunitas aktif. */}
        {staf ? (
          <>
            {bisaGantiPeran ? (
              <div className="flex flex-col gap-2">
                <h2 className="text-[15px] font-bold text-tinta-900">Akses cepat</h2>
                <div className="flex gap-3">
                  <KartuAkses1 ikon={<Users className="h-6 w-6" aria-hidden="true" />} judul="Ganti peran" sub={`Sekarang: ${membership ? LABEL_GANTI_PERAN[membership.role] : ''}`} onKlik={() => setSheetPeran(true)} />
                  <KartuAkses1 href="/app/kelola/pengaturan" ikon={<Settings className="h-6 w-6" aria-hidden="true" />} judul="Pengaturan komunitas" sub={membership?.role === 'PENGURUS' ? 'Syarat tarik, Lapor Mandiri, fasilitas' : 'Diatur Pengurus'} />
                </div>
              </div>
            ) : null}
            {membership?.role === 'PENGURUS' ? <BarisTaut1 href="/app/kelola/bergabung" ikon={<UserPlus className="h-6 w-6" aria-hidden="true" />} judul="Permintaan bergabung" sub="Terima atau tolak calon anggota" /> : null}
            {membership?.role === 'PENGURUS' ? <BarisTaut1 href="/app/pendataan/koreksi/pengajuan" ikon={<ClipboardCheck className="h-6 w-6" aria-hidden="true" />} judul="Pengajuan koreksi" sub="Setujui atau tolak koreksi dari Petugas" lencana={jumlahPengajuanKoreksi} /> : null}
            <BarisTaut1 href="/app/daftar-harga" ikon={<Tag className="h-6 w-6" aria-hidden="true" />} judul={membership?.role === 'PENGURUS' ? 'Katalog dan harga' : 'Daftar harga'} sub={membership?.role === 'PENGURUS' ? 'Kelola jenis sampah dan harga' : 'Harga jenis sampah komunitas'} />
            <BarisTaut1 href="/app/riwayat" ikon={<History className="h-6 w-6" aria-hidden="true" />} judul="Riwayat setoran" sub="Setoran yang kamu tangani" />
            {membership?.role === 'PENGURUS' ? <BarisTaut1 href="/app/kelola/jejak-audit" ikon={<ScrollText className="h-6 w-6" aria-hidden="true" />} judul="Jejak audit" sub="Catatan perubahan komunitas" /> : null}
            {!bisaGantiPeran && membership?.role === 'PENGURUS' ? <BarisTaut1 href="/app/kelola/pengaturan" ikon={<Settings className="h-6 w-6" aria-hidden="true" />} judul="Pengaturan komunitas" sub="Syarat tarik, Lapor Mandiri, fasilitas" /> : null}
            {!bisaGantiPeran && membership?.role === 'PETUGAS' ? <BarisTaut1 href="/app/kelola/pengaturan" ikon={<Settings className="h-6 w-6" aria-hidden="true" />} judul="Pengaturan komunitas" sub="Diatur Pengurus" /> : null}
            {membership?.role === 'PENGURUS' ? <BarisTaut1 href="/app/pengetahuan/kelola" ikon={<BookOpen className="h-6 w-6" aria-hidden="true" />} judul="Kelola pengetahuan" sub="Tulis dan terbitkan konten komunitas" /> : null}
            {membership?.role === 'PENGURUS' ? <BarisTaut1 href="/app/kelola/pencairan" ikon={<Wallet className="h-6 w-6" aria-hidden="true" />} judul="Pengajuan pencairan" sub="Pencairan tabungan anggota" /> : null}
            {membership?.role === 'PENGURUS' ? <BarisTaut1 href="/app/pasar/kelola" ikon={<Store className="h-6 w-6" aria-hidden="true" />} judul="Kelola Pasar" sub="Produk dan pesanan komunitas" /> : null}
          </>
        ) : null}

        {/* Jalan kembali untuk Warga (ANGGOTA) yang punya peran staf di komunitas yang sama: kartu Ganti peran membuka sheet yang sama. */}
        {!staf && bisaGantiPeran && peranStafTertinggi ? (
          <div className="flex flex-col gap-2">
            {/* Desain sama dengan Akses cepat staf (Petugas 1.0 Akun 45479) atas permintaan pemilik 10 Des: kartu Ganti peran + Daftar harga. */}
            <h2 className="text-[15px] font-bold text-tinta-900">Akses cepat</h2>
            <div className="flex gap-3">
              <KartuAkses1 ikon={<Users className="h-6 w-6" aria-hidden="true" />} judul="Ganti peran" sub="Sekarang: Warga" onKlik={() => setSheetPeran(true)} />
              <KartuAkses1 href="/app/daftar-harga" ikon={<Tag className="h-6 w-6" aria-hidden="true" />} judul="Daftar harga" sub="Harga jenis sampah komunitas" />
            </div>
          </div>
        ) : null}

        {/* Pesanan (segmen Riwayat) dan Pengetahuan (Beranda, Jelajahi) terjangkau dari tempat lain sesuai desain; Produk saya hanya dari sini. */}
        {pasar?.ownsProducts ? <BarisTaut1 href="/app/produk-saya" ikon={<Store className="h-6 w-6" aria-hidden="true" />} judul="Produk saya" sub="Produk atas namamu (hanya baca)" /> : null}

        {/* Mode gelap 1.0: pilihan tampilan per perangkat; bawaan Ikuti HP. */}
        <GrupTampilan1 staf={staf} />

        {/* Pengurus tahap 4, grup Keamanan (frame 100237 "Baris / Akun": tinggi 56, lingkar ikon 36 daun/100, label 16/600, panah). Desain hanya untuk staf. */}
        {staf ? (
          <div className="flex flex-col gap-3">
            <h2 className="text-sm font-bold text-tinta-500">Keamanan</h2>
            <div className="flex flex-col overflow-hidden rounded-r1-16 border border-pasir-200 bg-kartu">
              {[
                { href: '/app/akun/ganti-sandi', ikon: <KeyRound className="h-5 w-5" aria-hidden="true" />, judul: 'Ganti kata sandi' },
                { href: '/app/akun/perangkat', ikon: <Smartphone className="h-5 w-5" aria-hidden="true" />, judul: 'Perangkat yang masuk' }
              ].map((b, i) => (
                <Link
                  key={b.href}
                  href={b.href}
                  className={cn('flex min-h-14 items-center gap-3 px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-hutan-700', i > 0 && 'border-t border-pasir-200')}
                >
                  <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-daun-100 text-tinta-900">
                    {b.ikon}
                  </span>
                  <span className="min-w-0 flex-1 text-base font-semibold text-tinta-900">{b.judul}</span>
                  <ChevronRight className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        ) : null}

        <MfaSettingsCard />

        {memberships.length >= 2 && (adaKomunitasLain || !bisaGantiPeran) ? (
          <div>
            <p className="mb-2 text-[15px] font-bold text-tinta-900">Ganti keanggotaan ({memberships.length})</p>
            <RoleSwitcherChip />
          </div>
        ) : null}

        {/* Petugas 1.0 Akun 45479: "Bantuan dan info" satu kartu berisi Cara memakai aplikasi, Pasang ke layar utama (bila bisa dipasang), Tentang aplikasi. */}
        {membership?.role === 'PETUGAS' ? (
          <div className="flex flex-col gap-2">
            <h2 className="text-[15px] font-bold text-tinta-900">Bantuan dan info</h2>
            <div className="flex flex-col divide-y divide-pasir-200 overflow-hidden rounded-r1-24 border border-pasir-200 bg-kartu">
              <BarisBantuan1 href="/app/pengetahuan?jenis=FAQ" ikon={<BookOpen className="h-6 w-6" aria-hidden="true" />} judul="Cara memakai aplikasi" sub="Langkah demi langkah" />
              {siapPasang && !terpasang ? <BarisBantuan1 href="/pasang" ikon={<LayoutDashboard className="h-6 w-6" aria-hidden="true" />} judul="Pasang ke layar utama" sub="Buka lebih cepat dari HP" /> : null}
              <BarisBantuan1 ikon={<Info className="h-6 w-6" aria-hidden="true" />} judul="Tentang aplikasi" sub="RumahPilah Petugas · Versi 1.0" />
            </div>
          </div>
        ) : siapPasang && !terpasang ? (
          <div className="flex flex-col gap-2">
            <h2 className="text-[15px] font-bold text-tinta-900">Bantuan dan info</h2>
            <Link
              href="/pasang"
              className="flex min-h-[58px] items-center gap-3 rounded-r1-24 border border-pasir-200 bg-kartu px-4 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-daun-100 text-hutan-900">
                <LayoutDashboard className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold text-tinta-900">Pasang ke layar utama</span>
                <span className="block text-xs text-tinta-500">Buka lebih cepat dari HP</span>
              </span>
              <ChevronRight className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" />
            </Link>
          </div>
        ) : null}

        <Tombol1 varian="garis" className="h-[52px] border-[1.5px]" onClick={() => setDialogKeluar(true)}>
          <LogOut className="h-6 w-6" aria-hidden="true" /> Keluar dari aplikasi
        </Tombol1>

        {/* Zona Berbahaya (node 23609) */}
        <div className={cn('flex flex-col rounded-r1-24 border-[1.5px] border-bahaya-300 bg-bahaya-50 p-[18px]', staf ? 'gap-3' : 'gap-2.5')}>
          <h2 className="text-base font-bold text-bahaya-600">Hapus akun</h2>
          <p className="text-[13px] leading-4 text-tinta-700">Akun dihapus dan data ditahan 30 hari sebelum dianonimkan. Untuk memulihkan, hubungi admin.</p>
          {bisaKeluarKomunitas && membership ? (
            <>
              <p className="text-[13px] leading-4 text-tinta-700">
                Keluar dari <strong>{membership.komunitasName}</strong> hanya bisa bila saldo tabungan Anda di komunitas ini sudah nol dan tidak ada pesanan Pasar yang berjalan.
              </p>
              <Tombol1 varian="bahaya" disabled={keluarKomunitas.isPending} onClick={() => setDialogKeluarKomunitas(true)}>
                {keluarKomunitas.isPending ? 'Memproses...' : `Keluar dari ${membership.komunitasName}`}
              </Tombol1>
            </>
          ) : null}
          <Tombol1 varian="bahaya" className="border-[1.5px]" onClick={() => setDialogHapus(true)}>
            <Trash2 className="h-6 w-6" aria-hidden="true" /> Hapus akun
          </Tombol1>
        </div>
      </div>

      {/* Sheet Ganti peran (Petugas 1.0 frame 49315): pilihan = keanggotaan di komunitas aktif; terpilih berlatar daun/100 + garis hutan/700 + centang. */}
      <SheetBawah1
        buka={sheetPeran}
        onTutup={() => setSheetPeran(false)}
        judul="Ganti peran"
        deskripsi={
          adaTampilanPetugas
            ? `Pindah peran untuk bekerja sebagai Petugas${pilihanPeran.some((p) => p.role === 'ANGGOTA') ? ' atau setor sebagai Warga' : ''}. Anda bisa kembali ke Pengurus kapan saja.`
            : `Pindah ke Warga untuk setor sampah atas nama Anda sendiri. Anda bisa kembali ke ${peranStafTertinggi ? LABEL_GANTI_PERAN[peranStafTertinggi] : 'peran staf'} kapan saja.`
        }
      >
        <div role="radiogroup" aria-label="Peran" className="flex flex-col gap-3">
          {pilihanPeran.map((m) => {
            const terpilih = m.membershipId === membership?.membershipId && m.role === membership?.role;
            const namaKomunitas = /^komunitas\s/i.test(m.komunitasName) ? m.komunitasName : `Komunitas ${m.komunitasName}`;
            return (
              <button
                key={m.kunci}
                type="button"
                role="radio"
                aria-checked={terpilih}
                onClick={() => pilihPeran(m)}
                className={cn(
                  'flex min-h-16 items-center gap-2.5 rounded-r1-22 border-[1.5px] px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                  terpilih ? 'border-hutan-700 bg-daun-100' : 'border-krem-200 bg-kartu'
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-bold text-tinta-900">{LABEL_GANTI_PERAN[m.role]}</span>
                  <span className="block text-[13px] text-tinta-500">{m.role === 'ANGGOTA' ? 'Setor sampah atas nama Anda sendiri' : m.tampilan ? `${namaKomunitas} · mencatat dan memverifikasi setoran` : namaKomunitas}</span>
                </span>
                {terpilih ? <Check className="h-6 w-6 shrink-0 text-hutan-700" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
        <Tombol1 varian="garis" onClick={() => setSheetPeran(false)}>
          Batal
        </Tombol1>
      </SheetBawah1>

      <DialogTigaTombol1
        buka={dialogKeluar}
        onTutup={() => setDialogKeluar(false)}
        judul="Keluar dari akun?"
        isi="Pilih keluar dari perangkat ini saja, atau dari semua perangkat yang memakai akun Anda."
        utama={{ label: 'Keluar dari perangkat ini', onKlik: () => void logout('/', 'device') }}
        bahaya={{ label: 'Keluar dari semua perangkat', onKlik: () => void logout('/', 'all') }}
      />
      <DialogBahaya1
        buka={dialogHapus}
        onTutup={() => setDialogHapus(false)}
        judul="Hapus akun?"
        isi={`Akun dihapus dan data ditahan 30 hari sebelum dianonimkan. Untuk memulihkan, hubungi admin.${membership?.role === 'PETUGAS' ? ' Akses Petugas dan Warga Anda ikut hilang.' : ''}`}
        labelYa="Ya, hapus akun"
        labelBatal="Batal"
        onYa={() => {
          setDialogHapus(false);
          setDialogHapusSandi(true);
        }}
      />
      {/* BE mewajibkan kata sandi dan kata konfirmasi untuk DELETE /auth/me; langkah ini memakai dialog lama. */}
      <DeleteAccountDialog open={dialogHapusSandi} onOpenChange={setDialogHapusSandi} />
      <DialogBahaya1
        buka={dialogKeluarKomunitas}
        onTutup={() => setDialogKeluarKomunitas(false)}
        judul={`Keluar dari ${membership?.komunitasName ?? 'komunitas'}?`}
        isi="Anda hanya dapat keluar bila saldo tabungan Anda di komunitas ini sudah nol dan tidak ada pesanan Pasar yang berjalan. Riwayat setoran Anda tetap tersimpan."
        labelYa="Keluar dari komunitas"
        labelBatal="Batal"
        sibuk={keluarKomunitas.isPending}
        onYa={() => {
          setDialogKeluarKomunitas(false);
          if (membership) keluarKomunitas.mutate(membership.komunitasId);
        }}
      />
    </div>
  );
}
