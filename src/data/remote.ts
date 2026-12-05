/*
 * テスト用サーバーとのやりとり（仕様 7.3）。
 * - テスト用リンク（?k=<鍵>）を開いた端末だけがつながる。鍵がなければ何もしない（今までどおり端末の中だけ）
 * - 送るもの：つながりに出した形、ほかの人・公式の写真に先に描いた形、アンケート、使用記録
 * - つながらないときは送るものを順番待ちにして、次につながったときに送る（アプリの使用はじゃましない）
 * - だれが描いたかは画面に出さない（サーバーもほかの人の端末 ID や呼び名は返さない）
 */
import { useEffect, useState } from 'preact/hooks';
import { API_BASE, LOG_SEND_EVERY_MS } from '../config/server';
import { STORAGE_PREFIX } from '../config/env';
import type { PlacedSticker, Point } from './storage';
import type { PenStyle } from '../lib/pen';
import { loadPhoto } from './photos';
import { logEvent } from './events';

const K_KEY = `${STORAGE_PREFIX}:server-key`;
const K_DEVICE = `${STORAGE_PREFIX}:device`;
const K_OUTBOX = `${STORAGE_PREFIX}:outbox`;
const K_POSTS = `${STORAGE_PREFIX}:remote-posts`;
const K_FEED = `${STORAGE_PREFIX}:remote-feed`;
const K_LOGSENT = `${STORAGE_PREFIX}:log-sent`;

const read = <T,>(k: string, fallback: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) as T : fallback; } catch { return fallback; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* noop */ } };

export type RemoteTrace = { name: string; outline: Point[]; details: Point[][]; outlinePen?: PenStyle; detailPens?: PenStyle[] };
export type RemotePost = { id: string; photoUrl: string; aspect: number; trace: RemoteTrace; stickers: PlacedSticker[]; card: string; createdAt: string; mine: boolean };
export type RemoteTraceRow = { id: string; trace: RemoteTrace; createdAt: string; mine: boolean };
export type RemoteFeed = { serverTime: string; posts: RemotePost[]; traces: Record<string, RemoteTraceRow[]> };

// ---- 鍵と端末 ID ----

/** 起動時：URL の ?k= を覚えて、アドレスバーからは消す（スクショなどで鍵が広まらないように） */
export function captureKeyFromURL() {
  try {
    const url = new URL(location.href);
    const k = url.searchParams.get('k');
    if (!k) return;
    localStorage.setItem(K_KEY, k.trim());
    url.searchParams.delete('k');
    history.replaceState(null, '', url.pathname + url.search + url.hash);
    logEvent('server_key');
  } catch { /* noop */ }
}
// ほかのモジュール（はじめての説明の文言など）が読み込まれる前に鍵を覚える
captureKeyFromURL();

const serverKey = () => { try { return localStorage.getItem(K_KEY) || ''; } catch { return ''; } };
/** サーバーとつながる端末か（テスト用リンクを開いたか） */
export const isConnected = () => !!serverKey();

function deviceId(): string {
  let id = '';
  try { id = localStorage.getItem(K_DEVICE) || ''; } catch { /* noop */ }
  if (!id) {
    id = crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    try { localStorage.setItem(K_DEVICE, id); } catch { /* noop */ }
  }
  return id;
}

class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const headers: Record<string, string> = { 'X-Mirucolle-Key': serverKey(), 'X-Device-Id': deviceId() };
    if (typeof init.body === 'string') headers['Content-Type'] = 'application/json';
    const res = await fetch(`${API_BASE}${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string> | undefined) }, signal: ctl.signal });
    if (!res.ok) throw new HttpError(res.status, await res.text().catch(() => ''));
    return res.status === 204 ? (undefined as T) : await res.json() as T;
  } finally {
    clearTimeout(timer);
  }
}

// ---- 受け取ったもの（つながりで使う）----

let feed: RemoteFeed | null = read<RemoteFeed | null>(K_FEED, null);
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());
export const remoteFeed = () => (isConnected() ? feed : null);

/** サーバーから最新を取る。失敗したら前に取ったものをそのまま使う */
export async function refreshFeed(): Promise<void> {
  if (!isConnected()) return;
  try {
    feed = await api<RemoteFeed>('/feed');
    write(K_FEED, feed);
    notify();
  } catch { /* つながらない：前のまま */ }
}

/** 受け取ったものが変わったら再描画 */
export function useRemoteFeed(): RemoteFeed | null {
  const [, setN] = useState(0);
  useEffect(() => {
    const on = () => setN((n) => n + 1);
    listeners.add(on);
    return () => { listeners.delete(on); };
  }, []);
  return remoteFeed();
}

// ---- 送るもの（順番待ち）----

type PostMeta = { shapeId: string; photoId: string; aspect: number; trace: RemoteTrace; stickers: PlacedSticker[]; card: string; createdAt: string };
type Op =
  | { t: 'trace'; photoKey: string; trace: RemoteTrace; createdAt: string }
  | { t: 'post'; meta: PostMeta }
  | { t: 'unpost'; shapeId: string };

const opKey = (o: Op) => (o.t === 'trace' ? `trace:${o.photoKey}` : `shape:${o.t === 'post' ? o.meta.shapeId : o.shapeId}`);

function enqueue(op: Op) {
  if (!isConnected()) return;
  // 同じものへの古い操作は消して、最後の 1 つだけ送る
  const box = read<Op[]>(K_OUTBOX, []).filter((o) => opKey(o) !== opKey(op));
  write(K_OUTBOX, [...box, op]);
  void flush();
}

/** ほかの人・公式の写真に描いた形を送る（photoKey は sample:<slug> か post:<id>） */
export const queueTrace = (photoKey: string, trace: RemoteTrace, createdAt: string) => enqueue({ t: 'trace', photoKey, trace, createdAt });
export const queuePost = (meta: PostMeta) => enqueue({ t: 'post', meta });
export const queueUnpost = (shapeId: string) => enqueue({ t: 'unpost', shapeId });

let flushing = false;
export async function flush(): Promise<void> {
  if (flushing || !isConnected()) return;
  flushing = true;
  let changed = false;
  try {
    for (;;) {
      const box = read<Op[]>(K_OUTBOX, []);
      const op = box[0];
      if (!op) break;
      try {
        await send(op);
        changed = true;
      } catch (e) {
        // つながらない・混んでいる：あとでもう一度。それ以外（形がおかしい等）は捨てる（ずっと詰まらないように）
        if (!(e instanceof HttpError) || e.status === 429 || e.status >= 500) break;
        logEvent('server_drop', `${op.t}:${e.status}`);
      }
      write(K_OUTBOX, read<Op[]>(K_OUTBOX, []).filter((o) => o !== op && JSON.stringify(o) !== JSON.stringify(op)));
    }
  } finally {
    flushing = false;
  }
  if (changed) void refreshFeed();
}

async function send(op: Op) {
  const posts = read<Record<string, string>>(K_POSTS, {});
  if (op.t === 'trace') {
    await api('/traces', { method: 'PUT', body: JSON.stringify({ photoKey: op.photoKey, trace: op.trace, createdAt: op.createdAt }) });
  } else if (op.t === 'post') {
    const blob = await loadPhoto(op.meta.photoId);
    if (!blob) return; // 写真が消えている：送れない
    const fd = new FormData();
    fd.append('photo', blob, 'photo.jpg');
    const { shapeId, photoId: _p, ...meta } = op.meta;
    fd.append('meta', JSON.stringify({ clientId: shapeId, ...meta }));
    const r = await api<{ id: string }>('/posts', { method: 'POST', body: fd });
    write(K_POSTS, { ...read<Record<string, string>>(K_POSTS, {}), [shapeId]: r.id });
  } else {
    const id = posts[op.shapeId];
    if (!id) return;
    try {
      await api(`/posts/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch (e) {
      if (!(e instanceof HttpError) || e.status !== 404) throw e;
    }
    const rest = { ...read<Record<string, string>>(K_POSTS, {}) };
    delete rest[op.shapeId];
    write(K_POSTS, rest);
  }
}

// ---- アンケート・使用記録 ----

/** アンケートを送る（使用記録もいっしょに）。送れたら true */
export async function submitSurvey(nickname: string, lang: string, answers: unknown, log: unknown): Promise<boolean> {
  if (!isConnected()) return false;
  try {
    await api('/survey', { method: 'POST', body: JSON.stringify({ nickname, lang, answers, log }) });
    write(K_LOGSENT, Date.now());
    return true;
  } catch {
    return false;
  }
}

/** 使用記録をときどき自動で送る（アンケートに答えなくても、作者が記録を受け取れるように） */
export async function maybeSendLog(nickname: string, makeLog: () => unknown) {
  if (!isConnected()) return;
  const last = read<number>(K_LOGSENT, 0);
  if (Date.now() - last < LOG_SEND_EVERY_MS) return;
  try {
    await api('/logs', { method: 'PUT', body: JSON.stringify({ nickname, log: makeLog() }) });
    write(K_LOGSENT, Date.now());
  } catch { /* 次に開いたとき */ }
}

/** 起動時：たまっている分を送り、最新を取る。電波が戻ったとき・アプリに戻ったときも */
export function startRemote() {
  if (!isConnected()) return;
  void flush().then(refreshFeed);
  window.addEventListener('online', () => { void flush(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void flush().then(refreshFeed); });
}
