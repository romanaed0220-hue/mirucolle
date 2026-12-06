/*
 * ローカル保存（localStorage）。スキーマにバージョン番号を持たせ、
 * 構造を変えるときは SCHEMA_VERSION を上げて migrations に変換関数を足す。
 * テスターの既存データを消さないための仕組み（docs/01-app-spec.md 7.3）。
 *
 * 写真などの大きいデータはここに入れない（photos.ts / IndexedDB 側で扱う）。
 */
import { STORAGE_PREFIX } from '../config/env';
import type { PenStyle } from '../lib/pen';

export const SCHEMA_VERSION = 18;

/** 写真上の座標。写真の幅・高さを 1 とした割合（0〜1） */
export type Point = [number, number];

/** 写真に貼ったシール。x, y は中心（写真の幅・高さを 1 とした割合）、s は幅（写真の幅に対する割合）、r は回転（度） */
/** 写真の上のシール。x・y＝中心（0〜1）、s＝写真の幅に対する大きさ、r＝回転（度）、fx・fy＝左右・上下反転（なければ反転なし） */
export interface PlacedSticker { id: string; x: number; y: number; s: number; r: number; fx?: 1; fy?: 1 }

export interface Shape {
  id: string;
  createdAt: string;
  name: string;
  /** IndexedDB の写真キー */
  photoId: string;
  /** 写真の縦横比（幅 / 高さ） */
  aspect: number;
  /** なぞった閉じた輪郭 */
  outline: Point[];
  /** 描き足した線（目・手足など）。1 本ずつの配列 */
  details: Point[][];
  /** 輪郭・描き足した線それぞれのペン（未設定＝くろ・ふつう） */
  outlinePen?: PenStyle;
  detailPens?: PenStyle[];
  /** 写真に貼ったシール（投稿したときに見える） */
  stickers?: PlacedSticker[];
  /** つながりに投稿したときのカードの縁どり（config/shop.ts の id。'' はいつもの。未設定ならもちもので選んだもの） */
  card?: string;
  /** つながりに投稿した日時（ISO）。未投稿なら undefined */
  postedAt?: string;
}

/** つながりで、ほかの人の写真（またはお題）に自分が描いた見え方 */
export interface MyTrace {
  createdAt: string;
  name: string;
  outline: Point[];
  details: Point[][];
  outlinePen?: PenStyle;
  detailPens?: PenStyle[];
}

/** コレクション：形をいくつか選んでテーマをつけ、瓶に入れて発表したもの */
export interface Collection {
  id: string;
  createdAt: string;
  theme: string;
  shapeIds: string[];
  /** 瓶の色（config/bottles.ts の id） */
  bottleId: string;
  /** 瓶の形（config/jars.ts の id）。v15 から */
  jarShape: string;
}

/** チャレンジ（お題）への参加作品。収集とは別に持つ（収集にも入れたら shapeId が入る） */
export interface ChallengeEntry {
  challengeId: string;
  createdAt: string;
  name: string;
  /** IndexedDB の写真キー（B 主題型は自分の写真）。A 官方照片型は収集に入れるまで ''（写真は sampleSlug） */
  photoId: string;
  /** A 官方照片型：運営の写真（config/samplePhotos.ts の slug） */
  sampleSlug?: string;
  aspect: number;
  outline: Point[];
  details: Point[][];
  outlinePen?: PenStyle;
  detailPens?: PenStyle[];
  /** 「収集にも入れる」を選んだときの形の id */
  shapeId?: string;
  /** 収集に入れないまま ENTRY_KEEP_DAYS 日たって、作品（線・名前・自分の写真）を消した。参加したことだけ残る（v17） */
  expired?: boolean;
}

/** 瓶に入ったあめ（type は components/CandyArt の id、from はくれたともだち） */
export interface CandyPiece { id: string; type: string; from?: string }

export interface AppState {
  version: typeof SCHEMA_VERSION;
  /** 初回起動日時（ISO） */
  firstOpenedAt: string;
  /** アプリを開いた日（YYYY-MM-DD、重複なし）。使用記録エクスポート用 */
  openedDays: string[];
  /** 自分の形（新しい順） */
  shapes: Shape[];
  /** つながりの投稿 id → 自分の見え方。これがある投稿は「描いたので、ほかの人の見え方がひらいている」 */
  myTraces: Record<string, MyTrace>;
  /** 発表したコレクション（古い順） */
  collections: Collection[];
  /** これまでに発表した回数（使用記録用。コレクションを消しても減らない。v16 までは瓶の色の解放に使っていた） */
  publishCount: number;
  /** チャレンジへの参加作品（古い順） */
  challengeEntries: ChallengeEntry[];
  /** もらったシールの id（config/stickers.ts） */
  stickers: string[];
  /** ポイント（本人にだけ見える。減らない／期限なし） */
  points: number;
  /** 交換所で交換したもの（シール以外。config/shop.ts の id） */
  owned: string[];
  /** いま使っているきせかえ・カード（未設定＝いつもの） */
  equipped: { theme?: string; card?: string };
  /** ともだち（見本）：みがいた日（瓶のキー → YYYY-MM-DD）、入れたあめ、受け取ったできごと */
  friends: {
    polished: Record<string, string>; given: Record<string, CandyPiece[]>; seen: string[]; candyDay: Record<string, string>;
    /** できごとが届いた自分の瓶（できごとの id → コレクションの id）。おとどけからその瓶を開く */
    eventJar: Record<string, string>;
  };
  /** 自分の瓶に届いて、まだ受け取っていないあめ（コレクションの id → あめ）。瓶をふると受け取る */
  myCandies: Record<string, CandyPiece[]>;
}

const KEY = `${STORAGE_PREFIX}:state`;

// from バージョン → from+1 バージョンへの変換。例：migrations[1] は v1 → v2
const migrations: Record<number, (s: any) => any> = {
  // v2：形（shapes）を追加
  1: (s) => ({ ...s, shapes: [] }),
  // v3：つながりで描いた見え方（myTraces）を追加
  2: (s) => ({ ...s, myTraces: {} }),
  // v4：形に postedAt（つながりへの投稿）を追加。省略可の項目なので既存データはそのまま
  3: (s) => s,
  // v5：コレクション（collections）を追加
  4: (s) => ({ ...s, collections: [] }),
  // v6：発表した回数（publishCount）を追加。今あるコレクションの数から始める
  5: (s) => ({ ...s, publishCount: (s.collections ?? []).length }),
  // v7：チャレンジの参加作品・シール・ポイントを追加
  6: (s) => ({ ...s, challengeEntries: [], stickers: [], points: 0 }),
  // v8：交換したもの・使っているきせかえ／カードを追加
  7: (s) => ({ ...s, owned: [], equipped: {} }),
  // v9：線ごとのペン（outlinePen / detailPens）。省略可なので既存データはそのまま
  8: (s) => s,
  // v10：写真に貼るシール（stickers）とカード（card）。省略可なので既存データはそのまま
  9: (s) => s,
  // v11：A お題の参加作品（sampleSlug）、つながりの見え方にペン。どちらも省略可
  10: (s) => s,
  // v12：ともだち（見本）とあめ
  11: (s) => ({ ...s, friends: { polished: {}, given: {}, seen: [] }, myCandies: {} }),
  // v13：あめはともだち 1 人に 1 日 1 つ（あげた日を覚える）
  12: (s) => ({ ...s, friends: { ...s.friends, candyDay: {} } }),
  // v14：できごとが届いた瓶。あめは「瓶をふって受け取る」に（届いた時点ではポイントなし）
  13: (s) => ({ ...s, friends: { ...s.friends, eventJar: {} } }),
  // v15：瓶の形（jarShape）。今までの瓶はぜんぶ「つぼ」
  14: (s) => ({ ...s, collections: (s.collections ?? []).map((c: any) => ({ ...c, jarShape: 'pot' })) }),
  // v16：瓶の色は「発表した回数で解ける」→「交換所で交換」に。これまでに解けていた色は、交換したもの（owned）として持っておく
  15: (s) => {
    const was = ['peach', 'lemon', 'lilac', 'night'].slice(0, Math.max(0, s.publishCount ?? 0));
    return { ...s, owned: [...(s.owned ?? []), ...was.filter((id) => !(s.owned ?? []).includes(id))] };
  },
  // v17：お題の作品の expired（収集に入れないまま 3 日で消す）。省略可なので既存データはそのまま
  16: (s) => s,
  // v18：きせかえ「たそがれ」を「らくがき帳」に置きかえ（2026-12-06）。持っていた人・使っていた人はそのまま らくがき帳 に
  17: (s) => {
    const owned: string[] = (s.owned ?? []).map((id: string) => (id === 'tasogare' ? 'rakugaki' : id));
    const equipped = s.equipped?.theme === 'tasogare' ? { ...s.equipped, theme: 'rakugaki' } : s.equipped;
    return { ...s, owned: owned.filter((id, i) => owned.indexOf(id) === i), equipped };
  },
};

function initialState(): AppState {
  return { version: SCHEMA_VERSION, firstOpenedAt: new Date().toISOString(), openedDays: [], shapes: [], myTraces: {}, collections: [], publishCount: 0, challengeEntries: [], stickers: [], points: 0, owned: [], equipped: {},
    friends: { polished: {}, given: {}, seen: [], candyDay: {}, eventJar: {} }, myCandies: {} };
}

function migrate(raw: any): AppState {
  let s = raw;
  let v: number = typeof s?.version === 'number' ? s.version : 0;
  if (v > SCHEMA_VERSION) {
    // 新しい版で保存されたデータを古い版で開いた。壊さないようにそのまま使う
    return s as AppState;
  }
  while (v < SCHEMA_VERSION) {
    const step = migrations[v];
    if (!step) throw new Error(`migration v${v} → v${v + 1} がありません`);
    s = step(s);
    v += 1;
    s.version = v;
  }
  return s as AppState;
}

export function loadState(): AppState {
  try {
    const text = localStorage.getItem(KEY);
    if (!text) return initialState();
    return migrate(JSON.parse(text));
  } catch (e) {
    console.error('[storage] 読み込みに失敗。初期状態で起動します', e);
    return initialState();
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.error('[storage] 保存に失敗', e);
  }
}

export function recordOpen(state: AppState): AppState {
  const today = new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD（端末のローカル日付）
  if (state.openedDays.includes(today)) return state;
  return { ...state, openedDays: [...state.openedDays, today] };
}
