'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { signIn, signOut, useSession } from 'next-auth/react';
import { useMutation } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import type { AuthUser, MfaChallenge } from '@green-community/types';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { KolomSandi1 } from '@/components/auth-1/auth-1';
import { AksiBawah1, Banner1, Tombol1 } from '@/components/pwa-1';
import { useApi } from '@/hooks/use-api';
import { ADMIN_PASSWORD_MAX, ADMIN_PASSWORD_MIN } from '@/lib/admin-password';
import { ApiError, apiFetch } from '@/lib/api-client';
import { MFA_TOKEN_STORAGE_KEY } from '@/lib/mfa-api';

/*
 * Pengurus 1.0 / Akun / Ganti kata sandi: form 101134, berhasil 103898, gagal jaringan 103624, sandi lemah 103592, sandi lama salah 103560.
 * PATCH /auth/change-password {currentPassword, newPassword} (6..72). 401 "Kata sandi saat ini salah" dari BE adalah galat kolom, bukan sesi habis
 * (callWithSessionRetry di useApi tidak mengakhiri sesi bila token tidak berubah). BE menaikkan tokenVersion: sesi ini dan semua perangkat lain mati,
 * jadi setelah berhasil layar masuk lagi diam-diam dengan email sesi + sandi baru (pola yang sama dengan (auth)/ganti-sandi) agar "Kembali ke Akun" tetap bersesi.
 */

interface LoginResponseData {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

const PESAN_JARINGAN = 'Tidak bisa terhubung. Periksa koneksi Anda lalu coba lagi.';
const PESAN_SALAH_LAMA = 'Kata sandi saat ini salah. Periksa lalu ketik ulang.';

export default function GantiSandiAkunPage() {
  const router = useRouter();
  const api = useApi();
  const { data: session } = useSession();

  const [lama, setLama] = useState('');
  const [baru, setBaru] = useState('');
  const [ulang, setUlang] = useState('');
  const [sentuhUlang, setSentuhUlang] = useState(false);
  const [dikirim, setDikirim] = useState(false);
  const [galatLama, setGalatLama] = useState<string | null>(null);
  const [galatBaru, setGalatBaru] = useState<string | null>(null);
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const [jaringan, setJaringan] = useState(false);
  const [berhasil, setBerhasil] = useState(false);
  const [tujuanLogin, setTujuanLogin] = useState(false);

  const ubah = useMutation({
    mutationFn: async () => {
      const email = session?.user?.email ?? '';
      const sandiBaru = baru;
      await api<{ changed: true }>('/auth/change-password', { method: 'PATCH', body: { currentPassword: lama, newPassword: sandiBaru } });
      // Sandi sudah tersimpan; masuk ulang hanya menjaga sesi. Gagalnya tidak boleh tampak sebagai gagal ganti.
      return masukLagi(email, sandiBaru);
    },
    onSuccess: (perluLogin) => {
      setTujuanLogin(perluLogin);
      setBerhasil(true);
      setLama('');
      setBaru('');
      setUlang('');
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 0) {
        setJaringan(true);
        return;
      }
      if (err instanceof ApiError && err.status === 401) setGalatLama(PESAN_SALAH_LAMA);
      else if (err instanceof ApiError && err.status === 400) setGalatBaru(err.message);
      else setGalatUmum(err instanceof ApiError ? err.message : 'Terjadi kesalahan');
    }
  });

  /** Masuk lagi dengan sandi baru. Mengembalikan true bila pengguna harus ke layar masuk. */
  async function masukLagi(email: string, sandi: string): Promise<boolean> {
    try {
      const data = await apiFetch<LoginResponseData | MfaChallenge>('/auth/login', { method: 'POST', body: { email, password: sandi }, token: null });
      if ('mfa' in data) {
        sessionStorage.setItem(MFA_TOKEN_STORAGE_KEY, data.mfaToken);
        await signOut({ redirect: false });
        return true;
      }
      const hasil = await signIn('credentials', { preAuthAccessToken: data.accessToken, preAuthRefreshToken: data.refreshToken, redirect: false });
      if (hasil?.error) {
        await signOut({ redirect: false });
        return true;
      }
      return false;
    } catch {
      await signOut({ redirect: false }).catch(() => undefined);
      return true;
    }
  }

  function masalahBaru(): string | null {
    if (baru.length === 0) return 'Kata sandi baru wajib diisi.';
    if (baru.length < ADMIN_PASSWORD_MIN) return `Kata sandi baru minimal ${ADMIN_PASSWORD_MIN} karakter.`;
    if (baru.length > ADMIN_PASSWORD_MAX) return `Kata sandi baru maksimal ${ADMIN_PASSWORD_MAX} karakter.`;
    return null;
  }
  const tidakCocok = ulang.length > 0 && ulang !== baru && (sentuhUlang || dikirim);
  const galatBaruTampil = galatBaru ?? (dikirim ? masalahBaru() : null);
  const galatLamaTampil = galatLama ?? (dikirim && lama.length === 0 ? 'Kata sandi saat ini wajib diisi.' : null);
  const galatUlangTampil = tidakCocok ? 'Kata sandi tidak sama. Ketik ulang dengan sama persis.' : dikirim && ulang.length === 0 ? 'Ketik ulang kata sandi baru.' : null;

  function kirim(e?: FormEvent) {
    e?.preventDefault();
    if (ubah.isPending) return;
    setDikirim(true);
    setGalatLama(null);
    setGalatBaru(null);
    setGalatUmum(null);
    setJaringan(false);
    if (lama.length === 0 || masalahBaru() || ulang !== baru) return;
    ubah.mutate();
  }

  function kembali() {
    router.push(tujuanLogin ? '/login' : '/app/akun');
    if (!tujuanLogin) router.refresh();
  }

  if (berhasil) {
    return (
      <div>
        <AppBarDetail1 judul="Ganti kata sandi" tanpaKembali />
        <div className="flex flex-col gap-4 px-4 pb-8 pt-1.5">
          <div role="status" className="flex flex-col items-center gap-4 rounded-r1-20 bg-kartu p-5 text-center shadow-r1-kartu">
            <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-full bg-daun-100 text-hutan-900">
              <Check className="h-7 w-7" />
            </span>
            <h2 className="text-xl font-bold text-hutan-900">Kata sandi sudah diganti</h2>
            <p className="text-sm text-tinta-700">Akun Anda lebih aman. Pakai kata sandi baru saat masuk berikutnya.</p>
            <div className="flex w-full items-center justify-between gap-3 rounded-r1-16 bg-krem-50 p-3 text-left">
              <span className="text-sm text-tinta-500">Perangkat lain</span>
              <span className="text-sm font-bold text-tinta-900">Keluar otomatis</span>
            </div>
            <Tombol1 onClick={kembali}>Kembali ke Akun</Tombol1>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-32">
      <AppBarDetail1 judul="Ganti kata sandi" onKembali={() => router.push('/app/akun')} />
      <form id="form-ganti-sandi" onSubmit={kirim} noValidate className="flex flex-col gap-4 px-4 pt-1.5">
        {jaringan ? (
          <Banner1 varian="galat">{PESAN_JARINGAN}</Banner1>
        ) : galatUmum ? (
          <Banner1 varian="galat">{galatUmum}</Banner1>
        ) : (
          <Banner1 varian="info">Setelah diganti, perangkat lain akan keluar dan perlu masuk lagi.</Banner1>
        )}
        <KolomSandi1
          id="lama"
          label="Kata sandi saat ini"
          bantuan="Sandi yang Anda pakai sekarang."
          galat={galatLamaTampil}
          autoComplete="current-password"
          placeholder="Ketik kata sandi saat ini"
          value={lama}
          onChange={(e) => {
            setLama(e.target.value);
            setGalatLama(null);
          }}
          nonaktif={ubah.isPending}
        />
        <KolomSandi1
          id="baru"
          label="Kata sandi baru"
          bantuan="Minimal 6 karakter. Beda dari kata sandi saat ini."
          galat={galatBaruTampil}
          autoComplete="new-password"
          placeholder="Ketik kata sandi baru"
          value={baru}
          onChange={(e) => {
            setBaru(e.target.value);
            setGalatBaru(null);
          }}
          nonaktif={ubah.isPending}
        />
        <KolomSandi1
          id="ulang"
          label="Ulangi kata sandi baru"
          bantuan="Ketik sekali lagi agar tidak salah."
          galat={galatUlangTampil}
          autoComplete="new-password"
          placeholder="Ketik ulang sandi baru"
          value={ulang}
          onChange={(e) => setUlang(e.target.value)}
          onBlur={() => setSentuhUlang(true)}
          nonaktif={ubah.isPending}
        />
        {jaringan ? <p className="text-sm text-tinta-500">Data Anda masih tersimpan di layar ini.</p> : null}
      </form>
      <AksiBawah1>
        <Tombol1 type="submit" form="form-ganti-sandi" disabled={ubah.isPending}>
          {ubah.isPending ? 'Menyimpan...' : jaringan ? 'Coba lagi' : 'Simpan kata sandi baru'}
        </Tombol1>
      </AksiBawah1>
    </div>
  );
}
