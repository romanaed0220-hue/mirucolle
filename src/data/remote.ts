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
const K_VIEWED = `${STORAGE_PREFIX}:viewed`;

const read = <T,>(k: string, fallback: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) as T : fallback; } catch { return fallback; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* noop */ } };

export type RemoteTrace = { name: string; outline: Point[]; details: Point[][]; outlinePen?: PenStyle; detailPens?: PenStyle[] };
export type RemotePost = { id: string; photoUrl: string; aspect: number; trace: RemoteTrace; stickers: PlacedSticker[]; card: string; createdAt: string; mine: boolean;
  /** 見た端末の数（投稿した人は入れない）。ピックアップを選ぶだけに使い、画面には出さない。サーバーが対応する前は無い（docs/07 第 12 節） */
  viewers?: number };
export type RemoteTraceRow = { id: string; trace: RemoteTrace; createdAt: string; mine: boolean };
export type RemoteFeed = { serverTime: string; posts: RemotePost[]; traces: Record<string, RemoteTraceRow[]> };

// ---- 鍵と端末 ID ----

/**
 * 起動時：URL の ?k= を覚える。鍵はアドレスバーに残す（仕様 7.3「添加到主屏幕」）
 * iPhone ではホーム画面のアプリと Safari の保存場所が別なので、ホーム画面に追加したときに鍵がついていくように
 */
export function captureKeyFromURL() {
  try {
    const url = new URL(location.href);
    const k = url.searchParams.get('k')?.trim();
    if (k) {
      if (localStorage.getItem(K_KEY) !== k) logEvent('server_key');
      localStorage.setItem(K_KEY, k);
    }
    const key = localStorage.getItem(K_KEY);
    if (!key) return;
    if (!k) {
      url.searchParams.set('k', key);
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    }
    installManifest(key);
  } catch { /* noop */ }
}

/** manifest を、start_url に鍵がついたものに差しかえる（ホーム画面から開いても鍵がつく） */
function installManifest(key: string) {
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!link) return;
  const base = new URL('./', location.href);
  const abs = (p: string) => new URL(p, base).href;
  const start = new URL('./', base);
  start.searchParams.set('k', key);
  const m = {
    name: 'ミルコレ', short_name: 'ミルコレ',
    description: '先に描く、それから見る。日常の「見立て」をあつめるアプリ。',
    start_url: start.href, scope: base.href, display: 'standalone',
    background_color: '#FFD23F', theme_color: '#FFFDF6', lang: 'ja',
    icons: [
      { src: abs('icons/icon.svg'), sizes: 'any', type: 'image/svg+xml' },
      { src: abs('icons/icon-192.png'), sizes: '192x192', type: 'image/png' },
      { src: abs('icons/icon-512.png'), sizes: '512x512', type: 'image/png' },
    ],
  };
  link.href = `data:application/manifest+json;charset=utf-8,${encodeURIComponent(JSON.stringify(m))}`;
}

/** 設定から：テスト用リンク（または鍵だけ）を貼ってつなぐ。つないだら開き直す */
export function connectWithLink(text: string): boolean {
  const s = text.trim();
  if (!s) return false;
  let k = '';
  try { k = new URL(s).searchParams.get('k')?.trim() ?? ''; } catch { /* リンクでなければ鍵として */ }
  if (!k && /^[\w-]{16,}$/.test(s)) k = s;
  if (!k) return false;
  try { localStorage.setItem(K_KEY, k); } catch { return false; }
  logEvent('server_key', 'pasted');
  const url = new URL(location.href);
  url.searchParams.set('k', k);
  location.replace(url.pathname + url.search + '#/record');
  return true;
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

/** 端末ごとに決まる値（つながりで、どの投稿を「先に描く」にするかを端末ごとに変える。仕様 5.3） */
export const deviceSeed = () => deviceId();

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
  | { t: 'unpost'; shapeId: string }
  | { t: 'fevent'; id: string; to: string; kind: 'polish' | 'candy'; jarClientId: string; candy?: string }
  | { t: 'view'; photoKey: string };

const opKey = (o: Op) => (o.t === 'trace' ? `trace:${o.photoKey}` : o.t === 'view' ? `view:${o.photoKey}` : o.t === 'fevent' ? `fevent:${o.id}` : `shape:${o.t === 'post' ? o.meta.shapeId : o.shapeId}`);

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
/** ほかのテスターの投稿がいちばん上に来た：見たことを送る（1 台 1 投稿 1 回。送れたものだけ覚える。仕様 5.3） */
export function queueView(photoKey: string) {
  if (!photoKey.startsWith('post:') || read<string[]>(K_VIEWED, []).includes(photoKey)) return;
  enqueue({ t: 'view', photoKey });
}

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
  if (op.t === 'view') {
    await api('/views', { method: 'POST', body: JSON.stringify({ photoKey: op.photoKey }) });
    write(K_VIEWED, [...read<string[]>(K_VIEWED, []), op.photoKey].slice(-2000));
  } else if (op.t === 'fevent') {
    try {
      await api('/friend-events', { method: 'POST', body: JSON.stringify({ to: op.to, kind: op.kind, jarClientId: op.jarClientId, candy: op.candy }) });
    } catch (e) {
      if (!(e instanceof HttpError) || e.status !== 409) throw e; // 409＝きょうはもう送った：送れたのと同じ
    }
  } else if (op.t === 'trace') {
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

/** ともだちからのおとどけを、起動時・アプリに戻ったとき・開いているあいだ 2 分ごとに受け取る（赤い点のため） */
export function startFriendPolling(receive: () => void) {
  if (!isConnected()) return;
  receive();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') receive(); });
  setInterval(() => { if (document.visibilityState === 'visible') receive(); }, 2 * 60 * 1000);
}

// ---- ともだち（仕様 5.4：テスターは全員自動でともだち。docs/07 第 10 節）----

export type RemoteJarShape = { clientId: string; name: string; aspect: number; trace: RemoteTrace; photoUrl: string };
export type RemoteJar = { clientId: string; theme: string; bottleId: string; jarShape: string; shapes: RemoteJarShape[] };
/** アイコンにした自分の形（スナップショット：あとで形を消しても変わらない）。null＝名前の 1 文字目 */
export type RemoteAvatar = { shapeClientId: string; name: string; aspect: number; trace: RemoteTrace; photoUrl: string } | null;
export type RemoteFriend = { friendId: string; name: string; color: string; updatedAt: string; jars: RemoteJar[]; avatar?: RemoteAvatar };
export type FriendNews = { id: string; name: string; color: string; avatar?: RemoteAvatar; kind: 'polish' | 'candy'; candy?: string; at: string };
type Me = { friendId: string; name: string; color: string; avatar?: RemoteAvatar };

const K_ME = `${STORAGE_PREFIX}:me`;
const K_FRIENDS = `${STORAGE_PREFIX}:remote-friends`;
const K_JARPHOTOS = `${STORAGE_PREFIX}:jar-photos`;
const K_NEWS = `${STORAGE_PREFIX}:friend-news`;

/** ともだちに見える名前（まだ決めていなければ null） */
export const myProfile = (): Me | null => read<Me | null>(K_ME, null);

type AvatarShape = { id: string; name: string; photoId: string; aspect: number; outline: Point[]; details: Point[][]; outlinePen?: PenStyle; detailPens?: PenStyle[] };

/** 瓶の形・アイコンの写真を送る（同じ形は 1 回だけ） */
async function uploadShapePhoto(sh: { id: string; photoId: string }): Promise<string | null> {
  const urls = read<Record<string, string>>(K_JARPHOTOS, {});
  if (urls[sh.id]) return urls[sh.id];
  const blob = await loadPhoto(sh.photoId);
  if (!blob) return null;
  const fd = new FormData();
  fd.append('photo', blob, 'photo.jpg');
  fd.append('clientId', sh.id);
  const url = (await api<{ photoUrl: string }>('/jar-photos', { method: 'POST', body: fd })).photoUrl;
  write(K_JARPHOTOS, { ...read<Record<string, string>>(K_JARPHOTOS, {}), [sh.id]: url });
  return url;
}

/**
 * 名前・色・アイコンを送る。avatar：形＝その形をアイコンに／null＝名前の 1 文字目に／undefined＝今のまま
 */
export async function saveProfile(name: string, color: string, avatar?: AvatarShape | null): Promise<boolean> {
  try {
    let av: RemoteAvatar | undefined;
    if (avatar === null) av = null;
    else if (avatar) {
      const photoUrl = await uploadShapePhoto(avatar);
      if (!photoUrl) return false;
      av = { shapeClientId: avatar.id, name: avatar.name, aspect: avatar.aspect, photoUrl,
        trace: { name: avatar.name, outline: avatar.outline, details: avatar.details, outlinePen: avatar.outlinePen, detailPens: avatar.detailPens } };
    }
    const body = av === undefined ? { name, color } : { name, color, avatar: av };
    const r = await api<{ friendId: string }>('/me', { method: 'PUT', body: JSON.stringify(body) });
    const prev = myProfile();
    write(K_ME, { friendId: r.friendId, name, color, avatar: av === undefined ? prev?.avatar ?? null : av });
    friendNotify();
    return true;
  } catch { return false; }
}

let friendsCache: RemoteFriend[] = read<RemoteFriend[]>(K_FRIENDS, []);
const friendListeners = new Set<() => void>();
const friendNotify = () => friendListeners.forEach((f) => f());

/** ほかのテスター（ともだち）を取る。失敗したら前に取ったもの */
export async function refreshFriends(): Promise<void> {
  if (!isConnected()) return;
  try {
    friendsCache = (await api<{ friends: RemoteFriend[] }>('/friends')).friends;
    write(K_FRIENDS, friendsCache);
    friendNotify();
  } catch { /* 前のまま */ }
}

export function useRemoteFriends(): { me: Me | null; friends: RemoteFriend[] } {
  const [, setN] = useState(0);
  useEffect(() => {
    const on = () => setN((n) => n + 1);
    friendListeners.add(on);
    return () => { friendListeners.delete(on); };
  }, []);
  return { me: myProfile(), friends: friendsCache };
}

/** みがいた・あめをあげた を相手に届ける（順番待ちに入れる） */
export function queueFriendEvent(to: string, kind: 'polish' | 'candy', jarClientId: string, candy?: string) {
  enqueue({ t: 'fevent', id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, to, kind, jarClientId, candy });
}

/** 届いたできごと（おとどけに出す分）。新しい順 */
export const friendNews = (): FriendNews[] => read<FriendNews[]>(K_NEWS, []);

// ---- おとどけの赤い点（仕様 5.4）：まだ見ていないおとどけ ----
const K_NEWS_SEEN = `${STORAGE_PREFIX}:friend-news-seen`;
const seenNews = () => new Set(read<string[]>(K_NEWS_SEEN, []));
/** まだ見ていないおとどけの id */
export const unseenNewsIds = (): string[] => { const seen = seenNews(); return friendNews().filter((n) => !seen.has(n.id)).map((n) => n.id); };
/** いま届いているおとどけを、ぜんぶ見たことにする（ともだちの画面を開いたとき） */
export function markNewsSeen() {
  const ids = friendNews().map((n) => n.id);
  const old = read<string[]>(K_NEWS_SEEN, []);
  if (ids.every((id) => old.includes(id))) return;
  write(K_NEWS_SEEN, [...new Set([...ids, ...old])].slice(0, 400));
  friendNotify();
}
/** 赤い点を出すか（まだ見ていないおとどけがあるか） */
export function useHasUnseenNews(): boolean {
  const [, setN] = useState(0);
  useEffect(() => {
    const on = () => setN((n) => n + 1);
    friendListeners.add(on);
    return () => { friendListeners.delete(on); };
  }, []);
  return unseenNewsIds().length > 0;
}

/**
 * ともだちから届いたできごとを受け取る。onCandy で自分の「きょうの瓶」にあめを入れてもらい、
 * 入れられたら（瓶があれば）サーバーに「受け取った」と返す。瓶がまだなければ、次に開いたときにもう一度
 */
export async function receiveRemoteEvents(deliver: (e: { id: string; kind: 'polish' | 'candy'; candy?: string; from: string }) => boolean): Promise<void> {
  if (!isConnected() || !myProfile()) return;
  try {
    const { events } = await api<{ events: { id: string; from: string; fromName: string; fromColor: string; fromAvatar?: RemoteAvatar; kind: 'polish' | 'candy'; candy?: string; createdAt: string }[] }>('/friend-events');
    const done: string[] = [];
    const news = friendNews();
    let added = false;
    for (const e of events) {
      // 瓶がまだなくて受け取れないあめも、おとどけには出す（赤い点。押すと「瓶をつくりますか？」）。ack はしない＝瓶ができたら届く
      if (!news.some((n) => n.id === e.id)) { news.unshift({ id: e.id, name: e.fromName, color: e.fromColor, avatar: e.fromAvatar ?? null, kind: e.kind, candy: e.candy, at: e.createdAt }); added = true; }
      if (deliver({ id: `r-${e.id}`, kind: e.kind, candy: e.candy, from: e.from })) done.push(e.id);
    }
    if (added) write(K_NEWS, news.slice(0, 200));
    if (done.length) await api('/friend-events/ack', { method: 'POST', body: JSON.stringify({ ids: done }) });
    if (added || done.length) friendNotify();
  } catch { /* 次に開いたとき */ }
}

type JarSource = { collections: { id: string; theme: string; bottleId: string; jarShape: string; createdAt: string; shapeIds: string[] }[];
  shapes: { id: string; name: string; photoId: string; aspect: number; outline: Point[]; details: Point[][]; outlinePen?: PenStyle; detailPens?: PenStyle[] }[] };

let jarTimer: ReturnType<typeof setTimeout> | undefined;
/** 自分の瓶をサーバーに送る（ともだちが見られるように）。何度も呼ばれても、少し待ってまとめて 1 回 */
export function scheduleJarSync(get: () => JarSource) {
  if (!isConnected() || !myProfile()) return;
  clearTimeout(jarTimer);
  jarTimer = setTimeout(() => { void syncJars(get()); }, 1500);
}

async function syncJars(src: JarSource) {
  const urls = read<Record<string, string>>(K_JARPHOTOS, {});
  try {
    const jars: RemoteJar[] = [];
    for (const c of src.collections) {
      const shapes: RemoteJarShape[] = [];
      for (const id of c.shapeIds) {
        const sh = src.shapes.find((x) => x.id === id);
        if (!sh) continue;
        const url = urls[sh.id] ?? await uploadShapePhoto(sh);
        if (!url) continue;
        urls[sh.id] = url;
        shapes.push({ clientId: sh.id, name: sh.name, aspect: sh.aspect, photoUrl: url,
          trace: { name: sh.name, outline: sh.outline, details: sh.details, outlinePen: sh.outlinePen, detailPens: sh.detailPens } });
      }
      jars.push({ clientId: c.id, theme: c.theme, bottleId: c.bottleId, jarShape: c.jarShape, shapes });
    }
    await api('/jars', { method: 'PUT', body: JSON.stringify({ jars }) });
  } catch { /* 次に変えたとき・開いたとき */ }
}

/** マイページの名前・アイコンから「名前を変える」を開く（ともだちの画面で受け取る） */
export function requestEditProfile() { try { sessionStorage.setItem('edit-profile', '1'); } catch { /* noop */ } }
export function takeEditProfile(): boolean {
  try { const v = sessionStorage.getItem('edit-profile'); sessionStorage.removeItem('edit-profile'); return !!v; } catch { return false; }
}
