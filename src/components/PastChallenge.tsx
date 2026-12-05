// これまでのお題：みんなの見え方を見る（自分のがいちばん前、ほかはランダム）。
// 参加していなければ、ポイントで補参加できる（仕様 5.1）
import { useMemo, useState } from 'preact/hooks';
import { Pencil, X } from 'lucide-preact';
import { MAKEUP_PRICE, type PhotoChallenge, type ThemeChallenge } from '../config/challenges';
import { BUNDLED_TRACES, type SampleTrace } from '../config/feed';
import { SAMPLE_PHOTOS, samplePhotoURL } from '../config/samplePhotos';
import { loadMakerBook } from '../data/maker';
import { joinChallenge, useAppState } from '../data/store';
import { toSvgPath } from '../lib/path';
import { useFit } from '../lib/useFit';
import { PenPath } from './PenPath';
import { Portal } from './Portal';
import { ShapeSticker } from './ShapeSticker';
import { TraceFlow } from './TraceFlow';
import { t } from '../i18n';

const COLORS = ['#FF8FB1', '#3A6FF7', '#3DCCC7', '#B79CFF', '#FF6B5B'];
const LINE = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' } as const;

type Props = { challenge: PhotoChallenge | ThemeChallenge; onClose: () => void };

export function PastChallenge({ challenge, onClose }: Props) {
  return (
    <div class="flow past">
      <header class="flow-head">
        <button class="icon-btn" aria-label={t('閉じる')} onClick={onClose}><X size={20} strokeWidth={2.4} /></button>
        <span class="chip past-chip">{challenge.label}：{challenge.theme}</span>
      </header>
      {challenge.kind === 'photo' ? <PhotoPast c={challenge} /> : <ThemePast c={challenge} />}
    </div>
  );
}

function PhotoPast({ c }: { c: PhotoChallenge }) {
  const { challengeEntries, points } = useAppState();
  const entry = challengeEntries.find((e) => e.challengeId === c.id);
  const mine = entry && !entry.expired ? entry : undefined;
  const photo = SAMPLE_PHOTOS.find((p) => p.slug === c.slug)!;
  const [ref, size] = useFit<HTMLDivElement>(photo.aspect, 8);
  const [focus, setFocus] = useState<string | null>(null);
  const [drawing, setDrawing] = useState(false);
  // ほかの人はランダムな順に（比べられないように）。開いているあいだは同じ順
  const others = useMemo<SampleTrace[]>(() => {
    const list = [...(BUNDLED_TRACES[c.slug] ?? []), ...(loadMakerBook()[c.slug] ?? [])];
    return list.map((t) => [Math.random(), t] as const).sort((a, b) => a[0] - b[0]).map(([, t]) => t);
  }, [c.slug]);
  const fade = (id: string) => (focus !== null && focus !== id ? 0.15 : 1);
  const a = photo.aspect;

  return (
    <>
      <div class="past-stage" ref={ref}>
        <div class="past-photo" style={{ width: `${size.w}px`, height: `${size.h}px` }}>
          <img decoding="async" src={samplePhotoURL(c.slug)} alt="" draggable={false} />
          <svg viewBox={`0 0 ${a} 1`} preserveAspectRatio="none" aria-hidden="true">
            {others.map((t, i) => (
              <g opacity={fade(t.id)}>
                {[toSvgPath(t.outline, a, 1, true), ...t.details.map((d) => toSvgPath(d, a, 1, false))].map((d) => (
                  <>
                    <path d={d} {...LINE} stroke="#fff" stroke-width={7} />
                    <path d={d} {...LINE} stroke={COLORS[i % COLORS.length]} stroke-width={3} />
                  </>
                ))}
              </g>
            ))}
            {mine && (
              <g opacity={fade('mine')}>
                <PenPath d={toSvgPath(mine.outline, a, 1, true)} pen={mine.outlinePen} base={4} halo={4} />
                {mine.details.map((d, i) => <PenPath d={toSvgPath(d, a, 1, false)} pen={mine.detailPens?.[i]} base={4} halo={4} />)}
              </g>
            )}
          </svg>
        </div>
      </div>

      <div class="past-foot">
        <div class="ways">
          {mine && (
            <button class={`way${focus === 'mine' ? ' on' : ''}`} aria-pressed={focus === 'mine'} onClick={() => setFocus(focus === 'mine' ? null : 'mine')}>
              <i style={{ background: '#1A1A1A' }} />{t('あなた「{name}」', { name: mine.name })}
            </button>
          )}
          {others.map((t, i) => (
            <button class={`way${focus === t.id ? ' on' : ''}`} aria-pressed={focus === t.id} onClick={() => setFocus(focus === t.id ? null : t.id)}>
              <i style={{ background: COLORS[i % COLORS.length] }} />{t.name}
            </button>
          ))}
        </div>
        {entry?.expired && <p class="small muted">{t('あなたの作品は、収集に入れなかったので消えました（参加したことは残っています）。')}</p>}
        {others.length === 0 && <p class="small muted">{entry ? t('ほかの人の見え方は、まだありません。') : t('まだだれの見え方もありません。')}</p>}
        {!entry && (
          <>
            <button class="btn primary block" disabled={points < MAKEUP_PRICE}
              onClick={() => { if (confirm(t('{n} ポイントで、このお題にあとから参加しますか？', { n: MAKEUP_PRICE }))) setDrawing(true); }}>
              <Pencil size={16} strokeWidth={2.4} />{t('あとから参加する（{n} pt）', { n: MAKEUP_PRICE })}
            </button>
            {points < MAKEUP_PRICE && <p class="small muted past-note">{t('ポイントが足りません（いま {n} pt）。開催中のお題に参加するともらえます。', { n: points })}</p>}
          </>
        )}
      </div>

      {drawing && (
        <Portal>
          <TraceFlow photoURL={samplePhotoURL(c.slug)} aspect={a} topic={`${c.label}：${c.theme}`} saveLabel={t('参加する')}
            onClose={() => setDrawing(false)}
            onSave={async ({ outline, details, name, outlinePen, detailPens }) => {
              joinChallenge(
                { challengeId: c.id, createdAt: new Date().toISOString(), name, photoId: '', sampleSlug: c.slug, aspect: a, outline, details, outlinePen, detailPens },
                { points: -MAKEUP_PRICE },
              );
              setDrawing(false);
            }} />
        </Portal>
      )}
    </>
  );
}

function ThemePast({ c }: { c: ThemeChallenge }) {
  const { challengeEntries } = useAppState();
  const mine = challengeEntries.find((e) => e.challengeId === c.id);
  return (
    <div class="past-theme">
      {mine?.expired ? (
        <p class="small muted">{t('あなたの作品は、収集に入れなかったので消えました（参加したことは残っています）。')}</p>
      ) : mine ? (
        <div class="past-mine">
          <ShapeSticker shape={{ ...mine, id: `entry-${mine.challengeId}` }} maxSide={180} uid="past-theme" />
          <p class="head">{t('あなた「{name}」', { name: mine.name })}</p>
        </div>
      ) : <p class="small muted">{t('このお題には参加していません。')}</p>}
      <p class="small muted">{t('ほかの人の作品は、まだありません。')}</p>
    </div>
  );
}
