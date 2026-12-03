// このアプリについて：アプリの考え方と、サンプル写真のクレジット（CC BY の表示義務）
import { ExternalLink } from 'lucide-preact';
import { SAMPLE_PHOTOS } from '../config/samplePhotos';
import { APP_VERSION } from '../config/env';
import { L, isZh, t } from '../i18n';

// ライセンス本文へのリンク（CC BY は表示義務）
function licenseURL(lic: string): string | null {
  const m = lic.match(/^CC BY (\d\.\d)/);
  if (m) return `https://creativecommons.org/licenses/by/${m[1]}/deed.${isZh ? 'zh-hans' : 'ja'}`;
  if (lic === 'CC0') return 'https://creativecommons.org/publicdomain/zero/1.0/deed.' + (isZh ? 'zh-hans' : 'ja');
  return null;
}

export function AboutScreen() {
  return (
    <div class="screen">
      <div class="screen-inner about">
        <div class="card about-card">
          <p class="small">
            {L({
              ja: <>ミルコレは<span class="mark">先に描く、それから見る</span>アプリです。
                日常の「何かに見える」を自分でなぞって、あつめます。つながりでは、ほかの人の見え方をながめるだけでも大丈夫。ときどき出てくる「あなたには何に見えますか？」の写真は、先に自分でなぞると、みんなの見え方がひらきます。</>,
              zh: <>ミルコレ是一个<span class="mark">先画，再看</span>的 App。
                把日常里"看起来像什么"的东西亲手描下来，收集起来。在「交流」里，只是看看别人的看法也完全可以。偶尔出现的「你觉得它像什么？」的照片，自己先描一遍，就能看到大家的看法。</>,
            })}
          </p>
          <p class="small muted">{t('データはこの端末の中だけに保存されます。')} v{APP_VERSION}</p>
        </div>

        <h2 class="head about-h">{t('写真クレジット')}</h2>
        <p class="small muted">{t('つながりのサンプル写真は Wikimedia Commons の自由ライセンスの写真を、縮小して使っています。')}</p>
        <ul class="credits">
          {SAMPLE_PHOTOS.map((p) => (
            <li>
              <b>{t(p.what)}</b>
              <span class="small">
                {p.credit.author}／{licenseURL(p.credit.license)
                  ? <a href={licenseURL(p.credit.license)!} target="_blank" rel="noopener noreferrer">{p.credit.license}</a>
                  : p.credit.license}
              </span>
              <a class="small" href={p.credit.url} target="_blank" rel="noopener noreferrer">
                {p.credit.title}<ExternalLink size={12} strokeWidth={2.4} />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
