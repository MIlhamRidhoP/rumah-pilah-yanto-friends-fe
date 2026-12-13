'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { signIn, signOut, useSession } from 'next-auth/react';
import { useMutation } from '@tanstack/react-query';
import type { AuthUser, MfaChallenge } from '@green-community/types';
import { ApiError, apiFetch } from '@/lib/api-client';
import { ADMIN_PASSWORD_MAX, ADMIN_PASSWORD_MIN } from '@/lib/admin-password';
import { MFA_TOKEN_STORAGE_KEY } from '@/lib/mfa-api';
import { getPostLoginPath } from '@/lib/post-login-path';
import { useApi } from '@/hooks/use-api';
import {
  Banner1,
  HeroAuth1,
  KartuAuth1,
  KekuatanSandi1,
  KolomSandi1,
  LayarAuth1,
  LingkaranBerhasil1,
  TombolAuth1,
  hitungKekuatanSandi
} from '@/components/auth-1/auth-1';

interface LoginResponseData {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

const PESAN_JARINGAN = 'Tidak bisa terhubung. Periksa koneksi Anda lalu coba lagi.';

/**
 * Auth 1.0 / Ganti sandi sementara (section 70226): Normal 74049, Galat sandi tidak cocok 74288, Berhasil 74355, Gagal jaringan 75393.
 * PATCH /auth/change-password menaikkan tokenVersion di BE (sesi lama mati), jadi setelah berhasil layar ini masuk lagi diam-diam
 * dengan email sesi + sandi baru (POST /auth/login) supaya "Lanjut ke aplikasi" benar-benar membawa ke aplikasi.
 */
export default function GantiSandiPage() {
  const router = useRouter();
  const api = useApi();
  const { data: session, status, update } = useSession();

  const [sementara, setSementara] = useState('');
  const [baru, setBaru] = useState('');
  const [ulang, setUlang] = useState('');
  const [sentuhUlang, setSentuhUlang] = useState(false);
  const [dikirim, setDikirim] = useState(false);
  const [galatSementara, setGalatSementara] = useState<string | null>(null);
  const [galatBaru, setGalatBaru] = useState<string | null>(null);
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const [jaringan, setJaringan] = useState(false);
  const [berhasil, setBerhasil] = useState(false);
  const [lanjutSedang, setLanjutSedang] = useState(false);
  const tujuanRef = useRef<(() => Promise<void>) | null>(null);
  const emailRef = useRef<string>('');
  const berhasilRef = useRef(false);

  useEffect(() => {
    if (session?.user?.email) emailRef.current = session.user.email;
  }, [session?.user?.email]);

  // Anti-loop dengan middleware: middleware tidak pernah mengalihkan /ganti-sandi, jadi flag basi di cookie tidak mengurung pengguna.
  // Sesi disegarkan sekali (GET /auth/me, dibolehkan BE); bila BE sudah tidak menandai, lanjut ke tujuan peran.
  const sinkronRef = useRef(false);
  useEffect(() => {
    if (status !== 'authenticated' || sinkronRef.current) return;
    sinkronRef.current = true;
    void update({ refresh: true })
      .then((next) => {
        if (berhasilRef.current) return;
        if (next?.user && next.user.mustChangePassword !== true && !next.error) router.replace(getPostLoginPath(next.user));
      })
      .catch(() => undefined);
  }, [status, update, router]);

  const ubah = useMutation({
    mutationFn: async () => {
      await api<{ changed: true }>('/auth/change-password', {
        method: 'PATCH',
        body: { currentPassword: sementara, newPassword: baru }
      });
      // Sandi sudah tersimpan di BE; langkah berikut hanya menyiapkan "Lanjut". Kegagalannya tidak boleh tampak sebagai gagal ganti.
      return siapkanLanjut();
    },
    onSuccess: (lanjut) => {
      tujuanRef.current = lanjut;
      berhasilRef.current = true;
      setBerhasil(true);
      setSementara('');
      setBaru('');
      setUlang('');
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 0) {
        setJaringan(true);
        return;
      }
      const pesan = err instanceof ApiError ? err.message : 'Terjadi kesalahan';
      if (err instanceof ApiError && err.status === 401) setGalatSementara(pesan);
      else if (err instanceof ApiError && err.status === 400) setGalatBaru(pesan);
      else setGalatUmum(pesan);
    }
  });

  /** Masuk lagi dengan sandi baru. Mengembalikan aksi untuk tombol "Lanjut ke aplikasi". */
  async function siapkanLanjut(): Promise<() => Promise<void>> {
    const keLogin = async () => {
      await signOut({ redirect: false });
      router.push('/login');
    };
    try {
      const data = await apiFetch<LoginResponseData | MfaChallenge>('/auth/login', {
        method: 'POST',
        body: { email: emailRef.current, password: baru },
        token: null
      });
      if ('mfa' in data) {
        sessionStorage.setItem(MFA_TOKEN_STORAGE_KEY, data.mfaToken);
        const jalur = data.mfa === 'ENROLL_REQUIRED' ? '/login/mfa/enroll' : '/login/mfa';
        // Sesi lama sudah mati di BE; keluarkan dari cookie supaya tidak ada pembaruan token yang gagal sebelum MFA selesai.
        await signOut({ redirect: false });
        return async () => router.push(jalur);
      }
      const hasil = await signIn('credentials', {
        preAuthAccessToken: data.accessToken,
        preAuthRefreshToken: data.refreshToken,
        redirect: false
      });
      if (hasil?.error) {
        await signOut({ redirect: false });
        return keLogin;
      }
      const tujuan = getPostLoginPath(data.user);
      return async () => {
        router.push(tujuan);
        router.refresh();
      };
    } catch {
      await signOut({ redirect: false }).catch(() => undefined);
      return keLogin;
    }
  }

  const tidakCocok = ulang.length > 0 && ulang !== baru && (sentuhUlang || dikirim);
  const galatUlang = tidakCocok ? 'Kata sandi tidak sama. Ketik ulang dengan sama persis.' : null;

  function masalahBaru(): string | null {
    if (baru.length === 0) return 'Kata sandi baru wajib diisi.';
    if (baru.length < ADMIN_PASSWORD_MIN) return `Kata sandi minimal ${ADMIN_PASSWORD_MIN} karakter.`;
    if (baru.length > ADMIN_PASSWORD_MAX) return `Kata sandi maksimal ${ADMIN_PASSWORD_MAX} karakter.`;
    return null;
  }
  const galatBaruTampil = galatBaru ?? (dikirim ? masalahBaru() : null);
  const galatSementaraTampil = galatSementara ?? (dikirim && sementara.length === 0 ? 'Kata sandi sementara wajib diisi.' : null);
  const galatUlangTampil = galatUlang ?? (dikirim && ulang.length === 0 ? 'Ketik ulang kata sandi baru.' : null);

  function kirim(e?: FormEvent) {
    e?.preventDefault();
    if (ubah.isPending) return;
    setDikirim(true);
    setGalatSementara(null);
    setGalatBaru(null);
    setGalatUmum(null);
    setJaringan(false);
    if (sementara.length === 0 || masalahBaru() || ulang !== baru) return;
    ubah.mutate();
  }

  async function lanjut() {
    if (lanjutSedang) return;
    setLanjutSedang(true);
    try {
      await (tujuanRef.current ?? (async () => router.push('/login')))();
    } finally {
      setLanjutSedang(false);
    }
  }

  if (berhasil) {
    return (
      <LayarAuth1>
        <HeroAuth1 judul="Ganti kata sandi" subjudul="Akun Anda sudah aman" />
        <KartuAuth1 className="gap-4">
          <LingkaranBerhasil1 />
          <h2 className="text-center text-2xl font-bold leading-tight text-tinta-900">Kata sandi sudah diganti</h2>
          <p className="text-center text-base text-tinta-700">Akun Anda sekarang lebih aman. Pakai kata sandi baru ini saat masuk berikutnya.</p>
          <TombolAuth1 type="button" memuat={lanjutSedang} onClick={() => void lanjut()}>
            Lanjut ke aplikasi
          </TombolAuth1>
        </KartuAuth1>
      </LayarAuth1>
    );
  }

  return (
    <LayarAuth1>
      <HeroAuth1 judul="Ganti kata sandi" subjudul="Masuk pertama kali di akun ini." />
      <KartuAuth1>
        <form onSubmit={kirim} noValidate className="flex flex-col gap-4">
          {jaringan ? (
            <Banner1 varian="galat">{PESAN_JARINGAN}</Banner1>
          ) : galatUmum ? (
            <Banner1 varian="galat">{galatUmum}</Banner1>
          ) : (
            <Banner1 varian="peringatan">Kata sandi Anda dibuat oleh Pengurus. Ganti sekarang agar akun aman.</Banner1>
          )}
          <KolomSandi1
            id="sementara"
            label="Kata sandi sementara"
            bantuan="Kata sandi dari Pengurus Anda."
            galat={galatSementaraTampil}
            autoComplete="current-password"
            value={sementara}
            onChange={(e) => {
              setSementara(e.target.value);
              setGalatSementara(null);
            }}
            nonaktif={ubah.isPending}
          />
          <KolomSandi1
            id="baru"
            label="Kata sandi baru"
            bantuan="Minimal 6 karakter. Beda dari kata sandi sementara."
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
          {baru.length > 0 ? <KekuatanSandi1 tingkat={hitungKekuatanSandi(baru)} /> : null}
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
          <TombolAuth1 type="submit" memuat={ubah.isPending}>
            {jaringan ? 'Coba lagi' : 'Simpan kata sandi baru'}
          </TombolAuth1>
        </form>
      </KartuAuth1>
    </LayarAuth1>
  );
}
