/*
 * 記録の「今日のヒント」（仕様 4.1）。天気・時間帯・気温・風から、見つけやすそうな場所を問いかけで出す。
 * 「〜に見えませんか？」の形にして、答えは言わない（見つけるのは自分）。効果をうたう言い方はしない。
 */

/** 天気（WMO コードをまとめたもの） */
export type WeatherKind = 'clear' | 'cloudy' | 'rain' | 'snow' | 'fog' | 'storm';
/** 天気に重ねる条件 */
export type HintMod = 'night' | 'evening' | 'hot' | 'cold' | 'windy';

export const WEATHER_NAMES: Record<WeatherKind, string> = {
  clear: '晴れ', cloudy: 'くもり', rain: '雨', snow: '雪', fog: 'きり', storm: 'かみなり',
};

/** 手で選ぶときの並び */
export const PICKABLE: WeatherKind[] = ['clear', 'cloudy', 'rain', 'snow'];

const BY_WEATHER: Record<WeatherKind, string[]> = {
  clear: [
    '影が、なにかの形になっていませんか？',
    '木もれ日のまだら、顔に見えるかも。',
    '壁にうつった光のかたち、なにかに見えませんか？',
    'フェンスや自転車の影、重なったところをよく見て。',
  ],
  cloudy: [
    '雲のかたち、なにかに見えませんか？',
    '雲のすきまの青空、なにかの形かも。',
    '影のうすい日は、壁のしみや木の模様をじっくり。',
  ],
  rain: [
    '水たまりにうつったもの、なにかに見えませんか？',
    '窓の雨つぶ、ならぶと顔に見えるかも。',
    'ぬれて色が変わった地面、なにかの形になっていませんか？',
    'たたんだ傘のしわ、だれかの顔かも。',
  ],
  snow: [
    '雪のかたまり、なにかの生きものに見えませんか？',
    '足あとが、顔みたいに並んでいるかも。',
    '屋根や車につもった雪のかたち。',
  ],
  fog: [
    'もやの中の、ぼんやりした輪郭。なにに見える？',
    'くもった窓に、なにか見えませんか？',
  ],
  storm: [
    '今日は家の中で。カーテンのしわ、なにかに見えませんか？',
    '窓の外より、部屋の中。コンセント、顔に見えませんか？',
  ],
};

const BY_MOD: Record<HintMod, string[]> = {
  night: [
    '夜の窓あかり、ならぶと顔に見えるかも。',
    '街灯の下の影、なにかに見えませんか？',
    '暗い部屋の、家具のシルエット。',
  ],
  evening: [
    '夕方の長い影。だれかの影に見えませんか？',
  ],
  hot: [
    'コップについた水のあと、なにかの形かも。',
    '溶けかけのアイス、なにかに見えませんか？',
  ],
  cold: [
    '息でくもったガラスに、なにか見えませんか？',
    'お茶や鍋の湯気、すぐ消える形を見つけて。',
  ],
  windy: [
    '風でゆれる葉っぱ、だれかの手に見えませんか？',
    '流れていく雲を、少しのあいだ追いかけて。',
  ],
};

/** 天気がわからないときも出せるもの */
const ANYTIME = [
  'コンセントや蛇口、顔に見えませんか？',
  'トーストの焼き目、なにかに見えるかも。',
  '木の幹のこぶ、マンホールの模様をじっくり。',
];

/** 晴れの夜に「影」「木もれ日」は出さない（夜は night のほうだけ） */
export function hintsFor(kind: WeatherKind | null, mods: HintMod[]): string[] {
  const night = mods.includes('night');
  const base = kind && !(night && kind === 'clear') ? BY_WEATHER[kind] : [];
  const extra = mods.flatMap((m) => BY_MOD[m]);
  const list = [...extra, ...base];
  return list.length ? list : ANYTIME;
}
