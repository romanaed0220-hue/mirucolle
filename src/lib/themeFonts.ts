// きせかえ「らくがき帳」の手書きの見出し字体。使うときだけ Google Fonts から読む（styles/theme-rakugaki.css）
import { LANG } from '../i18n';

let loaded = false;
export function loadRakugakiFont() {
  if (loaded) return;
  loaded = true;
  const family = LANG === 'zh' ? 'ZCOOL+KuaiLe' : 'Yomogi';
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${family}&display=swap`;
  document.head.appendChild(link);
}
