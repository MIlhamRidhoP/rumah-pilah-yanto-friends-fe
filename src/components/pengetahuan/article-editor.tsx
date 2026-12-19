'use client';

import type { KnowledgeContent, KnowledgeKind, KnowledgeStatus, KnowledgeVisibility } from '@green-community/types';

/** Satu baris di daftar admin hub (respons `GET /knowledge-hub/articles?includeUnpublished=true`): ringan, tanpa isi penuh. */
export interface AdminArticle {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  /** Potongan paragraf pertama (dari server) untuk kartu daftar. */
  excerpt: string;
  kind: KnowledgeKind;
  visibility: KnowledgeVisibility;
  status: KnowledgeStatus;
  komunitasId: string | null;
  wasteTypes: { code: string; name: string }[];
  tags: string[];
  coverImageUrl: string | null;
  isPublished: boolean;
  updatedAt: string;
  createdAt: string;
}

/** Detail untuk editor (respons `GET /knowledge-hub/articles/:slug` oleh admin): baris daftar + isi penuh. */
export interface AdminArticleDetail extends AdminArticle {
  body: string;
  content: KnowledgeContent;
}

