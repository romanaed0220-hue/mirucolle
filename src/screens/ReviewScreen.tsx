// これまでのピックアップ：月間ピックアップを月ごとに見返す（仕様 4.4）。つながりのピックアップの札から入る。数字は出さない
import { useMemo, useState } from 'preact/hooks';
import { X } from 'lucide-preact';
import { allPickups, monthLabel, monthStr, type Pickup } from '../config/pickup';
import { samplePhotoURL } from '../config/samplePhotos';
import { loadMakerBook } from '../data/maker';
import { useAppState } from '../data/store';
import { toSvgPath } from '../lib/path';
import { useFit } from '../lib/useFit';
import type { Point } from '../data/storage';
import { PenPath } from '../components/PenPath';
import { L, t } from '../i18n';
import { Portal } from '../components/Portal';

const COLORS = ['#FF8FB1', '#3A6FF7', '#3DCCC7', '#B79CFF', '#FF6B5B'];
const INK = '#1A1A1A';
const LINE = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' } as const;

function Lines({ outline, details, a, color, width, opacity = 1 }: { outline: Point[]; details: Point[][]; a: number; color: string; width: number; opacity?: number }) {
  const paths = [toSvgPath(outline, a, 1, true), ...details.map((d) => toSvgPath(d, a, 1, false))];
  return (
    <g opacity={opacity}>
      {paths.map((d) => <path d={d} {...LINE} stroke="#fff" stroke-width={width + 4} />)}
      {paths.map((d) => <path d={d} {...LINE} stroke={color} stroke-width={width} />)}
    </g>
  );
}

export function ReviewScreen() {
  const list = useMemo(() => allPickups(loadMakerBook()), []);
  const [open, setOpen] = useState<Pickup | null>(null);
  const now = monthStr();

  return (
    <div class="screen">
      <div class="screen-inner review">
        <p class="small review-lead">{L({
          ja: <>月間ピックアップは、その月にみんなの投稿の中から選ばれる、<b>いちばんいろんな見え方が集まった 1 枚</b>です。うまさではなく、どれだけ多くの見え方を引き出したかで選ばれます。つながりにときどき、虹色のふちで出てきます。</>,
          zh: <>月度精选是每个月从大家的发布中选出的、<b>收集到最多不同看法的那一张</b>。不看画得好不好，而是看它引出了多少种看法。它会偶尔带着彩虹边框出现在「交流」里。</>,
        })}</p>
        {list.length === 0 && <p class="small muted">{t('まだありません。')}</p>}
        <ul class="review-list">
          {list.map((p) => {
            const first = p.traces[0];
            return (
              <li>
                <button class="card review-item" onClick={() => setOpen(p)}>
                  <span class="review-thumb">
                    <img decoding="async" src={samplePhotoURL(p.slug)} alt="" />
                    <svg viewBox={`0 0 ${p.aspect} 1`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                      <Lines outline={first.outline} details={first.details} a={p.aspect} color={INK} width={3} />
                    </svg>
                  </span>
                  <span class="review-text">
                    <span class="small muted">{monthLabel(p.month)}{p.month === now ? t('（今月）') : ''}</span>
                    <b class="head">{first.name}</b>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      {open && <Portal><PickupDetail p={open} onClose={() => setOpen(null)} /></Portal>}
    </div>
  );
}

/** その月のピックアップ：さいしょの見え方と、その月のみんなの見え方 */
function PickupDetail({ p, onClose }: { p: Pickup; onClose: () => void }) {
  const mine = useAppState().myTraces[`pick-${p.month}`];
  const [ref, size] = useFit<HTMLDivElement>(p.aspect, 8);
  const [focus, setFocus] = useState<string | null>(null);
  const op = (id: string) => (focus !== null && focus !== id ? 0.15 : 1);
  const [first, ...rest] = p.traces;
  const a = p.aspect;
  const way = (id: string, color: string, label: string, cls = '') => (
    <button class={`way${focus === id ? ' on' : ''}`} aria-pressed={focus === id} onClick={() => setFocus(focus === id ? null : id)}>
      <i class={cls} style={cls ? undefined : { background: color }} />{label}
    </button>
  );

  return (
    <div class="flow past">
      <header class="flow-head">
        <button class="icon-btn" aria-label={t('閉じる')} onClick={onClose}><X size={20} strokeWidth={2.4} /></button>
        <span class="chip past-chip">{t('{month}のピックアップ', { month: monthLabel(p.month) })}</span>
      </header>
      <div class="past-stage" ref={ref}>
        <div class="past-photo" style={{ width: `${size.w}px`, height: `${size.h}px` }}>
          <img decoding="async" src={samplePhotoURL(p.slug)} alt="" draggable={false} />
          <svg viewBox={`0 0 ${a} 1`} preserveAspectRatio="none" aria-hidden="true">
            {p.traces.map((tr, i) => (
              <Lines outline={tr.outline} details={tr.details} a={a} color={i === 0 ? INK : COLORS[(i - 1) % COLORS.length]} width={i === 0 ? 4 : 3} opacity={op(tr.id)} />
            ))}
            {mine && (
              <g opacity={op('mine')}>
                <PenPath d={toSvgPath(mine.outline, a, 1, true)} pen={mine.outlinePen} base={4} halo={4} />
                {mine.details.map((d, i) => <PenPath d={toSvgPath(d, a, 1, false)} pen={mine.detailPens?.[i]} base={4} halo={4} />)}
              </g>
            )}
          </svg>
        </div>
      </div>
      <div class="past-foot">
        <div class="ways">
          {way(first.id, INK, t('さいしょ「{name}」', { name: first.name }))}
          {mine && way('mine', '', mine.name ? t('あなた「{name}」', { name: mine.name }) : t('あなた'), 'way-mine')}
          {rest.map((tr, i) => way(tr.id, COLORS[i % COLORS.length], tr.name))}
        </div>
      </div>
    </div>
  );
}
