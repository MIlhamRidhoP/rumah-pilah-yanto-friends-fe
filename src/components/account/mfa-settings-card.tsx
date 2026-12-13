'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MfaStatus } from '@green-community/types';
import { toast } from 'sonner';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { ApiError } from '@/lib/api-client';
import { useApi } from '@/hooks/use-api';
import { formatDate } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tombol1 } from '@/components/pwa-1/elemen';
import { MfaDaftar1 } from '@/components/auth-1/mfa-daftar-1';
import { RecoveryCodesPanel } from '@/components/account/recovery-codes-panel';

type Panel = 'none' | 'enroll' | 'disable' | 'regenerate';

/**
 * `gaya1`: kartu Verifikasi Dua Langkah Anggota 1.0 (Akun 23590): radius 24, garis krem/200, padding 18, jarak 10; ikon perisai 44 limau/100,
 * judul 16/700, keterangan 13, lencana status, tombol 48 daun/600. Logika sama dengan kartu lama.
 */
export function MfaSettingsCard({ gaya1 }: { gaya1?: boolean } = {}) {
  const { data: session } = useSession();
  const token = session?.accessToken ?? '';
  // RGA05: lewat useApi supaya token akses yang kedaluwarsa diperbarui lalu permintaan diulang (B34), bukan langsung gagal 401.
  const api = useApi();
  const queryClient = useQueryClient();

  const [panel, setPanel] = useState<Panel>('none');
  const [code, setCode] = useState('');
  const [freshCodes, setFreshCodes] = useState<string[] | null>(null);

  const statusQuery = useQuery({
    queryKey: ['mfa-status'],
    queryFn: () => api<MfaStatus>('/auth/mfa/status'),
    enabled: !!token
  });

  function resetPanel() {
    setPanel('none');
    setCode('');
    setFreshCodes(null);
  }

  function refreshStatus() {
    void queryClient.invalidateQueries({ queryKey: ['mfa-status'] });
  }

  const disable = useMutation({
    mutationFn: (value: string) => api<{ disabled: true }>('/auth/mfa/disable', { method: 'POST', body: { code: value } }),
    onSuccess: () => {
      toast.success('Verifikasi dua langkah dinonaktifkan');
      resetPanel();
      refreshStatus();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Kode verifikasi salah')
  });

  const regenerate = useMutation({
    mutationFn: (value: string) =>
      api<{ recoveryCodes: string[] }>('/auth/mfa/recovery-codes/regenerate', { method: 'POST', body: { code: value } }),
    onSuccess: (data) => {
      setFreshCodes(data.recoveryCodes);
      setCode('');
      toast.success('Kode pemulihan baru dibuat');
      refreshStatus();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Kode verifikasi salah')
  });

  const status = statusQuery.data;
  const busy = disable.isPending || regenerate.isPending;

  function submitCode(e: React.FormEvent) {
    e.preventDefault();
    const value = code.trim();
    if (!value) return toast.error('Masukkan kode dari authenticator');
    if (panel === 'disable') disable.mutate(value);
    else if (panel === 'regenerate') regenerate.mutate(value);
  }

  const kepala = gaya1 ? (
    <>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-limau-100 text-tinta-900">
          <ShieldAlert className="h-6 w-6" />
        </span>
        <h2 className="text-base font-bold leading-[19px] text-tinta-900">Verifikasi dua langkah</h2>
      </div>
      <p className="text-[13px] leading-4 text-tinta-500">Menambah lapisan keamanan dengan kode dari aplikasi pengaman setiap kali masuk.</p>
      {statusQuery.isPending ? (
        <div className="h-[25px] w-24 animate-pulse rounded-full bg-krem-200" />
      ) : status ? (
        <span className={`inline-flex h-[25px] items-center self-start rounded-full px-3 text-xs font-bold ${status.enabled ? 'bg-daun-100 text-hutan-700' : 'bg-krem-200 text-tinta-500'}`}>
          {status.enabled ? `Aktif${status.enabledAt ? ` sejak ${formatDate(status.enabledAt)}` : ''} · ${status.recoveryCodesRemaining} kode pemulihan tersisa` : `Belum aktif${status.mandatory ? ' · wajib untuk akun admin' : ''}`}
        </span>
      ) : null}
    </>
  ) : (
    <div className="flex items-start gap-2.5">
      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-bold text-ink">Verifikasi Dua Langkah (2FA)</div>
        <p className="mt-0.5 text-xs text-muted">Menambah lapisan keamanan dengan kode dari aplikasi authenticator setiap kali masuk.</p>

        {statusQuery.isPending ? (
          <div className="mt-3 h-4 w-24 animate-pulse rounded bg-surface" />
        ) : status ? (
          <div className="mt-2 text-xs font-semibold">
            {status.enabled ? (
              <span className="text-primary">
                Aktif{status.enabledAt ? ` sejak ${formatDate(status.enabledAt)}` : ''} · {status.recoveryCodesRemaining} kode pemulihan tersisa
              </span>
            ) : (
              <span className="text-muted">Belum aktif{status.mandatory ? ' — wajib untuk akun admin' : ''}</span>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className={gaya1 ? 'flex flex-col gap-2.5 rounded-r1-24 border border-krem-200 bg-kartu p-[18px]' : 'mt-6 rounded-lg border border-border bg-card p-4'}>
      {kepala}

      {/* Pendaftaran memakai layar penuh Auth 1.0 (MfaDaftar1); berdiri sendiri, tetap tampil walau status berubah jadi aktif. */}
      {panel === 'enroll' ? <MfaDaftar1 api={api} onAktif={refreshStatus} onBatal={resetPanel} onSelesai={resetPanel} /> : null}

      {/* freshly generated codes take over the card until acknowledged */}
      {freshCodes ? (
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-xs text-muted">Simpan kode pemulihan ini di tempat aman. Kode lama tidak berlaku lagi.</p>
          <RecoveryCodesPanel codes={freshCodes} />
          <Button type="button" size="sm" className="w-full" onClick={resetPanel}>
            Selesai
          </Button>
        </div>
      ) : status && !status.enabled ? (
        panel !== 'enroll' ? (
          gaya1 ? (
            <Tombol1 className="h-12 text-[15px]" onClick={() => setPanel('enroll')}>
              Aktifkan verifikasi dua langkah
            </Tombol1>
          ) : (
            <Button type="button" size="sm" className="mt-3 w-full" onClick={() => setPanel('enroll')}>
              Aktifkan 2FA
            </Button>
          )
        ) : null
      ) : status && status.enabled && panel !== 'enroll' ? (
        panel === 'disable' || panel === 'regenerate' ? (
          <form onSubmit={submitCode} className="mt-3 flex flex-col gap-2">
            <Label htmlFor="mfa-code">
              {panel === 'disable' ? 'Masukkan kode authenticator untuk menonaktifkan' : 'Masukkan kode authenticator'}
            </Label>
            <Input id="mfa-code" inputMode="numeric" placeholder="123456" value={code} onChange={(e) => setCode(e.target.value)} />
            <p className="text-[11px] text-muted">
              Gunakan kode 6 digit dari aplikasi authenticator. Kode pemulihan hanya dipakai saat masuk bila aplikasi tidak bisa dibuka.
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" className="flex-1" onClick={resetPanel} disabled={busy}>
                Batal
              </Button>
              <Button type="submit" size="sm" className="flex-1" variant={panel === 'disable' ? 'outline' : 'primary'} disabled={busy}>
                {busy ? 'Memproses...' : panel === 'disable' ? 'Nonaktifkan' : 'Buat kode baru'}
              </Button>
            </div>
          </form>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setPanel('regenerate')}>
              Buat ulang kode pemulihan
            </Button>
            {!status.mandatory ? (
              <Button type="button" variant="outline" size="sm" className="text-danger" onClick={() => setPanel('disable')}>
                Nonaktifkan
              </Button>
            ) : null}
          </div>
        )
      ) : null}
    </div>
  );
}
