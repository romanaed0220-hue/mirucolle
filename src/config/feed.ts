/*
 * つながりのフィード（テスト用の預置データ）。
 * バックエンドがないので、「ほかの人の写真」と「ほかの人の見え方」はここで模擬する（docs/01-app-spec.md 7.3）。
 * 写真は public/samples/ の仮イラスト。本物の写真に差し替えるときは photo と aspect を変えるだけでよい。
 * 座標は写真の幅・高さを 1 とした割合。
 *
 * カードは 3 種類：
 * - view：だれかが描いた形をそのまま見る（大部分はこれ）
 * - ask ：「先に描く、それから見る」。描くまでは写真と問いかけだけ（ときどき混ざる）
 * - odai：今月のお題。いつも 1 枚目。ask と同じく、描くとほかの人の見え方がひらく
 * - pick：月間ピックアップ。ふつうのカードにまぎれて 1 枚（めくって出てきたときだけ虹の縁）
 * - promo：開催中でまだ参加していない B お題のお知らせ。ランダムな位置に 1 枚（ConnectScreen が入れる）
 */
import type { PlacedSticker, Point } from '../data/storage';
import type { PenStyle } from '../lib/pen';

export type SampleTrace = { id: string; name: string; outline: Point[]; details: Point[][]; outlinePen?: PenStyle; detailPens?: PenStyle[] };

type Base = { id: string; photo: string; aspect: number };
export type ViewItem = Base & {
  kind: 'view';
  trace: SampleTrace;
  /** 自分が投稿した形のとき：写真は IndexedDB のこのキー（photo は空） */
  ownPhotoId?: string;
  /** 自分の投稿：写真に貼ったシールと、カードの縁どり（'' はいつもの） */
  stickers?: PlacedSticker[];
  card?: string;
};
export type AskItem = Base & { kind: 'ask'; traces: SampleTrace[] };
export type OdaiItem = Base & { kind: 'odai'; odaiTitle: string; traces: SampleTrace[]; challengeId: string };
/** 月間ピックアップ（config/pickup.ts）。traces[0] がさいしょの見え方 */
export type PickItem = Base & { kind: 'pick'; month: string; traces: SampleTrace[] };
/** B お題のお知らせ（参加していないときだけ） */
export type PromoItem = Base & { kind: 'promo'; challengeId: string };
export type FeedItem = ViewItem | AskItem | OdaiItem | PickItem | PromoItem;

import { SAMPLE_PHOTOS, samplePhotoURL } from './samplePhotos';
import { currentPhotoChallenge } from './challenges';
import bundled from './sampleTraces.json';
import { t } from '../i18n';

/** 写真の slug → 見え方。sampleTraces.json（書き出したものを入れる）＋ 開発版でその場で描いたもの */
export type TraceBook = Record<string, SampleTrace[]>;

// JSON は [x, y] を Point と推論できないので unknown 経由。見え方の名前は表示言語に（i18n の辞書）
export const BUNDLED_TRACES: TraceBook = Object.fromEntries(
  Object.entries(bundled as unknown as TraceBook).map(([slug, list]) => [slug, list.map((tr) => ({ ...tr, name: t(tr.name) }))]),
);

/** 先に描くカードを何枚おきに混ぜるか（ほとんどは見るだけ：仕様 2） */
const ASK_EVERY = 4;

/**
 * つながりの並び。お題がいつも先頭。
 *  - view：見え方 1 つにつき 1 枚。同じ写真の 2 つめ以降は後ろに回す。まだ見え方がない写真は出さない
 *  - ask / odai：その写真の見え方を全部まとめて、描いたあとにひらく。ask は見るだけの間に間隔をあけて混ぜる
 *  - 同じ id の見え方は 1 つだけ（書き出して取り込んだものが、開発版の手元にも残っているとき）
 */
export function buildFeed(extra: TraceBook = {}): FeedItem[] {
  const tracesOf = (slug: string) => {
    const list = [...(BUNDLED_TRACES[slug] ?? []), ...(extra[slug] ?? [])];
    return list.filter((t, i) => list.findIndex((u) => u.id === t.id) === i);
  };
  const head: FeedItem[] = [], views: FeedItem[] = [], later: FeedItem[] = [], asks: FeedItem[] = [];
  for (const p of SAMPLE_PHOTOS) {
    const base = { photo: samplePhotoURL(p.slug), aspect: p.aspect };
    const traces = tracesOf(p.slug);
    if (p.kind === 'odai') continue; // A お題の写真は下で、いまのお題だけ先頭に
    if (p.kind === 'ask') asks.push({ ...base, id: `a-${p.slug}`, kind: 'ask', traces });
    else traces.forEach((t, i) => (i === 0 ? views : later).push({ ...base, id: `v-${p.slug}-${t.id}`, kind: 'view', trace: t }));
  }
  // 見るだけ ASK_EVERY 枚ごとに、先に描くを 1 枚
  const cur = currentPhotoChallenge();
  const curPhoto = cur && SAMPLE_PHOTOS.find((p) => p.slug === cur.slug);
  if (cur && curPhoto) {
    head.push({
      photo: samplePhotoURL(cur.slug), aspect: curPhoto.aspect, id: `odai-${cur.slug}`, kind: 'odai',
      odaiTitle: `${cur.label}：${cur.theme}`, traces: tracesOf(cur.slug), challengeId: cur.id,
    });
  }
  const rest = [...views, ...later];
  const out: FeedItem[] = [...head];
  rest.forEach((v, i) => {
    out.push(v);
    if ((i + 1) % ASK_EVERY === 0 && asks.length) out.push(asks.shift()!);
  });
  return [...out, ...asks];
}
