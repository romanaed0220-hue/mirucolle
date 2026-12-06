// 記録を保存したあとのポップアップ（仕様 4.1「保存后的弹窗」）：紙ふぶき＋できた形。
// ここからそのまま つながり に投稿できる（詳細の「⋯」まで行かなくてよい）。閉じると収集へ
import { useState } from 'preact/hooks';
import { Check, FlaskConical, Send, X } from 'lucide-preact';
import type { Shape } from '../data/storage';
import { setPosted, useAppState } from '../data/store';
import { isConnected } from '../data/remote';
import { logEvent } from '../data/events';
import { ShapeSticker } from './ShapeSticker';
import { Confetti } from './Confetti';
import { t } from '../i18n';

export function SavedPopup({ shapeId, points, onClose }: { shapeId: string; points: number; onClose: () => void }) {
  const state = useAppState();
  const shape: Shape | undefined = state.shapes.find((s) => s.id === shapeId);
  const [posted, setPostedNow] = useState(false);
  if (!shape) return null;

  const post = () => {
    setPosted(shape.id, true);
    setPostedNow(true);
    logEvent('saved_popup', 'post');
  };

  return (
    <div class="overlay celebrate" role="dialog" aria-modal="true" aria-label={t('保存しました！')} onClick={onClose}>
      <Confetti />
      <div class="card celebrate-card" onClick={(e) => e.stopPropagation()}>
        <button class="icon-btn celebrate-x" aria-label={t('閉じる')} onClick={onClose}><X size={18} strokeWidth={2.6} /></button>
        <h2 class="head celebrate-title">{t('保存しました！')}</h2>
        <div class="celebrate-work">
          <ShapeSticker shape={shape} maxSide={140} uid="saved" />
          <p class="head celebrate-name">{shape.name}</p>
        </div>
        <p class="small muted saved-sub">{t('収集に入りました。')}</p>
        {points > 0 && <p class="small celebrate-points">{t('ポイント')} <b>+{points}</b></p>}

        {posted ? (
          <p class="saved-posted"><Check size={18} strokeWidth={2.8} />{t('つながりに投稿しました')}</p>
        ) : (
          <>
            <button class="btn primary block" onClick={post}><Send size={18} strokeWidth={2.4} />{t('つながりに投稿する')}</button>
            <p class="small muted saved-note">{isConnected() ? t('テストの仲間にも見えます（名前は出ません）。あとから取り消せます。') : t('あとから取り消せます。')}</p>
          </>
        )}
        <button class={`btn block${posted ? ' primary' : ''}`} onClick={onClose}><FlaskConical size={18} strokeWidth={2.4} />{t('収集で見る')}</button>
      </div>
    </div>
  );
}
