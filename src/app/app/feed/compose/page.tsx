'use client';

import { FeedCompose1 } from '@/components/anggota-1/feed';
import { TulisPengumuman1 } from '@/components/staf-1/feed-kelola';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { toast } from 'sonner';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { ApiError } from '@/lib/api-client';
import { initialsOf } from '@/lib/utils';
import { invalidateDomains } from '@/lib/query-keys';

function ComposePostLama() {
  const router = useRouter();
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { membership } = useActiveMembership();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<{ url: string; preview: string }[]>([]);
  const [photoUploading, setPhotoUploading] = useState(false);

  async function handlePhotosSelect(files: FileList) {
    setPhotoUploading(true);
    try {
      const uploaded = await Promise.all(
        Array.from(files).map(async (file) => {
          const formData = new FormData();
          formData.append('file', file);
          formData.append('folder', 'feed');
          if (membership?.komunitasId) formData.append('entityId', membership.komunitasId);
          const { url } = await api<{ url: string }>('/media/upload', { method: 'POST', body: formData });
          return { url, preview: URL.createObjectURL(file) };
        })
      );
      setPhotos((prev) => [...prev, ...uploaded]);
    } catch {
      toast.error('Gagal mengunggah foto, silakan coba lagi');
    } finally {
      setPhotoUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function removePhoto(index: number) {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  }

  const mutation = useMutation({
    mutationFn: (content: string) =>
      api('/community-feed/posts', {
        method: 'POST',
        body: {
          komunitasId: membership?.komunitasId,
          content,
          mediaUrls: photos.length ? photos.map((p) => p.url) : undefined
        }
      }),
    onSuccess: () => {
      toast.success('Post berhasil dibagikan');
      // B09/UX07: post baru langsung tampil di Feed (cache daftar ditandai basi).
      void invalidateDomains(queryClient, 'feed');
      router.push('/app/feed');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal membagikan post')
  });

  const formik = useFormik({
    initialValues: { content: '' },
    validationSchema: Yup.object({ content: Yup.string().trim().min(3, 'Tulis minimal 3 karakter').required('Wajib diisi') }),
    onSubmit: (values) => mutation.mutate(values.content)
  });

  return (
    <div>
      <AppBar title="Buat Post Baru" subtitle="Bagikan kabar ke komunitas Anda" />
      <form onSubmit={formik.handleSubmit} className="flex flex-col gap-4 p-4">
        <div className="flex items-center gap-2.5 rounded-lg bg-primary-50 p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-primary text-xs font-bold text-white">
            {initialsOf(session?.user?.name)}
          </div>
          <div>
            <div className="text-[11px] font-bold text-muted">Ditulis oleh</div>
            <div className="text-[13px] font-bold text-ink">
              {session?.user?.name}
              {membership?.komunitasName ? <span className="font-normal text-muted"> · di {membership.komunitasName}</span> : null}
            </div>
          </div>
        </div>
        <Textarea
          name="content"
          placeholder="Ceritakan kegiatan atau capaian komunitas Anda..."
          rows={6}
          value={formik.values.content}
          onChange={formik.handleChange}
        />
        {formik.touched.content && formik.errors.content ? <p className="text-xs text-danger">{formik.errors.content}</p> : null}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) handlePhotosSelect(e.target.files);
          }}
        />
        {photos.length > 0 ? (
          <div className="grid grid-cols-3 gap-2">
            {photos.map((photo, index) => (
              <div key={photo.url} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.preview} alt="Preview foto" className="h-24 w-full rounded-sm object-cover" />
                <button
                  type="button"
                  aria-label="Hapus foto"
                  onClick={() => removePhoto(index)}
                  className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        ) : null}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={photoUploading}
          className="flex items-center justify-center gap-2 rounded-sm border border-dashed border-border py-4 text-sm font-semibold text-muted"
        >
          {photoUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          {photoUploading ? 'Mengunggah...' : photos.length > 0 ? 'Tambah foto lagi' : 'Tambah foto'}
        </button>
        <Button type="submit" disabled={mutation.isPending || photoUploading}>
          {mutation.isPending ? 'Membagikan...' : 'Bagikan'}
        </Button>
      </form>
    </div>
  );
}

/** Peran aktif ANGGOTA memakai Feed compose 1.0 (frame 21456); Pengurus memakai Tulis pengumuman 1.0 (frame 121179); peran lain tetap tampilan lama. */
export default function ComposePostPage() {
  const { membership } = useActiveMembership();
  const router = useRouter();
  const petugas = membership?.role === 'PETUGAS';
  // Keputusan pemilik 10 Des 2026: Petugas hanya melihat Feed (Laporkan post orang lain, hapus post sendiri); tidak membuat post. Alihkan ke daftar Feed.
  useEffect(() => {
    if (petugas) router.replace('/app/feed');
  }, [petugas, router]);
  if (petugas) return null;
  if (membership?.role === 'PENGURUS') return <TulisPengumuman1 />;
  return membership?.role === 'ANGGOTA' ? <FeedCompose1 /> : <ComposePostLama />;
}
