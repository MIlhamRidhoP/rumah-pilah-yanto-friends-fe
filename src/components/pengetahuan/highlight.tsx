import { Fragment } from 'react';

/** Kata kunci dari kueri (sama dengan aturan BE: dipisah spasi, 2-50 karakter, maksimal 5). */
export function queryWords(q: string | undefined): string[] {
  return (q ?? '')
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 2 && w.length <= 50)
    .slice(0, 5);
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Menyorot kata kunci di dalam TEKS biasa (tanpa HTML): teks dipecah lalu dirender sebagai node teks dan <mark>. */
export function Highlight({ text, words }: { text: string; words: string[] }) {
  if (words.length === 0 || !text) return <>{text}</>;
  const parts = text.split(new RegExp(`(${words.map(escapeRegExp).join('|')})`, 'gi'));
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="rounded-sm bg-kuning-100 px-0.5 font-bold text-tinta-900">
            {part}
          </mark>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </>
  );
}
