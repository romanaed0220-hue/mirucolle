/*
 * 使用ログ（テスト用・この端末の中だけ）。「いつ・何をしたか」だけを記録し、設定の「使用記録を書き出す」で JSON に入れる。
 * 名前・写真・線の座標は入れない。detail に入れてよいのは、カードの種類やサンプル写真の id、天気のモードなど。
 *
 * 主なイベント：
 *  open / show / hide …… 起動・アプリに戻った・離れた（hide→show の間がアプリを離れていた時間）
 *  screen …… 画面の切り替え（detail = route）
 *  card …… つながりで出てきたカード（detail = 種類:id）
 *  draw_start / draw_save / draw_cancel …… つながりでなぞる（detail = 種類）
 *  pick_open …… ピックアップの「みんなの見え方」
 *  record_pick …… 写真を選んだ・撮った。読み込む前（detail = normal:size=バイト数:type=image/jpeg:px=幅x高さ。px は JPEG・PNG だけ、回転前）
 *  record_photo …… 写真の読み込みに成功（detail = normal / challenge）
 *  record_photo_error …… 読み込みに失敗（detail = normal:エラー名: 内容。80 字まで）
 *  record_reloaded …… 前回、途中でページが落ちて開きなおした（detail = camera / album / load:sec=始めてからの秒数）
 *  record_save …… 保存（detail = normal:stickers=シールの枚数 / challenge。2026-12-11 より前は normal だけ）
 *  record_cancel …… やめた（detail = normal / challenge）
 *  sticker_add / sticker_remove …… シールを貼る・はがす（取り消すも。detail = シールの id）
 *  sticker_move / sticker_turn …… 動かした・回した／大きさを変えた。指を離したときに 1 回（detail = シールの id）
 *  challenge_join …… お題に参加（detail = お題の id）
 *  hint_shuffle / hint_close / hint_weather …… 今日のヒント
 *  post / unpost / share / rename …… 形の操作
 *  collection_create / exchange / polish / candy_give / candy_collect …… そのほか
 */
import { STORAGE_PREFIX } from '../config/env';

export type LogEvent = [time: string, type: string, detail?: string];

const KEY = `${STORAGE_PREFIX}:events`;
/** 端末の容量を食いすぎないように、古いものから捨てる */
const MAX = 8000;

let cache: LogEvent[] | null = null;

function load(): LogEvent[] {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { cache = []; }
  return cache!;
}

export function logEvent(type: string, detail?: string) {
  const list = load();
  list.push(detail === undefined ? [new Date().toISOString(), type] : [new Date().toISOString(), type, detail]);
  if (list.length > MAX) list.splice(0, list.length - MAX);
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* 容量いっぱいなら記録しない */ }
}

export const loadEvents = (): LogEvent[] => [...load()];

/** ざっくりした集計（分析は書き出した生データで） */
export function summarize(list: LogEvent[]) {
  // open / show から次の hide まで ＝ 1 回の利用
  let sessions = 0;
  let ms = 0;
  let start: number | null = null;
  for (const [t, type] of list) {
    const at = Date.parse(t);
    if (type === 'open' || type === 'show') {
      if (start === null) sessions++;
      start ??= at;
    } else if (type === 'hide' && start !== null) {
      ms += Math.min(at - start, 3 * 60 * 60 * 1000); // 閉じ忘れの長すぎる 1 回は 3 時間で打ち切り
      start = null;
    }
  }
  const count = (type: string) => list.filter((e) => e[1] === type).length;
  return {
    sessions,
    activeMinutes: Math.round(ms / 60000),
    cardsSeen: count('card'),
    drawsInConnect: count('draw_save'),
    recordsSaved: count('record_save'),
  };
}
