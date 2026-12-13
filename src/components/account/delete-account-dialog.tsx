'use client';

import { useState } from 'react';
import { signOut } from 'next-auth/react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { ApiError } from '@/lib/api-client';
import { bersihkanDataLokal } from '@/lib/session-end';
import { useApi } from '@/hooks/use-api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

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
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (deleteMutation.isPending) return;
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-danger/10 text-danger">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <DialogTitle>Hapus Akun</DialogTitle>
          </div>
          <DialogDescription>
            Akun akan dinonaktifkan segera dan masih dapat dipulihkan oleh Super Admin dalam 30 hari.
          </DialogDescription>
        </DialogHeader>

        <ul className="mb-4 list-disc space-y-1 pl-5 text-[13px] text-ink-2">
          <li>Anda langsung keluar dari semua perangkat dan dikeluarkan dari semua komunitas.</li>
          <li>Selama 30 hari, Anda bisa menghubungi Super Admin bila ingin memulihkan akun.</li>
          <li>Setelah 30 hari, data pribadi dianonimkan permanen dan email dilepas untuk pendaftaran ulang.</li>
          <li>Riwayat setoran tetap tersimpan untuk komunitas tanpa nama Anda setelah dianonimkan.</li>
        </ul>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="delete-password">Kata Sandi</Label>
            <Input
              id="delete-password"
              type="password"
              autoComplete="current-password"
              placeholder="Masukkan kata sandi Anda"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError(null);
              }}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="delete-confirm">
              Ketik <span className="font-bold text-danger">{CONFIRM_WORD}</span> untuk konfirmasi
            </Label>
            <Input
              id="delete-confirm"
              autoComplete="off"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="delete-reason">Alasan (opsional)</Label>
            <Textarea
              id="delete-reason"
              maxLength={300}
              placeholder="Bantu kami memahami kenapa Anda pergi"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          {error ? <p className="text-xs text-danger">{error}</p> : null}
        </div>

        <div className="mt-5 flex gap-2">
          <Button
            variant="outline"
            className="flex-1"
            disabled={deleteMutation.isPending}
            onClick={() => {
              reset();
              onOpenChange(false);
            }}
          >
            Batal
          </Button>
          <Button variant="danger" className="flex-1" disabled={!canSubmit} onClick={() => deleteMutation.mutate()}>
            {deleteMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Menghapus...
              </>
            ) : (
              'Hapus Akun Saya'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
