'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { NAV_ITEMS_FLAT } from '@/components/admin-shell/nav-items';
import { cn } from '@/lib/utils';

/** `gaya="r1"` = tampilan Admin 1.0 (di header hutan, node 248768); bawaan tetap gaya lama. Logika pencarian sama. */
export function AdminSearch({ gaya = 'lama' }: { gaya?: 'lama' | 'r1' }) {
  const r1 = gaya === 'r1';
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  // UD26: tampilkan pintasan sesuai OS (⌘K di Mac, Ctrl K di lainnya); keduanya tetap berfungsi.
  const [shortcut, setShortcut] = useState('Ctrl K');
  useEffect(() => {
    if (/Mac|iPhone|iPad/i.test(navigator.userAgent)) setShortcut('⌘K');
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return NAV_ITEMS_FLAT.filter((item) => item.label.toLowerCase().includes(q)).slice(0, 6);
  }, [query]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        inputRef.current?.blur();
        setOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function goTo(href: string) {
    router.push(href);
    setQuery('');
    setOpen(false);
    inputRef.current?.blur();
  }

  return (
    <div className={cn('relative w-full', r1 ? 'max-w-[460px]' : 'max-w-xs')}>
      <Search
        className={cn('pointer-events-none absolute top-1/2 -translate-y-1/2', r1 ? 'left-[14px] h-6 w-6 text-white' : 'left-3 h-4 w-4 text-muted')}
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) {
            e.preventDefault();
            goTo(results[0].href);
          }
        }}
        placeholder="Cari halaman..."
        aria-label="Cari halaman"
        className={cn(
          'w-full text-sm focus:outline-none',
          r1
            ? 'h-11 rounded-r1-12 bg-hutan-700 pl-12 pr-20 text-white placeholder:text-hutan-100 focus-visible:ring-2 focus-visible:ring-limau-400 focus-visible:ring-offset-2 focus-visible:ring-offset-hutan-900'
            : 'h-9 rounded-full border border-border bg-surface pl-9 pr-12 text-ink placeholder:text-muted focus:ring-2 focus:ring-primary-50'
        )}
      />
      <kbd
        className={cn(
          'pointer-events-none absolute top-1/2 -translate-y-1/2 font-semibold',
          r1 ? 'right-[14px] text-xs font-medium text-hutan-100' : 'right-2.5 rounded border border-border bg-card px-1.5 py-0.5 text-[10px] text-muted'
        )}
      >
        {shortcut}
      </kbd>
      {open && results.length > 0 ? (
        <div
          className={cn(
            'absolute left-0 right-0 z-50 overflow-hidden',
            r1 ? 'top-[52px] rounded-r1-12 bg-kartu shadow-r1-kartu' : 'top-11 rounded-lg border border-border bg-card shadow-md'
          )}
        >
          {results.map((item, i) => (
            <button
              key={item.href}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => goTo(item.href)}
              className={cn(
                'flex w-full items-center gap-2.5 px-3 text-left text-sm',
                r1 ? 'h-11 text-tinta-900 hover:bg-krem-50' : 'py-2 text-ink hover:bg-surface',
                i === 0 && (r1 ? 'bg-krem-50' : 'bg-surface/60')
              )}
            >
              <item.icon className={cn('h-4 w-4', r1 ? 'text-hutan-700' : 'text-muted')} aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
