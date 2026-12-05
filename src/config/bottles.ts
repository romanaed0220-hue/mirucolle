import { t } from '../i18n';
/*
 * 瓶の色。ソーダは最初から、ほかは交換所（「瓶」）でポイントと交換する。お題のごほうびでもらえることもある
 * （config/challenges.ts の reward.items）。2026-12-05 用户定（以前は「発表した回数で解ける」）。
 */
export type BottleStyle = {
  id: string;
  name: string;
  /** ガラスの色 */
  glass: string;
  /** 栓の色 */
  cap: string;
};

export const BOTTLES: BottleStyle[] = [
  { id: 'soda', name: t('ソーダ'), glass: '#BFEDEB', cap: '#3DCCC7' },
  { id: 'peach', name: t('もも'), glass: '#FFD6E2', cap: '#FF8FB1' },
  { id: 'lemon', name: t('レモン'), glass: '#FFF1B8', cap: '#FFD23F' },
  { id: 'lilac', name: t('ライラック'), glass: '#E6DCFF', cap: '#B79CFF' },
  { id: 'night', name: t('よぞら'), glass: '#C9D6FF', cap: '#3A6FF7' },
];

/** 最初から使える色 */
export const DEFAULT_BOTTLE = 'soda';

/** その色を使えるか（最初の色、または交換・ごほうびで持っている） */
export const isBottleOpen = (id: string, owned: string[]) => id === DEFAULT_BOTTLE || owned.includes(id);

export const bottleById = (id: string) => BOTTLES.find((b) => b.id === id) ?? BOTTLES[0];

/** 1 つの瓶に入れられる形の上限（物理演算を軽く保つため） */
export const BOTTLE_MAX_SHAPES = 12;
