// これまでのお題：記録の「これまでのお題 ›」から。年ごとにまとめて、参加した／まだ で絞り込める
import { useState } from 'preact/hooks';
import { X } from 'lucide-preact';
import type { PhotoChallenge, ThemeChallenge } from '../config/challenges';
import { samplePhotoURL } from '../config/samplePhotos';
import { useAppState } from '../data/store';
import { StickerArt } from './StickerArt';
import { t } from '../i18n';

type C = PhotoChallenge | ThemeChallenge;

export function PastCard({ c, did, onOpen }: { c: C; did: boolean; onOpen: () => void }) {
  return (
    <button class="card past-card" onClick={onOpen}>
      <span class="past-thumb">
        {c.kind === 'photo' ? <img decoding="async" loading="lazy" src={samplePhotoURL(c.slug)} alt="" /> : <StickerArt id={c.reward.stickerId} />}
      </span>
      <span class="small past-label">{c.label}</span>
      <b class="past-theme-name">{c.theme}</b>
      <span class={`past-state${did ? ' did' : ''}`}>{did ? t('参加ずみ') : t('見る・あとから参加')}</span>
    </button>
  );
}

const FILTERS = [
  { id: 'all', label: t('すべて') },
  { id: 'did', label: t('参加した') },
  { id: 'not', label: t('まだ') },
] as const;

export function PastList({ items, onOpen, onClose }: { items: C[]; onOpen: (id: string) => void; onClose: () => void }) {
  const { challengeEntries } = useAppState();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('all');
  const did = (c: C) => challengeEntries.some((e) => e.challengeId === c.id);
  const shown = items.filter((c) => filter === 'all' || (filter === 'did' ? did(c) : !did(c)));
  // 年ごとに（items は新しい順）
  const years: [string, C[]][] = [];
  for (const c of shown) {
    const y = c.start.slice(0, 4);
    const last = years[years.length - 1];
    if (last && last[0] === y) last[1].push(c); else years.push([y, [c]]);
  }
  return (
    <div class="flow past-list">
      <header class="flow-head">
        <button class="icon-btn" aria-label={t('閉じる')} onClick={onClose}><X size={20} strokeWidth={2.4} /></button>
        <h2 class="head friend-name">{t('これまでのおとしもの・お題')}</h2>
      </header>
      <div class="cat-tabs" role="tablist">
        {FILTERS.map((f) => (
          <button role="tab" aria-selected={filter === f.id} class={filter === f.id ? 'on' : ''} onClick={() => setFilter(f.id)}>{f.label}</button>
        ))}
      </div>
      <div class="past-list-body">
        {years.length === 0 && <p class="small muted">{t('ありません。')}</p>}
        {years.map(([y, list]) => (
          <section>
            <h3 class="head past-year">{y}</h3>
            <div class="past-grid">{list.map((c) => <PastCard c={c} did={did(c)} onOpen={() => onOpen(c.id)} />)}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
