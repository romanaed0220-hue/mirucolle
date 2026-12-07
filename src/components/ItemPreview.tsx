// 交換所の品物を点したときの見本（仕様 5.2「交換所」）。大きく、実際に使うときに近い形で見せる。
// シール＝写真の上に貼った感じ、カード＝つながりのカード、色カード＝いろんな形の瓶にその色、など
import { Check, X } from 'lucide-preact';
import type { ShopItem } from '../config/shop';
import { CATEGORIES } from '../config/shop';
import { BOTTLES, bottleById } from '../config/bottles';
import { samplePhotoURL } from '../config/samplePhotos';
import { PenSample, ThemeSample } from './ItemParts';
import { BottleIcon } from './BottleIcon';
import { StickerArt } from './StickerArt';
import { CandyArt } from './CandyArt';
import { cardFrameClass } from './CardFrame';
import { t } from '../i18n';

type Props = { item: ShopItem; got: boolean; points: number; onExchange: () => void; onClose: () => void };

function Big({ item }: { item: ShopItem }) {
  switch (item.category) {
    case 'sticker':
      return (
        <div class="pv-photo">
          <img src={samplePhotoURL('cloud-heart')} alt="" />
          <span class="pv-sticker"><StickerArt id={item.id} /></span>
        </div>
      );
    case 'card':
      return (
        <article class={`card feed-card pv-card${cardFrameClass(item.id)}`}>
          <div class="feed-stage"><img src={samplePhotoURL('cloud-dolphin')} alt="" /></div>
          <div class="feed-body"><p class="head feed-name">{t('いるか雲')}</p></div>
        </article>
      );
    case 'theme':
      return <div class="pv-theme"><ThemeSample id={item.id} /></div>;
    case 'candy':
      return <div class="pv-candy"><CandyArt type={item.id} /></div>;
    case 'pen':
      return <div class="pv-pen"><PenSample id={item.id} /></div>;
    case 'jar':
      return BOTTLES.some((b) => b.id === item.id) ? (
        <div class="pv-jars">
          {['pot', 'maru', 'flask', 'heart'].map((s) => <BottleIcon style={bottleById(item.id)} shape={s} />)}
        </div>
      ) : (
        <div class="pv-jar"><BottleIcon style={BOTTLES[0]} shape={item.id} /></div>
      );
  }
}

export function ItemPreview({ item, got, points, onExchange, onClose }: Props) {
  const isColor = item.category === 'jar' && BOTTLES.some((b) => b.id === item.id);
  const hint = isColor ? t('1 枚で、どの形の瓶にもその色が使えます。') : CATEGORIES.find((c) => c.id === item.category)?.hint;
  return (
    <div class="overlay" role="dialog" aria-modal="true" aria-label={item.name} onClick={onClose}>
      <div class="card item-preview" onClick={(e) => e.stopPropagation()}>
        <button class="icon-btn celebrate-x" aria-label={t('閉じる')} onClick={onClose}><X size={18} strokeWidth={2.6} /></button>
        <div class="pv-stage"><Big item={item} /></div>
        <p class="head pv-name">{item.name}{item.rare && <span class="chip rare-tag pv-rare">{t('レア')}</span>}</p>
        {hint && <p class="small muted">{hint}</p>}
        {got ? (
          <span class="item-state pv-state"><Check size={16} strokeWidth={2.8} />{t('交換ずみ')}</span>
        ) : (
          <>
            <button class="btn primary block" disabled={points < item.price} onClick={onExchange}>
              {t('{n} ポイントで交換する', { n: item.price })}
            </button>
            {points < item.price && <p class="small muted">{t('ポイントがあと {n} 足りません', { n: item.price - points })}</p>}
          </>
        )}
      </div>
    </div>
  );
}
