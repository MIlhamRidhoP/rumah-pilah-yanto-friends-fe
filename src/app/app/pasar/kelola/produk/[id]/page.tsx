'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ImagePlus, Trash2 } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { CATEGORY_LABEL, MARKET_CATEGORIES } from '@/components/pasar/labels';
import { ProductPhoto } from '@/components/pasar/product-card';
import { ErrorState, LoadingList } from '@/components/pasar/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ProdukDetailStaf1, ProdukFormStaf1 } from '@/components/staf-1/pasar-produk';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useManageProduct, useSaveProduct, type ProductInput } from '@/hooks/use-market';
import { ApiError } from '@/lib/api-client';
import type { MarketOwnerType, MarketProductCategory, MarketProductStatus, PaginatedData } from '@green-community/types';

const selectClass = 'h-11 w-full rounded-sm border border-border bg-card px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30';
const MAX_PRICE = 100_000_000;
const MAX_STOCK = 1_000_000;

interface MemberRow {
  id: string;
  role: string;
  status: string;
  user: { name: string };
}

/** Form tambah/ubah produk (Pengurus). Produk baru tersembunyi (draf) sampai disetujui. Foto diunggah lewat media (folder khusus Pengurus). Server memvalidasi ulang semuanya. */
function ProdukFormLama() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const api = useApi();
  const { membership, memberships } = useActiveMembership();
  const pengurus = membership?.role === 'PENGURUS' ? membership : memberships.find((m) => m.role === 'PENGURUS');
  const komunitasId = pengurus?.komunitasId;
  const isNew = params.id === 'baru';

  // Data segar satu produk dari server (bukan cache daftar), supaya form tidak mengisi nilai basi lalu menimpa perubahan Pengurus lain.
  const one = useManageProduct(komunitasId, isNew ? undefined : params.id);
  const existing = one.data;
  const save = useSaveProduct(komunitasId);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<MarketProductCategory>('OLAHAN');
  const [fromProcessing, setFromProcessing] = useState(false);
  const [unit, setUnit] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('0');
  const [photoUrl, setPhotoUrl] = useState('');
  const [status, setStatus] = useState<MarketProductStatus>('DRAFT');
  const [ownerType, setOwnerType] = useState<MarketOwnerType>('KOMUNITAS');
  const [ownerId, setOwnerId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [finished, setFinished] = useState(false);
  // UR19: daftar galat baru tampil setelah pengguna mencoba menyimpan (form baru tidak langsung penuh pesan merah).
  const [attempted, setAttempted] = useState(false);
  const loaded = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // Isi form sekali dari produk yang dimuat (mode ubah).
  useEffect(() => {
    if (!existing || loaded.current || one.isFetching) return;
    loaded.current = true;
    setName(existing.name);
    setDescription(existing.description ?? '');
    setCategory(existing.category);
    setFromProcessing(existing.fromProcessing);
    setUnit(existing.unit);
    setPrice(String(existing.price));
    setPhotoUrl(existing.photoUrl ?? '');
    setStatus(existing.status);
    setOwnerType(existing.ownerType);
    setOwnerId(existing.ownerMembershipId ?? '');
  }, [existing, one.isFetching]);

  const members = useQuery({
    queryKey: ['market-owner-candidates', komunitasId],
    queryFn: () => api<PaginatedData<MemberRow>>(`/komunitas/${komunitasId}/members`, { query: { role: 'ANGGOTA', pageSize: 300 } }),
    enabled: !!komunitasId && ownerType === 'ANGGOTA',
    retry: 1
  });
  const candidates = (members.data?.items ?? []).filter((m) => m.role === 'ANGGOTA' && m.status === 'ACTIVE');
  // Pemilik saat ini yang sudah tidak aktif tetap tampil (diberi tanda) supaya pilihan tidak tampak kosong.
  const currentOwnerMissing = !!ownerId && !candidates.some((m) => m.id === ownerId);

  const problems = useMemo(() => {
    const list: string[] = [];
    if (name.trim().length < 2) list.push('Nama produk minimal 2 karakter');
    if (!unit.trim()) list.push('Satuan wajib diisi (mis. kg, botol)');
    const p = Number(price);
    if (!Number.isInteger(p) || p < 1 || p > MAX_PRICE) list.push('Harga harus bilangan bulat rupiah, minimal 1');
    const s = Number(stock);
    if (isNew && (!Number.isInteger(s) || s < 0 || s > MAX_STOCK)) list.push('Stok awal harus bilangan bulat 0 atau lebih');
    if (ownerType === 'ANGGOTA' && !ownerId) list.push('Pilih anggota pemilik produk');
    return list;
  }, [name, unit, price, stock, ownerType, ownerId, isNew]);

  async function uploadPhoto(file: File) {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'market-products');
      const result = await api<{ url: string }>('/media/upload', { method: 'POST', body: formData });
      setPhotoUrl(result.url);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Foto belum bisa diunggah. Pastikan berkas berupa gambar.');
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function submit(nextStatus: MarketProductStatus) {
    if (finished) return;
    if (problems.length > 0) {
      setAttempted(true);
      return;
    }
    // Pemilik dikirim hanya bila berubah (mode ubah): pemilik lama yang sudah tidak aktif tidak boleh memblokir suntingan lain.
    const ownerChanged = isNew || ownerType !== existing?.ownerType || (ownerType === 'ANGGOTA' && ownerId !== (existing?.ownerMembershipId ?? ''));
    const body: ProductInput & { id?: string } = {
      ...(isNew ? {} : { id: params.id }),
      name: name.trim(),
      description: description.trim(),
      category,
      fromProcessing,
      unit: unit.trim(),
      price: Number(price),
      ...(isNew ? { stock: Number(stock) } : {}),
      photoUrl: isNew && !photoUrl ? undefined : photoUrl, // string kosong pada ubah = lepas foto
      status: nextStatus,
      ...(ownerChanged ? { ownerType, ...(ownerType === 'ANGGOTA' ? { ownerMembershipId: ownerId } : {}) } : {})
    };
    try {
      await save.mutateAsync(body);
      setFinished(true); // tombol tetap nonaktif sampai pindah halaman (cegah produk ganda dari ketukan kedua)
      // UY14: "disetujui dan tayang" hanya saat produk benar-benar baru disetujui; suntingan biasa menyebut perubahannya tersimpan.
      toast.success(
        nextStatus === 'ACTIVE' && existing?.status !== 'ACTIVE'
          ? 'Produk disetujui dan tayang'
          : isNew
            ? 'Produk disimpan'
            : 'Perubahan produk disimpan'
      );
      router.push('/app/pasar/kelola?tab=produk');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Produk belum tersimpan. Coba lagi.');
    }
  }

  const showProblems = attempted || !isNew;
  const disabled = (showProblems && problems.length > 0) || save.isPending || uploading || finished;

  return (
    <div>
      <AppBar title={isNew ? 'Produk Baru' : 'Edit Produk'} onBack={() => router.push('/app/pasar/kelola?tab=produk')} />
      {!pengurus ? <p className="p-6 text-center text-sm text-muted">Hanya Pengurus komunitas yang dapat mengelola produk.</p> : null}
      {pengurus && !isNew && one.isLoading ? (
        <div className="p-4">
          <LoadingList rows={2} label="Memuat produk" />
        </div>
      ) : null}
      {pengurus && !isNew && one.isError ? (
        <ErrorState message={one.error instanceof ApiError && one.error.status === 404 ? 'Produk tidak ditemukan di komunitasmu.' : 'Produk belum bisa dimuat.'} onRetry={one.error instanceof ApiError && one.error.status === 404 ? undefined : () => one.refetch()} />
      ) : null}

      {pengurus && (isNew || (existing && loaded.current)) ? (
        <div className="flex flex-col gap-4 p-4">
          <div>
            <Label htmlFor="pr-name">Nama produk</Label>
            <Input id="pr-name" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="pr-desc">Deskripsi (opsional)</Label>
            <Textarea id="pr-desc" maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-24" />
          </div>
          <label htmlFor="pr-from-processing" className="flex min-h-11 cursor-pointer items-start gap-3">
            <input id="pr-from-processing" type="checkbox" checked={fromProcessing} onChange={(e) => setFromProcessing(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-primary" />
            <span>
              <span className="block text-sm font-semibold text-ink">Dari olahan</span>
              <span className="block text-xs text-ink-2">Produk dibuat dari hasil pengolahan sampah komunitas ini</span>
            </span>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="pr-cat">Kategori</Label>
              <select id="pr-cat" className={selectClass} value={category} onChange={(e) => setCategory(e.target.value as MarketProductCategory)}>
                {MARKET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABEL[c]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="pr-unit">Satuan</Label>
              <Input id="pr-unit" maxLength={20} placeholder="kg, botol, pcs" value={unit} onChange={(e) => setUnit(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="pr-price">Harga per satuan (Rp)</Label>
              <Input id="pr-price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 9))} />
            </div>
            {isNew ? (
              <div>
                <Label htmlFor="pr-stock">Stok awal</Label>
                <Input id="pr-stock" inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value.replace(/\D/g, '').slice(0, 7))} />
              </div>
            ) : (
              <div>
                <Label>Stok</Label>
                <p className="flex h-11 items-center text-sm text-ink-2">{existing?.stock} {existing?.unit} (ubah dari daftar produk)</p>
              </div>
            )}
          </div>

          <div>
            <Label>Foto produk (opsional)</Label>
            <div className="flex items-center gap-3">
              <ProductPhoto url={photoUrl || null} name={name || 'Foto produk'} className="h-20 w-20" />
              <div className="flex flex-col gap-2">
                <input ref={fileInput} type="file" aria-label="Pilih foto produk" accept="image/jpeg,image/png,image/gif,image/webp" className="sr-only" id="pr-photo" onChange={(e) => e.target.files?.[0] && uploadPhoto(e.target.files[0])} />
                <Button type="button" variant="outline" className="h-11" disabled={uploading} onClick={() => fileInput.current?.click()}>
                  <ImagePlus className="mr-2 h-4 w-4" aria-hidden="true" />
                  {uploading ? 'Mengunggah...' : photoUrl ? 'Ganti Foto' : 'Pilih Foto'}
                </Button>
                {photoUrl ? (
                  <Button type="button" variant="ghost" className="h-11 text-danger" onClick={() => setPhotoUrl('')}>
                    <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                    Hapus Foto
                  </Button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div>
              <Label htmlFor="pr-owner">Pemilik produk</Label>
              <select id="pr-owner" className={selectClass} value={ownerType} onChange={(e) => setOwnerType(e.target.value as MarketOwnerType)}>
                <option value="KOMUNITAS">Komunitas</option>
                <option value="ANGGOTA">Anggota</option>
              </select>
            </div>
            {ownerType === 'ANGGOTA' ? (
              <div>
                <Label htmlFor="pr-owner-member">Anggota pemilik</Label>
                <select id="pr-owner-member" className={selectClass} value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
                  <option value="">Pilih anggota</option>
                  {currentOwnerMissing ? <option value={ownerId}>{existing?.ownerName ?? 'Pemilik saat ini'} (tidak aktif)</option> : null}
                  {candidates.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.user.name}
                    </option>
                  ))}
                </select>
                {members.isError ? <p className="mt-1 text-xs text-danger">Daftar anggota belum bisa dimuat.</p> : null}
              </div>
            ) : null}
          </div>

          {!isNew ? (
            <div>
              <Label htmlFor="pr-status">Status</Label>
              <select id="pr-status" className={selectClass} value={status} onChange={(e) => setStatus(e.target.value as MarketProductStatus)}>
                <option value="DRAFT">Draf (tersembunyi, belum disetujui)</option>
                <option value="ACTIVE">Tayang (disetujui, bisa dipesan)</option>
                <option value="INACTIVE">Nonaktif (tidak bisa dipesan)</option>
              </select>
            </div>
          ) : null}

          {showProblems && problems.length > 0 ? (
            <ul role="alert" className="list-disc space-y-0.5 pl-5 text-xs font-semibold text-danger" aria-label="Yang perlu diperbaiki">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          ) : null}

          <div className="flex flex-col gap-2 border-t border-border pt-4">
            {isNew ? (
              <>
                <Button type="button" className="h-11" disabled={disabled} onClick={() => submit('ACTIVE')}>
                  {save.isPending ? 'Menyimpan...' : 'Simpan dan Setujui'}
                </Button>
                <Button type="button" variant="outline" className="h-11" disabled={disabled} onClick={() => submit('DRAFT')}>
                  Simpan sebagai Draf
                </Button>
              </>
            ) : existing?.status === 'DRAFT' ? (
              // UG23: tombol "Edit dan Setujui" di daftar kini berujung aksi Setujui yang eksplisit, bukan hanya mengubah status manual.
              <>
                <Button type="button" className="h-11" disabled={disabled} onClick={() => submit('ACTIVE')}>
                  {save.isPending ? 'Menyimpan...' : 'Simpan dan Setujui'}
                </Button>
                <Button type="button" variant="outline" className="h-11" disabled={disabled} onClick={() => submit(status)}>
                  Simpan Perubahan
                </Button>
              </>
            ) : (
              <Button type="button" className="h-11" disabled={disabled} onClick={() => submit(status)}>
                {save.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Pengurus 1.0 (section 25): `baru` = form Tambah produk (125419), selain itu Detail produk (126534); Ubah produk di `/ubah` (126023).
 * ProdukFormLama dipertahankan untuk peran lain (BE tetap hanya mengizinkan Pengurus).
 */
export default function ProdukPage() {
  const params = useParams<{ id: string }>();
  const { membership } = useActiveMembership();
  if (!membership) return null;
  if (membership.role !== 'PENGURUS') return <ProdukFormLama />;
  return params.id === 'baru' ? <ProdukFormStaf1 /> : <ProdukDetailStaf1 id={params.id} />;
}
