'use client';

import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { ApiError, apiFetch } from '@/lib/api-client';
import type { KnowledgeKind, PaginatedData, PublicKnowledgeArticle, PublicKnowledgeListItem } from '@green-community/types';

/** 'public' = tamu (tanpa token, hanya Tayang + Publik); 'app' = pengguna login (juga Khusus anggota sesuai keanggotaan). */
export type KnowledgeMode = 'public' | 'app';

export interface KnowledgeListParams {
  q?: string;
  kind?: KnowledgeKind;
  /** Kode katalog (sku) terkait. */
  kode?: string;
  pageSize?: number;
}

export function useKnowledgeList(mode: KnowledgeMode, params: KnowledgeListParams) {
  const api = useApi();
  const { data: session } = useSession();
  const query = { q: params.q || undefined, kind: params.kind, kode: params.kode, pageSize: params.pageSize ?? 20 };
  return useQuery({
    queryKey: ['knowledge-list', mode, query],
    queryFn: () =>
      mode === 'public'
        ? apiFetch<PaginatedData<PublicKnowledgeListItem>>('/public/knowledge', { query })
        : api<PaginatedData<PublicKnowledgeListItem>>('/knowledge-hub/articles', { query }),
    enabled: mode === 'public' || !!session,
    retry: 1,
    placeholderData: (previous) => previous
  });
}

export function useKnowledgeArticle(mode: KnowledgeMode, slug: string | undefined) {
  const api = useApi();
  const { data: session } = useSession();
  return useQuery({
    queryKey: ['knowledge-article', mode, slug],
    queryFn: () =>
      mode === 'public'
        ? apiFetch<PublicKnowledgeArticle>(`/public/knowledge/${slug}`)
        : api<PublicKnowledgeArticle>(`/knowledge-hub/articles/${slug}`),
    enabled: !!slug && (mode === 'public' || !!session),
    // 404 dan galat 4xx lain tidak diulang: dulu `retry: 1` menahan layar di "Memuat" selama jeda ulang. Jaringan/5xx diulang sekali.
    retry: (jumlah, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && jumlah < 1
  });
}

/** Kode katalog yang punya Panduan Tayang untuk pengguna ini (tautan "Cara memilah" di Daftar Harga). */
export function useGuideCodes() {
  const api = useApi();
  const { data: session } = useSession();
  return useQuery({
    queryKey: ['knowledge-guide-codes'],
    queryFn: () => api<{ codes: string[] }>('/knowledge-hub/articles/guide-codes'),
    enabled: !!session,
    // UI02: tanpa staleTime 5 menit; konten yang dimoderasi (artikel ditayangkan/diarsipkan) mengikuti staleTime global 30 detik.
    retry: 1
  });
}
