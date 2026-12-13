'use client';

import { Suspense } from 'react';
import { ModerasiFeed1 } from '@/components/staf-1/feed-kelola';

/** Moderasi Feed Pengurus 1.0 (frame 122274, 126763). `?post=<id>` membatasi ke komentar satu post. */
export default function ModerasiFeedPage() {
  return (
    <Suspense fallback={null}>
      <ModerasiFeed1 />
    </Suspense>
  );
}
