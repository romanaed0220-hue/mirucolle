// B お題（季節のお題）がはじまったことを知らせるポップアップ。記録をはじめて開いたときに 1 回だけ（お題ごと）
import { Camera } from 'lucide-preact';
import type { ThemeChallenge } from '../config/challenges';
import { StickerArt } from './StickerArt';
import { t } from '../i18n';

type Props = { c: ThemeChallenge; onJoin: () => void; onClose: () => void };

export function ThemeAnnounce({ c, onJoin, onClose }: Props) {
  return (
    <div class="overlay" role="dialog" aria-modal="true" aria-label={c.label} onClick={onClose}>
      <div class="card odai-info theme-announce" onClick={(e) => e.stopPropagation()}>
        <span class="chip challenge-chip">{c.label}</span>
        <h2 class="head theme-announce-title">{t('{label}の収集がはじまりました！', { label: c.label })}</h2>
        <div class="theme-announce-art"><StickerArt id={c.reward.stickerId} /></div>
        <h3 class="head odai-info-theme">{c.theme}</h3>
        <p class="small">{c.lead}</p>
        <ol class="odai-info-steps small">
          <li>{t('身のまわりで見つけて、写真を撮る')}</li>
          <li>{t('見えた形を、指でなぞる')}</li>
          <li>{t('描き足して名前をつけたら、参加できます')}</li>
        </ol>
        <p class="small odai-info-rule">{t('参加すると、このシールとポイントがもらえます。期間は {end} まで。', { end: c.end.slice(5).replace('-', '/') })}</p>
        <button class="btn primary block" onClick={onJoin}><Camera size={18} strokeWidth={2.4} />{t('撮って参加')}</button>
        <button class="btn block" onClick={onClose}>{t('あとで')}</button>
      </div>
    </div>
  );
}
