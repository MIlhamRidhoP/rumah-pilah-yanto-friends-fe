'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { ApiError } from '@/lib/api-client';
import { safeCallbackUrl } from '@/lib/callback-url';
import { MFA_TOKEN_STORAGE_KEY, mfaApi } from '@/lib/mfa-api';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RecoveryCodesPanel } from '@/components/account/recovery-codes-panel';

export default function MfaEnrollPage() {
  const router = useRouter();
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [pendingTokens, setPendingTokens] = useState<{ accessToken: string; refreshToken: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    const stored = sessionStorage.getItem(MFA_TOKEN_STORAGE_KEY);
    if (!stored) {
      router.replace('/login');
      return;
    }
    setMfaToken(stored);
  }, [router]);

  const startQuery = useQuery({
    queryKey: ['mfa-enroll-start'],
    queryFn: () => mfaApi.enrollStart(mfaToken as string),
    enabled: !!mfaToken,
    retry: false,
    staleTime: Infinity
  });

  const confirmMutation = useMutation({
    mutationFn: (value: string) => mfaApi.enrollConfirm(mfaToken as string, value),
    onSuccess: (data) => {
      setRecoveryCodes(data.recoveryCodes);
      if (data.accessToken && data.refreshToken) {
        setPendingTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
      }
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'Kode verifikasi salah');
      setCode('');
    }
  });

  async function finishEnrollment() {
    if (!pendingTokens) return;
    setFinishing(true);
    const result = await signIn('credentials', {
      preAuthAccessToken: pendingTokens.accessToken,
      preAuthRefreshToken: pendingTokens.refreshToken,
      redirect: false
    });
    sessionStorage.removeItem(MFA_TOKEN_STORAGE_KEY);
    if (result?.error) {
      setFinishing(false);
      setError('Aktivasi berhasil, tetapi gagal masuk. Silakan login ulang.');
      router.push('/login');
      return;
    }
    router.push(safeCallbackUrl(window.location.search));
    router.refresh();
  }

  if (!mfaToken) return null;

  if (recoveryCodes) {
    return (
      <div className="w-full max-w-[440px]">
        <Card className="overflow-hidden">
          <div className="bg-brand-gradient p-7 text-white">
            <ShieldCheck className="mb-3 h-8 w-8" />
            <h1 className="font-display text-2xl font-extrabold leading-tight">Simpan Kode Pemulihan</h1>
            <p className="mt-2 text-[13px] opacity-90">
              Simpan kode ini di tempat aman. Setiap kode hanya bisa dipakai sekali untuk masuk jika Anda kehilangan akses ke aplikasi
              authenticator.
            </p>
          </div>
          <CardContent className="flex flex-col gap-4 pt-6">
            <RecoveryCodesPanel codes={recoveryCodes} />
            <label className="flex items-start gap-2.5 text-[13px] text-ink-2">
              <Checkbox checked={saved} onCheckedChange={(v) => setSaved(v === true)} className="mt-0.5" />
              <span>Saya sudah menyimpan kode pemulihan ini di tempat yang aman.</span>
            </label>
            <Button
              type="button"
              disabled={!saved || finishing}
              onClick={finishEnrollment}
              className="h-[52px] w-full rounded-[16px] text-[15.5px] font-bold"
            >
              {finishing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Masuk...
                </>
              ) : (
                'Selesai & Masuk'
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[440px]">
      <Card className="overflow-hidden">
        <div className="bg-brand-gradient p-7 text-white">
          <ShieldCheck className="mb-3 h-8 w-8" />
          <h1 className="font-display text-2xl font-extrabold leading-tight">Aktifkan Verifikasi Dua Langkah</h1>
          <p className="mt-2 text-[13px] opacity-90">
            Akun admin wajib mengaktifkan 2FA. Pindai QR di bawah dengan Google Authenticator (atau aplikasi sejenis), lalu masukkan kode
            yang muncul.
          </p>
        </div>
        <CardContent className="flex flex-col gap-4 pt-6">
          {startQuery.isPending ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted" />
            </div>
          ) : startQuery.isError ? (
            <p className="text-sm text-danger">
              {startQuery.error instanceof ApiError ? startQuery.error.message : 'Gagal memulai pendaftaran. Muat ulang halaman.'}
            </p>
          ) : startQuery.data ? (
            <>
              <div className="flex justify-center rounded-[14px] border border-border bg-white p-4">
                <QRCodeSVG value={startQuery.data.otpauthUri} size={176} />
              </div>
              <div className="rounded-[12px] bg-surface p-3 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Atau masukkan kode ini manual</p>
                <p className="mt-1 break-all font-mono text-[13px] font-bold text-ink">{startQuery.data.secret}</p>
              </div>
              <form
                method="post"
                action="/login/mfa/enroll"
                onSubmit={(e) => {
                  e.preventDefault();
                  setError(null);
                  const value = code.trim();
                  if (!/^\d{6}$/.test(value)) {
                    setError('Masukkan 6 digit kode dari authenticator');
                    return;
                  }
                  confirmMutation.mutate(value);
                }}
                className="flex flex-col gap-3"
              >
                <div className="flex flex-col gap-[7px]">
                  <Label htmlFor="code">Kode 6 digit</Label>
                  <Input
                    id="code"
                    name="code"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    placeholder="123456"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="h-[52px] rounded-[14px] border-[1.5px] px-4 text-center text-lg font-bold tracking-[0.3em]"
                  />
                  {error ? <p className="text-[12.5px] font-medium text-danger">{error}</p> : null}
                </div>
                <Button
                  type="submit"
                  disabled={confirmMutation.isPending}
                  className="h-[52px] w-full rounded-[16px] text-[15.5px] font-bold"
                >
                  {confirmMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Memverifikasi...
                    </>
                  ) : (
                    'Aktifkan'
                  )}
                </Button>
              </form>
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
