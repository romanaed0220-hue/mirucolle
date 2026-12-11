/*
 * 写真を撮る・読み込むあいだの目印と、写真・端末の情報（使用記録で「メモリ不足」などの原因を調べるため。仕様 7.3）。
 * カメラを開いている間や、大きな写真を読み込んでいる間に、スマホがページを落とすことがある。
 * 始める前に目印を置き、終わったら消す。次の起動で目印が残っていたら、途中で落ちたとわかる。
 */
import { STORAGE_PREFIX } from '../config/env';
import { logEvent } from './events';

const KEY = `${STORAGE_PREFIX}:capturing`;
/** これより前の目印は、落ちたのではなく、ただ閉じたものとみなす */
const MAX_AGE = 10 * 60 * 1000;

export type CaptureStage = 'camera' | 'album' | 'load';

/** カメラ・アルバムを開く／読み込みを始める。もどって画面にふれたら（＝ページは落ちていない）目印を消す */
export function markCapture(stage: CaptureStage) {
  try { localStorage.setItem(KEY, `${stage}:${Date.now()}`); } catch { /* 容量いっぱいなら置かない */ }
  if (stage === 'load') window.removeEventListener('pointerdown', clearCapture, true);
  else window.addEventListener('pointerdown', clearCapture, { capture: true, once: true });
}

export function clearCapture() {
  window.removeEventListener('pointerdown', clearCapture, true);
  try { localStorage.removeItem(KEY); } catch { /* noop */ }
}

/** 起動時：前回が途中で止まっていたら record_reloaded を残す */
export function reportInterruptedCapture() {
  let v: string | null = null;
  try { v = localStorage.getItem(KEY); } catch { /* noop */ }
  if (!v) return;
  clearCapture();
  const [stage, at] = v.split(':');
  const age = Date.now() - Number(at);
  if (age >= 0 && age < MAX_AGE) logEvent('record_reloaded', `${stage}:sec=${Math.round(age / 1000)}`);
}

/** 写真の縦横を、ファイルの先頭だけ読んで調べる（展開しないのでメモリを使わない）。JPEG・PNG 以外は null */
export async function readImageSize(file: Blob): Promise<{ width: number; height: number } | null> {
  const view = async (from: number, len: number) => new DataView(await file.slice(from, from + len).arrayBuffer());
  try {
    const head = await view(0, 24);
    if (head.getUint32(0) === 0x89504e47) return { width: head.getUint32(16), height: head.getUint32(20) };
    if (head.getUint16(0) !== 0xffd8) return null;
    for (let pos = 2, n = 0; n < 100; n++) {
      const seg = await view(pos, 9);
      if (seg.getUint8(0) !== 0xff) return null;
      const marker = seg.getUint8(1);
      // SOF0〜SOF15（C4・C8・CC は別の意味）に縦横が入っている
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: seg.getUint16(7), height: seg.getUint16(5) };
      }
      pos += 2 + seg.getUint16(2);
    }
  } catch { /* 読めない形式・途中で切れたファイル */ }
  return null;
}

/** 使用記録に入れる端末の情報 */
export function deviceInfo() {
  const ua = navigator.userAgent;
  return {
    ua: ua.slice(0, 200),
    memoryGB: (navigator as { deviceMemory?: number }).deviceMemory ?? null,
    inApp: inAppBrowser(),
  };
}

/** アプリの中のブラウザ（UA に出る目印）。名前は使用記録の device.inApp に入る */
const IN_APP: [name: string, ua: RegExp][] = [
  ['line', /\bLine\//i],
  ['wechat', /MicroMessenger/i],
  ['qq', /\bQQ\//], // QQ ブラウザ（MQQBrowser/）はふつうのブラウザなので入れない
  ['instagram', /Instagram/i],
  ['facebook', /\bFBA[NV]\b/], // Messenger も
  ['x', /Twitter for|TwitterAndroid/i],
  ['tiktok', /musical_ly|BytedanceWebview|TikTok/i],
  ['weibo', /Weibo/i],
  ['kakaotalk', /KAKAOTALK/i],
  ['webview', /; wv\)/], // そのほかの Android アプリ
];

/** LINE・WeChat・Instagram など、アプリの中のブラウザで開いていればその名前。UA に目印を出さないアプリはわからない */
export function inAppBrowser(ua = navigator.userAgent): string | null {
  return IN_APP.find(([, re]) => re.test(ua))?.[0] ?? null;
}
