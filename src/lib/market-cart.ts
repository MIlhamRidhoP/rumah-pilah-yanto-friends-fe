'use client';

import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { useSession } from 'next-auth/react';

/**
 * Keranjang Pasar: hanya di perangkat (tanpa tabel di server) dan hanya satu komunitas. Kunci penyimpanan per pengguna
 * (`pasar-cart:v1:<userId>`), jadi tidak bocor antar akun di perangkat yang sama. Aman bila penyimpanan browser tidak tersedia
 * (mode privat, diblokir, penuh): jatuh ke memori tanpa melempar galat. Harga di keranjang hanya untuk tampilan; server selalu
 * menghitung ulang harga dan stok saat pesanan dikirim.
 */

export interface CartItem {
  productId: string;
  name: string;
  unit: string;
  /** Harga saat ditambahkan (untuk membandingkan dengan harga terkini). */
  price: number;
  qty: number;
  photoUrl: string | null;
}

export interface Cart {
  komunitasId: string | null;
  komunitasName: string | null;
  items: CartItem[];
}

export const EMPTY_CART: Cart = Object.freeze({ komunitasId: null, komunitasName: null, items: [] }) as Cart;
export const MAX_CART_LINES = 20;
export const MAX_CART_QTY = 9999;

const keyOf = (userId: string) => `pasar-cart:v1:${userId}`;

// ---------- Penyimpanan aman ----------
const memory = new Map<string, string>();
// Setelah satu kegagalan menulis (kuota penuh, mode privat), memori menjadi sumber agar perubahan tidak "hilang" diam-diam di balik nilai lama.
let storageBroken = false;

function readRaw(key: string): string | null {
  if (storageBroken) return memory.get(key) ?? null;
  try {
    const value = window.localStorage.getItem(key);
    if (value !== null) return value;
  } catch {
    // penyimpanan tidak tersedia: pakai memori
  }
  return memory.get(key) ?? null;
}

function writeRaw(key: string, value: string | null): void {
  if (value === null) memory.delete(key);
  else memory.set(key, value);
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // penyimpanan penuh/diblokir: tetap tersimpan di memori dan mulai dibaca dari memori
    storageBroken = true;
  }
}

const SUBMIT_KEY_PREFIX = 'pasar-submit-key:v1:';

/**
 * Kunci idempoten pengiriman, disimpan bersama tanda tangan isi pesanan (per pengguna). Kunci yang sama dipakai selama isi tidak berubah, bahkan
 * setelah halaman dimuat ulang, sehingga kirim ulang setelah respons hilang mengembalikan pesanan yang sama (bukan pesanan kedua).
 */
export function submitKeyFor(userId: string, signature: string, make: () => string): string {
  const storageKey = SUBMIT_KEY_PREFIX + userId;
  try {
    const saved = JSON.parse(readRaw(storageKey) ?? 'null') as { sig?: unknown; key?: unknown } | null;
    if (saved && saved.sig === signature && typeof saved.key === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(saved.key)) return saved.key;
  } catch {
    // isi rusak: buat kunci baru
  }
  const key = make();
  writeRaw(storageKey, JSON.stringify({ sig: signature, key }));
  return key;
}

export function clearSubmitKey(userId: string): void {
  writeRaw(SUBMIT_KEY_PREFIX + userId, null);
}

// ---------- Logika murni ----------
const clampQty = (qty: unknown): number => {
  const n = typeof qty === 'number' && Number.isFinite(qty) ? Math.floor(qty) : 1;
  return Math.min(MAX_CART_QTY, Math.max(1, n));
};

/** Mengurai isi penyimpanan dengan tidak percaya: bentuk salah atau item rusak dibuang. */
export function parseCart(raw: string | null): Cart {
  if (!raw) return EMPTY_CART;
  try {
    const data = JSON.parse(raw) as Partial<Cart> | null;
    if (!data || typeof data.komunitasId !== 'string' || !Array.isArray(data.items)) return EMPTY_CART;
    const seen = new Set<string>();
    const items: CartItem[] = [];
    for (const it of data.items) {
      const item = it as Partial<CartItem> | null;
      if (!item || typeof item.productId !== 'string' || typeof item.name !== 'string' || typeof item.unit !== 'string') continue;
      if (typeof item.price !== 'number' || !Number.isFinite(item.price) || item.price < 0) continue;
      if (seen.has(item.productId)) continue;
      seen.add(item.productId);
      items.push({ productId: item.productId, name: item.name, unit: item.unit, price: item.price, qty: clampQty(item.qty), photoUrl: typeof item.photoUrl === 'string' ? item.photoUrl : null });
      if (items.length >= MAX_CART_LINES) break;
    }
    if (items.length === 0) return EMPTY_CART;
    return { komunitasId: data.komunitasId, komunitasName: typeof data.komunitasName === 'string' ? data.komunitasName : null, items };
  } catch {
    return EMPTY_CART;
  }
}

export type AddResult = { ok: true; cart: Cart } | { ok: false; reason: 'OTHER_KOMUNITAS' | 'TOO_MANY_LINES' | 'INVALID' | 'NOT_READY' };

export function addToCart(
  cart: Cart,
  komunitas: { id: string; name: string },
  product: { id: string; name: string; unit: string; price: number; photoUrl: string | null },
  qty: number,
  maxStock?: number
): AddResult {
  if (!Number.isInteger(qty) || qty < 1) return { ok: false, reason: 'INVALID' };
  if (cart.items.length > 0 && cart.komunitasId !== komunitas.id) return { ok: false, reason: 'OTHER_KOMUNITAS' };
  const existing = cart.items.find((i) => i.productId === product.id);
  if (!existing && cart.items.length >= MAX_CART_LINES) return { ok: false, reason: 'TOO_MANY_LINES' };
  const limit = Math.min(MAX_CART_QTY, maxStock !== undefined ? Math.max(0, maxStock) : MAX_CART_QTY);
  const nextQty = Math.min(limit, (existing?.qty ?? 0) + qty);
  if (nextQty < 1) return { ok: false, reason: 'INVALID' };
  const item: CartItem = { productId: product.id, name: product.name, unit: product.unit, price: product.price, qty: nextQty, photoUrl: product.photoUrl };
  const items = existing ? cart.items.map((i) => (i.productId === product.id ? item : i)) : [...cart.items, item];
  return { ok: true, cart: { komunitasId: komunitas.id, komunitasName: komunitas.name, items } };
}

export function setCartQty(cart: Cart, productId: string, qty: number): Cart {
  if (!Number.isFinite(qty) || qty < 1) return removeFromCart(cart, productId);
  return { ...cart, items: cart.items.map((i) => (i.productId === productId ? { ...i, qty: clampQty(qty) } : i)) };
}

export function removeFromCart(cart: Cart, productId: string): Cart {
  const items = cart.items.filter((i) => i.productId !== productId);
  return items.length === 0 ? EMPTY_CART : { ...cart, items };
}

export function cartTotal(cart: Cart): number {
  return cart.items.reduce((sum, i) => sum + i.price * i.qty, 0);
}

export function cartCount(cart: Cart): number {
  return cart.items.length;
}

// ---------- Hook ----------
const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; cart: Cart }>();

function snapshot(userId: string | undefined): Cart {
  if (!userId || typeof window === 'undefined') return EMPTY_CART;
  const key = keyOf(userId);
  const raw = readRaw(key);
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.cart;
  const cart = parseCart(raw);
  cache.set(key, { raw, cart });
  return cart;
}

function emit() {
  listeners.forEach((l) => l());
}

/** Keranjang pengguna yang sedang masuk. Tanpa sesi (atau di server) keranjang kosong dan tindakan tidak berefek. */
export function useCart() {
  const { data: session } = useSession();
  const userId = session?.user?.id;

  const subscribe = useCallback((cb: () => void) => {
    listeners.add(cb);
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key.startsWith('pasar-cart:v1:')) cb();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(cb);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  const cart = useSyncExternalStore(subscribe, () => snapshot(userId), () => EMPTY_CART);

  // Sesi berganti pengguna: kabari pembaca agar membaca kunci pengguna baru.
  useEffect(() => {
    emit();
  }, [userId]);

  const commit = useCallback(
    (next: Cart) => {
      if (!userId) return;
      writeRaw(keyOf(userId), next.items.length === 0 ? null : JSON.stringify(next));
      emit();
    },
    [userId]
  );

  return useMemo(
    () => ({
      cart,
      ready: !!userId,
      // Selalu membaca keranjang TERBARU saat dipanggil (bukan `cart` dari render lama): urutan async "kosongkan lalu tambah" harus melihat hasil kosongkan.
      add: (komunitas: { id: string; name: string }, product: Parameters<typeof addToCart>[2], qty: number, maxStock?: number): AddResult => {
        if (!userId) return { ok: false, reason: 'NOT_READY' };
        const result = addToCart(snapshot(userId), komunitas, product, qty, maxStock);
        if (result.ok) commit(result.cart);
        return result;
      },
      setQty: (productId: string, qty: number) => commit(setCartQty(snapshot(userId), productId, qty)),
      remove: (productId: string) => commit(removeFromCart(snapshot(userId), productId)),
      clear: () => commit(EMPTY_CART)
    }),
    [cart, commit, userId]
  );
}
