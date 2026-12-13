'use client';

import { useCallback, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';

export interface HasilPenarikan {
  balance: number;
  replayed: boolean;
}

export interface MasukanPenarikan {
  amount: number;
  note: string;
}

/**
 * Catat penarikan tabungan (POST /savings/:membershipId/withdrawals), logika bersama dialog lama (WithdrawalDialog) dan layar 1.0 Catat penarikan.
 * Perlindungan penarikan ganda: requestId dibuat SEKALI per draf lewat `draftBaru()` (dialog dibuka / anggota dipilih) dan dipakai ulang untuk
 * percobaan ulang pada draf yang sama (kunci idempoten di BE; nominal atau catatan beda dengan requestId sama = 409). Pesan galat BE ditampilkan pemanggil apa adanya.
 */
export function useCatatPenarikan(membershipId: string | undefined) {
  const api = useApi();
  const queryClient = useQueryClient();
  const requestIdRef = useRef<string>('');

  const draftBaru = useCallback(() => {
    requestIdRef.current = crypto.randomUUID();
  }, []);

  const mutation = useMutation({
    mutationFn: ({ amount, note }: MasukanPenarikan) =>
      api<HasilPenarikan>(`/savings/${membershipId}/withdrawals`, {
        method: 'POST',
        body: { amount, requestId: requestIdRef.current, ...(note.trim() ? { note: note.trim() } : {}) }
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['savings-balance', membershipId] });
      void queryClient.invalidateQueries({ queryKey: ['savings-ledger', membershipId] });
    }
  });

  return { mutation, draftBaru };
}
