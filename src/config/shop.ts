import { t } from '../i18n';
/*
 * 交換所（ポイントで交換できるもの）。docs/01-app-spec.md 5.2
 * もちものに出るのは シール・きせかえ・カード の 3 つだけ。
 * ペン・瓶は使う場所（描く画面・コレクションをつくるとき）に直接出る。チケットは機能ができたらここに足す。
 * 中身は仮。値段は 2026-12-05 に調整（目安は config/points.ts の冒頭）。
 */
export type ShopCategory = 'sticker' | 'theme' | 'card' | 'pen' | 'jar' | 'candy';

export const CATEGORIES: { id: ShopCategory; label: string; hint: string }[] = [
  { id: 'sticker', label: t('シール'), hint: t('投稿するとき、写真に貼れます') },
  { id: 'theme', label: t('きせかえ'), hint: t('アプリ全体の見た目が変わります') },
  { id: 'card', label: t('カード'), hint: t('つながりに投稿したときのカードの縁どり') },
  { id: 'pen', label: t('ペン'), hint: t('交換すると、描く画面のペンに出てきます') },
  { id: 'jar', label: t('瓶'), hint: t('コレクションをつくるとき、瓶の形と色を選べるようになります') },
  { id: 'candy', label: t('あめ'), hint: t('ともだちの瓶にあげられるあめが増えます') },
];

/** もちものに出す分類（ペン・瓶・あめ・チケットは使う場所に直接出る） */
export const ITEM_CATEGORIES = CATEGORIES.filter((c) => c.id !== 'pen' && c.id !== 'jar' && c.id !== 'candy');

/** rare：交換所で「レア」の札をつける（シールだけ。仕様 5.2） */
export type ShopItem = { id: string; category: ShopCategory; name: string; price: number; rare?: boolean };

export const SHOP_ITEMS: ShopItem[] = [
  { id: 'medama', category: 'sticker', name: t('めだま'), price: 10 },
  { id: 'bikkuri', category: 'sticker', name: t('びっくり'), price: 10 },
  { id: 'mushimegane', category: 'sticker', name: t('むしめがね'), price: 10 },
  { id: 'washi', category: 'sticker', name: t('マステ'), price: 8 },
  { id: 'kumo', category: 'sticker', name: t('くも'), price: 15, rare: true },
  { id: 'hoshi', category: 'sticker', name: t('ほし'), price: 15, rare: true },
  { id: 'hana', category: 'sticker', name: t('はな'), price: 15, rare: true },
  { id: 'obake', category: 'sticker', name: t('おばけ'), price: 15, rare: true },
  // 形に足す：手・足・顔のパーツ（左右・上下はかざるで反転できる）
  { id: 'te-bye', category: 'sticker', name: t('バイバイの手'), price: 10 },
  { id: 'te-peace', category: 'sticker', name: t('ピースの手'), price: 10 },
  { id: 'te-good', category: 'sticker', name: t('いいねの手'), price: 10 },
  { id: 'ashi-tatsu', category: 'sticker', name: t('たつ足'), price: 10 },
  { id: 'ashi-aruku', category: 'sticker', name: t('あるく足'), price: 10 },
  { id: 'hoppe', category: 'sticker', name: t('ほっぺ'), price: 8 },
  { id: 'ase', category: 'sticker', name: t('あせ'), price: 8 },
  { id: 'kira', category: 'sticker', name: t('きらっ'), price: 8 },
  { id: 'fusen', category: 'sticker', name: t('ふうせん'), price: 10 },
  { id: 'hige', category: 'sticker', name: t('ひげ'), price: 10 },
  { id: 'oukan', category: 'sticker', name: t('おうかん'), price: 10 },
  { id: 'hatsuyuki', category: 'theme', name: t('はつゆき'), price: 30 },
  { id: 'shinya', category: 'theme', name: t('しんや'), price: 40 },
  // 色だけでなく絵も変わるきせかえ（styles/theme-rakugaki.css）。値段は暫定
  { id: 'rakugaki', category: 'theme', name: t('らくがき帳'), price: 45 },
  { id: 'stripe', category: 'card', name: t('しましま'), price: 15 },
  { id: 'dots', category: 'card', name: t('みずたま'), price: 15 },
  { id: 'nami', category: 'card', name: t('なみなみ'), price: 20 },
  // 質感のある縁（2026-12-06）：絵は src/assets/cards/
  { id: 'felt', category: 'card', name: t('フェルト'), price: 20 },
  { id: 'polaroid', category: 'card', name: t('ポラロイド'), price: 20 },
  { id: 'tape', category: 'card', name: t('テープどめ'), price: 20 },
  { id: 'holo', category: 'card', name: t('ホロ'), price: 25, rare: true },
  // ペンの質感（lib/pen.ts の PEN_KINDS と同じ id）
  { id: 'neon', category: 'pen', name: t('ネオン'), price: 20 },
  { id: 'tenten', category: 'pen', name: t('てんてん'), price: 12 },
  { id: 'kurobuchi', category: 'pen', name: t('くろぶち'), price: 12 },
  // 瓶の形（config/jars.ts と同じ id。つぼは最初から）
  { id: 'maru', category: 'jar', name: t('まる'), price: 25 },
  { id: 'vase', category: 'jar', name: t('かびん'), price: 30 },
  { id: 'glass', category: 'jar', name: t('グラス'), price: 25 },
  { id: 'beaker', category: 'jar', name: t('ビーカー'), price: 30 },
  { id: 'flask', category: 'jar', name: t('フラスコ'), price: 35 },
  { id: 'tube', category: 'jar', name: t('しけんかん'), price: 35 },
  { id: 'star', category: 'jar', name: t('ほし'), price: 40 },
  { id: 'heart', category: 'jar', name: t('ハート'), price: 40 },
  // 瓶の色（config/bottles.ts と同じ id。ソーダは最初から）
  { id: 'peach', category: 'jar', name: t('もも'), price: 15 },
  { id: 'lemon', category: 'jar', name: t('レモン'), price: 15 },
  { id: 'lilac', category: 'jar', name: t('ライラック'), price: 20 },
  { id: 'night', category: 'jar', name: t('よぞら'), price: 25 },
  // あめ（components/CandyArt.tsx と同じ id）。どれをあげても、もらう人のポイントは同じ（見た目だけ）
  { id: 'ame-bekko', category: 'candy', name: t('べっこうあめ'), price: 10 },
  { id: 'ame-ramune', category: 'candy', name: t('ラムネ'), price: 10 },
  { id: 'ame-hakka', category: 'candy', name: t('ハッカあめ'), price: 10 },
  { id: 'ame-milk', category: 'candy', name: t('ミルクあめ'), price: 10 },
  { id: 'ame-kintaro', category: 'candy', name: t('きんたろうあめ'), price: 15 },
  { id: 'ame-wata', category: 'candy', name: t('わたあめ'), price: 15 },
  { id: 'ame-kohaku', category: 'candy', name: t('こはく糖'), price: 25, rare: true },
  { id: 'ame-kira', category: 'candy', name: t('きらきらあめ'), price: 25, rare: true },
];

/** きせかえ・カードの「いつもの」（最初から持っている） */
export const DEFAULT_NAMES: Record<'theme' | 'card', string> = { theme: t('いつもの'), card: t('いつもの') };

export const shopItemById = (id: string) => SHOP_ITEMS.find((i) => i.id === id);

/** お題のおまけの名前（「瓶の色 もも」のように分類つき） */
export const giftNames = (ids: string[]) =>
  ids.map((id) => shopItemById(id)).filter(Boolean)
    .map((i) => `${i!.category === 'jar' ? t('瓶') : CATEGORIES.find((c) => c.id === i!.category)?.label ?? ''}「${i!.name}」`).join('・');
