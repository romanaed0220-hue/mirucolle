// アプリ全体の状態。画面をまたいで共有し、変更のたびに localStorage へ保存する。
import { useEffect, useState } from 'preact/hooks';
import { newId } from '../lib/path';
import { samplePhotoURL } from '../config/samplePhotos';
import { deletePhoto, savePhoto } from './photos';
import { loadState, recordOpen, saveState, type AppState, type CandyPiece, type ChallengeEntry, type Collection, type MyTrace, type Shape } from './storage';
import { logEvent } from './events';
import { todayJarIndex } from '../config/friends';
import { CANDY_POINTS, POLISH_POINTS, RECORD_DAILY, RECORD_POINTS, TRACE_DAILY, TRACE_POINTS } from '../config/points';
import { isConnected, queuePost, queueUnpost, receiveRemoteEvents, scheduleJarSync } from './remote';

const todayStr = () => new Date().toLocaleDateString('sv-SE');

let state: AppState = recordOpen(loadState());
saveState(state);

const listeners = new Set<(s: AppState) => void>();

function update(next: AppState) {
  state = next;
  saveState(state);
  listeners.forEach((l) => l(state));
}

/** いまの状態（画面の外から読むとき） */
export const getState = () => state;

export function useAppState(): AppState {
  const [s, setS] = useState(state);
  useEffect(() => {
    listeners.add(setS);
    setS(state);
    return () => { listeners.delete(setS); };
  }, []);
  return s;
}

/** 直前に保存した形の id（収集で「いま来た」演出に使う）。一度読んだら消える */
let lastAddedId: string | null = null;
export function takeLastAddedId() {
  const id = lastAddedId;
  lastAddedId = null;
  return id;
}

const isToday = (iso: string) => new Date(iso).toLocaleDateString('sv-SE') === todayStr();

/** 記録を保存する。もらえたポイントを返す（1 日 RECORD_DAILY 枚目まで。config/points.ts） */
export function addShape(shape: Shape): number {
  lastAddedId = shape.id;
  const earn = state.shapes.filter((s) => isToday(s.createdAt)).length < RECORD_DAILY ? RECORD_POINTS : 0;
  update({ ...state, shapes: [shape, ...state.shapes], points: state.points + earn });
  return earn;
}

/** つながりで描いた見え方を残す。earn＝ほかの人の写真に先に描いた（1 日 TRACE_DAILY 回目までポイント。お題はお題のほうでもらう） */
export function setMyTrace(postId: string, trace: MyTrace, earn = false) {
  const first = !state.myTraces[postId];
  const n = Object.values(state.myTraces).filter((m) => isToday(m.createdAt)).length;
  const add = earn && first && n < TRACE_DAILY ? TRACE_POINTS : 0;
  update({ ...state, myTraces: { ...state.myTraces, [postId]: trace }, points: state.points + add });
}

/** 形の名前を変える（線や写真は変えない） */
export function renameShape(shapeId: string, name: string) {
  const n = name.trim();
  if (!n) return;
  logEvent('rename');
  update({ ...state, shapes: state.shapes.map((s) => (s.id === shapeId ? { ...s, name: n } : s)) });
  scheduleJarSync(getState);
}

/**
 * 形を消す（仕様 4.1「删除形」）：収集とすべての瓶から外し、写真も消す。投稿していたら取り消す。
 * お題の作品が同じ写真を使っていれば写真は残し、「収集に入れた」印だけ外す。ポイントはそのまま
 */
export function deleteShape(shapeId: string) {
  const sh = state.shapes.find((s) => s.id === shapeId);
  if (!sh) return;
  logEvent('shape_delete');
  if (sh.postedAt) queueUnpost(shapeId);
  const entries = state.challengeEntries.map((e) => (e.shapeId === shapeId ? { ...e, shapeId: undefined } : e));
  if (sh.photoId && !entries.some((e) => e.photoId === sh.photoId)) void deletePhoto(sh.photoId).catch(() => { /* noop */ });
  update({
    ...state,
    shapes: state.shapes.filter((s) => s.id !== shapeId),
    collections: state.collections.map((c) => (c.shapeIds.includes(shapeId) ? { ...c, shapeIds: c.shapeIds.filter((id) => id !== shapeId) } : c)),
    challengeEntries: entries,
  });
  scheduleJarSync(getState);
}

/** 形をつながりに投稿する／取り消す */
export function setPosted(shapeId: string, posted: boolean) {
  logEvent(posted ? 'post' : 'unpost');
  // テスト用サーバーにつながる端末なら、ほかのテスターにも見えるように送る（仕様 7.3）
  const sh = state.shapes.find((s) => s.id === shapeId);
  if (sh && posted) {
    queuePost({ shapeId, photoId: sh.photoId, aspect: sh.aspect, createdAt: new Date().toISOString(),
      trace: { name: sh.name, outline: sh.outline, details: sh.details, outlinePen: sh.outlinePen, detailPens: sh.detailPens },
      stickers: sh.stickers ?? [], card: sh.card ?? '' });
  } else if (!posted) queueUnpost(shapeId);
  update({
    ...state,
    shapes: state.shapes.map((s) => (s.id === shapeId ? { ...s, postedAt: posted ? new Date().toISOString() : undefined } : s)),
  });
}

export function addCollection(c: Collection) {
  logEvent('collection_create', String(c.shapeIds.length));
  update({ ...state, collections: [...state.collections, c], publishCount: state.publishCount + 1 });
  scheduleJarSync(getState);
  // はじめての瓶：待っていたあめを、すぐこの瓶に受け取る
  if (state.collections.length === 1) receiveFriendEvents();
}

/** コレクション（瓶）を消す。中の形そのものは収集に残る */
export function deleteCollection(collectionId: string) {
  update({ ...state, collections: state.collections.filter((c) => c.id !== collectionId) });
  scheduleJarSync(getState);
}

export type CollectionPatch = { theme: string; shapeIds: string[]; bottleId: string; jarShape: string };

/** コレクション（瓶）を編集する：テーマ・中身の形・瓶の形と色 */
export function updateCollection(collectionId: string, patch: CollectionPatch) {
  update({
    ...state,
    collections: state.collections.map((c) => (c.id === collectionId ? { ...c, ...patch } : c)),
  });
  scheduleJarSync(getState);
}

/** チャレンジに参加する：作品を残し、シールとポイントを受け取る */
export function joinChallenge(entry: ChallengeEntry, reward: { stickerId?: string; points: number; items?: string[] }) {
  logEvent('challenge_join', entry.challengeId);
  const gifts = (reward.items ?? []).filter((id) => !state.owned.includes(id));
  update({
    ...state,
    owned: gifts.length ? [...state.owned, ...gifts] : state.owned,
    challengeEntries: [...state.challengeEntries, entry],
    stickers: reward.stickerId && !state.stickers.includes(reward.stickerId) ? [...state.stickers, reward.stickerId] : state.stickers,
    points: state.points + reward.points,
  });
}

/** 収集に入れていないお題の作品を残しておく日数（2026-12-05 用户定） */
export const ENTRY_KEEP_DAYS = 3;
const DAY_MS = 86400000;

/** 収集に入れていない、まだ消えていないお題の作品 */
export const pendingEntries = (s: AppState) => s.challengeEntries.filter((e) => !e.shapeId && !e.expired);

/**
 * 収集に入れないまま ENTRY_KEEP_DAYS 日たったお題の作品を消す（起動時）。
 * 線・名前・自分の写真を消し、参加したことだけ残す（入口がまた出たり、二重に参加したりしないように）。
 * A お題はつながりのカードに残っている自分の線も消す（カードはひらいたまま）
 */
function expireEntries() {
  const now = Date.now();
  const old = pendingEntries(state).filter((e) => now - new Date(e.createdAt).getTime() >= ENTRY_KEEP_DAYS * DAY_MS);
  if (!old.length) return;
  const ids = new Set(old.map((e) => e.challengeId));
  const myTraces = { ...state.myTraces };
  for (const e of old) {
    if (e.photoId) deletePhoto(e.photoId).catch(() => {});
    const key = e.sampleSlug ? `odai-${e.sampleSlug}` : '';
    if (key && myTraces[key]) myTraces[key] = { ...myTraces[key], name: '', outline: [], details: [], outlinePen: undefined, detailPens: undefined };
  }
  update({
    ...state,
    myTraces,
    challengeEntries: state.challengeEntries.map((e) => (ids.has(e.challengeId)
      ? { challengeId: e.challengeId, createdAt: e.createdAt, name: '', photoId: '', sampleSlug: e.sampleSlug, aspect: e.aspect, outline: [], details: [], expired: true }
      : e)),
  });
  logEvent('entry_expire', String(old.length));
}
expireEntries();

/** 開発用：お題への参加をなかったことにする（入口がまた出る）。もらったシール・ポイントと、収集に入れた形はそのまま */
export function resetChallengeEntry(challengeId: string) {
  if (!state.challengeEntries.some((e) => e.challengeId === challengeId)) return;
  update({ ...state, challengeEntries: state.challengeEntries.filter((e) => e.challengeId !== challengeId) });
}

/**
 * 参加作品を収集にも入れる（写真は同じものを使う）。
 * A お題の写真は運営のものなので、ここで取ってきて端末に保存してから形にする
 */
export async function copyEntryToCollect(challengeId: string): Promise<string | null> {
  const entry = state.challengeEntries.find((e) => e.challengeId === challengeId);
  if (!entry || entry.expired || entry.shapeId) return entry?.shapeId ?? null;
  let photoId = entry.photoId;
  if (!photoId && entry.sampleSlug) {
    const blob = await (await fetch(samplePhotoURL(entry.sampleSlug))).blob();
    photoId = newId();
    await savePhoto(photoId, blob);
  }
  const shape: Shape = {
    id: newId(), createdAt: new Date().toISOString(), name: entry.name, photoId,
    aspect: entry.aspect, outline: entry.outline, details: entry.details,
    outlinePen: entry.outlinePen, detailPens: entry.detailPens,
  };
  lastAddedId = shape.id;
  update({
    ...state,
    shapes: [shape, ...state.shapes],
    challengeEntries: state.challengeEntries.map((e) => (e.challengeId === challengeId ? { ...e, shapeId: shape.id, photoId } : e)),
  });
  return shape.id;
}

/** 交換所でポイントと交換する。シールは stickers に、それ以外は owned に入る。足りなければ false */
export function exchange(item: { id: string; category: string; price: number }): boolean {
  if (state.points < item.price) return false;
  const isSticker = item.category === 'sticker';
  if (isSticker ? state.stickers.includes(item.id) : state.owned.includes(item.id)) return false;
  logEvent('exchange', item.id);
  update({
    ...state,
    points: state.points - item.price,
    stickers: isSticker ? [...state.stickers, item.id] : state.stickers,
    owned: isSticker ? state.owned : [...state.owned, item.id],
  });
  return true;
}

/** きせかえ・カードを使う（undefined でいつものに戻す） */
export function equip(slot: 'theme' | 'card', id: string | undefined) {
  update({ ...state, equipped: { ...state.equipped, [slot]: id } });
}

/** ともだちの瓶をきょうみがいたか */
export const polishedToday = (key: string) => state.friends.polished[key] === todayStr();

/** ともだちの瓶をみがいた（1 日 1 回、みがいた人にポイント） */
export function polishFriendJar(key: string): boolean {
  if (polishedToday(key)) return false;
  logEvent('polish');
  update({
    ...state,
    points: state.points + POLISH_POINTS,
    friends: { ...state.friends, polished: { ...state.friends.polished, [key]: todayStr() } },
  });
  return true;
}

/** きょうこのともだちにあめをあげたか（1 人に 1 日 1 つ） */
export const gaveCandyToday = (friendId: string) => state.friends.candyDay[friendId] === todayStr();

/** ともだちの瓶にあめを入れる（ポイントはもらった人に入る：仕様 5.4）。1 人に 1 日 1 つ */
export function giveCandy(friendId: string, key: string, type: string): boolean {
  if (gaveCandyToday(friendId)) return false;
  logEvent('candy_give');
  const list = state.friends.given[key] ?? [];
  update({
    ...state,
    friends: {
      ...state.friends,
      given: { ...state.friends.given, [key]: [...list, { id: newId(), type }] },
      candyDay: { ...state.friends.candyDay, [friendId]: todayStr() },
    },
  });
  return true;
}

/** 自分の「きょうの瓶」（ともだちのあめ・みがきが届く瓶）。瓶がなければ null */
export function myTodayJar(): Collection | null {
  const i = todayJarIndex('me', state.collections.length);
  return i >= 0 ? state.collections[i] : null;
}

/**
 * ともだちからのできごとを受け取る。あめは自分の「きょうの瓶」に入って待っている（瓶をふると受け取ってポイント）。
 * 瓶がまだなければ、瓶ができるまで待つ
 */
export function receiveFriendEvents() {
  // テスト用サーバーにつながる端末だけ（見本のともだちは削除：仕様 5.4）
  if (isConnected()) void receiveRemoteEvents(deliverRemoteEvent);
}

/** 本物のともだちからのできごとを、自分の「きょうの瓶」に届ける。瓶がまだなければ false（あとでもう一度） */
function deliverRemoteEvent(e: { id: string; kind: 'polish' | 'candy'; candy?: string; from: string }): boolean {
  if (state.friends.seen.includes(e.id)) return true;
  const jar = myTodayJar();
  // 瓶がまだない：みがきは知らせだけ受け取る。あめは瓶ができるまでサーバーで待つ（おとどけには出る）
  if (!jar) {
    if (e.kind !== 'polish') return false;
    update({ ...state, friends: { ...state.friends, seen: [...state.friends.seen, e.id] } });
    return true;
  }
  const myCandies = e.kind === 'candy'
    ? { ...state.myCandies, [jar.id]: [...(state.myCandies[jar.id] ?? []), { id: newId(), type: e.candy ?? 'pink', from: e.from } as CandyPiece] }
    : state.myCandies;
  update({ ...state, myCandies, friends: { ...state.friends, seen: [...state.friends.seen, e.id], eventJar: { ...state.friends.eventJar, [e.id]: jar.id } } });
  return true;
}

/** 瓶をふって、届いているあめを全部受け取る。受け取った数を返す */
export function collectCandies(collectionId: string): number {
  const n = (state.myCandies[collectionId] ?? []).length;
  if (!n) return 0;
  logEvent('candy_collect', String(n));
  update({ ...state, points: state.points + n * CANDY_POINTS, myCandies: { ...state.myCandies, [collectionId]: [] } });
  return n;
}

/** 別の画面から「この瓶を開いて」と頼む（おとどけ → 収集） */
const OPEN_JAR_KEY = 'open-jar';
const CREATE_JAR_KEY = 'mirucolle:create-jar';
/** おとどけの「瓶をつくる」から：収集を開いたら、すぐ瓶をつくる画面に */
export function requestCreateJar() { try { sessionStorage.setItem(CREATE_JAR_KEY, '1'); } catch { /* noop */ } }
export function takeCreateJar(): boolean {
  try { const v = sessionStorage.getItem(CREATE_JAR_KEY); sessionStorage.removeItem(CREATE_JAR_KEY); return !!v; } catch { return false; }
}

export function requestOpenJar(id: string) {
  try { sessionStorage.setItem(OPEN_JAR_KEY, id); } catch { /* noop */ }
}
export function takeOpenJar(): string | null {
  try {
    const id = sessionStorage.getItem(OPEN_JAR_KEY);
    sessionStorage.removeItem(OPEN_JAR_KEY);
    return id;
  } catch { return null; }
}
