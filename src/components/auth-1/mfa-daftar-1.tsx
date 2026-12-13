'use client';

import * as React from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { MfaEnrollStart } from '@green-community/types';
import { QRCodeSVG } from 'qrcode.react';
import { Check } from 'lucide-react';
import { ApiError } from '@/lib/api-client';
import { PESAN_JARINGAN, kodeGalatAuth } from '@/lib/auth-kode';
import { cn } from '@/lib/utils';
import {
  Banner1,
  HeroAuth1,
  KartuAuth1,
  LayarAuth1,
  LingkaranBerhasil1,
  LingkaranStatus1,
  TombolAuth1,
  TombolOutlineAksi1,
  TombolTautan1
} from '@/components/auth-1/auth-1';
import { KotakOtp1 } from '@/components/auth-1/otp-auth-1';

/*
 * Auth 1.0 / MFA pendaftaran (dari menu Akun): Pindai QR 72009, Gagal jaringan 75128, Kode pemulihan 72048 (belum dicentang),
 * Kode pemulihan tercentang 74417, Gagal 72080, Berhasil 72099. Pendaftaran hanya sukarela dari Akun (BE belum mengirim ENROLL_REQUIRED).
 * Semua panggilan lewat fungsi `api` milik pemanggil (useApi) supaya token kedaluwarsa diperbarui otomatis.
 */

type ApiFn = <T>(path: string, options?: { method?: 'GET' | 'POST'; body?: unknown }) => Promise<T>;
type Langkah = 'qr' | 'gagal' | 'kode' | 'berhasil';

/** Kelompokkan rahasia manual per 4 karakter, mis. "JBSW Y3DP EHPK 3PXP". */
function kelompokkan(rahasia: string): string {
  return rahasia.replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim();
}

function unduhKode(kode: string[]) {
  const blob = new Blob([`Kode pemulihan RumahPilah (tiap kode hanya sekali pakai)\n\n${kode.join('\n')}\n`], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'kode-pemulihan-rumahpilah.txt';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function cetakKode(kode: string[]) {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  if (!doc) {
    iframe.remove();
    return;
  }
  const pasang = (tag: string, teks: string, induk: HTMLElement) => {
    const el = doc.createElement(tag);
    el.textContent = teks;
    induk.appendChild(el);
    return el;
  };
  doc.title = 'Kode pemulihan RumahPilah';
  pasang('h1', 'Kode pemulihan RumahPilah', doc.body);
  pasang('p', 'Simpan di tempat aman. Tiap kode hanya bisa dipakai sekali.', doc.body);
  const daftar = pasang('ul', '', doc.body);
  daftar.style.fontFamily = 'monospace';
  daftar.style.fontSize = '18px';
  kode.forEach((k) => pasang('li', k, daftar));
  iframe.contentWindow?.focus();
  iframe.contentWindow?.print();
  setTimeout(() => iframe.remove(), 2000);
}

/** Kotak centang 28 px "Saya sudah menyimpan" (node 74455). */
function KotakCentang1({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base text-tinta-900">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-[1.5px] peer-focus-visible:ring-2 peer-focus-visible:ring-hutan-700 peer-focus-visible:ring-offset-2',
          checked ? 'border-daun-600 bg-daun-600 text-white' : 'border-garis-kolom bg-kartu'
        )}
      >
        {checked ? <Check className="h-5 w-5" strokeWidth={3} /> : null}
      </span>
      <span>{children}</span>
    </label>
  );
}

export function MfaDaftar1({ api, onSelesai, onBatal, onAktif }: { api: ApiFn; onSelesai: () => void; onBatal: () => void; onAktif?: () => void }) {
  const [langkah, setLangkah] = React.useState<Langkah>('qr');
  const [kode, setKode] = React.useState('');
  const [galatKode, setGalatKode] = React.useState<string | null>(null);
  const [jaringan, setJaringan] = React.useState(false);
  const [pesanGagal, setPesanGagal] = React.useState<string | null>(null);
  const [kodePemulihan, setKodePemulihan] = React.useState<string[]>([]);
  const [tersimpan, setTersimpan] = React.useState(false);
  const [disalin, setDisalin] = React.useState(false);

  const mulai = useQuery({
    queryKey: ['mfa-enroll-start', 'akun-1'],
    queryFn: () => api<MfaEnrollStart>('/auth/mfa/enroll/start', { method: 'POST' }),
    retry: false,
    staleTime: Infinity,
    gcTime: 0
  });

  const konfirmasi = useMutation({
    mutationFn: (nilai: string) => api<{ recoveryCodes: string[] }>('/auth/mfa/enroll/confirm', { method: 'POST', body: { code: nilai } }),
    onSuccess: (data) => {
      setKodePemulihan(data.recoveryCodes);
      setKode('');
      setJaringan(false);
      setLangkah('kode');
      onAktif?.();
    },
    onError: (err) => {
      if (kodeGalatAuth(err) === 'JARINGAN') {
        // Kode 6 angka tetap terisi (frame 75128).
        setJaringan(true);
        return;
      }
      setJaringan(false);
      setPesanGagal(
        kodeGalatAuth(err) === 'MFA_CODE_INVALID' || !(err instanceof ApiError)
          ? 'Kode 6 angka dari aplikasi tidak cocok atau sudah berganti. Pastikan jam HP Anda otomatis, lalu ketik kode terbaru.'
          : err.message
      );
      setLangkah('gagal');
    }
  });

  async function mulaiUlang() {
    setKode('');
    setGalatKode(null);
    setJaringan(false);
    setLangkah('qr');
    await mulai.refetch();
  }

  function kirim(e: React.FormEvent) {
    e.preventDefault();
    if (konfirmasi.isPending) return;
    if (!/^\d{6}$/.test(kode)) {
      setGalatKode('Masukkan 6 angka dari aplikasi pengaman.');
      return;
    }
    setGalatKode(null);
    konfirmasi.mutate(kode);
  }

  async function salinSemua() {
    try {
      await navigator.clipboard.writeText(kodePemulihan.join('\n'));
      setDisalin(true);
      setTimeout(() => setDisalin(false), 2000);
    } catch {
      /* papan klip tidak tersedia: kode tetap terlihat di layar */
    }
  }

  const kelasLayar = 'z-[60]';

  if (langkah === 'berhasil') {
    return (
      <LayarAuth1 className={kelasLayar}>
        <HeroAuth1 judul="Verifikasi dua langkah" subjudul="Keamanan akun" />
        <KartuAuth1 className="items-stretch">
          <LingkaranBerhasil1 />
          <h2 className="text-center text-2xl font-bold text-tinta-900">Verifikasi dua langkah sudah aktif</h2>
          <p className="text-center text-base text-tinta-500">
            Mulai sekarang, setiap masuk Anda akan diminta kode dari aplikasi pengaman di HP Anda. Simpan kode pemulihan di tempat aman.
          </p>
          <TombolAuth1 onClick={onSelesai}>Selesai</TombolAuth1>
        </KartuAuth1>
      </LayarAuth1>
    );
  }

  if (langkah === 'gagal') {
    return (
      <LayarAuth1 className={kelasLayar}>
        <HeroAuth1 judul="Aktifkan dua langkah" subjudul="Keamanan akun" />
        <KartuAuth1 className="items-stretch">
          <LingkaranStatus1 varian="ditolak" />
          <h2 className="text-center text-2xl font-bold text-tinta-900">Kode belum cocok</h2>
          <p className="text-center text-base text-tinta-500">{pesanGagal}</p>
          <TombolAuth1
            onClick={() => {
              setKode('');
              setLangkah('qr');
            }}
          >
            Coba lagi
          </TombolAuth1>
          <TombolTautan1 onClick={() => void mulaiUlang()}>Mulai ulang dari awal</TombolTautan1>
        </KartuAuth1>
      </LayarAuth1>
    );
  }

  if (langkah === 'kode') {
    return (
      <LayarAuth1 className={kelasLayar}>
        <HeroAuth1 judul="Simpan kode pemulihan" subjudul="Pakai jika aplikasi pengaman tidak bisa dibuka." />
        <KartuAuth1>
          <section aria-labelledby="judul-kode" className="flex flex-col gap-3 rounded-r1-20 border-[1.5px] border-krem-200 bg-krem-50 p-4">
            <h2 id="judul-kode" className="text-sm font-bold text-tinta-900">
              Kode pemulihan (sekali pakai)
            </h2>
            <ul className="grid grid-flow-col grid-cols-2 grid-rows-5 gap-x-4 gap-y-2.5 font-mono text-base font-semibold text-tinta-900">
              {kodePemulihan.map((k) => (
                <li key={k}>{k}</li>
              ))}
            </ul>
            <p className="text-sm text-tinta-500">Simpan di tempat aman. Tiap kode hanya bisa dipakai sekali.</p>
          </section>
          <TombolOutlineAksi1 onClick={() => void salinSemua()}>{disalin ? 'Tersalin' : 'Salin semua kode'}</TombolOutlineAksi1>
          <div className="flex gap-3">
            <TombolOutlineAksi1 onClick={() => unduhKode(kodePemulihan)}>Unduh</TombolOutlineAksi1>
            <TombolOutlineAksi1 onClick={() => cetakKode(kodePemulihan)}>Cetak</TombolOutlineAksi1>
          </div>
          <KotakCentang1 checked={tersimpan} onChange={setTersimpan}>
            Saya sudah menyimpan kode pemulihan ini di tempat yang aman.
          </KotakCentang1>
          <TombolAuth1 disabled={!tersimpan} aria-describedby={!tersimpan ? 'bantuan-selesai' : undefined} onClick={() => setLangkah('berhasil')}>
            Selesai
          </TombolAuth1>
          {!tersimpan ? (
            <p id="bantuan-selesai" className="text-center text-sm text-tinta-500">
              Centang kotak di atas untuk melanjutkan.
            </p>
          ) : null}
        </KartuAuth1>
      </LayarAuth1>
    );
  }

  // langkah 'qr'
  const data = mulai.data;
  const galatMulai = mulai.isError ? (mulai.error instanceof ApiError && mulai.error.status !== 0 ? mulai.error.message : PESAN_JARINGAN) : null;
  return (
    <LayarAuth1 className={kelasLayar}>
      <HeroAuth1 judul="Aktifkan dua langkah" subjudul="Pindai kode QR dengan aplikasi pengaman." />
      <KartuAuth1>
        <form onSubmit={kirim} noValidate className="flex flex-col gap-4">
          {galatMulai ? <Banner1 varian="galat">{galatMulai}</Banner1> : null}
          {jaringan ? <Banner1 varian="galat">{PESAN_JARINGAN}</Banner1> : null}
          {mulai.isPending ? (
            <p role="status" className="py-10 text-center text-base text-tinta-500">
              Menyiapkan kode QR...
            </p>
          ) : data ? (
            <>
              <section aria-labelledby="judul-qr" className="flex flex-col items-center gap-3 rounded-r1-24 border-[1.5px] border-krem-200 bg-kartu p-5">
                <h2 id="judul-qr" className="self-start text-sm font-bold text-tinta-900">
                  Pindai dengan aplikasi pengaman
                </h2>
                <QRCodeSVG value={data.otpauthUri} size={168} role="img" aria-label="Kode QR untuk aplikasi pengaman" />
                <p className="text-sm text-tinta-500">
                  Tidak bisa memindai? Ketik kode ini: <span className="font-mono font-semibold text-tinta-900">{kelompokkan(data.secret)}</span>
                </p>
              </section>
              <KotakOtp1
                id="mfa-daftar-kode"
                nilai={kode}
                onUbah={(v) => {
                  setKode(v);
                  setGalatKode(null);
                }}
                galat={galatKode}
                bantuan="Masukkan 6 angka dari aplikasi untuk menyelesaikan."
                nonaktif={konfirmasi.isPending}
              />
              {jaringan ? <p className="text-sm text-tinta-500">Data Anda masih tersimpan di layar ini.</p> : null}
              <TombolAuth1 type="submit" memuat={konfirmasi.isPending} teksMemuat="Memverifikasi...">
                {jaringan ? 'Coba lagi' : 'Aktifkan'}
              </TombolAuth1>
            </>
          ) : (
            <TombolAuth1 onClick={() => void mulai.refetch()}>Coba lagi</TombolAuth1>
          )}
          <TombolTautan1 onClick={onBatal}>Batal</TombolTautan1>
        </form>
      </KartuAuth1>
    </LayarAuth1>
  );
}


