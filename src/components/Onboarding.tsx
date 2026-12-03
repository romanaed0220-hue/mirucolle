/*
 * はじめて開いたときの説明（仕様 7.3・路线图 8）。4 枚：何をするか／なぜなぞるか／先に描く、それから見る／データ。
 * 「先に描く、それから見る」と「データはこの端末の中だけ」をはっきり書く。マイページ → 設定 からもう一度見られる。
 */
import { useEffect, useState } from 'preact/hooks';
import { Eye, Lock, PenTool, Smartphone } from 'lucide-preact';
import { STORAGE_PREFIX } from '../config/env';
import { Dots, Squiggle, Triangle } from './Deco';
import { L, t } from '../i18n';

const KEY = `${STORAGE_PREFIX}:onboarded`;
const EVENT = 'mirucolle:onboarding';

export const needsOnboarding = () => { try { return !localStorage.getItem(KEY); } catch { return false; } };
const markDone = () => { try { localStorage.setItem(KEY, new Date().toISOString()); } catch { /* noop */ } };
/** 設定の「使い方をもう一度見る」 */
export const openOnboarding = () => window.dispatchEvent(new Event(EVENT));

const PAGES = [
  {
    Icon: Eye, color: 'var(--deco-2)',
    title: L({ ja: '「何かに見える」を\nなぞって集める', zh: '把“看起来像什么”\n描下来、收集起来' }),
    body: L({
      ja: <>
        顔に見える壁のしみ、動物に見える雲。見つけたら<b>記録</b>で：
        <ol class="onboard-list">
          <li>写真を撮る</li>
          <li>見えた形を、指で一周なぞる</li>
          <li>目や手足を描き足して、名前をつける</li>
        </ol>
        なぞった線の内側が切り抜かれて、<b>収集</b>に並びます。
      </>,
      zh: <>
        像脸的墙渍、像动物的云。发现了，就在<b>记录</b>里：
        <ol class="onboard-list">
          <li>拍下照片</li>
          <li>用手指把看到的形状描一圈</li>
          <li>添上眼睛、手脚，起个名字</li>
        </ol>
        描线圈住的部分会被剪下来，放进<b>收集</b>。
      </>,
    }),
  },
  {
    Icon: PenTool, color: 'var(--deco-4)',
    title: L({ ja: 'なぜ、なぞるの？', zh: '为什么要描？' }),
    body: L({
      ja: <>「猫みたい」と言うだけでは、写真の<b>どこ</b>が猫に見えたのか伝わりません。<br />なぞれば、<b>どこを何に見たか</b>が線で残ります。</>,
      zh: <>只说“像猫”，别人不知道你把照片的<b>哪里</b>看成了猫。<br />描出来，<b>你把哪里看成了什么</b>就会留在线条里。</>,
    }),
  },
  {
    Icon: Lock, color: 'var(--deco-1)',
    title: L({ ja: '先に描く、\nそれから見る', zh: '先画，\n再看' }),
    body: L({
      ja: <>
        <b>つながり</b>では、ほかの人が写真になぞった形を見られます。ほとんどは見るだけです。
        <br /><br />
        ときどき出る「<b>あなたには何に見えますか？</b>」のカードだけは、ほかの人の形がかくれています。
        <span class="mark">先に自分でなぞると、みんなの形が出てきます。</span>
        <br /><br />
        理由：人の答えを見る前に、自分に何が見えたかを描くためです。いいねや順位はありません。
      </>,
      zh: <>
        在<b>交流</b>里，可以看别人在照片上描的形状。大多数卡片直接看就行。
        <br /><br />
        只有偶尔出现的「<b>你觉得它像什么？</b>」卡片，会先藏起别人的形状。
        <span class="mark">你先描完，大家的形状才会出现。</span>
        <br /><br />
        原因：在看别人的答案之前，先把自己看到的画下来。这里没有点赞，也没有排名。
      </>,
    }),
  },
  {
    Icon: Smartphone, color: 'var(--deco-3)',
    title: L({ ja: 'データは\nこの端末の中だけ', zh: '数据只在\n这台设备里' }),
    body: L({
      ja: <>写真も形も、このスマホのブラウザの中にだけ保存されます。どこにも送りません。ブラウザのデータを消すと消えます。<br /><br />現在地は、「今日のヒント」で「現在地」を選んだときだけ、天気を調べるのに使います。</>,
      zh: <>照片和形状只保存在这部手机的浏览器里，不会发送到任何地方。清除浏览器数据就会消失。<br /><br />只有在「今日提示」里选了「当前位置」时，才会用位置查天气。</>,
    }),
  },
];

export function Onboarding() {
  const [open, setOpen] = useState(needsOnboarding);
  const [page, setPage] = useState(0);
  useEffect(() => {
    const on = () => { setPage(0); setOpen(true); };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  if (!open) return null;

  const p = PAGES[page];
  const last = page === PAGES.length - 1;
  const done = () => { markDone(); setOpen(false); };

  return (
    <div class="onboard" role="dialog" aria-modal="true" aria-label={t('ミルコレの使い方')}>
      <Squiggle x="62%" y="8%" w={90} color={1} rot={-8} />
      <Triangle x="10%" y="14%" s={28} color={3} rot={12} />
      <Dots x="70%" y="17%" cols={4} rows={3} />
      <button class="onboard-skip small" onClick={done}>{t('スキップ')}</button>
      <div class="onboard-body" key={page}>
        <span class="onboard-icon" style={{ background: p.color, '--face': p.color }}><p.Icon size={44} strokeWidth={2.2} /></span>
        <h2 class="head onboard-title">{p.title}</h2>
        <div class="onboard-text">{p.body}</div>
      </div>
      <div class="onboard-foot">
        <div class="onboard-dots" aria-hidden="true">{PAGES.map((_, i) => <i class={i === page ? 'on' : ''} />)}</div>
        <div class="onboard-actions">
          {page > 0 && <button class="btn" onClick={() => setPage(page - 1)}>{t('もどる')}</button>}
          <button class="btn primary" onClick={() => (last ? done() : setPage(page + 1))}>{last ? t('はじめる') : t('次へ')}</button>
        </div>
      </div>
    </div>
  );
}
