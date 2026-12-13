'use client';

import { useParams } from 'next/navigation';
import { TulisPengumuman1 } from '@/components/staf-1/feed-kelola';

/** Ubah post Pengurus 1.0 (frame 121420): PATCH /community-feed/posts/:id. BE membatasi pada penulis post. */
export default function UbahPostPage() {
  const params = useParams<{ postId: string }>();
  return <TulisPengumuman1 postId={params.postId} />;
}
