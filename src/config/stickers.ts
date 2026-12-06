import { t } from '../i18n';
// シール（チャレンジの参加でもらえる／ポイントで交換する）。レアは交換所で「レア」と出す（仕様 5.2）
export type Sticker = { id: string; name: string };

export const STICKERS: Sticker[] = [
  { id: 'hitsuji', name: 'ひつじ' }, // お正月のお題の参加で
  { id: 'medama', name: t('めだま') },
  { id: 'bikkuri', name: t('びっくり') },
  { id: 'mushimegane', name: t('むしめがね') },
  { id: 'washi', name: t('マステ') },
  { id: 'kumo', name: t('くも') },
  { id: 'hoshi', name: t('ほし') },
  { id: 'hana', name: t('はな') },
  { id: 'obake', name: t('おばけ') },
];

export const stickerById = (id: string) => STICKERS.find((s) => s.id === id);
