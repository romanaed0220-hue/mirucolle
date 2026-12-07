import { t } from '../i18n';
import { SHOP_ITEMS } from '../config/shop';
// あめ（ともだちの瓶に入れる／もらう）。絵は src/assets/candies/（Gemini で描いて抜いたもの。もとは design/candies/）
// 最初の 3 つは誰でも持っている。ほかは交換所の「あめ」（config/shop.ts）
const FILES = import.meta.glob('../assets/candies/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
const url = (id: string) => FILES[`../assets/candies/${id}.webp`] ?? FILES['../assets/candies/pink.webp'];

export const BASIC_CANDIES: { id: string; name: string }[] = [
  { id: 'pink', name: t('いちごあめ') },
  { id: 'star', name: t('こんぺいとう') },
  { id: 'pop', name: t('ぐるぐるあめ') },
];

/** 自分があげられるあめ（最初の 3 つ＋交換したもの） */
export const candiesFor = (owned: string[]) => [
  ...BASIC_CANDIES,
  ...SHOP_ITEMS.filter((i) => i.category === 'candy' && owned.includes(i.id)).map((i) => ({ id: i.id, name: i.name })),
];

export function CandyArt({ type }: { type: string }) {
  return <img class="candy-art" src={url(type)} alt="" draggable={false} />;
}
