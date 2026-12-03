/*
 * つながりの 1 枚。
 * - view：だれかが描いた形をそのまま見る
 * - ask / odai：「先に描く、それから見る」。描くまでは写真と問いかけだけ、描いたらほかの人の見え方がひらく
 * 数字（何人が描いたか等）はどこにも出さない。
 */
import { useMemo, useState } from 'preact/hooks';
import { ChevronRight, Lock, Pencil, Sparkles } from 'lucide-preact';
import { href } from '../router';
import { logEvent } from '../data/events';
import type { FeedItem, PickItem, SampleTrace } from '../config/feed';
import type { MyTrace, Point } from '../data/storage';
import { toSvgPath } from '../lib/path';
import { useFit } from '../lib/useFit';
import { usePhotoURL } from '../data/photos';
import { useAppState } from '../data/store';
import { cardFrameClass } from './CardFrame';
import { PenPath } from './PenPath';
import { StickerLayer } from './StickerLayer';

const COLORS = ['var(--c-pink)', 'var(--c-blue)', 'var(--c-teal)', 'var(--c-lilac)', 'var(--c-yellow)'];
const INK = '#1A1A1A';

function Lines({ outline, details, aspect, color, width, faded }: { outline: Point[]; details: Point[][]; aspect: number; color: string; width: number; faded?: boolean }) {
  const common = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' } as const;
  const paths = [toSvgPath(outline, aspect, 1, true), ...details.map((d) => toSvgPath(d, aspect, 1, false))];
  return (
    <g opacity={faded ? 0.18 : 1}>
      {paths.map((d) => <path d={d} stroke="#fff" stroke-width={width + 4} {...common} />)}
      {paths.map((d) => <path d={d} stroke={color} stroke-width={width} {...common} />)}
    </g>
  );
}

function Photo({ item, children }: { item: FeedItem; children?: preact.ComponentChildren }) {
  const [stageRef, size] = useFit<HTMLDivElement>(item.aspect);
  const ownURL = usePhotoURL(item.kind === 'view' ? item.ownPhotoId : undefined);
  const src = item.kind === 'view' && item.ownPhotoId ? ownURL : item.photo;
  return (
    <div class="feed-stage" ref={stageRef}>
      <div class="feed-photo" style={{ width: `${size.w}px`, height: `${size.h}px` }}>
        {src && <img decoding="async" src={src} alt="" draggable={false} />}
        {children}
        {item.kind === 'view' && <StickerLayer items={item.stickers} />}
      </div>
    </div>
  );
}

const overlay = (aspect: number, inner: preact.ComponentChildren) => (
  <svg viewBox={`0 0 ${aspect} 1`} preserveAspectRatio="none" aria-hidden="true">{inner}</svg>
);

type Props = { item: FeedItem; mine: MyTrace | undefined; onDraw: () => void; onNext: () => void };

export function FeedCard(props: Props) {
  return props.item.kind === 'pick' ? <PickCard {...props} item={props.item} /> : <BasicCard {...props} />;
}

/**
 * 月間ピックアップ：さいしょはその写真のさいしょの見え方だけ。ひらくと、その月にみんながなぞった見え方が全部重なる。
 * 虹の縁とポップは、めくっていちばん上に来たときだけ（CSS：.stack-card[data-depth="0"]）。数字は出さない
 */
const BURST = ['#FF8FB1', '#FFD23F', '#3DCCC7', '#B79CFF', '#3A6FF7', '#FF6B5B'];

/** ピックアップがいちばん上に来た瞬間に、カードのまわりへ紙ふぶきがはじける（CSS で data-depth=0 のときだけ表示＝そのとき再生） */
function PickBurst() {
  const pieces = useMemo(() => Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2 + Math.random() * 0.3;
    const r = 150 + Math.random() * 130;
    return {
      dx: Math.cos(a) * r, dy: Math.sin(a) * r * 1.3 - 40,
      rot: Math.random() * 720 - 360, delay: Math.random() * 0.08,
      color: BURST[i % BURST.length], kind: i % 3,
    };
  }), []);
  return (
    <div class="pick-burst" aria-hidden="true">
      {pieces.map((p) => (
        <i class={`pb pb-${p.kind}`} style={{
          background: p.kind === 2 ? 'none' : p.color, color: p.color, animationDelay: `${p.delay}s`,
          '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, '--rot': `${p.rot}deg`,
        }} />
      ))}
    </div>
  );
}

function PickCard({ item, mine, onDraw, onNext }: Props & { item: PickItem }) {
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  const [first, ...rest] = item.traces;
  const fade = (id: string) => focus !== null && focus !== id;
  return (
    <>
    <article class={`card feed-card is-pick${open ? ' is-revealed' : ''}`}>
      <Photo item={item}>{overlay(item.aspect, open ? (
        <>
          {item.traces.map((t, i) => (
            <Lines outline={t.outline} details={t.details} aspect={item.aspect} color={i === 0 ? INK : COLORS[(i - 1) % COLORS.length]} width={i === 0 ? 4 : 3} faded={fade(t.id)} />
          ))}
          {mine && (
            <g opacity={fade('mine') ? 0.18 : 1}>
              <PenPath d={toSvgPath(mine.outline, item.aspect, 1, true)} pen={mine.outlinePen} base={4} halo={4} />
              {mine.details.map((d, i) => <PenPath d={toSvgPath(d, item.aspect, 1, false)} pen={mine.detailPens?.[i]} base={4} halo={4} />)}
            </g>
          )}
        </>
      ) : <Lines outline={first.outline} details={first.details} aspect={item.aspect} color={INK} width={4} />)}</Photo>
      <a class="chip pick-tag" href={href('review')} aria-label="今月のピックアップ。これまでのピックアップを見る">
        <Sparkles size={14} strokeWidth={2.6} />今月のピックアップ<ChevronRight size={14} strokeWidth={2.8} />
      </a>
      <div class="feed-body">
        {!open ? (
          <>
            <p class="small muted">いろんな見え方が集まった 1 枚</p>
            <h2 class="head feed-name">{first.name}</h2>
            <div class="feed-actions">
              <button class="btn" onClick={onNext}>次へ</button>
              <button class="btn primary" onClick={() => { logEvent('pick_open'); setOpen(true); }}>みんなの見え方</button>
            </div>
          </>
        ) : (
          <>
            <h2 class="head feed-q small-q">みんなの見え方</h2>
            <div class="ways">
              <button aria-pressed={focus === first.id} class={`way${focus === first.id ? ' on' : ''}`} onClick={() => setFocus(focus === first.id ? null : first.id)}>
                <i style={{ background: INK }} />さいしょ「{first.name}」
              </button>
              {mine && (
                <button aria-pressed={focus === 'mine'} class={`way${focus === 'mine' ? ' on' : ''}`} onClick={() => setFocus(focus === 'mine' ? null : 'mine')}>
                  <i class="way-mine" />あなた{mine.name ? `「${mine.name}」` : ''}
                </button>
              )}
              {rest.map((t, i) => (
                <button aria-pressed={focus === t.id} class={`way${focus === t.id ? ' on' : ''}`} onClick={() => setFocus(focus === t.id ? null : t.id)}>
                  <i style={{ background: COLORS[i % COLORS.length] }} />{t.name}
                </button>
              ))}
            </div>
            <div class="feed-actions">
              {!mine && <button class="btn" onClick={onDraw}><Pencil size={16} strokeWidth={2.4} />わたしもなぞる</button>}
              <button class="btn primary" onClick={onNext}>次へ</button>
            </div>
          </>
        )}
      </div>
    </article>
    <PickBurst />
    </>
  );
}

function BasicCard({ item, mine, onDraw, onNext }: Props) {
  const equippedCard = useAppState().equipped.card;
  const [focus, setFocus] = useState<string | null>(null); // 強調表示する見え方（null = 全部）
  if (item.kind === 'pick') return null;

  // だれかの形をそのまま見るカード
  if (item.kind === 'view') {
    const t = item.trace;
    // 自分の投稿だけ、カードの縁どりにする（かざるで選んだもの。古い形はもちもので選んだもの）
    return (
      <article class={`card feed-card${item.ownPhotoId ? cardFrameClass(item.card !== undefined ? item.card || undefined : equippedCard) : ''}`}>
        <Photo item={item}>{overlay(item.aspect, item.ownPhotoId ? (
          // 自分の投稿は、描いたときのペンのまま
          <>
            <PenPath d={toSvgPath(t.outline, item.aspect, 1, true)} pen={t.outlinePen} base={4} halo={4} />
            {t.details.map((d, i) => <PenPath d={toSvgPath(d, item.aspect, 1, false)} pen={t.detailPens?.[i]} base={4} halo={4} />)}
          </>
        ) : <Lines outline={t.outline} details={t.details} aspect={item.aspect} color={INK} width={4} />)}</Photo>
        <div class="feed-body">
          <p class="small muted">{item.ownPhotoId ? 'あなたの投稿' : 'だれかの見え方'}</p>
          <h2 class="head feed-name">{t.name}</h2>
          <button class="btn block feed-next" onClick={onNext}>次へ</button>
        </div>
      </article>
    );
  }

  const others: SampleTrace[] = item.traces;
  const isOdai = item.kind === 'odai';

  // 先に描く、それから見る
  if (!mine) {
    return (
      <article class="card feed-card is-ask">
        <Photo item={item} />
        {isOdai && <span class="chip feed-tag">{item.odaiTitle}</span>}
        <div class="feed-body">
          <h2 class="head feed-q">あなたには<br />何に見えますか？</h2>
          <p class="small feed-rule">
            <Lock size={14} strokeWidth={2.4} />
            <span><span class="mark">先に描く、それから見る。</span>なぞると、ほかの人の見え方がひらきます。</span>
          </p>
          {others.length === 0 && <p class="small muted feed-first">まだだれも描いていない写真です。</p>}
          <div class="feed-actions">
            <button class="btn" onClick={onNext}>スキップ</button>
            <button class="btn primary" onClick={onDraw}><Pencil size={16} strokeWidth={2.4} />なぞってみる</button>
          </div>
        </div>
      </article>
    );
  }

  // 描いたので、ほかの人の見え方がひらいた
  return (
    <article class="card feed-card is-revealed">
      <Photo item={item}>
        {overlay(item.aspect, (
          <>
            {others.map((t, i) => (
              <Lines outline={t.outline} details={t.details} aspect={item.aspect} color={COLORS[i % COLORS.length]} width={3}
                faded={focus !== null && focus !== t.id} />
            ))}
            <g opacity={focus !== null && focus !== 'mine' ? 0.18 : 1}>
              <PenPath d={toSvgPath(mine.outline, item.aspect, 1, true)} pen={mine.outlinePen} base={4} halo={4} />
              {mine.details.map((d, i) => <PenPath d={toSvgPath(d, item.aspect, 1, false)} pen={mine.detailPens?.[i]} base={4} halo={4} />)}
            </g>
          </>
        ))}
      </Photo>
      {isOdai && <span class="chip feed-tag">{item.odaiTitle}</span>}
      <div class="feed-body">
        <h2 class="head feed-q small-q">みんなの見え方</h2>
        <div class="ways">
          <button aria-pressed={focus === 'mine'} class={`way${focus === 'mine' ? ' on' : ''}`} onClick={() => setFocus(focus === 'mine' ? null : 'mine')}>
            <i style={{ background: INK }} />あなた{mine.name ? `「${mine.name}」` : ''}
          </button>
          {others.map((t, i) => (
            <button aria-pressed={focus === t.id} class={`way${focus === t.id ? ' on' : ''}`} onClick={() => setFocus(focus === t.id ? null : t.id)}>
              <i style={{ background: COLORS[i % COLORS.length] }} />{t.name}
            </button>
          ))}
        </div>
        {others.length === 0 && <p class="small muted feed-first">この写真の、最初の見え方です。</p>}
        <button class="btn block feed-next" onClick={onNext}>次へ</button>
      </div>
    </article>
  );
}
