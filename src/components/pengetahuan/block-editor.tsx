'use client';

import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { KnowledgeBlock, KnowledgeContent } from '@green-community/types';
import { BolehJanganEditor, type BlokPengetahuan } from './blok-boleh-jangan';
import { periksaFoto } from '@/lib/foto';

/** Blok di dalam editor: blok konten ditambah `key` lokal untuk React (tidak pernah dikirim ke server). */
export type EditorBlock = BlokPengetahuan & { key: string };

const newKey = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Math.random()));

export const BLOCK_TYPE_LABEL: Record<BlokPengetahuan['type'], string> = {
  heading: 'Judul',
  paragraph: 'Paragraf',
  bullets: 'Daftar butir',
  steps: 'Daftar bernomor',
  image: 'Gambar',
  note: 'Catatan penting',
  link: 'Tautan',
  dos_donts: 'Boleh dan Jangan'
};

export function emptyBlock(type: BlokPengetahuan['type']): EditorBlock {
  const key = newKey();
  switch (type) {
    case 'heading':
      return { key, type, level: 2, text: '' };
    case 'bullets':
    case 'steps':
      return { key, type, items: [''] };
    case 'image':
      return { key, type, url: '', alt: '' };
    case 'link':
      return { key, type, url: '', label: '' };
    case 'dos_donts':
      return { key, type, boleh: [''], jangan: [''] };
    default:
      return { key, type, text: '' };
  }
}

export function fromContent(content: KnowledgeContent | null | undefined): EditorBlock[] {
  return (content?.blocks ?? []).map((b) => ({ ...b, key: newKey() }) as EditorBlock);
}

/** Blok bersih untuk dikirim ke server (tanpa `key`). Server tetap memvalidasi ulang dan membangun ulang. */
export function toContent(blocks: EditorBlock[]): KnowledgeContent {
  // Butir Boleh/Jangan yang kosong dibuang sebelum dikirim (BE menolak butir kosong).
  const bersih = ({ key: _key, ...rest }: EditorBlock): BlokPengetahuan => (rest.type === 'dos_donts' ? { ...rest, boleh: rest.boleh.filter((x) => x.trim()), jangan: rest.jangan.filter((x) => x.trim()) } : rest);
  return { v: 1, blocks: blocks.map((b) => bersih(b) as KnowledgeBlock) };
}

function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Masalah yang akan ditolak server; ditampilkan lebih dulu agar penulis tidak menunggu galat dari server. Null = siap disimpan. */
export function blockProblem(block: EditorBlock): string | null {
  switch (block.type) {
    case 'heading':
    case 'paragraph':
    case 'note':
      return block.text.trim() ? null : 'Teks wajib diisi';
    case 'bullets':
    case 'steps':
      return block.items.some((i) => i.trim()) ? null : 'Isi minimal satu butir';
    case 'image':
      if (!block.url) return 'Unggah gambar dulu';
      return block.alt.trim() ? null : 'Teks alternatif wajib diisi';
    case 'dos_donts':
      return block.boleh.some((i) => i.trim()) || block.jangan.some((i) => i.trim()) ? null : 'Isi minimal satu butir Boleh atau Jangan';
    case 'link':
      if (!isHttpUrl(block.url.trim())) return 'Alamat tautan harus diawali http:// atau https://';
      return block.label.trim() ? null : 'Teks tautan wajib diisi';
    default:
      return 'Jenis blok tidak dikenal';
  }
}

interface BlockEditorProps {
  blocks: EditorBlock[];
  onChange: (blocks: EditorBlock[]) => void;
  /** Mengunggah gambar lewat modul media dan mengembalikan alamat berkasnya. */
  upload: (file: File) => Promise<string>;
}

export function BlockEditor({ blocks, onChange, upload }: BlockEditorProps) {
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadTarget = useRef<string | null>(null);

  const update = (key: string, patch: Partial<EditorBlock>) =>
    onChange(blocks.map((b) => (b.key === key ? ({ ...b, ...patch } as EditorBlock) : b)));
  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  const remove = (key: string) => onChange(blocks.filter((b) => b.key !== key));

  async function onFile(file: File) {
    const key = uploadTarget.current;
    if (!key) return;
    setUploadError(null);
    const salah = periksaFoto(file);
    if (salah) {
      setUploadError(salah);
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    setUploadingKey(key);
    try {
      const url = await upload(file);
      update(key, { url } as Partial<EditorBlock>);
    } catch {
      setUploadError('Gambar gagal diunggah. Pastikan berkas JPG, PNG, GIF, atau WebP maksimal 10 MB.');
    } finally {
      setUploadingKey(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onFile(f);
        }}
      />
      {blocks.length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-ink-2">Belum ada blok. Tambahkan blok pertama di bawah.</p> : null}
      {blocks.map((block, index) => {
        const problem = blockProblem(block);
        return (
          <div key={block.key} className="rounded-lg border border-border bg-card p-3" data-testid={`blok-${index}`}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-ink-2">
                {index + 1}. {BLOCK_TYPE_LABEL[block.type]}
              </span>
              <div className="flex items-center gap-1">
                <Button type="button" size="icon" variant="ghost" aria-label={`Naikkan blok ${index + 1}`} disabled={index === 0} onClick={() => move(index, -1)}>
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button type="button" size="icon" variant="ghost" aria-label={`Turunkan blok ${index + 1}`} disabled={index === blocks.length - 1} onClick={() => move(index, 1)}>
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button type="button" size="icon" variant="ghost" aria-label={`Hapus blok ${index + 1}`} onClick={() => remove(block.key)}>
                  <Trash2 className="h-4 w-4 text-danger" />
                </Button>
              </div>
            </div>

            {block.type === 'heading' ? (
              <div className="flex gap-2">
                <select
                  aria-label="Tingkat judul"
                  value={block.level}
                  onChange={(e) => update(block.key, { level: Number(e.target.value) as 2 | 3 } as Partial<EditorBlock>)}
                  className="h-11 rounded-sm border border-border bg-card px-3 text-sm text-ink"
                >
                  <option value={2}>Judul besar (H2)</option>
                  <option value={3}>Judul kecil (H3)</option>
                </select>
                <Input aria-label="Teks judul" maxLength={200} value={block.text} onChange={(e) => update(block.key, { text: e.target.value } as Partial<EditorBlock>)} />
              </div>
            ) : null}

            {block.type === 'paragraph' || block.type === 'note' ? (
              <Textarea
                aria-label={block.type === 'note' ? 'Teks catatan' : 'Teks paragraf'}
                maxLength={block.type === 'note' ? 1000 : 5000}
                value={block.text}
                onChange={(e) => update(block.key, { text: e.target.value } as Partial<EditorBlock>)}
                className="min-h-24"
              />
            ) : null}

            {block.type === 'bullets' || block.type === 'steps' ? (
              <div>
                <Label htmlFor={`items-${block.key}`}>Satu butir per baris</Label>
                <Textarea
                  id={`items-${block.key}`}
                  value={block.items.join('\n')}
                  onChange={(e) => update(block.key, { items: e.target.value.split('\n').slice(0, 50) } as Partial<EditorBlock>)}
                  className="min-h-24"
                />
              </div>
            ) : null}

            {block.type === 'dos_donts' ? <BolehJanganEditor blockKey={block.key} boleh={block.boleh} jangan={block.jangan} onUbah={(patch) => update(block.key, patch as Partial<EditorBlock>)} /> : null}

            {block.type === 'image' ? (
              <div className="flex flex-col gap-2">
                {block.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={block.url} alt={block.alt || 'Pratinjau gambar'} className="max-h-48 rounded-sm object-contain" />
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploadingKey === block.key}
                  onClick={() => {
                    uploadTarget.current = block.key;
                    fileRef.current?.click();
                  }}
                >
                  {uploadingKey === block.key ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <ImagePlus className="mr-1.5 h-4 w-4" />}
                  {uploadingKey === block.key ? 'Mengunggah...' : block.url ? 'Ganti gambar' : 'Unggah gambar'}
                </Button>
                <div>
                  <Label htmlFor={`alt-${block.key}`}>Teks alternatif (wajib, untuk pembaca layar)</Label>
                  <Input id={`alt-${block.key}`} maxLength={300} value={block.alt} onChange={(e) => update(block.key, { alt: e.target.value } as Partial<EditorBlock>)} />
                </div>
                <div>
                  <Label htmlFor={`cap-${block.key}`}>Keterangan (opsional)</Label>
                  <Input id={`cap-${block.key}`} maxLength={300} value={block.caption ?? ''} onChange={(e) => update(block.key, { caption: e.target.value } as Partial<EditorBlock>)} />
                </div>
              </div>
            ) : null}

            {block.type === 'link' ? (
              <div className="flex flex-col gap-2">
                <div>
                  <Label htmlFor={`url-${block.key}`}>Alamat tautan (http:// atau https://)</Label>
                  <Input id={`url-${block.key}`} inputMode="url" maxLength={2000} value={block.url} onChange={(e) => update(block.key, { url: e.target.value } as Partial<EditorBlock>)} />
                </div>
                <div>
                  <Label htmlFor={`label-${block.key}`}>Teks tautan</Label>
                  <Input id={`label-${block.key}`} maxLength={200} value={block.label} onChange={(e) => update(block.key, { label: e.target.value } as Partial<EditorBlock>)} />
                </div>
              </div>
            ) : null}

            {problem ? <p className="mt-2 text-xs font-semibold text-danger">{problem}</p> : null}
          </div>
        );
      })}
      {uploadError ? <p className="text-xs font-semibold text-danger">{uploadError}</p> : null}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Tambah blok">
        {(Object.keys(BLOCK_TYPE_LABEL) as BlokPengetahuan['type'][]).map((type) => (
          <Button key={type} type="button" size="sm" variant="outline" onClick={() => onChange([...blocks, emptyBlock(type)])} disabled={blocks.length >= 100}>
            + {BLOCK_TYPE_LABEL[type]}
          </Button>
        ))}
      </div>
    </div>
  );
}
