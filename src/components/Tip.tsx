/*
 * 1 回だけ出す小さな説明（仕様 7.3）。その操作をはじめて使うときに、その場で出す。
 * 見たもの（閉じた・その操作をした）は localStorage に覚えて、二度と出さない。設定の「使い方をもう一度見る」で全部リセット。
 */
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { X } from 'lucide-preact';
import { STORAGE_PREFIX } from '../config/env';
import { logEvent } from '../data/events';
import { t } from '../i18n';

export type TipId = 'connect-ask' | 'connect-swipe' | 'trace' | 'collect' | 'odai-intro' | 'odai-done' | 'collect-jar' | 'friends-how' | 'connect-visit' | 'friends-ring' | 'friends-welcome' | 'in-app' | `theme-open:${string}`;

const KEY = `${STORAGE_PREFIX}:tips`;

function loadSeen(): string[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
export const tipSeen = (id: TipId) => loadSeen().includes(id);
export function markTip(id: TipId) {
  const seen = loadSeen();
  if (seen.includes(id)) return;
  try { localStorage.setItem(KEY, JSON.stringify([...seen, id])); } catch { /* noop */ }
  logEvent('tip', id);
}
export const resetTips = () => { try { localStorage.removeItem(KEY); } catch { /* noop */ } };

/** まだ見ていなければ true。done() で見たことにする */
export function useTip(id: TipId, when = true): [boolean, () => void] {
  const [seen, setSeen] = useState(() => tipSeen(id));
  const done = () => { markTip(id); setSeen(true); };
  return [when && !seen, done];
}

/** 吹き出し。arrow は吹き出しの三角の向き */
export function Tip({ children, onClose, arrow = 'down', class: cls = '' }: { children: ComponentChildren; onClose: () => void; arrow?: 'up' | 'down' | 'none'; class?: string }) {
  return (
    <div class={`tip tip-${arrow} ${cls}`} role="note">
      <div class="tip-body small">{children}</div>
      <button class="tip-x" aria-label={t('閉じる')} onClick={onClose}><X size={14} strokeWidth={2.8} /></button>
    </div>
  );
}
