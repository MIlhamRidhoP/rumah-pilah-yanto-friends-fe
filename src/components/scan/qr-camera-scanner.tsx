'use client';

import { useEffect, useRef, useState } from 'react';
import { QrCode } from 'lucide-react';
import { Tombol1 } from '@/components/pwa-1/elemen';

const REGION_ID = 'qr-camera-scanner-region';

interface QrCameraScannerProps {
  onScan: (decodedText: string) => void;
  /** Pause scanning without tearing down the camera (e.g. while a result is shown). */
  paused: boolean;
  /** Dipanggil saat kamera tidak bisa dimulai (izin ditolak atau tanpa HTTPS); layar "Kamera belum diizinkan" diurus pemanggil. */
  onGalatKamera?: () => void;
  /** Langsung menyalakan kamera (dipakai "Coba lagi" setelah izin diperbaiki). */
  mulaiAktif?: boolean;
}

/** Kotak pemindai Petugas 1.0 (node 33540): hutan/100, radius 20, padding 20, gap 16; bingkai putih 220 bergaris hutan/700 4 radius 24. */
export function QrCameraScanner({ onScan, paused, onGalatKamera, mulaiAktif = false }: QrCameraScannerProps) {
  const [active, setActive] = useState(mulaiAktif);
  const onGalatRef = useRef(onGalatKamera);
  onGalatRef.current = onGalatKamera;
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const scannerRef = useRef<import('html5-qrcode').Html5Qrcode | null>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  // Dev-only diagnostics for the "tidak terscanning" report: proves whether the scan loop is
  // actually analyzing frames (vs. the preview showing but decode attempts never running).
  const frameCountRef = useRef(0);
  const lastFailureRef = useRef<string | null>(null);
  const [debugInfo, setDebugInfo] = useState<{ frames: number; videoSize: string | null; lastFailure: string | null }>({
    frames: 0,
    videoSize: null,
    lastFailure: null
  });

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let started = false;
    frameCountRef.current = 0;
    lastFailureRef.current = null;

    const mulai = async () => {
      const { Html5Qrcode } = await import('html5-qrcode');
      if (cancelled) return;

      const scanner = new Html5Qrcode(REGION_ID, { verbose: false });
      scannerRef.current = scanner;

      try {
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 190, height: 190 } },
          (decodedText) => {
            if (!pausedRef.current) onScanRef.current(decodedText);
          },
          (failureMessage) => {
            frameCountRef.current += 1;
            lastFailureRef.current = failureMessage;
          }
        );
        started = true;
      } catch (e) {
        if (!cancelled) {
          lastFailureRef.current = `start() threw: ${e instanceof Error ? e.message : String(e)}`;
          setError('Tidak bisa mengakses kamera. Pastikan izin kamera diaktifkan dan gunakan koneksi HTTPS.');
          onGalatRef.current?.();
        }
      }
    };
    // Modul pemindai dimuat terpisah; tanpa internet pemuatannya bisa gagal sebelum kamera dinyalakan.
    mulai().catch((e) => {
      if (cancelled) return;
      lastFailureRef.current = `memuat pemindai gagal: ${e instanceof Error ? e.message : String(e)}`;
      setError('Pemindai belum bisa dimuat. Periksa koneksi internet Anda, lalu coba lagi.');
      onGalatRef.current?.();
    });

    const debugInterval = window.setInterval(() => {
      const videoEl = document.querySelector<HTMLVideoElement>(`#${REGION_ID} video`);
      setDebugInfo({
        frames: frameCountRef.current,
        videoSize: videoEl && videoEl.videoWidth ? `${videoEl.videoWidth}x${videoEl.videoHeight}` : null,
        lastFailure: lastFailureRef.current
      });
    }, 500);

    return () => {
      cancelled = true;
      window.clearInterval(debugInterval);
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (!scanner) return;
      // stop() throws synchronously if start() never actually got the camera running.
      const cleanup = started ? scanner.stop().catch(() => {}) : Promise.resolve();
      cleanup.finally(() => {
        try {
          scanner.clear();
        } catch {
          // no-op: nothing was rendered into the region
        }
      });
    };
  }, [active, retryToken]);

  function retry() {
    setError(null);
    setRetryToken((t) => t + 1);
  }

  return (
    <div className="flex flex-col items-center gap-4 rounded-r1-20 bg-hutan-100 p-5">
      <div className="flex h-[220px] w-[220px] items-center justify-center overflow-hidden rounded-r1-24 border-4 border-hutan-700 bg-kartu">
        {active ? (
          <div id={REGION_ID} className="h-full w-full overflow-hidden bg-black [&_video]:h-full [&_video]:w-full [&_video]:object-cover" />
        ) : (
          <QrCode className="h-24 w-24 text-tinta-900" strokeWidth={1.5} aria-hidden="true" />
        )}
      </div>
      <p className="text-sm font-semibold text-hutan-900">Arahkan ke QR di kartu anggota</p>
      {error ? (
        <p role="alert" className="text-sm font-bold text-bahaya-600">
          {error}
        </p>
      ) : null}
      {/* UP10: keluaran debug tidak tampil ke pengguna; nyalakan hanya dengan NEXT_PUBLIC_QR_DEBUG=true saat menelusuri kamera. */}
      {process.env.NEXT_PUBLIC_QR_DEBUG === 'true' ? (
        <p className="rounded bg-kartu px-2 py-1 text-xs text-tinta-700">
          [debug] video: {debugInfo.videoSize ?? '-'} - frame dianalisis: {debugInfo.frames}
          {debugInfo.lastFailure ? ` - ${debugInfo.lastFailure.slice(0, 80)}` : ''}
        </p>
      ) : null}
      {!active ? (
        <Tombol1
          onClick={() => {
            setError(null);
            setActive(true);
          }}
        >
          Aktifkan kamera
        </Tombol1>
      ) : (
        <div className="flex w-full gap-2">
          {error ? (
            <Tombol1 className="flex-1" onClick={retry}>
              Coba lagi
            </Tombol1>
          ) : null}
          <Tombol1 varian="garis" className="flex-1 px-4" onClick={() => setActive(false)}>
            Matikan kamera
          </Tombol1>
        </div>
      )}
    </div>
  );
}
