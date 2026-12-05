/*
 * アプリの中のアンケート（docs/06-user-test-survey.md）。テストの最後に 1 回。
 * 送ると、使用記録といっしょにテスト用サーバーへ（仕様 7.3）。
 */
import { STORAGE_PREFIX } from './env';
import { t } from '../i18n';

export type SurveyQ =
  | { id: string; kind: 'choice'; q: string; options: string[] }
  | { id: string; kind: 'multi'; q: string; options: string[] }
  | { id: string; kind: 'scale'; q: string }
  | { id: string; kind: 'text'; q: string; optional?: boolean };

/** 回答の値は日本語の選択肢（言語によらず同じ値で集計できるように）。画面では t() で表示 */
export const SURVEY: SurveyQ[] = [
  { id: 'age', kind: 'choice', q: '年代', options: ['10代', '20代', '30代', '40代以上'] },
  { id: 'sns_time', kind: 'choice', q: '1 日に SNS を見るおおよその時間', options: ['30分未満', '30分〜1時間', '1〜2時間', '2〜3時間', '3時間以上'] },
  { id: 'sns_tired', kind: 'scale', q: 'ふだん、SNS を見ていて疲れると感じることがある' },
  { id: 'trace_easy', kind: 'scale', q: '写真を指でなぞる操作はわかりやすかった' },
  { id: 'stuck', kind: 'scale', q: '「何に見えるか」思いつかなくて、手が止まったことがあった' },
  { id: 'draw_first', kind: 'scale', q: '先に自分で描いてから、ほかの人の見え方を見る流れは自然だった' },
  { id: 'compare', kind: 'scale', q: 'ほかの人の作品と比べて、うまい・へたが気になった' },
  { id: 'see_more', kind: 'scale', q: '使っているあいだ、身のまわりのものが何かに見えることが増えた' },
  { id: 'continue', kind: 'scale', q: 'テストが終わっても、使い続けたい' },
  { id: 'reopen', kind: 'multi', q: '「また開こう」と思ったきっかけ（いくつでも）', options: [
    '何かに見えるものを見つけた', '小さな目標', 'おとしもの・お題', 'ほかの人の見え方が見たかった',
    'ともだちからのおとどけ', '集めた形や瓶を見たくなった', '特になかった',
  ] },
  { id: 'best_find', kind: 'text', q: 'いちばん印象に残った「見つけたもの」', optional: true },
  { id: 'hard', kind: 'text', q: 'わかりにくかった・使いにくかったところ', optional: true },
  { id: 'other', kind: 'text', q: 'そのほか、なんでも', optional: true },
];

/** 5 段階の両端の説明 */
export const SCALE_ENDS = () => [t('まったくそう思わない'), t('とてもそう思う')];

export type SurveyAnswers = Record<string, string | number | string[]>;

const K_NICK = `${STORAGE_PREFIX}:nickname`;
const K_DRAFT = `${STORAGE_PREFIX}:survey-draft`;
const K_DONE = `${STORAGE_PREFIX}:survey-done`;

export const loadNickname = () => { try { return localStorage.getItem(K_NICK) || ''; } catch { return ''; } };
export const saveNickname = (n: string) => { try { localStorage.setItem(K_NICK, n); } catch { /* noop */ } };
/** 途中まで書いたもの（閉じても残す） */
export const loadDraft = (): SurveyAnswers => { try { return JSON.parse(localStorage.getItem(K_DRAFT) || '{}'); } catch { return {}; } };
export const saveDraft = (a: SurveyAnswers) => { try { localStorage.setItem(K_DRAFT, JSON.stringify(a)); } catch { /* noop */ } };
export const surveyDoneAt = () => { try { return localStorage.getItem(K_DONE); } catch { return null; } };
export const markSurveyDone = () => { try { localStorage.setItem(K_DONE, new Date().toISOString()); } catch { /* noop */ } };

/** 必須の質問にぜんぶ答えたか */
export const surveyComplete = (nick: string, a: SurveyAnswers) =>
  !!nick.trim() && SURVEY.every((q) => (q.kind === 'text' && q.optional) || (q.kind === 'multi' ? (a[q.id] as string[] | undefined)?.length : a[q.id] !== undefined && a[q.id] !== ''));
