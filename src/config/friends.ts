/*
 * ともだち（試作では見本のデータ：仕様 5.4・9）。
 * 瓶の中の形は、サンプル写真に描いた見え方（sampleTraces.json）を使う。
 * ポイントの数値は【未定】の仮。
 */
import { BUNDLED_TRACES } from './feed';
import { SAMPLE_PHOTOS, samplePhotoURL } from './samplePhotos';
import type { Collection, Shape } from '../data/storage';
import { t } from '../i18n';
import type { RemoteFriend } from '../data/remote';

/** サーバーで受け取ったテスターを、見本のともだちと同じ形にする */
export function remoteToFriend(rf: RemoteFriend): Friend {
  return {
    id: rf.friendId, name: rf.name, color: rf.color, real: true,
    jars: rf.jars.map((j) => {
      const src: Record<string, string> = {};
      const shapes: Shape[] = j.shapes.map((sh) => {
        const id = `${rf.friendId}-${sh.clientId}`;
        src[id] = sh.photoUrl;
        return { id, createdAt: '', name: sh.name, photoId: '', aspect: sh.aspect, outline: sh.trace.outline, details: sh.trace.details, outlinePen: sh.trace.outlinePen, detailPens: sh.trace.detailPens };
      });
      return { theme: j.theme, bottleId: j.bottleId, jarShape: j.jarShape, shapes: [], real: { clientId: j.clientId, shapes, src } };
    }),
  };
}

export { POLISH_POINTS, CANDY_POINTS } from './points';

export type FriendJar = {
  theme: string; bottleId: string; jarShape: string;
  shapes: string[] /* 見本：slug（その写真の 1 つめの見え方） */;
  /** 本物のともだち（テスト用サーバー）の瓶：瓶の id と、中の形・写真 */
  real?: { clientId: string; shapes: Shape[]; src: Record<string, string> };
};
/** real：テスト用サーバーのほかのテスター（id はサーバーの friendId） */
export type Friend = { id: string; name: string; color: string; jars: FriendJar[]; real?: boolean };

export const FRIENDS: Friend[] = [
  { id: 'mio', name: t('みお'), color: '#FF8FB1', jars: [
    { theme: t('まいにちの顔'), bottleId: 'soda', jarShape: 'pot', shapes: ['faucet', 'socket', 'egg', 'hanger'] },
    { theme: t('そらのいきもの'), bottleId: 'lilac', jarShape: 'maru', shapes: ['cloud-dolphin', 'cloud-shark', 'cirrus'] },
  ] },
  { id: 'yu', name: t('ゆう'), color: '#3DCCC7', jars: [
    { theme: t('木のなかま'), bottleId: 'lemon', jarShape: 'flask', shapes: ['rings', 'bark-eye', 'rock-bear'] },
  ] },
  { id: 'sora', name: t('そら'), color: '#B79CFF', jars: [
    { theme: t('ふしぎなもの'), bottleId: 'peach', jarShape: 'vase', shapes: ['lorry', 'cloud-heart', 'foxglove'] },
  ] },
];

/**
 * 「きょうの瓶」：その日くもる瓶で、あめもこの瓶にだけ入る（あめが散らばらないように）。
 * 1 人につき 1 日 1 つ。名前と日付から決まるので 1 日のあいだは同じで、日によって変わる
 */
export function todayJarIndex(owner: string, count: number, day = new Date().toLocaleDateString('sv-SE')): number {
  if (count <= 0) return -1;
  let h = 0;
  for (const ch of `${owner}:${day}`) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h) % count;
}
export const dustyJarIndex = (f: Friend) => todayJarIndex(f.id, f.jars.length);

/** 瓶をひとつ区別するキー */
export const jarKey = (f: Friend, i: number) => `${f.id}:${f.jars[i]?.real?.clientId ?? i}`;

/** ともだちの瓶を、自分の瓶と同じ形（Collection＋Shape）にする。写真は運営の見本 */
export function friendJar(f: Friend, i: number): { collection: Collection; shapes: Shape[]; src: Record<string, string> } {
  const jar = f.jars[i];
  if (jar.real) {
    return { collection: { id: jarKey(f, i), createdAt: '', theme: jar.theme, shapeIds: jar.real.shapes.map((s) => s.id), bottleId: jar.bottleId, jarShape: jar.jarShape }, shapes: jar.real.shapes, src: jar.real.src };
  }
  const src: Record<string, string> = {};
  const shapes: Shape[] = [];
  for (const slug of jar.shapes) {
    const tr = BUNDLED_TRACES[slug]?.[0];
    const p = SAMPLE_PHOTOS.find((x) => x.slug === slug);
    if (!tr || !p) continue;
    const id = `${f.id}-${slug}`;
    src[id] = samplePhotoURL(slug);
    shapes.push({ id, createdAt: '', name: tr.name, photoId: '', aspect: p.aspect, outline: tr.outline, details: tr.details, outlinePen: tr.outlinePen, detailPens: tr.detailPens });
  }
  return { collection: { id: jarKey(f, i), createdAt: '', theme: jar.theme, shapeIds: shapes.map((s) => s.id), bottleId: jar.bottleId, jarShape: jar.jarShape }, shapes, src };
}

/** ともだちから自分へのできごと（見本）。初めて開いた日から day 日後に届く */
export type FriendEvent = { id: string; friend: string; kind: 'candy' | 'polish'; candy?: string; day: number };
export const FRIEND_EVENTS: FriendEvent[] = [
  { id: 'ev-1', friend: 'mio', kind: 'candy', candy: 'pink', day: 0 },
  { id: 'ev-2', friend: 'yu', kind: 'polish', day: 1 },
  { id: 'ev-3', friend: 'sora', kind: 'candy', candy: 'star', day: 2 },
  { id: 'ev-4', friend: 'mio', kind: 'polish', day: 3 },
  { id: 'ev-5', friend: 'yu', kind: 'candy', candy: 'pop', day: 4 },
];
export const friendById = (id: string) => FRIENDS.find((f) => f.id === id);
