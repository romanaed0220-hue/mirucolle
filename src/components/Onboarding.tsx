/*
 * はじめて開いたときの説明（仕様 7.3・路线图 8）。3 枚：遊び方／先に描く、それから見る／データ。
 * 最後は「さっそく 1 枚撮ってみる」で記録のカメラをひらく（使ってから覚える）。操作の説明は Tip.tsx で、はじめて使うときにその場で出す。
 * 「先に描く、それから見る」と「データはこの端末の中だけ」をはっきり書く。マイページ → 設定 からもう一度見られる。
 */
import { useEffect, useState } from 'preact/hooks';
import { Camera, Eye, Lock, Smartphone } from 'lucide-preact';
import { STORAGE_PREFIX } from '../config/env';
import { Dots, Squiggle, Triangle } from './Deco';
import { L, t } from '../i18n';
import { resetTips } from './Tip';
import { isConnected } from '../data/remote';

const KEY = `${STORAGE_PREFIX}:onboarded`;
const EVENT = 'mirucolle:onboarding';

export const needsOnboarding = () => { try { return !localStorage.getItem(KEY); } catch { return false; } };
const markDone = () => { try { localStorage.setItem(KEY, new Date().toISOString()); } catch { /* noop */ } };
/** 設定の「使い方をもう一度見る」 */
export const openOnboarding = () => { resetTips(); window.dispatchEvent(new Event(EVENT)); };
/** 記録のカメラをひらく（RecordScreen が受ける。クリックの中で同期的に呼ぶこと） */
export const TAKE_PHOTO_EVENT = 'mirucolle:take-photo';

const PAGES = [
  {
    Icon: Eye, color: 'var(--deco-2)',
    title: L({ ja: '見つけた形を、\nなぞって集めよう', zh: '把看到的形状，\n描下来收集' }),
    body: L({
      ja: <>
        顔に見える壁のしみ、動物に見える雲。見つけたら<b>記録</b>へ。
        <ol class="onboard-list">
          <li>写真を撮る</li>
          <li>見えた形を、指でぐるっとなぞる</li>
          <li>目や手足を描き足して、名前をつける</li>
        </ol>
        なぞった形だけが切り抜かれて、自動で<b>収集</b>に並びます。
      </>,
      zh: <>
        像脸的墙渍、像动物的云。发现了，就点进<b>记录</b>：
        <ol class="onboard-list">
          <li>拍下照片</li>
          <li>用手指把形状描一圈</li>
          <li>添上眼睛和手脚，起个名字</li>
        </ol>
        描出来的形状会自动抠下来，存进<b>收集</b>。
      </>,
    }),
  },
  {
    Icon: Lock, color: 'var(--deco-1)',
    kicker: L({ ja: '先に描く、それから見る', zh: '先画，再看' }),
    title: L({ ja: '「あなたには\n何に見えますか？」は、\n描いてからひらく', zh: '「你觉得它像什么？」\n要先画完才能看' }),
    body: L({
      ja: <><b>つながり</b>では、みんなが見つけた形を見られます。<br />「あなたには何に見えますか？」のカードだけは、ほかの人の形がかくれています。<b>自分でなぞると、みんなの形が出てきます。</b></>,
      zh: <>在<b>交流</b>里可以浏览大家发现的形状。<br />遇到「你觉得它像什么？」卡片时，别人的作品会先藏起来。<b>自己描完，大家的形状才会显示出来。</b></>,
    }),
  },
  {
    Icon: Smartphone, color: 'var(--deco-3)',
    ...(isConnected() ? {
      title: L({ ja: '写真と形は\nこの端末に', zh: '照片和形状\n存在本机' }),
      body: L({
        ja: <>写真も形もこのブラウザに保存されます。（ブラウザのデータを消すと消えます）<br /><b>つながりに出した形（名前は出ません）、ほかの人の写真に描いた形、瓶とその中の形（ともだちに見えます）</b>は、テスト用のサーバーに送られ、テストの仲間にも見えます。<br />現在地は「小さな目標」で天気を見るときだけ使います。</>,
        zh: <>照片和形状都保存在当前浏览器里（清除浏览器数据会一并删除）。<br /><b>投稿到交流的形状（不显示名字）、在别人照片上画的形状、瓶子和瓶里的形状（朋友能看到）</b>会发送到测试用服务器，其他测试者也能看到。<br />定位仅在「小目标」查天气时使用。</>,
      }),
    } : {
      title: L({ ja: 'データは\nこの端末の中だけ', zh: '数据仅保存\n在本机' }),
      body: L({
        ja: <>写真も形もこのブラウザにのみ保存され、外には送信されません。（ブラウザのデータを消すと消えます）<br />現在地は「小さな目標」で天気を見るときだけ使います。</>,
        zh: <>照片和形状只存在当前浏览器里，不会上传（清除浏览器数据会一并删除）。<br />定位仅在「小目标」查天气时使用。</>,
      }),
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
  // 使ってから覚える：記録のカメラをそのままひらく（記録にいないときは記録へ移るだけ）
  const takeFirst = () => {
    done();
    if (!location.hash.startsWith('#/record') && location.hash !== '' && location.hash !== '#/') { location.hash = '#/record'; return; }
    window.dispatchEvent(new Event(TAKE_PHOTO_EVENT));
  };

  return (
    <div class="onboard" role="dialog" aria-modal="true" aria-label={t('ミルコレの使い方')}>
      <Squiggle x="62%" y="8%" w={90} color={1} rot={-8} />
      <Triangle x="10%" y="14%" s={28} color={3} rot={12} />
      <Dots x="70%" y="17%" cols={4} rows={3} />
      <button class="onboard-skip small" onClick={done}>{t('スキップ')}</button>
      <div class="onboard-body" key={page}>
        <span class="onboard-icon" style={{ background: p.color, '--face': p.color }}><p.Icon size={44} strokeWidth={2.2} /></span>
        {p.kicker && <span class="mark onboard-kicker">{p.kicker}</span>}
        <h2 class="head onboard-title">{p.title}</h2>
        <div class="onboard-text">{p.body}</div>
      </div>
      <div class="onboard-foot">
        <div class="onboard-dots" aria-hidden="true">{PAGES.map((_, i) => <i class={i === page ? 'on' : ''} />)}</div>
        <div class={`onboard-actions${last ? ' is-last' : ''}`}>
          {page > 0 && <button class="btn" onClick={() => setPage(page - 1)}>{t('もどる')}</button>}
          {last ? (
            <>
              <button class="btn" onClick={done}>{t('あとで')}</button>
              <button class="btn primary" onClick={takeFirst}><Camera size={18} strokeWidth={2.4} />{t('さっそく1枚撮ってみる')}</button>
            </>
          ) : (
            <button class="btn primary" onClick={() => setPage(page + 1)}>{t('次へ')}</button>
          )}
        </div>
      </div>
    </div>
  );
}
