import { ExternalLink, Info } from 'lucide-react';
import type { KnowledgeContent } from '@green-community/types';
import { BolehJanganView, type BlokPengetahuan } from './blok-boleh-jangan';

/** Pertahanan berlapis: server sudah menolak selain http/https, tetapi alamat tetap diperiksa lagi sebelum menjadi href/src. */
function safeUrl(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

/** `r1` = Anggota 1.0 (node 22353): isi 16/400, tinggi baris 165%, tinta/900; langkah bernomor sebagai teks biasa; gambar radius 20 dan tautan hutan/700. Tanpa `r1` = gaya Admin/publik. */
function Block({ block, r1 }: { block: BlokPengetahuan; r1?: boolean }) {
  if (block.type === 'dos_donts') return <BolehJanganView boleh={block.boleh} jangan={block.jangan} />;
  if (r1) {
    const isi = 'text-base leading-[1.65] text-tinta-900';
    switch (block.type) {
      case 'heading':
        return <h2 className={block.level === 2 ? 'mt-2 text-xl font-bold leading-6 text-tinta-900' : 'mt-1 text-lg font-bold leading-[22px] text-tinta-900'}>{block.text}</h2>;
      case 'paragraph':
        return <p className={`whitespace-pre-wrap ${isi}`}>{block.text}</p>;
      case 'bullets':
        return (
          <ul className={`list-disc space-y-1 pl-6 ${isi}`}>
            {block.items.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        );
      case 'steps':
        return (
          <ol className={isi}>
            {block.items.map((item, i) => (
              <li key={i}>
                {i + 1}. {item}
              </li>
            ))}
          </ol>
        );
      case 'note':
        return (
          <div role="note" className="flex gap-2.5 rounded-r1-20 bg-kuning-100 p-3.5 text-base leading-[1.65] text-kuning-900">
            <Info className="mt-1 h-5 w-5 shrink-0" aria-hidden="true" />
            <p className="whitespace-pre-wrap">{block.text}</p>
          </div>
        );
      case 'image': {
        const src = safeUrl(block.url);
        if (!src) return null;
        return (
          <figure className="flex flex-col gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={block.alt} loading="lazy" className="max-h-80 w-full rounded-r1-20 object-cover" />
            {block.caption ? <figcaption className="text-sm leading-[17px] text-tinta-500">{block.caption}</figcaption> : null}
          </figure>
        );
      }
      case 'link': {
        const href = safeUrl(block.url);
        if (!href) return <span className="text-base leading-[1.65] text-tinta-700">{block.label}</span>;
        return (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full text-base font-bold text-hutan-700 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          >
            {block.label}
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        );
      }
      default:
        break;
    }
  }
  switch (block.type) {
    case 'heading':
      return block.level === 2 ? (
        <h2 className="mt-2 font-display text-base font-bold text-ink">{block.text}</h2>
      ) : (
        <h3 className="mt-1 font-display text-sm font-bold text-ink">{block.text}</h3>
      );
    case 'paragraph':
      return <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-2">{block.text}</p>;
    case 'bullets':
      return (
        <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink-2">
          {block.items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      );
    case 'steps':
      return (
        <ol className="space-y-2">
          {block.items.map((item, i) => (
            <li key={i} className="flex gap-3 text-sm leading-relaxed text-ink-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">{i + 1}</span>
              <span className="pt-0.5">{item}</span>
            </li>
          ))}
        </ol>
      );
    case 'image': {
      const src = safeUrl(block.url);
      if (!src) return null;
      return (
        <figure className="flex flex-col gap-1.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={block.alt} loading="lazy" className="max-h-80 w-full rounded-sm object-cover" />
          {block.caption ? <figcaption className="text-xs text-ink-2">{block.caption}</figcaption> : null}
        </figure>
      );
    }
    case 'note':
      return (
        <div role="note" className="flex gap-2.5 rounded-lg border border-gold/40 bg-gold-soft p-3 text-sm leading-relaxed text-ink">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden="true" />
          <p className="whitespace-pre-wrap">{block.text}</p>
        </div>
      );
    case 'link': {
      const href = safeUrl(block.url);
      if (!href) return <span className="text-sm text-ink-2">{block.label}</span>;
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-primary underline underline-offset-2"
        >
          {block.label}
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      );
    }
    default:
      return null;
  }
}

/** Satu-satunya renderer isi Pengetahuan: dipakai halaman baca DAN pratinjau editor. Semua teks dirender sebagai teks (tanpa HTML mentah). */
export function BlockRenderer({ content, r1 }: { content: KnowledgeContent; r1?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      {(content.blocks as BlokPengetahuan[]).map((block, i) => (
        <Block key={i} block={block} r1={r1} />
      ))}
    </div>
  );
}
