/*
 * 運営のチャレンジ（お題）。バックエンドがないので、ここに書いたものを「運営が出したお題」とみなす。
 * docs/01-app-spec.md 5.1
 *  - A 官方照片型（画面上の名前は「おとしもの」：だれかが落とした写真に、こっそり描く。2026-12-05）：つながりの 1 枚目。同じ写真にみんなが描く。いちばん新しく始まったものが「いま」、それより前は「これまで」
 *  - B 主題型：記録の入口。テーマだけ出して、写真は自分で見つけて撮る。参加すると入口が消える
 * 日付は端末のローカル日付で比べる（YYYY-MM-DD、両端を含む）。
 */
import { APP_ENV, STORAGE_PREFIX } from './env';
import { L, t } from '../i18n';
import { PHOTO_ODAI_POINTS, THEME_ODAI_POINTS } from './points';

export type ThemeChallenge = {
  id: string;
  kind: 'theme';
  /** 小さなラベル（例：お正月のお題） */
  label: string;
  /** テーマ（例：ひつじ） */
  theme: string;
  /** 入口の説明 */
  lead: string;
  start: string;
  end: string;
  /** 参加でもらえるシール（config/stickers.ts）とポイント（config/points.ts）。items＝ときどきのおまけ（交換所の id：瓶の色・形、ペンなど） */
  reward: { stickerId: string; points: number; items?: string[] };
};

/** 古い順に書く（期間は重ねない） */
export const THEME_CHALLENGES: ThemeChallenge[] = [
  {
    id: 'theme-2026-xmas-santa',
    kind: 'theme',
    label: t('クリスマスのお題'),
    theme: t('サンタ帽'),
    lead: t('なんにでも、サンタ帽をかぶせよう。見つけて、撮って、なぞったら、帽子を描き足してください。'),
    start: '2026-12-15',
    end: '2026-12-25',
    reward: { stickerId: 'santa', points: THEME_ODAI_POINTS },
  },
  {
    id: 'theme-2027-newyear-hitsuji',
    kind: 'theme',
    label: t('お正月のお題'),
    theme: t('ひつじ'),
    lead: t('どんなひつじでも。身のまわりで見つけて、撮って、なぞってください。'),
    start: '2026-12-29',
    end: '2027-01-07',
    reward: { stickerId: 'hitsuji', points: THEME_ODAI_POINTS },
  },
];

export type PhotoChallenge = {
  id: string;
  kind: 'photo';
  label: string;
  theme: string;
  /** config/samplePhotos.ts の写真（kind: 'odai'） */
  slug: string;
  /** この日から「いまのお題」。次のお題が始まると「これまで」に回る */
  start: string;
  /** 参加でもらえるポイント（config/points.ts）。items＝ときどきのおまけ（交換所の id） */
  reward: { points: number; items?: string[] };
};

/** 古い順に書く */
export const PHOTO_CHALLENGES: PhotoChallenge[] = [
  { id: 'photo-2026-09-mushroom', kind: 'photo', label: t('9月のおとしもの'), theme: t('きのこ'), slug: 'mushroom', start: '2026-09-01', reward: { points: PHOTO_ODAI_POINTS } },
  { id: 'photo-2026-10-manhole', kind: 'photo', label: t('10月のおとしもの'), theme: t('マンホール'), slug: 'manhole', start: '2026-10-01', reward: { points: PHOTO_ODAI_POINTS } },
  { id: 'photo-2026-11-kobu', kind: 'photo', label: t('11月のおとしもの'), theme: L({ ja: '木のこぶ', zh: '脸' }), slug: 'kobu', start: '2026-11-01', reward: { points: PHOTO_ODAI_POINTS } },
  { id: 'photo-2026-12-bubble', kind: 'photo', label: t('12月のおとしもの'), theme: t('こおったシャボン玉'), slug: 'frozen-bubble', start: '2026-12-01', reward: { points: PHOTO_ODAI_POINTS } },
  { id: 'photo-2027-01-mochi', kind: 'photo', label: t('1月のおとしもの'), theme: t('鏡もち'), slug: 'kagami-mochi', start: '2027-01-01', reward: { points: PHOTO_ODAI_POINTS } },
];

const today = (now = new Date()) => now.toLocaleDateString('sv-SE');

/** これまでのお題に、あとから参加するときのポイント（数値は【未定】の仮）。補参加ではポイントはもらえない */
export { MAKEUP_PRICE } from './points';

/** いまの A お題（始まっているうちでいちばん新しいもの） */
export function currentPhotoChallenge(now = new Date()): PhotoChallenge | null {
  const started = PHOTO_CHALLENGES.filter((c) => c.start <= today(now));
  return started[started.length - 1] ?? null;
}

/** これまでのお題（A・B）。新しい順 */
export function pastChallenges(now = new Date()): (PhotoChallenge | ThemeChallenge)[] {
  const cur = currentPhotoChallenge(now);
  const t = today(now);
  const photos = PHOTO_CHALLENGES.filter((c) => c.start <= t && c !== cur);
  const themes = THEME_CHALLENGES.filter((c) => c.end < t);
  return [...photos, ...themes].sort((a, b) => (a.start < b.start ? 1 : -1));
}

/** 別の画面から「記録のお題カードを見せて」と頼む（A のお祝いから B へ） */
const FOCUS_KEY = `${STORAGE_PREFIX}:focus-challenge`;
export function requestChallengeFocus() {
  try { sessionStorage.setItem(FOCUS_KEY, '1'); } catch { /* noop */ }
}
export function takeChallengeFocus(): boolean {
  try {
    const on = sessionStorage.getItem(FOCUS_KEY) === '1';
    sessionStorage.removeItem(FOCUS_KEY);
    return on;
  } catch { return false; }
}

/** 開発版だけ：日付に関係なく次のお題を開催中として扱う（マイページのスイッチ） */
const FORCE_KEY = `${STORAGE_PREFIX}:force-challenge`;
export const canForceChallenge = APP_ENV !== 'prod';
export function isChallengeForced(): boolean {
  if (!canForceChallenge) return false;
  try { return localStorage.getItem(FORCE_KEY) === '1'; } catch { return false; }
}
export function setChallengeForced(on: boolean) {
  try { on ? localStorage.setItem(FORCE_KEY, '1') : localStorage.removeItem(FORCE_KEY); } catch { /* noop */ }
}

/** いま開催中の B 主題型お題（なければ null） */
export function activeThemeChallenge(now = new Date()): ThemeChallenge | null {
  if (isChallengeForced()) return forcedThemeChallenge(now);
  const today = now.toLocaleDateString('sv-SE');
  return THEME_CHALLENGES.find((c) => c.start <= today && today <= c.end) ?? null;
}

/** 開発用スイッチで開催中にするお題：まだ終わっていない最初のもの（なければ最後） */
export function forcedThemeChallenge(now = new Date()): ThemeChallenge | null {
  const d = today(now);
  return THEME_CHALLENGES.find((c) => d <= c.end) ?? THEME_CHALLENGES[THEME_CHALLENGES.length - 1] ?? null;
}
