// 記録の「おとしもの」（A 官方照片型）をタップしたときの説明。描きかたを見せてから、つながりの 1 枚目へ
import { Pencil, X } from 'lucide-preact';
import type { PhotoChallenge } from '../config/challenges';
import { samplePhotoURL } from '../config/samplePhotos';
import { L, t } from '../i18n';

type Props = { c: PhotoChallenge; joined: boolean; onGo: () => void; onClose: () => void };

export function OdaiInfo({ c, joined, onGo, onClose }: Props) {
  return (
    <div class="overlay" role="dialog" aria-modal="true" aria-label={`${c.label}：${c.theme}`} onClick={onClose}>
      <div class="card odai-info" onClick={(e) => e.stopPropagation()}>
        <button class="icon-btn odai-info-x" aria-label={t('閉じる')} onClick={onClose}><X size={18} strokeWidth={2.6} /></button>
        <img class="odai-info-photo" decoding="async" src={samplePhotoURL(c.slug)} alt="" />
        <span class="chip odai-card-chip">{c.label}</span>
        <h2 class="head odai-info-theme">{c.theme}</h2>
        <p class="small">{L({ ja: <>だれかが落としていった写真みたい。……ちょっとくらい描いても、いいよね！？<br />ほかの人も<b>この同じ1枚</b>に、こっそり描いているみたいです。</>, zh: <>好像是谁掉在这里的照片。……稍微画一画，应该没关系吧！？<br />其他人好像也在<b>这同一张</b>上偷偷画过。</> })}</p>
        <ol class="odai-info-steps small">
          <li>{t('「つながり」の1枚目で、見えた形を指でなぞる')}</li>
          <li>{t('目や手足を描き足して、名前をつける')}</li>
          <li>{t('「できた」を押すと、ほかの人が描いた形も見える')}</li>
        </ol>
        <p class="small odai-info-rule">{t('描くとポイントがもらえます。（次の写真が落ちてくるまで描けます）')}</p>
        <button class="btn primary block" onClick={onGo}>
          {joined ? t('みんなの見え方を見る') : <><Pencil size={16} strokeWidth={2.4} />{t('描いてみる')}</>}
        </button>
      </div>
    </div>
  );
}
