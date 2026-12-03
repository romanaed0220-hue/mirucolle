/*
 * 瓶の形。絵は AI で描いたものを tools/jar_from_image.py で部品にした（public/jars/jar-<形>-<色>-back|front.webp）。
 * 物理の壁・口・外形は同じスクリプトが書き出した src/config/jars/<形>.json。
 * つぼは最初から使える。ほかは交換所の「瓶」で交換する（config/shop.ts と同じ id）。色（config/bottles.ts）とは自由に組み合わせる。
 */
import pot from './jars/pot.json';
import maru from './jars/maru.json';
import vase from './jars/vase.json';
import beaker from './jars/beaker.json';
import glass from './jars/glass.json';
import tube from './jars/tube.json';
import flask from './jars/flask.json';
import star from './jars/star.json';
import heart from './jars/heart.json';
import { t } from '../i18n';

export type JarGeom = {
  viewBox: number[];
  /** 物理の壁：口の左 → 底の真ん中 */
  wallLeft: number[][];
  /** 物理の壁：底の真ん中 → 口の右 */
  wallRight: number[][];
  /** 口の高さ（ふたを置く高さ） */
  rimY: number;
  /** 瓶の外形（影を除いた輪郭線の外側） */
  silhouette: number[][];
};

export type JarShape = { id: string; name: string; geom: JarGeom };

export const JAR_SHAPES: JarShape[] = [
  { id: 'pot', name: t('つぼ'), geom: pot },
  { id: 'maru', name: t('まる'), geom: maru },
  { id: 'vase', name: t('かびん'), geom: vase },
  { id: 'beaker', name: t('ビーカー'), geom: beaker },
  { id: 'glass', name: t('グラス'), geom: glass },
  { id: 'tube', name: t('しけんかん'), geom: tube },
  { id: 'flask', name: t('フラスコ'), geom: flask },
  { id: 'star', name: t('ほし'), geom: star },
  { id: 'heart', name: t('ハート'), geom: heart },
];

export const DEFAULT_JAR = 'pot';

export const jarShapeById = (id?: string) => JAR_SHAPES.find((j) => j.id === id) ?? JAR_SHAPES[0];

/** 使える瓶の形：つぼ＋交換したもの */
export const isJarOpen = (id: string, owned: string[]) => id === DEFAULT_JAR || owned.includes(id);

export const jarImg = (shape: string | undefined, color: string, layer: 'back' | 'front') =>
  `${import.meta.env.BASE_URL}jars/jar-${jarShapeById(shape).id}-${color}-${layer}.webp`;
