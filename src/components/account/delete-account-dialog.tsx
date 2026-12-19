'use client';

import { useState } from 'react';
import { signOut } from 'next-auth/react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { ApiError } from '@/lib/api-client';
import { bersihkanDataLokal } from '@/lib/session-end';
import { useApi } from '@/hooks/use-api';
import { cn } from '@/lib/utils';
import { Tombol1 } from '@/components/pwa-1/elemen';
import { SheetBawah1 } from '@/components/pwa-1/sheet';
import { kelasIsian1, kelasLabel1 } from '@/components/anggota-1/umum';

const CONFIRM_WORD = 'HAPUS';

export function DeleteAccountDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const api = useApi();
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setPassword('');
    setConfirmText('');
    setReason('');
    setError(null);
  }

  const deleteMutation = useMutation({
    mutationFn: () =>
      api('/auth/me', { method: 'DELETE', body: { password, reason: reason.trim() || undefined } }),
    onSuccess: async () => {
      toast.success('Akun Anda telah dihapus');
      await bersihkanDataLokal();
      await signOut({ callbackUrl: '/' });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Gagal menghapus akun, silakan coba lagi')
  });

  const canSubmit = password.length > 0 && confirmText.trim() === CONFIRM_WORD && !deleteMutation.isPending;

  return (
    <SheetBawah1
      buka={open}
      onTutup={() => {
        if (deleteMutation.isPending) return;
        reset();
        onOpenChange(false);
      }}
      judul="Hapus akun"
      deskripsi="Akun akan dinonaktifkan segera dan masih dapat dipulihkan oleh Super Admin dalam 30 hari."
    >
      <ul className="list-disc space-y-1 pl-5 text-[13px] leading-4 text-tinta-700">
        <li>Anda langsung keluar dari semua perangkat dan dikeluarkan dari semua komunitas.</li>
        <li>Selama 30 hari, Anda bisa menghubungi Super Admin bila ingin memulihkan akun.</li>
        <li>Setelah 30 hari, data pribadi dianonimkan permanen dan email dilepas untuk pendaftaran ulang.</li>
        <li>Riwayat setoran tetap tersimpan untuk komunitas tanpa nama Anda setelah dianonimkan.</li>
      </ul>

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="delete-password" className={kelasLabel1}>
            Kata sandi
          </label>
          <input
            id="delete-password"
            type="password"
            autoComplete="current-password"
            placeholder="Masukkan kata sandi Anda"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null);
            }}
            className={kelasIsian1}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="delete-confirm" className={kelasLabel1}>
            Ketik <span className="font-bold text-bahaya-600">{CONFIRM_WORD}</span> untuk konfirmasi
          </label>
          <input id="delete-confirm" autoComplete="off" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className={kelasIsian1} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="delete-reason" className={kelasLabel1}>
            Alasan (opsional)
          </label>
          <textarea
            id="delete-reason"
            maxLength={300}
            rows={3}
            placeholder="Bantu kami memahami kenapa Anda pergi"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={cn(kelasIsian1, 'h-auto min-h-[88px] resize-none py-3')}
          />
        </div>
        {error ? (
          <p role="alert" className="text-sm font-bold text-bahaya-600">
            {error}
          </p>
        ) : null}
      </div>

      <div className="flex gap-3 pt-1">
        <Tombol1
          varian="garis"
          className="flex-1 px-4"
          disabled={deleteMutation.isPending}
          onClick={() => {
            reset();
            onOpenChange(false);
          }}
        >
          Batal
        </Tombol1>
        <Tombol1
          varian="bahaya"
          className="flex-1 border-bahaya-600 bg-bahaya-600 px-4 text-white hover:bg-bahaya-600/90"
          disabled={!canSubmit}
          onClick={() => deleteMutation.mutate()}
        >
          {deleteMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Menghapus...
            </>
          ) : (
            'Hapus akun saya'
          )}
        </Tombol1>
      </div>
    </SheetBawah1>
  );
}
