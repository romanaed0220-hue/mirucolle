/*
 * 月間ピックアップ（仕様 5.3）。その月に「いちばん多くの人がなぞりなおした」1 枚。
 * 見ているのは「どれだけいろんな見え方を引き出したか」で、うまさではない。数字はどこにも出さない。
 *
 * バックエンドがないので、テスト中は次のように模擬する：
 *  - 今月：つながりのサンプル写真のうち、見え方（sampleTraces.json ＋開発版で描いたもの）がいちばん多い写真。
 *    同じ数なら月ごとに決まった 1 枚（毎回変わらない）
 *  - 先月まで：PAST_PICKUPS に書いたもの（月のふりかえりに出す）
 * 対象：日常の投稿。A お題の写真は入れない。B 主題型の作品は入れる【2026-12-03 用户决定】
 *   （B のほかの人の作品はまだ模擬データがないので、いまは実質サンプル写真だけ）
 */
import { BUNDLED_TRACES, type SampleTrace, type TraceBook } from './feed';
import { SAMPLE_PHOTOS } from './samplePhotos';

/** B 主題型の作品も選ぶ対象にする */
export const PICKUP_INCLUDES_THEME = true;

/** 先月までのピックアップ（模擬）。新しい月を上に足す */
export const PAST_PICKUPS: { month: string; slug: string }[] = [
  { month: '2026-11', slug: 'faucet' },
  { month: '2026-10', slug: 'cloud-dolphin' },
];

export type Pickup = { month: string; slug: string; aspect: number; traces: SampleTrace[] };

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

/** その月のピックアップ。決まらないとき（見え方のある写真がない）は null */
export function pickupFor(month: string, extra: TraceBook = {}): Pickup | null {
  const past = PAST_PICKUPS.find((p) => p.month === month);
  const make = (slug: string): Pickup | null => {
    const photo = SAMPLE_PHOTOS.find((p) => p.slug === slug);
    const traces = tracesOf(slug, extra);
    return photo && traces.length ? { month, slug, aspect: photo.aspect, traces } : null;
  };
  if (past) return make(past.slug);
  // 今月：A お題の写真は入れない。先月までに選ばれた写真も入れない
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
export function allPickups(extra: TraceBook = {}): Pickup[] {
  const months = [monthStr(), ...PAST_PICKUPS.map((p) => p.month)];
  return [...new Set(months)].map((m) => pickupFor(m, extra)).filter((p): p is Pickup => !!p);
}
