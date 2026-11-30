/*
 * 開発版だけ：つながりのサンプル写真に「ほかの人の見え方」を描いておく帳面。
 * この端末の localStorage に入り、書き出した JSON を src/config/sampleTraces.json に入れると全員に出る。
 * 開発版のつながりには、ここで描いたものもその場で混ぜて見せる（確認用）。
 */
import { APP_ENV, STORAGE_PREFIX } from '../config/env';
import { BUNDLED_TRACES, type SampleTrace, type TraceBook } from '../config/feed';

export const canMakeSamples = APP_ENV !== 'prod';
const KEY = `${STORAGE_PREFIX}:sample-maker`;

/** 手元の見え方。アプリに取り込みずみ（sampleTraces.json に同じ id がある）ものは片付けて返す */
export function loadMakerBook(): TraceBook {
  if (!canMakeSamples) return {};
  let book: TraceBook;
  try { book = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
  const shipped = new Set(Object.values(BUNDLED_TRACES).flat().map((t) => t.id));
  let changed = false;
  for (const slug of Object.keys(book)) {
    const left = book[slug].filter((t) => !shipped.has(t.id));
    if (left.length !== book[slug].length) changed = true;
    if (left.length) book[slug] = left; else delete book[slug];
  }
  if (changed) saveMakerBook(book);
  return book;
}

export function saveMakerBook(book: TraceBook) {
  try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (e) { console.error(e); }
}

export function addMakerTrace(book: TraceBook, slug: string, t: SampleTrace): TraceBook {
  const next = { ...book, [slug]: [...(book[slug] ?? []), t] };
  saveMakerBook(next);
  return next;
}

export function removeMakerTrace(book: TraceBook, slug: string, id: string): TraceBook {
  const list = (book[slug] ?? []).filter((t) => t.id !== id);
  const next = { ...book };
  if (list.length) next[slug] = list; else delete next[slug];
  saveMakerBook(next);
  return next;
}

/** 書き出し用のファイル（sampleTraces.json と同じ形：slug → 見え方の配列） */
export function makerExportFile(book: TraceBook): File {
  const d = new Date().toLocaleDateString('sv-SE').replace(/-/g, '');
  return new File([JSON.stringify(book)], `mirucolle-samples-${d}.json`, { type: 'application/json' });
}
