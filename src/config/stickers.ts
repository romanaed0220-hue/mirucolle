import { t } from '../i18n';
// シール（チャレンジの参加でもらえる／ポイントで交換する）。レアは交換所で「レア」と出す（仕様 5.2）
export type Sticker = { id: string; name: string };

export const STICKERS: Sticker[] = [
  { id: 'santa', name: t('サンタ帽') }, // クリスマスのお題の参加で（彩灯が光る）
  { id: 'hitsuji', name: 'ひつじ' }, // お正月のお題の参加で
  { id: 'medama', name: t('めだま') },
  { id: 'bikkuri', name: t('びっくり') },
  { id: 'mushimegane', name: t('むしめがね') },
  { id: 'washi', name: t('マステ') },
  { id: 'kumo', name: t('くも') },
  { id: 'hoshi', name: t('ほし') },
  { id: 'hana', name: t('はな') },
  { id: 'obake', name: t('おばけ') },
  { id: 'te-bye', name: t('バイバイの手') },
  { id: 'te-peace', name: t('ピースの手') },
  { id: 'te-good', name: t('いいねの手') },
  { id: 'ashi-tatsu', name: t('たつ足') },
  { id: 'ashi-aruku', name: t('あるく足') },
  { id: 'hoppe', name: t('ほっぺ') },
  { id: 'ase', name: t('あせ') },
  { id: 'kira', name: t('きらっ') },
  { id: 'fusen', name: t('ふうせん') },
  { id: 'hige', name: t('ひげ') },
  { id: 'oukan', name: t('おうかん') },
];

export const stickerById = (id: string) => STICKERS.find((s) => s.id === id);
