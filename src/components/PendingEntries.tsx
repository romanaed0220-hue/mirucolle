// 収集に入れていないお題の作品（記録の入口から開く）。ENTRY_KEEP_DAYS 日たつと消える（仕様 5.1・2026-12-05）
import { useState } from 'preact/hooks';
import { Check, FlaskConical, X } from 'lucide-preact';
import { PHOTO_CHALLENGES, THEME_CHALLENGES } from '../config/challenges';
import { samplePhotoURL } from '../config/samplePhotos';
import { copyEntryToCollect, ENTRY_KEEP_DAYS, pendingEntries, useAppState } from '../data/store';
import { ShapeSticker } from './ShapeSticker';
import { t } from '../i18n';

const ALL = [...THEME_CHALLENGES, ...PHOTO_CHALLENGES];

export function PendingEntries({ onClose }: { onClose: () => void }) {
  const s = useAppState();
  // 開いているあいだに入れたものも「入れました」で見せておく
  const [ids] = useState(() => pendingEntries(s).map((e) => e.challengeId));
  const list = ids.map((id) => s.challengeEntries.find((e) => e.challengeId === id)!).filter(Boolean);
  return (
    <div class="flow past-list">
      <header class="flow-head">
        <button class="icon-btn" aria-label={t('閉じる')} onClick={onClose}><X size={20} strokeWidth={2.4} /></button>
        <h2 class="head friend-name">{t('収集に入れていない作品')}</h2>
      </header>
      <div class="past-list-body">
        <p class="small muted">{t('お題やおとしものに描いた作品で、まだ収集に入れていないものです。描いた日から {n} 日たつと消えます（描いたことは残ります）。', { n: ENTRY_KEEP_DAYS })}</p>
        <ul class="pending-list">
          {list.map((e) => {
            const c = ALL.find((x) => x.id === e.challengeId);
            const done = !!e.shapeId;
            return (
              <li class="card pending-item">
                <ShapeSticker shape={{ ...e, id: `pending-${e.challengeId}` }} maxSide={96} uid={`pending-${e.challengeId}`}
                  src={e.sampleSlug ? samplePhotoURL(e.sampleSlug) : undefined} />
                <div class="pending-text">
                  {c && <span class="small muted">{c.label}：{c.theme}</span>}
                  <b>{e.name}</b>
                  <button class="btn" disabled={done} onClick={() => copyEntryToCollect(e.challengeId)}>
                    {done ? <><Check size={16} strokeWidth={2.6} />{t('収集にも入れました')}</> : <><FlaskConical size={16} strokeWidth={2.4} />{t('収集にも入れる')}</>}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
