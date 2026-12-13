'use client';

import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { invalidateDomains } from '@/lib/query-keys';
import type { CreateWasteTransactionInput, WasteTransactionSummary } from '@green-community/types';

export function useCreateTransaction(redirectTo: string = '/app/pendataan') {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (input: CreateWasteTransactionInput) =>
      api<WasteTransactionSummary>('/waste-transactions', { method: 'POST', body: input }),
    onSuccess: (data) => {
      // E04/UK08: termasuk ['riwayat-setoran'] (tujuan redirect Riwayat), ringkasan, dan penghitung.
      void invalidateDomains(queryClient, 'setoran');
      toast.success(`Setoran tersimpan${data.pointsAwarded ? ` · +${data.pointsAwarded} poin` : ''}`);
      router.push(redirectTo);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Gagal menyimpan setoran');
    }
  });
  // RGS03: setelah berhasil, form tetap terkunci sampai pindah halaman selesai (di server lambat bisa belasan detik), supaya setoran
  // yang sama tidak tersimpan dua kali.
  return { ...mutation, isLocked: mutation.isPending || mutation.isSuccess };
}
