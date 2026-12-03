/*
 * 表示言語（仕様 7.1）。日本語がもと。中国語（簡体字）は src/i18n/zh.ts の辞書で置きかえる。
 *  - t('日本語の文')：中国語のときは辞書から引く。辞書にないときは日本語のまま（開発中は window.__i18nMissing にためる）
 *    {name} のような差しこみ：t('{n} 枚', { n: 3 })
 *  - L({ ja: <>…</>, zh: <>…</> })：太字などのタグが入る文はまるごと 2 つ書く
 * 言語は「端末に合わせる」（navigator.languages に zh があれば中国語）が既定。設定で固定できる。切りかえたら再読みこみ。
 */
import { STORAGE_PREFIX } from '../config/env';
import { ZH } from './zh';

export type Lang = 'ja' | 'zh';
export type LangPref = 'auto' | Lang;

const KEY = `${STORAGE_PREFIX}:lang`;

export function loadLangPref(): LangPref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'ja' || v === 'zh' ? v : 'auto';
  } catch { return 'auto'; }
}

export function deviceLang(): Lang {
  const list = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const l of list) {
    const s = (l || '').toLowerCase();
    if (s.startsWith('zh')) return 'zh';
    if (s.startsWith('ja')) return 'ja';
  }
  return 'ja';
}

const pref = loadLangPref();
export const LANG: Lang = pref === 'auto' ? deviceLang() : pref;
export const isZh = LANG === 'zh';

export function setLangPref(p: LangPref) {
  try { p === 'auto' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, p); } catch { /* noop */ }
  location.reload();
}

const missing = new Set<string>();
if (import.meta.env.DEV) (window as unknown as { __i18nMissing: Set<string> }).__i18nMissing = missing;

export function t(ja: string, vars?: Record<string, string | number>): string {
  let s = ja;
  if (isZh) {
    const z = ZH[ja];
    if (z !== undefined) s = z;
    else if (import.meta.env.DEV) missing.add(ja);
  }
  return vars ? s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? '')) : s;
}

export const L = <T,>(o: { ja: T; zh: T }): T => (isZh ? o.zh : o.ja);

/** <html lang> と中国語用のフォント（M PLUS Rounded／Dela Gothic には簡体字がない） */
export function applyLang() {
  document.documentElement.lang = isZh ? 'zh-Hans' : 'ja';
  if (!isZh) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=ZCOOL+KuaiLe&display=swap';
  document.head.appendChild(link);
}
