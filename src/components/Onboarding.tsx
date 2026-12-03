/*
 * はじめて開いたときの説明（仕様 7.3・路线图 8）。3 枚。
 * 「先に描く、それから見る」と「データはこの端末の中だけ」をはっきり書く。マイページ → 設定 からもう一度見られる。
 */
import { useEffect, useState } from 'preact/hooks';
import { Eye, PenTool, Smartphone } from 'lucide-preact';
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
    title: L({ ja: '何かに見える、を\nあつめよう', zh: '把"看起来像什么"\n收集起来' }),
    body: L({
      ja: <>壁のしみ、雲、コンセント。日常の中の「顔みたい」「動物みたい」を写真に撮って、指でなぞって、名前をつけます。</>,
      zh: <>墙上的污渍、云、插座。把日常里"像一张脸""像一只动物"的东西拍下来，用手指描出来，再起个名字。</>,
    }),
  },
  {
    Icon: PenTool, color: 'var(--deco-1)',
    title: L({ ja: '先に描く、\nそれから見る', zh: '先画，\n再看' }),
    body: L({
      ja: <><span class="mark">先に描く、それから見る。</span>つながりでは、ほかの人の見え方をながめるだけでも大丈夫。ときどき出てくる「あなたには何に見えますか？」の写真だけは、先に自分でなぞると、みんなの見え方がひらきます。いいねの数や順位はありません。</>,
      zh: <><span class="mark">先画，再看。</span>在「交流」里，只是看看别人的看法也完全可以。只有偶尔出现的「你觉得它像什么？」的照片，要自己先描一遍，才能看到大家的看法。这里没有点赞数，也没有排名。</>,
    }),
  },
  {
    Icon: Smartphone, color: 'var(--deco-3)',
    title: L({ ja: 'データは\nこの端末の中だけ', zh: '数据只在\n这台设备里' }),
    body: L({
      ja: <>写真も描いた形も、このスマホのブラウザの中にだけ保存されます。どこにも送りません。ブラウザのデータを消すと、いっしょに消えます。<br />現在地は、ヒントで「現在地」を選んだときだけ、天気を調べるのにおおまかに使います。</>,
      zh: <>照片和描出的形状，都只保存在这部手机的浏览器里，不会发送到任何地方。清除浏览器数据时会一起消失。<br />只有在提示卡里选择「当前位置」时，才会大致使用你的位置来查天气。</>,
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
        <p class="onboard-text">{p.body}</p>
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
