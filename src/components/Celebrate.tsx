// A お題に参加したあとのお祝い：紙ふぶきが舞うポップアップ。
// 開催中の B お題があれば、ワンタップでそちら（記録）へ。閉じるだけでもよい。
import { useEffect, useMemo, useState } from 'preact/hooks';
import { ArrowRight, Check, FlaskConical, X } from 'lucide-preact';
import type { PhotoChallenge, ThemeChallenge } from '../config/challenges';
import { samplePhotoURL } from '../config/samplePhotos';
import { giftNames } from '../config/shop';
import type { ChallengeEntry } from '../data/storage';
import { copyEntryToCollect } from '../data/store';
import { ShapeSticker } from './ShapeSticker';
import { StickerArt } from './StickerArt';
import { useTip } from './Tip';
import { t } from '../i18n';

const CONFETTI = ['#FF8FB1', '#FFD23F', '#3DCCC7', '#B79CFF', '#3A6FF7', '#FF6B5B'];

type Props = {
  challenge: PhotoChallenge;
  entry: ChallengeEntry;
  /** 開催中でまだ参加していない B お題（なければ出さない） */
  next?: ThemeChallenge | null;
  onGoNext: () => void;
  onClose: () => void;
};

export function Celebrate({ challenge, entry, next, onGoNext, onClose }: Props) {
  const [copied, setCopied] = useState(!!entry.shapeId);
  // はじめて A を描いたときだけ、見られるようになったこと・毎月あることを添える（仕様 7.3）
  const [first, doneFirst] = useTip('odai-done');
  const [showFirst] = useState(first);
  useEffect(() => { if (first) doneFirst(); }, []);
  // 紙ふぶき：位置・色・形・速さをばらばらに（毎回同じでなくてよい）
  const pieces = useMemo(() => Array.from({ length: 34 }, (_, i) => ({
    left: Math.random() * 100,
    delay: Math.random() * 0.9,
    dur: 1.8 + Math.random() * 1.6,
    rot: Math.random() * 360,
    drift: (Math.random() - 0.5) * 80,
    color: CONFETTI[i % CONFETTI.length],
    kind: i % 3, // 0：細長い紙 1：丸 2：くるくるリボン
  })), []);
  const shape = { id: `entry-${entry.challengeId}`, createdAt: entry.createdAt, name: entry.name, photoId: '', aspect: entry.aspect,
    outline: entry.outline, details: entry.details, outlinePen: entry.outlinePen, detailPens: entry.detailPens };

  return (
    <div class="overlay celebrate" role="dialog" aria-modal="true" aria-label={t('描きました')} onClick={onClose}>
      <div class="confetti" aria-hidden="true">
        {pieces.map((p) => (
          <i class={`cf cf-${p.kind}`} style={{
            left: `${p.left}%`, background: p.kind === 2 ? 'none' : p.color, color: p.color,
            animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`,
            '--rot': `${p.rot}deg`, '--drift': `${p.drift}px`,
          }} />
        ))}
      </div>

      <div class="card celebrate-card" onClick={(e) => e.stopPropagation()}>
        <button class="icon-btn celebrate-x" aria-label={t('閉じる')} onClick={onClose}><X size={18} strokeWidth={2.6} /></button>
        <span class="chip celebrate-chip">{challenge.label}：{challenge.theme}</span>
        <h2 class="head celebrate-title">{t('描きました！')}</h2>
        {showFirst && (
          <div class="celebrate-first">
            <p class="small"><b>{t('これで、ほかの人がこの写真に描いた形も見られるようになりました！')}</b></p>
            <p class="small muted">{t('こういう写真は、毎月 1 枚落ちてきます。気軽にどうぞ。')}</p>
          </div>
        )}
        <div class="celebrate-work">
          <ShapeSticker shape={shape} maxSide={120} uid="celebrate" src={samplePhotoURL(challenge.slug)} />
          <p class="head celebrate-name">{entry.name}</p>
        </div>
        <p class="small celebrate-points">{t('ポイント')} <b>+{challenge.reward.points}</b></p>
        {challenge.reward.items?.length ? <p class="small celebrate-points">{t('おまけ：{names}', { names: giftNames(challenge.reward.items) })}</p> : null}

        <button class="btn block" onClick={async () => { setCopied(true); await copyEntryToCollect(entry.challengeId); }} disabled={copied}>
          {copied ? <><Check size={18} strokeWidth={2.6} />{t('収集にも入れました')}</> : <><FlaskConical size={18} strokeWidth={2.4} />{t('収集にも入れる')}</>}
        </button>
        {!copied && <p class="small muted cd-keep">{t('入れなくても、3 日のあいだは記録の画面から入れられます。')}</p>}
        {next && (
          <button class="btn primary block celebrate-next" onClick={onGoNext}>
            <span class="celebrate-next-art"><StickerArt id={next.reward.stickerId} /></span>
            <span>{next.label}「{next.theme}」<br /><small>{t('にも参加する')}</small></span>
            <ArrowRight size={18} strokeWidth={2.6} />
          </button>
        )}
        <button class="btn-text small" onClick={onClose}>{t('とじる')}</button>
      </div>
    </div>
  );
}
