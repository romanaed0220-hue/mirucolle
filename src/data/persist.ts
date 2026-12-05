/*
 * 端末のデータ（localStorage・IndexedDB の写真）を消されにくくする（2026-12-05 用户定）。
 * iPhone Safari は、しばらく開かれないサイトのデータを消すことがある。ブラウザに「持続的な保存」を頼む。
 * 認めるかどうかはブラウザが決める（ホーム画面に追加したアプリは認められやすい）。保証ではない。
 * 起動のたびに頼み、結果を覚えておく（使用記録の書き出しに入る）。
 */
import { STORAGE_PREFIX } from '../config/env';
import { logEvent } from './events';

const KEY = `${STORAGE_PREFIX}:persisted`;

export async function requestPersist() {
  try {
    if (!navigator.storage?.persist) { localStorage.setItem(KEY, 'unsupported'); return; }
    const already = await navigator.storage.persisted();
    const ok = already || (await navigator.storage.persist());
    const prev = localStorage.getItem(KEY);
    const now = ok ? 'yes' : 'no';
    localStorage.setItem(KEY, now);
    if (prev !== now) logEvent('storage_persist', now);
  } catch { /* noop */ }
}

/** いまの状態（'yes' | 'no' | 'unsupported' | null＝まだ聞いていない） */
export const persistState = () => localStorage.getItem(KEY);
