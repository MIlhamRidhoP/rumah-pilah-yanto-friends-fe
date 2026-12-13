'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import type { MfaEnrollStart } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { DialogFormulir, DialogInformasi, Isian, KolomIsian, Lencana, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { pesanGalat } from './data';

const SEGARKAN = ['mfa-status'];

function useSegarkanMfa() {
  const queryClient = useQueryClient();
  return () => {
    for (const k of SEGARKAN) void queryClient.invalidateQueries({ queryKey: [k] });
  };
}

function TombolSalin({ nilai, label, labelSelesai }: { nilai: string; label: string; labelSelesai: string }) {
  const [sudah, setSudah] = React.useState(false);
  return (
    <Tombol
      varian="sekunder"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(nilai);
          setSudah(true);
          window.setTimeout(() => setSudah(false), 2000);
        } catch {
          /* papan klip tidak tersedia: nilai tetap bisa disalin manual setelah Tampilkan */
        }
      }}
    >
      {sudah ? labelSelesai : label}
    </Tombol>
  );
}

/** Dialog Kode pemulihan 2FA (node 190810): 10 kode dari /auth/mfa/enroll/confirm atau regenerate; tidak ditampilkan lagi setelah ditutup. */
export function DialogKodePemulihan({ kode, onSelesai }: { kode: string[]; onSelesai: () => void }) {
  const [tampil, setTampil] = React.useState(false);
  function unduh() {
    const blob = new Blob([`Kode pemulihan RumahPilah\n\n${kode.map((k, i) => `${i + 1}. ${k}`).join('\n')}\n`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kode-pemulihan-rumahpilah.txt';
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    // Kode tidak ditampilkan lagi: Esc dan klik di luar tidak boleh membuangnya; hanya tombol "Saya sudah menyimpan" atau X.
    <DialogInformasi buka tahanKeluar onBukaBerubah={(b) => !b && onSelesai()} judul="Kode pemulihan" objek="Verifikasi dua langkah sudah aktif" labelTutup="Saya sudah menyimpan">
      <div>
        <Lencana varian="sukses">Aktif</Lencana>
      </div>
      <p className="text-sm text-tinta-900">
        Simpan {kode.length} kode ini di tempat aman. Tiap kode dipakai satu kali bila ponsel tidak tersedia. Kode tidak ditampilkan lagi.
      </p>
      <ol aria-label="Kode pemulihan" className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-r1-12 bg-krem-50 p-4 font-mono text-base font-semibold text-tinta-900">
        {kode.map((k, i) => (
          <li key={k}>
            {i + 1}. {tampil ? k : '•••••-•••••'}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-3">
        <TombolSalin nilai={kode.join('\n')} label="Salin kode" labelSelesai="Disalin" />
        <Tombol varian="sekunder" onClick={unduh}>
          Unduh kode
        </Tombol>
        <Tombol varian="sekunder" aria-pressed={tampil} onClick={() => setTampil((t) => !t)}>
          {tampil ? 'Sembunyikan' : 'Tampilkan'}
        </Tombol>
      </div>
    </DialogInformasi>
  );
}

/** Dialog Aktifkan 2FA (node 189284): POST /auth/mfa/enroll/start lalu /confirm; hasilnya kode pemulihan. */
export function DialogAktifkan2FA({ onTutup, onKode }: { onTutup: () => void; onKode: (kode: string[]) => void }) {
  const api = useApi();
  const segarkan = useSegarkanMfa();
  const [kode, setKode] = React.useState('');
  const [lihatKunci, setLihatKunci] = React.useState(false);
  const [galat, setGalat] = React.useState<string | undefined>();
  const mulai = useQuery({
    queryKey: ['mfa-enroll-start', 'settings'],
    queryFn: () => api<MfaEnrollStart>('/auth/mfa/enroll/start', { method: 'POST' }),
    retry: false,
    staleTime: Infinity,
    gcTime: 0
  });
  const konfirmasi = useMutation({
    mutationFn: (nilai: string) => api<{ recoveryCodes: string[] }>('/auth/mfa/enroll/confirm', { method: 'POST', body: { code: nilai } }),
    onSuccess: (data) => {
      segarkan();
      tampilkanToastBerhasil('Verifikasi dua langkah aktif');
      onKode(data.recoveryCodes);
    },
    onError: (err) => setGalat(pesanGalat(err, 'Kode verifikasi salah.'))
  });
  const nilai = kode.trim();
  const sah = /^\d{6}$/.test(nilai);
  const kunci = mulai.data?.secret ?? '';
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Aktifkan 2FA"
      objek="Verifikasi dua langkah"
      labelSimpan="Verifikasi dan aktifkan"
      onSimpan={() => konfirmasi.mutate(nilai)}
      simpanNonaktif={!sah || !mulai.data}
      sedangMemproses={konfirmasi.isPending}
      galat={galat}
    >
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-bold text-tinta-900">1. Pindai dengan aplikasi autentikator</h3>
        {mulai.isPending ? (
          <p role="status" className="flex h-[200px] w-[200px] items-center justify-center rounded-r1-12 bg-krem-50 text-xs text-tinta-700">
            Menyiapkan kode QR…
          </p>
        ) : mulai.data ? (
          <div className="w-fit rounded-r1-12 bg-white p-3">
            <QRCodeSVG value={mulai.data.otpauthUri} size={176} aria-label="Kode QR untuk aplikasi autentikator" />
          </div>
        ) : (
          <div role="alert" className="flex flex-col items-start gap-2">
            <p className="text-sm font-semibold text-bahaya-600">{pesanGalat(mulai.error, 'Data pendaftaran belum bisa dimuat.')}</p>
            <Tombol varian="sekunder" onClick={() => void mulai.refetch()}>
              Coba lagi
            </Tombol>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-bold text-tinta-900">Tidak bisa memindai? Ketik kunci ini</h3>
        <p className="break-all rounded-r1-12 bg-krem-50 px-3 py-[10px] font-mono text-base font-semibold text-tinta-900" aria-label="Kunci rahasia">
          {kunci ? (lihatKunci ? kunci : '•••• •••• •••• ••••') : '—'}
        </p>
        <div className="flex gap-3">
          {kunci ? <TombolSalin nilai={kunci} label="Salin kunci" labelSelesai="Disalin" /> : null}
          <Tombol varian="sekunder" aria-pressed={lihatKunci} disabled={!kunci} onClick={() => setLihatKunci((v) => !v)}>
            {lihatKunci ? 'Sembunyikan' : 'Tampilkan'}
          </Tombol>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-bold text-tinta-900">2. Masukkan kode dari aplikasi</h3>
        <Isian id="mfa-kode-aktif" label="Kode 6 angka (wajib)" bantuan="Kode berganti setiap 30 detik.">
          <KolomIsian id="mfa-kode-aktif" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={kode} onChange={(e) => setKode(e.target.value)} />
        </Isian>
      </div>
    </DialogFormulir>
  );
}

/** Dialog satu kolom kode: nonaktifkan 2FA (POST /auth/mfa/disable) atau buat ulang kode pemulihan (POST /auth/mfa/recovery-codes/regenerate). */
export function DialogKodeAutentikator({ mode, onTutup, onKode }: { mode: 'nonaktif' | 'ulang'; onTutup: () => void; onKode: (kode: string[]) => void }) {
  const api = useApi();
  const segarkan = useSegarkanMfa();
  const [kode, setKode] = React.useState('');
  const [galat, setGalat] = React.useState<string | undefined>();
  const kirim = useMutation({
    mutationFn: (nilai: string): Promise<{ disabled?: true; recoveryCodes?: string[] }> =>
      mode === 'nonaktif'
        ? api<{ disabled: true }>('/auth/mfa/disable', { method: 'POST', body: { code: nilai } })
        : api<{ recoveryCodes: string[] }>('/auth/mfa/recovery-codes/regenerate', { method: 'POST', body: { code: nilai } }),
    onSuccess: (data) => {
      segarkan();
      if (mode === 'nonaktif' || !data.recoveryCodes) {
        tampilkanToastBerhasil('Verifikasi dua langkah dinonaktifkan');
        onTutup();
      } else {
        tampilkanToastBerhasil('Kode pemulihan baru dibuat');
        onKode(data.recoveryCodes);
      }
    },
    onError: (err) => setGalat(pesanGalat(err, 'Kode verifikasi salah.'))
  });
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul={mode === 'nonaktif' ? 'Nonaktifkan 2FA' : 'Buat ulang kode pemulihan'}
      objek="Verifikasi dua langkah"
      labelSimpan={mode === 'nonaktif' ? 'Nonaktifkan' : 'Buat kode baru'}
      onSimpan={() => kirim.mutate(kode.trim())}
      simpanNonaktif={kode.trim().length === 0}
      sedangMemproses={kirim.isPending}
      galat={galat}
    >
      <Isian
        id="mfa-kode-konfirmasi"
        label="Kode dari aplikasi autentikator (wajib)"
        bantuan="Gunakan kode 6 digit dari aplikasi autentikator. Kode pemulihan hanya dipakai saat masuk bila aplikasi tidak bisa dibuka."
      >
        <KolomIsian id="mfa-kode-konfirmasi" inputMode="numeric" autoComplete="one-time-code" placeholder="000000" value={kode} onChange={(e) => setKode(e.target.value)} />
      </Isian>
      {mode === 'ulang' ? <p className="text-xs text-tinta-700">Kode pemulihan lama tidak berlaku lagi setelah kode baru dibuat.</p> : null}
    </DialogFormulir>
  );
}
