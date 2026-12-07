// 交換所：ポイントでシール・きせかえ・カードと交換する
import { useState } from 'preact/hooks';
import { Check } from 'lucide-preact';
import { CardSample } from '../components/CardFrame';
import { CategoryTabs, PenSample, ThemeSample } from '../components/ItemParts';
import { CandyArt } from '../components/CandyArt';
import { BottleIcon } from '../components/BottleIcon';
import { StickerArt } from '../components/StickerArt';
import { ItemPreview } from '../components/ItemPreview';
import { BOTTLES, bottleById } from '../config/bottles';
import { CATEGORIES, SHOP_ITEMS, type ShopCategory, type ShopItem } from '../config/shop';
import { exchange, useAppState } from '../data/store';
import { t } from '../i18n';

const isColor = (id: string) => BOTTLES.some((b) => b.id === id);

/** 色カード：色の札に、いくつかの形の小さな瓶（どの形にも使えることを見せる） */
function ColorCard({ id }: { id: string }) {
  const b = bottleById(id);
  return (
    <span class="color-card" style={{ background: b.glass }}>
      <span class="color-card-band" style={{ background: b.cap }} />
      <span class="color-card-jars">
        {['maru', 'flask', 'heart'].map((s) => <BottleIcon style={b} shape={s} />)}
      </span>
    </span>
  );
}


export function ShopScreen() {
  const { points, stickers, owned } = useAppState();
  const [cat, setCat] = useState<ShopCategory>('sticker');
  const [preview, setPreview] = useState<ShopItem | null>(null);
  const has = (i: ShopItem) => (i.category === 'sticker' ? stickers : owned).includes(i.id);

  const onExchange = (i: ShopItem) => {
    if (!confirm(t('「{name}」を {n} ポイントと交換しますか？', { name: i.name, n: i.price }))) return;
    exchange(i);
  };

  const grid = (items: ShopItem[]) => (
    <ul class="item-grid">
      {items.map((i) => {
        const got = has(i);
        return (
          <li class={`card item${i.rare ? ' is-rare' : ''}`} onClick={() => setPreview(i)}>
            {i.rare && <span class="chip rare-tag">{t('レア')}</span>}
            <div class="item-pic">
              {i.category === 'sticker' && <StickerArt id={i.id} />}
              {i.category === 'theme' && <ThemeSample id={i.id} />}
              {i.category === 'card' && <CardSample id={i.id} />}
              {i.category === 'pen' && <PenSample id={i.id} />}
              {i.category === 'candy' && <CandyArt type={i.id} />}
              {i.category === 'jar' && (isColor(i.id) ? <ColorCard id={i.id} /> : <BottleIcon style={BOTTLES[0]} shape={i.id} />)}
            </div>
            <p class="item-name">{i.name}</p>
            {got ? (
              <span class="item-state"><Check size={14} strokeWidth={2.8} />{t('交換ずみ')}</span>
            ) : (
              <button class="btn item-btn" disabled={points < i.price} onClick={(e) => { e.stopPropagation(); onExchange(i); }}>
                {i.price} pt
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <div class="screen">
      <div class="screen-inner items-screen">
        <div class="card points-card">
          <span class="small">{t('もっているポイント')}</span>
          <span class="head points-num">{points}</span>
        </div>
        <p class="small muted">{t('記録する・つながりで先に描く（どちらも 1 日に数回まで）、お題に参加する、ともだちの瓶をみがく・あめをもらうと、ポイントが増えます。')}</p>

        <CategoryTabs value={cat} onChange={setCat} />
        <p class="small muted">{CATEGORIES.find((c) => c.id === cat)?.hint}</p>

        {cat === 'jar' ? (
          <>
            <p class="item-group head">{t('瓶の形')}</p>
            {grid(SHOP_ITEMS.filter((i) => i.category === 'jar' && !isColor(i.id)))}
            <p class="item-group head">{t('色カード')}</p>
            <p class="small muted">{t('1 枚で、どの形の瓶にもその色が使えます。')}</p>
            {grid(SHOP_ITEMS.filter((i) => i.category === 'jar' && isColor(i.id)))}
          </>
        ) : grid(SHOP_ITEMS.filter((i) => i.category === cat))}
      </div>
      {preview && (
        <ItemPreview item={preview} got={has(preview)} points={points}
          onExchange={() => exchange(preview)} onClose={() => setPreview(null)} />
      )}
    </div>
  );
}
