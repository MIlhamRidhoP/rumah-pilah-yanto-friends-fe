import type { KnowledgeKind } from '@green-community/types';

export const KNOWLEDGE_KIND_LABEL: Record<KnowledgeKind, string> = {
  ARTIKEL: 'Artikel',
  PANDUAN: 'Panduan',
  SOP: 'SOP',
  FAQ: 'FAQ'
};

export const KNOWLEDGE_KINDS: KnowledgeKind[] = ['ARTIKEL', 'PANDUAN', 'SOP', 'FAQ'];
