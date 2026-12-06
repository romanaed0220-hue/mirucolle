// 絵ごと変わるきせかえの見出しの字体。使うときだけ Google Fonts から読む（styles/theme-rakugaki.css・theme-yuki.css）
import { LANG } from '../i18n';

const FAMILIES: Record<string, { ja: string; zh: string }> = {
  rakugaki: { ja: 'Yomogi', zh: 'ZCOOL+KuaiLe' },
  hatsuyuki: { ja: 'Shippori+Mincho:wght@500', zh: 'Noto+Serif+SC:wght@600' },
};
const loaded = new Set<string>();
export function loadThemeFont(theme?: string) {
  const f = theme && FAMILIES[theme];
  if (!f || loaded.has(theme)) return;
  loaded.add(theme);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${LANG === 'zh' ? f.zh : f.ja}&display=swap`;
  document.head.appendChild(link);
}
