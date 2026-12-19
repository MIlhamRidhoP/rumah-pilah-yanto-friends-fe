'use client';

import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format';
import {
  AreaIsian,
  DialogFormulir,
  DialogInformasi,
  DialogKonfirmasiBerisiko,
  Isian,
  Lencana,
  PilihanIsian,
  Tombol,
  tampilkanToastBerhasil,
  type VarianLencana
} from '@/components/admin-1';
import {
  LABEL_STATUS_POSTINGAN,
  dihapusPenulis,
  muatUlangModerasi,
  pesanGalat,
  type DetailPostingan,
  type StatusModerasi
} from './data';

export const VARIAN_STATUS: Record<StatusModerasi, VarianLencana> = { APPROVED: 'sukses', PENDING: 'peringatan', REMOVED: 'nonaktif' };

function Baris({ label, nilai }: { label: string; nilai: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="text-xs text-tinta-700">{label}</p>
      <p className="text-sm font-semibold text-tinta-900">{nilai}</p>
    </div>
  );
}

/** Detail postingan (GET /moderation/posts/:id). Ubah dan Sembunyikan membuka dialognya sendiri. */
export function DialogDetailPostingan({
  id,
  onTutup,
  onUbah,
  onSembunyikan,
  onTampilkan
}: {
  id: string | null;
  onTutup: () => void;
  onUbah: (d: DetailPostingan) => void;
  onSembunyikan: (d: DetailPostingan) => void;
  onTampilkan: (d: DetailPostingan) => void;
}) {
  const api = useApi();
  const detail = useQuery({
    queryKey: ['moderasi-post-detail', id],
    queryFn: () => api<DetailPostingan>(`/moderation/posts/${id}`),
    enabled: !!id,
    retry: false
  });
  const d = detail.data;
  const komentarDisembunyikan = d?.comments.filter((c) => c.status === 'REMOVED') ?? [];
  const komentarTayang = d ? d.comments.length - komentarDisembunyikan.length : 0;

  return (
    <DialogInformasi
      buka={!!id}
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Detail postingan"
      objek={d?.komunitasName ?? (d ? 'Tanpa komunitas' : undefined)}
      aksi={
        d ? (
          <>
            <Tombol varian="sekunder" onClick={() => onUbah(d)}>
              Ubah
            </Tombol>
            {/* Audit M7: sudah disembunyikan = tombol Sembunyikan diganti "Tampilkan kembali" (POST /moderation/posts/:id/restore, hanya status REMOVED). */}
            {d.status === 'REMOVED' ? (
              dihapusPenulis(d) ? (
                <span className="self-center text-xs text-tinta-700">Dihapus penulisnya, tidak bisa ditampilkan kembali</span>
              ) : (
                <Tombol onClick={() => onTampilkan(d)}>Tampilkan kembali</Tombol>
              )
            ) : (
              <Tombol varian="bahayaGaris" onClick={() => onSembunyikan(d)}>
                Sembunyikan postingan
              </Tombol>
            )}
          </>
        ) : undefined
      }
    >
      {detail.isPending && !!id ? (
        <p role="status" className="text-sm text-tinta-700">
          Memuat detail postingan…
        </p>
      ) : detail.isError || !d ? (
        <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
          {pesanGalat(detail.error, 'Detail postingan gagal dimuat. Tutup lalu coba lagi.')}
        </p>
      ) : (
        <>
          <div className="flex">
            <Lencana varian={VARIAN_STATUS[d.status]}>{LABEL_STATUS_POSTINGAN[d.status]}</Lencana>
          </div>
          <Baris label="Penulis" nilai={d.author.name} />
          <Baris label="Komunitas" nilai={d.komunitasName ?? 'Tanpa komunitas'} />
          <Baris label="Dikirim" nilai={formatDateTime(d.createdAt)} />
          <p className="whitespace-pre-wrap break-words rounded-r1-12 bg-krem-50 p-3 text-sm text-tinta-900">{d.content}</p>
          {d.mediaUrls.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {d.mediaUrls.map((u) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={u} src={u} alt="Lampiran postingan" className="h-20 w-20 rounded-r1-12 object-cover" />
              ))}
            </div>
          ) : null}
          {d.moderatedBy || d.moderationReason ? (
            <div className="flex flex-col gap-1 rounded-r1-12 bg-bahaya-100 p-3">
              <p className="text-sm font-bold text-bahaya-600">Tindakan moderasi</p>
              <p className="text-sm text-tinta-900">
                {d.moderatedBy ? `Oleh ${d.moderatedBy.name}` : 'Oleh sistem'}
                {d.moderatedAt ? ` · ${formatDateTime(d.moderatedAt)}` : ''}
              </p>
              {d.moderationReason ? <p className="text-sm text-tinta-900">Alasan: {d.moderationReason}</p> : null}
            </div>
          ) : null}
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-bold text-hutan-900">Komentar ({d.comments.length})</h3>
            {d.comments.length === 0 ? <p className="text-sm text-tinta-700">Belum ada komentar.</p> : null}
            <ul className="flex max-h-56 flex-col gap-2 overflow-y-auto">
              {d.comments.map((c) => {
                const disembunyikan = c.status === 'REMOVED';
                return (
                  <li key={c.id} className={disembunyikan ? 'rounded-r1-12 border border-bahaya-600 p-3' : 'rounded-r1-12 bg-krem-50 p-3'}>
                    <p className="text-xs text-tinta-700">
                      {c.author.name} · {formatDateTime(c.createdAt)}
                      {disembunyikan ? ' · Disembunyikan' : ''}
                    </p>
                    <p className="text-sm text-tinta-900">{c.isDeleted ? '(komentar dihapus penulis)' : c.content}</p>
                  </li>
                );
              })}
            </ul>
            {d.comments.length > 0 && komentarDisembunyikan.length > 0 ? (
              <p className="text-xs text-tinta-700">{komentarTayang} komentar tayang.</p>
            ) : null}
          </div>
        </>
      )}
    </DialogInformasi>
  );
}

/** Sembunyikan postingan: DELETE /moderation/posts/:id dengan `{ reason }` dari daftar baku (disimpan di post dan jejak audit). */
export function DialogSembunyikanPostingan({ post, alasanBaku, onTutup }: { post: DetailPostingan | null; alasanBaku: string[]; onTutup: () => void }) {
  if (!post) return null;
  return <IsiSembunyikan key={post.id} post={post} alasanBaku={alasanBaku} onTutup={onTutup} />;
}

function IsiSembunyikan({ post, alasanBaku, onTutup }: { post: DetailPostingan; alasanBaku: string[]; onTutup: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState<string | undefined>();
  const hapus = useMutation({
    mutationFn: () => api(`/moderation/posts/${post.id}`, { method: 'DELETE', body: { reason: alasan } }),
    onSuccess: () => {
      muatUlangModerasi(queryClient);
      tampilkanToastBerhasil('Postingan disembunyikan', 'Penulis diberi tahu beserta alasannya.');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menyembunyikan postingan. Coba lagi.'))
  });
  return (
    <DialogKonfirmasiBerisiko
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Sembunyikan postingan ini?"
      objek={`Postingan ${post.author.name} · ${post.komunitasName ?? 'Tanpa komunitas'}`}
      ringkasan={[
        { label: 'Isi', nilai: post.content.length > 160 ? `${post.content.slice(0, 160)}…` : post.content },
        { label: 'Komentar', nilai: String(post.comments.length) }
      ]}
      alasanBaku={{ opsi: alasanBaku, nilai: alasan, onUbah: setAlasan, bantuan: 'Pilih satu alasan agar tombol aktif.' }}
      peringatan={{ judul: 'Postingan tidak tayang lagi', isi: 'Statusnya menjadi Disembunyikan. Penulis diberi tahu beserta alasannya.' }}
      labelBahaya="Sembunyikan postingan"
      sedangMemproses={hapus.isPending}
      galat={galat}
      onKonfirmasi={() => {
        setGalat(undefined);
        hapus.mutate();
      }}
    />
  );
}

/** Tampilkan kembali postingan yang disembunyikan: POST /moderation/posts/:id/restore dengan `{ reason }` (5-300 karakter, wajib; BE membalas 409 bila postingan tidak sedang disembunyikan). */
export function DialogTampilkanPostingan({ post, onTutup }: { post: DetailPostingan | null; onTutup: () => void }) {
  if (!post) return null;
  return <IsiTampilkan key={post.id} post={post} onTutup={onTutup} />;
}

function IsiTampilkan({ post, onTutup }: { post: DetailPostingan; onTutup: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const id = useId();
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState<string | undefined>();
  const bersih = alasan.trim();
  const sah = bersih.length >= 5 && bersih.length <= 300;
  const pulihkan = useMutation({
    mutationFn: () => api(`/moderation/posts/${post.id}/restore`, { method: 'POST', body: { reason: bersih } }),
    onSuccess: () => {
      muatUlangModerasi(queryClient);
      tampilkanToastBerhasil('Postingan ditampilkan kembali');
      onTutup();
    },
    onError: (err) => {
      // 409: sudah ditampilkan orang lain; daftar dimuat ulang supaya statusnya mengikuti keadaan terbaru.
      if (err instanceof ApiError && err.status === 409) muatUlangModerasi(queryClient);
      setGalat(pesanGalat(err, 'Gagal menampilkan kembali postingan. Coba lagi.'));
    }
  });
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Tampilkan kembali postingan?"
      objek={`${post.author.name} · ${post.komunitasName ?? 'Tanpa komunitas'}`}
      labelSimpan="Tampilkan kembali"
      simpanNonaktif={!sah}
      sedangMemproses={pulihkan.isPending}
      galat={galat}
      onSimpan={() => {
        setGalat(undefined);
        pulihkan.mutate();
      }}
    >
      <Isian id={`${id}-alasan`} label="Alasan (wajib, 5-300 karakter)" bantuan={`${bersih.length}/300 karakter. Alasan tercatat di jejak audit.`}>
        <AreaIsian id={`${id}-alasan`} rows={4} maxLength={300} value={alasan} onChange={(e) => setAlasan(e.target.value)} required />
      </Isian>
    </DialogFormulir>
  );
}

/** Ubah postingan: PATCH /moderation/posts/:id (isi, status, alasan baku bila status berubah; wajib saat menjadi Disembunyikan). */
export function DialogUbahPostingan({ post, alasanBaku, onTutup }: { post: DetailPostingan | null; alasanBaku: string[]; onTutup: () => void }) {
  if (!post) return null;
  return <IsiUbah key={post.id} post={post} alasanBaku={alasanBaku} onTutup={onTutup} />;
}

function IsiUbah({ post, alasanBaku, onTutup }: { post: DetailPostingan; alasanBaku: string[]; onTutup: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const id = useId();
  const [isi, setIsi] = useState(post.content);
  const [status, setStatus] = useState<StatusModerasi>(post.status);
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState<string | undefined>();
  const berubahStatus = status !== post.status;
  const alasanWajib = berubahStatus && status === 'REMOVED';
  const simpan = useMutation({
    mutationFn: () =>
      api(`/moderation/posts/${post.id}`, {
        method: 'PATCH',
        body: { content: isi, status, ...(berubahStatus && alasan ? { reason: alasan } : {}) }
      }),
    onSuccess: () => {
      muatUlangModerasi(queryClient);
      tampilkanToastBerhasil('Postingan diperbarui');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal memperbarui postingan. Coba lagi.'))
  });
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Ubah postingan"
      objek={`${post.author.name} · ${post.komunitasName ?? 'Tanpa komunitas'}`}
      labelSimpan="Simpan perubahan"
      simpanNonaktif={!isi.trim() || (alasanWajib && !alasan)}
      sedangMemproses={simpan.isPending}
      galat={galat}
      onSimpan={() => {
        setGalat(undefined);
        simpan.mutate();
      }}
    >
      <Isian id={`${id}-isi`} label="Isi postingan (wajib)">
        <AreaIsian id={`${id}-isi`} rows={5} value={isi} onChange={(e) => setIsi(e.target.value)} required />
      </Isian>
      <Isian id={`${id}-status`} label="Status">
        <PilihanIsian id={`${id}-status`} value={status} onChange={(e) => setStatus(e.target.value as StatusModerasi)}>
          <option value="APPROVED">{LABEL_STATUS_POSTINGAN.APPROVED}</option>
          <option value="PENDING">{LABEL_STATUS_POSTINGAN.PENDING}</option>
          <option value="REMOVED">{LABEL_STATUS_POSTINGAN.REMOVED}</option>
        </PilihanIsian>
      </Isian>
      {berubahStatus ? (
        <Isian
          id={`${id}-alasan`}
          label={alasanWajib ? 'Alasan baku (wajib)' : 'Alasan baku (opsional)'}
          bantuan="Alasan terlihat oleh penulis bila postingan disembunyikan."
        >
          <PilihanIsian id={`${id}-alasan`} value={alasan} onChange={(e) => setAlasan(e.target.value)} required={alasanWajib}>
            <option value="">{alasanWajib ? 'Pilih alasan' : 'Tanpa alasan'}</option>
            {alasanBaku.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </PilihanIsian>
        </Isian>
      ) : null}
    </DialogFormulir>
  );
}

/** Tulis postingan: POST /moderation/posts (content wajib, komunitasId opsional). Foto belum ada jalur unggah di konsol (BUTUH BE/FE). */
export function DialogTulisPostingan({
  buka,
  onTutup,
  komunitas,
  namaPenulis
}: {
  buka: boolean;
  onTutup: () => void;
  komunitas: { id: string; name: string }[];
  namaPenulis?: string;
}) {
  if (!buka) return null;
  return <IsiTulis onTutup={onTutup} komunitas={komunitas} namaPenulis={namaPenulis} />;
}

function IsiTulis({ onTutup, komunitas, namaPenulis }: { onTutup: () => void; komunitas: { id: string; name: string }[]; namaPenulis?: string }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const id = useId();
  const [isi, setIsi] = useState('');
  const [komunitasId, setKomunitasId] = useState('');
  const [galat, setGalat] = useState<string | undefined>();
  const kirim = useMutation({
    mutationFn: () => api('/moderation/posts', { method: 'POST', body: { content: isi, ...(komunitasId ? { komunitasId } : {}) } }),
    onSuccess: () => {
      muatUlangModerasi(queryClient);
      tampilkanToastBerhasil('Postingan terkirim');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal mengirim postingan. Coba lagi.'))
  });
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Tulis postingan"
      objek="Feed komunitas"
      labelSimpan="Kirim postingan"
      simpanNonaktif={!isi.trim()}
      sedangMemproses={kirim.isPending}
      galat={galat}
      onSimpan={() => {
        setGalat(undefined);
        kirim.mutate();
      }}
    >
      <Isian id={`${id}-komunitas`} label="Komunitas (opsional)" bantuan="Kosongkan bila bukan untuk satu komunitas.">
        <PilihanIsian id={`${id}-komunitas`} value={komunitasId} onChange={(e) => setKomunitasId(e.target.value)}>
          <option value="">Tanpa komunitas</option>
          {komunitas.map((k) => (
            <option key={k.id} value={k.id}>
              {k.name}
            </option>
          ))}
        </PilihanIsian>
      </Isian>
      <Isian id={`${id}-isi`} label="Isi postingan (wajib)" bantuan={namaPenulis ? `Postingan tampil atas nama ${namaPenulis}.` : undefined}>
        <AreaIsian
          id={`${id}-isi`}
          rows={7}
          value={isi}
          onChange={(e) => setIsi(e.target.value)}
          placeholder="Tulis pengumuman atau kabar untuk anggota"
          required
        />
      </Isian>
    </DialogFormulir>
  );
}
