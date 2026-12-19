'use client';

import { useParams } from 'next/navigation';
import { FeedDetail1 } from '@/components/anggota-1/feed';

/** Semua peran memakai Feed detail 1.0 (frame 21455) (Petugas/Pengurus: moderasi, edit, hapus ada di FeedDetail1). */
export default function PostDetailPage() {
  const params = useParams<{ postId: string }>();
  // Petugas (dari Feed lihat saja) juga memakai detail 1.0: suka dan komentar diterima BE untuk anggota komunitas; tanpa buat post.
  return <FeedDetail1 postId={params.postId} />;
}
