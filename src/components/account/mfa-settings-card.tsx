'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MfaStatus } from '@green-community/types';
import { toast } from 'sonner';
import { ShieldAlert } from 'lucide-react';
import { ApiError } from '@/lib/api-client';
import { useApi } from '@/hooks/use-api';
import { formatDate } from '@/lib/format';
import { Tombol1 } from '@/components/pwa-1/elemen';
import { kelasIsian1, kelasLabel1 } from '@/components/anggota-1/umum';
import { MfaDaftar1 } from '@/components/auth-1/mfa-daftar-1';
import { RecoveryCodesPanel } from '@/components/account/recovery-codes-panel';

type Panel = 'none' | 'enroll' | 'disable' | 'regenerate';

/**
 * Kartu Verifikasi Dua Langkah Anggota 1.0 (Akun 23590): radius 24, garis krem/200, padding 18, jarak 10; ikon perisai 44 limau/100,
 * judul 16/700, keterangan 13, lencana status, tombol 48 daun/600. Hanya dipakai layar Akun 1.0 (gaya lama dihapus).
 */
export function MfaSettingsCard() {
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

  const kepala = (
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
  );

  return (
    <div className="flex flex-col gap-2.5 rounded-r1-24 border border-krem-200 bg-kartu p-[18px]">
      {kepala}

      {/* Pendaftaran memakai layar penuh Auth 1.0 (MfaDaftar1); berdiri sendiri, tetap tampil walau status berubah jadi aktif. */}
      {panel === 'enroll' ? <MfaDaftar1 api={api} onAktif={refreshStatus} onBatal={resetPanel} onSelesai={resetPanel} /> : null}

      {/* freshly generated codes take over the card until acknowledged */}
      {freshCodes ? (
        <div className="flex flex-col gap-3">
          <p className="text-[13px] leading-4 text-tinta-500">Simpan kode pemulihan ini di tempat aman. Kode lama tidak berlaku lagi.</p>
          <RecoveryCodesPanel codes={freshCodes} />
          <Tombol1 className="h-12 text-[15px]" onClick={resetPanel}>
            Selesai
          </Tombol1>
        </div>
      ) : status && !status.enabled ? (
        panel !== 'enroll' ? (
          <Tombol1 className="h-12 text-[15px]" onClick={() => setPanel('enroll')}>
            Aktifkan verifikasi dua langkah
          </Tombol1>
        ) : null
      ) : status && status.enabled && panel !== 'enroll' ? (
        panel === 'disable' || panel === 'regenerate' ? (
          <form onSubmit={submitCode} className="flex flex-col gap-2">
            <label htmlFor="mfa-code" className={kelasLabel1}>
              {panel === 'disable' ? 'Masukkan kode authenticator untuk menonaktifkan' : 'Masukkan kode authenticator'}
            </label>
            <input id="mfa-code" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" value={code} onChange={(e) => setCode(e.target.value)} className={kelasIsian1} />
            <p className="text-xs leading-[15px] text-tinta-500">
              Gunakan kode 6 digit dari aplikasi authenticator. Kode pemulihan hanya dipakai saat masuk bila aplikasi tidak bisa dibuka.
            </p>
            <div className="flex gap-3 pt-1">
              <Tombol1 varian="garis" className="flex-1 px-4" onClick={resetPanel} disabled={busy}>
                Batal
              </Tombol1>
              <Tombol1 type="submit" varian={panel === 'disable' ? 'bahaya' : 'primer'} className="h-12 flex-1 px-4" disabled={busy}>
                {busy ? 'Memproses...' : panel === 'disable' ? 'Nonaktifkan' : 'Buat kode baru'}
              </Tombol1>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-2">
            <Tombol1 varian="garis" onClick={() => setPanel('regenerate')}>
              Buat ulang kode pemulihan
            </Tombol1>
            {!status.mandatory ? (
              <Tombol1 varian="bahaya" onClick={() => setPanel('disable')}>
                Nonaktifkan
              </Tombol1>
            ) : null}
          </div>
        )
      ) : null}
    </div>
  );
}
