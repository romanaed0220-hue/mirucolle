// このアプリについて：アプリの考え方と、サンプル写真のクレジット（CC BY の表示義務）
import { ExternalLink } from 'lucide-preact';
import { SAMPLE_PHOTOS } from '../config/samplePhotos';
import { APP_VERSION } from '../config/env';
import { L, isZh, t } from '../i18n';
import { isConnected } from '../data/remote';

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
          {L({
            ja: <>
              <p class="small">身のまわりの「何かに見える」を撮って、指でなぞって集めるアプリです。</p>
              <dl class="about-dl small">
                <dt>記録</dt><dd>撮る → 指でなぞる → 描き足して名前をつける</dd>
                <dt>収集</dt><dd>切り抜かれた形が並びます。いくつか選んで瓶にまとめることもできます（コレクション）。</dd>
                <dt>つながり</dt><dd>みんなが見つけた形を見られます。「あなたには何に見えますか？」のカードは、自分でなぞるとみんなの形が出てきます。</dd>
              </dl>
            </>,
            zh: <>
              <p class="small">拍下身边“像什么”的东西，用手指描出来、收集起来的 App。</p>
              <dl class="about-dl small">
                <dt>记录</dt><dd>拍照 → 手指描边 → 添画、起名</dd>
                <dt>收集</dt><dd>抠下来的形状会排在这里，也可以挑几个装进瓶子（合集）。</dd>
                <dt>交流</dt><dd>浏览大家发现的形状。遇到「你觉得它像什么？」卡片，自己描完后就能看到大家的形状。</dd>
              </dl>
            </>,
          })}
          <p class="small muted">{isConnected() ? t('データはこの端末に保存されます。つながりに出した形と描いた形は、テスト用のサーバーにも送られます。') : t('データはこの端末の中だけに保存されます。')} v{APP_VERSION}</p>
        </div>

        <h2 class="head about-h">{t('写真クレジット')}</h2>
        <p class="small muted">{t('つながりのサンプル写真は Wikimedia Commons の自由ライセンスの写真を、縮小して使っています。')}</p>
        <ul class="credits">
          {SAMPLE_PHOTOS.map((p) => (
            <li>
              <b>{p.what}</b>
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
