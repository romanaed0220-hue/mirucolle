/*
 * 月間ピックアップ（仕様 5.3）。その月に「見た人がいちばんなぞりたくなった」1 枚。
 * 見ているのは「どれだけいろんな見え方を引き出したか」で、うまさではない。数字はどこにも出さない。
 *
 * 選び方（2026-12-07 用户定）：今月のテスターの投稿のうち、「なぞった人 ÷ 見た人」がいちばん高いもの。
 *  - 見た人・なぞった人は端末で数える（投稿した人は入れない。1 人が何回なぞっても 1）
 *  - 見た人が少ないうちは当てにならないので、どの投稿も「PRIOR_VIEWS 人が見て、全体の平均の割合でなぞった」ことにしてから足す
 *  - 見た人が MIN_VIEWS 人に満たない投稿は入れない。候補がなければ、ピックアップは出さない
 *  - 何回なぞられたか（回数）で選ばないのは、どれが「先に描く」カードになるかで回数が大きく変わるため
 * サーバーが「見た人の数」を返さないあいだ（docs/07 第 12 節の前）と、先月までは、以前の模擬：
 *  - 今月：つながりのサンプル写真のうち、見え方がいちばん多い写真。同じ数なら月ごとに決まった 1 枚
 *  - 先月まで：PAST_PICKUPS
 * 対象：日常の投稿。A お題の写真は入れない。B 主題型の作品は入れる【2026-12-03 用户决定】
 */
import { BUNDLED_TRACES, fromRemote, type SampleTrace, type TraceBook } from './feed';
import { SAMPLE_PHOTOS, samplePhotoURL } from './samplePhotos';
import type { RemoteFeed } from '../data/remote';

/** B 主題型の作品も選ぶ対象にする */
export const PICKUP_INCLUDES_THEME = true;
const PRIOR_VIEWS = 5;
const MIN_VIEWS = 3;

/** 先月までのピックアップ（模擬）。新しい月を上に足す */
export const PAST_PICKUPS: { month: string; slug: string }[] = [
  { month: '2026-11', slug: 'faucet' },
  { month: '2026-10', slug: 'cloud-dolphin' },
];

/** photoKey：その写真に描いた形をまとめる名前（sample:<slug> か post:<id>） */
export type Pickup = { month: string; photo: string; photoKey: string; aspect: number; traces: SampleTrace[] };

/** 'YYYY-MM'（端末の時刻で） */
export const monthStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** 「2026年12月」 */
export const monthLabel = (m: string) => `${Number(m.slice(0, 4))}年${Number(m.slice(5))}月`; // 中国語でも同じ書き方

function tracesOf(slug: string, extra: TraceBook): SampleTrace[] {
  const list = [...(BUNDLED_TRACES[slug] ?? []), ...(extra[slug] ?? [])];
  return list.filter((t, i) => list.findIndex((u) => u.id === t.id) === i);
}

function hash(s: string): number {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** サーバーが「見た人の数」を返しているか */
const hasViews = (feed: RemoteFeed | null | undefined): feed is RemoteFeed => !!feed && feed.posts.some((p) => typeof p.viewers === 'number');

/** 今月のテスターの投稿から選ぶ。候補がなければ null */
function fromPosts(month: string, feed: RemoteFeed): Pickup | null {
  const cands = feed.posts
    .filter((p) => monthStr(new Date(p.createdAt)) === month && (p.viewers ?? 0) >= MIN_VIEWS)
    .map((p) => ({ p, rows: feed.traces[`post:${p.id}`] ?? [], v: p.viewers ?? 0 }));
  if (!cands.length) return null;
  const allV = cands.reduce((n, c) => n + c.v, 0);
  const allT = cands.reduce((n, c) => n + Math.min(c.rows.length, c.v), 0);
  const base = allV ? allT / allV : 0;
  const score = (c: (typeof cands)[number]) => (Math.min(c.rows.length, c.v) + PRIOR_VIEWS * base) / (c.v + PRIOR_VIEWS);
  const best = Math.max(...cands.map(score));
  const top = cands.filter((c) => score(c) >= best - 1e-9);
  const { p, rows } = top[hash(month) % top.length];
  return {
    month, photo: p.photoUrl, photoKey: `post:${p.id}`, aspect: p.aspect,
    traces: [fromRemote(p.id, p.trace), ...rows.map((r) => fromRemote(r.id, r.trace))],
  };
}

/** その月のピックアップ。決まらないときは null */
export function pickupFor(month: string, extra: TraceBook = {}, feed?: RemoteFeed | null): Pickup | null {
  const past = PAST_PICKUPS.find((p) => p.month === month);
  const make = (slug: string): Pickup | null => {
    const photo = SAMPLE_PHOTOS.find((p) => p.slug === slug);
    const traces = tracesOf(slug, extra);
    return photo && traces.length ? { month, photo: samplePhotoURL(slug), photoKey: `sample:${slug}`, aspect: photo.aspect, traces } : null;
  };
  if (past) return make(past.slug);
  if (month === monthStr() && hasViews(feed)) return fromPosts(month, feed);
  // 以前の模擬：A お題の写真は入れない。先月までに選ばれた写真も入れない
  const used = new Set(PAST_PICKUPS.map((p) => p.slug));
  const cands = SAMPLE_PHOTOS
    .filter((p) => p.kind !== 'odai' && !used.has(p.slug))
    .map((p) => ({ slug: p.slug, n: tracesOf(p.slug, extra).length }))
    .filter((c) => c.n > 0);
  if (!cands.length) return null;
  const most = Math.max(...cands.map((c) => c.n));
  const top = cands.filter((c) => c.n === most);
  return make(top[hash(month) % top.length].slug);
}

/** 月のふりかえり：今月から古い順に */
export function allPickups(extra: TraceBook = {}, feed?: RemoteFeed | null): Pickup[] {
  const months = [monthStr(), ...PAST_PICKUPS.map((p) => p.month)];
  return [...new Set(months)].map((m) => pickupFor(m, extra, feed)).filter((p): p is Pickup => !!p);
}
