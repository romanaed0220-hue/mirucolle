// 記録の「いまのお題」（A 官方照片型）をタップしたときの説明。参加のしかたを見せてから、つながりの 1 枚目へ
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
        <span class="chip odai-card-chip">{t('{label}・開催中', { label: c.label })}</span>
        <h2 class="head odai-info-theme">{c.theme}</h2>
        <p class="small">{L({ ja: <>みんなで<b>同じ 1 枚の写真</b>に、それぞれの見え方を描くお題です。同じ写真でも、人によって見えるものはちがいます。</>, zh: <>大家在<b>同一张照片</b>上，画出各自看法的主题。即使是同一张照片，每个人看到的东西也不一样。</> })}</p>
        <ol class="odai-info-steps small">
          <li>{t('つながりの 1 枚目で、この写真を指でなぞる')}</li>
          <li>{t('目や手足を描き足して、名前をつける')}</li>
          <li>{t('「参加する」で、ほかの人の見え方がひらく')}</li>
        </ol>
        <p class="small odai-info-rule"><span class="mark">{t('先に描く、それから見る。')}</span>{t('参加するとポイントがもらえます。次のお題が始まるまで参加できます。')}</p>
        <button class="btn primary block" onClick={onGo}>
          {joined ? t('みんなの見え方を見る') : <><Pencil size={16} strokeWidth={2.4} />{t('いまから参加する')}</>}
        </button>
      </div>
    </div>
  );
}
