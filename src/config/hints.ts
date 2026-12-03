import { t } from '../i18n';
/*
 * 記録の「今日のヒント」（仕様 4.1）。天気・時間帯・気温・風から、見つけやすそうな場所を問いかけで出す。
 * 「〜に見えませんか？」の形にして、答えは言わない（見つけるのは自分）。効果をうたう言い方はしない。
 */

/** 天気（WMO コードをまとめたもの） */
export type WeatherKind = 'clear' | 'cloudy' | 'rain' | 'snow' | 'fog' | 'storm';
/** 天気に重ねる条件 */
export type HintMod = 'night' | 'evening' | 'hot' | 'cold' | 'windy';

export const WEATHER_NAMES: Record<WeatherKind, string> = {
  clear: t('晴れ'), cloudy: t('くもり'), rain: t('雨'), snow: t('雪'), fog: t('きり'), storm: t('かみなり'),
};

/** 手で選ぶときの並び */
export const PICKABLE: WeatherKind[] = ['clear', 'cloudy', 'rain', 'snow'];

const BY_WEATHER: Record<WeatherKind, string[]> = {
  clear: [
    t('影が、なにかの形になっていませんか？'),
    t('木もれ日のまだら、顔に見えるかも。'),
    t('壁にうつった光のかたち、なにかに見えませんか？'),
    t('フェンスや自転車の影、重なったところをよく見て。'),
  ],
  cloudy: [
    t('雲のかたち、なにかに見えませんか？'),
    t('雲のすきまの青空、なにかの形かも。'),
    t('影のうすい日は、壁のしみや木の模様をじっくり。'),
  ],
  rain: [
    t('水たまりにうつったもの、なにかに見えませんか？'),
    t('窓の雨つぶ、ならぶと顔に見えるかも。'),
    t('ぬれて色が変わった地面、なにかの形になっていませんか？'),
    t('たたんだ傘のしわ、だれかの顔かも。'),
  ],
  snow: [
    t('雪のかたまり、なにかの生きものに見えませんか？'),
    t('足あとが、顔みたいに並んでいるかも。'),
    t('屋根や車につもった雪のかたち。'),
  ],
  fog: [
    t('もやの中の、ぼんやりした輪郭。なにに見える？'),
    t('くもった窓に、なにか見えませんか？'),
  ],
  storm: [
    t('今日は家の中で。カーテンのしわ、なにかに見えませんか？'),
    t('窓の外より、部屋の中。コンセント、顔に見えませんか？'),
  ],
};

const BY_MOD: Record<HintMod, string[]> = {
  night: [
    t('夜の窓あかり、ならぶと顔に見えるかも。'),
    t('街灯の下の影、なにかに見えませんか？'),
    t('暗い部屋の、家具のシルエット。'),
  ],
  evening: [
    t('夕方の長い影。だれかの影に見えませんか？'),
  ],
  hot: [
    t('コップについた水のあと、なにかの形かも。'),
    t('溶けかけのアイス、なにかに見えませんか？'),
  ],
  cold: [
    t('息でくもったガラスに、なにか見えませんか？'),
    t('お茶や鍋の湯気、すぐ消える形を見つけて。'),
  ],
  windy: [
    t('風でゆれる葉っぱ、だれかの手に見えませんか？'),
    t('流れていく雲を、少しのあいだ追いかけて。'),
  ],
};

/** 天気がわからないときも出せるもの */
const ANYTIME = [
  t('コンセントや蛇口、顔に見えませんか？'),
  t('トーストの焼き目、なにかに見えるかも。'),
  t('木の幹のこぶ、マンホールの模様をじっくり。'),
];

/** 晴れの夜に「影」「木もれ日」は出さない（夜は night のほうだけ） */
export function hintsFor(kind: WeatherKind | null, mods: HintMod[]): string[] {
  const night = mods.includes('night');
  const base = kind && !(night && kind === 'clear') ? BY_WEATHER[kind] : [];
  const extra = mods.flatMap((m) => BY_MOD[m]);
  const list = [...extra, ...base];
  return list.length ? list : ANYTIME;
}
