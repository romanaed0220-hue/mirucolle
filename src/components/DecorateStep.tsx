// かざる：写真にシールを貼り、投稿したときのカードの縁どりを選ぶ（どちらもしなくてよい）
import { useEffect, useState } from 'preact/hooks';
import { SHOP_ITEMS, DEFAULT_NAMES } from '../config/shop';
import { stickerById } from '../config/stickers';
import { logEvent } from '../data/events';
import type { PlacedSticker, Point } from '../data/storage';
import { useAppState } from '../data/store';
import { toSvgPath } from '../lib/path';
import type { PenStyle } from '../lib/pen';
import { useFit } from '../lib/useFit';
import { CardSample } from './CardFrame';
import { PenPath } from './PenPath';
import { StickerArt } from './StickerArt';
import { StickerLayer } from './StickerLayer';
import { t } from '../i18n';

/** 「シールを貼りました・取り消す」を出しておく時間 */
const UNDO_MS = 5000;

type Props = {
  photoURL: string;
  aspect: number;
  outline: Point[];
  details: Point[][];
  outlinePen?: PenStyle;
  detailPens?: PenStyle[];
  stickers: PlacedSticker[];
  onStickers: (s: PlacedSticker[]) => void;
  card: string;
  onCard: (id: string) => void;
};

export function DecorateStep(p: Props) {
  const { stickers: mine, owned } = useAppState();
  const [ref, size] = useFit<HTMLDivElement>(p.aspect, 8);
  const [sel, setSel] = useState<number | null>(null);
  // いま貼ったシール（取り消せる）
  const [added, setAdded] = useState<{ i: number } | null>(null);
  useEffect(() => {
    if (!added) return;
    const id = setTimeout(() => setAdded(null), UNDO_MS);
    return () => clearTimeout(id);
  }, [added]);
  const [tab, setTab] = useState<'sticker' | 'card'>('sticker');
  const cards = ['', ...SHOP_ITEMS.filter((i) => i.category === 'card' && owned.includes(i.id)).map((i) => i.id)];

  const add = (id: string) => {
    const r = Math.round(Math.random() * 24 - 12);
    const off = (p.stickers.length % 4) * 0.06; // 重ならないよう少しずつずらす
    p.onStickers([...p.stickers, { id, x: 0.5 + off, y: 0.5 + off, s: 0.28, r }]);
    logEvent('sticker_add', id);
    // 貼っただけでは選ばない：回す・大きさの丸がすぐ出ると、知らないうちに指が当たる（2026-12-11）。シールにふれると選べる
    setAdded({ i: p.stickers.length });
  };
  const remove = (i: number) => {
    logEvent('sticker_remove', p.stickers[i]?.id);
    p.onStickers(p.stickers.filter((_, j) => j !== i));
    setSel(null);
    setAdded(null);
  };
  const patch = (i: number, next: PlacedSticker) => p.onStickers(p.stickers.map((s, j) => (j === i ? next : s)));
  const cur = sel !== null ? p.stickers[sel] : null;

  return (
    <>
      <div class="decorate-stage" ref={ref}>
        <div class="decorate-photo" style={{ width: `${size.w}px`, height: `${size.h}px` }}>
          <img decoding="async" src={p.photoURL} alt="" draggable={false} />
          <svg viewBox={`0 0 ${p.aspect} 1`} preserveAspectRatio="none" aria-hidden="true">
            <PenPath d={toSvgPath(p.outline, p.aspect, 1, true)} pen={p.outlinePen} base={3} halo={4} />
            {p.details.map((d, i) => <PenPath d={toSvgPath(d, p.aspect, 1, false)} pen={p.detailPens?.[i]} base={5} halo={4} />)}
          </svg>
          <StickerLayer items={p.stickers} editable selected={sel} onSelect={setSel} onChange={patch}
            onRemove={remove} />
        </div>
        {added && (
          <div class="deco-undo small" role="status">
            <span>{t('シールを貼りました')}</span>
            <button class="btn-text small" onClick={() => remove(added.i)}>{t('取り消す')}</button>
          </div>
        )}
      </div>

      {cur && sel !== null ? (
        <div class="deco-tools" role="toolbar" aria-label={t('選んだシール')}>
          <span class="small deco-tools-name">{stickerById(cur.id)?.name}<small class="muted deco-tools-hint">{t('右下の丸：回す・大きさ　右上・左下：反転　左上：はがす')}</small></span>
          <button class="btn deco-done" onClick={() => setSel(null)}>OK</button>
        </div>
      ) : (
        <div class="deco-panel">
          <div class="deco-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'sticker'} class={tab === 'sticker' ? 'on' : ''} onClick={() => setTab('sticker')}>{t('シール')}</button>
            <button role="tab" aria-selected={tab === 'card'} class={tab === 'card' ? 'on' : ''} onClick={() => setTab('card')}>{t('カード')}</button>
          </div>
          {tab === 'sticker' ? (
            mine.length ? (
              <div class="deco-tray">
                {mine.map((id) => (
                  <button class="deco-item" aria-label={t('{name}を貼る', { name: stickerById(id)?.name ?? '' })} onClick={() => add(id)}><StickerArt id={id} /></button>
                ))}
              </div>
            ) : (
              <p class="small muted deco-empty">{t('シールはまだありません。お題に参加したり、マイページの交換所で交換したりすると使えます。')}</p>
            )
          ) : (
            <div class="deco-tray">
              {cards.map((id) => (
                <button class={`deco-card${p.card === id ? ' on' : ''}`} aria-pressed={p.card === id} onClick={() => p.onCard(id)}>
                  <CardSample id={id || undefined} />
                  <span>{id ? SHOP_ITEMS.find((i) => i.id === id)?.name : DEFAULT_NAMES.card}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
