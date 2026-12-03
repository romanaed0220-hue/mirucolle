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
          {L({
            ja: <>
              <p class="small">身のまわりの「何かに見える」もの（顔に見える壁のしみ、動物に見える雲など）を写真に撮り、見えた形を指でなぞって集めるアプリです。SNS をながめる時間のかわりに、自分の目で何かを見つける時間をつくるために作りました。</p>
              <dl class="about-dl small">
                <dt>記録</dt><dd>写真を撮る → 見えた形を指で一周なぞる → 目や手足を描き足して名前をつける。</dd>
                <dt>収集</dt><dd>なぞった線の内側が切り抜かれて並びます。いくつか選んで瓶にまとめることもできます（コレクション）。</dd>
                <dt>つながり</dt><dd>ほかの人が写真になぞった形を見ます。ほとんどは見るだけです。</dd>
              </dl>
              <p class="small"><span class="mark">先に描く、それから見る</span>：つながりにときどき出る「あなたには何に見えますか？」のカードは、ほかの人の形がかくれています。先に自分でなぞると出てきます。人の答えを見る前に、自分に何が見えたかを描くためです。</p>
            </>,
            zh: <>
              <p class="small">拍下身边“看起来像什么”的东西（像脸的墙渍、像动物的云等），用手指描出看到的形状、收集起来的 App。做它的目的，是把刷 SNS 的时间换成用自己的眼睛发现东西的时间。</p>
              <dl class="about-dl small">
                <dt>记录</dt><dd>拍照 → 用手指把看到的形状描一圈 → 添上眼睛、手脚，起个名字。</dd>
                <dt>收集</dt><dd>描线圈住的部分会被剪下来排在这里。也可以挑几个装进瓶子（合集）。</dd>
                <dt>交流</dt><dd>看别人在照片上描的形状。大多数卡片直接看就行。</dd>
              </dl>
              <p class="small"><span class="mark">先画，再看</span>：「交流」里偶尔出现的「你觉得它像什么？」卡片会先藏起别人的形状，你先描完才会出现。这是为了在看别人的答案之前，先把自己看到的画下来。</p>
            </>,
          })}
          <p class="small muted">{t('データはこの端末の中だけに保存されます。')} v{APP_VERSION}</p>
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
