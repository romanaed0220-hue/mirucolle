/*
 * つながりの 1 枚。
 * - view：だれかが描いた形をそのまま見る
 * - ask / odai：「先に描く、それから見る」。描くまでは写真と問いかけだけ、描いたらほかの人の見え方がひらく
 * 数字（何人が描いたか等）はどこにも出さない。
 */
import { useMemo, useState } from 'preact/hooks';
import { ArrowRight, ChevronRight, Lock, Pencil, Sparkles } from 'lucide-preact';
import { href } from '../router';
import { L, t } from '../i18n';

/** カードをめくる「次へ」（中国語は「下一张」。描く手順の「次へ」＝「下一步」とは別） */
const NEXT_CARD = () => L({ ja: '次へ', zh: '下一张' });
import { logEvent } from '../data/events';
import type { FeedItem, PickItem, PromoItem, SampleTrace } from '../config/feed';
import { THEME_CHALLENGES, requestChallengeFocus } from '../config/challenges';
import { StickerArt } from './StickerArt';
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
  if (props.item.kind === 'promo') return <PromoCard item={props.item} onNext={props.onNext} />;
  return props.item.kind === 'pick' ? <PickCard {...props} item={props.item} /> : <BasicCard {...props} />;
}

/** B お題のお知らせ（まだ参加していないときだけ、つながりのどこかに 1 枚）。参加は記録から */
function PromoCard({ item, onNext }: { item: PromoItem; onNext: () => void }) {
  const c = THEME_CHALLENGES.find((x) => x.id === item.challengeId);
  if (!c) return null;
  const go = () => { logEvent('promo_go', c.id); requestChallengeFocus(); location.hash = href('record'); };
  return (
    <article class="card feed-card challenge-card promo-card">
      <div class="promo-art"><StickerArt id={c.reward.stickerId} /></div>
      <div class="promo-body">
        <span class="small promo-kicker">{t('お知らせ')}</span>
        <span class="chip challenge-chip">{c.label}</span>
        <h2 class="head challenge-theme">{c.theme}</h2>
        <p class="small promo-lead">{c.lead}</p>
        <p class="small promo-note">{t('自分で見つけて撮る、いま開催中のお題です。参加するとシールとポイントがもらえます。')}</p>
      </div>
      <div class="feed-actions">
        <button class="btn" onClick={onNext}>{t('あとで')}</button>
        <button class="btn primary" onClick={go}>{t('参加しにいく')}<ArrowRight size={16} strokeWidth={2.6} /></button>
      </div>
    </article>
  );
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
          {item.traces.map((tr, i) => (
            <Lines outline={tr.outline} details={tr.details} aspect={item.aspect} color={i === 0 ? INK : COLORS[(i - 1) % COLORS.length]} width={i === 0 ? 4 : 3} faded={fade(tr.id)} />
          ))}
          {mine && (
            <g opacity={fade('mine') ? 0.18 : 1}>
              <PenPath d={toSvgPath(mine.outline, item.aspect, 1, true)} pen={mine.outlinePen} base={4} halo={4} />
              {mine.details.map((d, i) => <PenPath d={toSvgPath(d, item.aspect, 1, false)} pen={mine.detailPens?.[i]} base={4} halo={4} />)}
            </g>
          )}
        </>
      ) : <Lines outline={first.outline} details={first.details} aspect={item.aspect} color={INK} width={4} />)}</Photo>
      <a class="chip pick-tag" href={href('review')} aria-label={t('今月のピックアップ。これまでのピックアップを見る')}>
        <Sparkles size={14} strokeWidth={2.6} />{t('今月のピックアップ')}<ChevronRight size={14} strokeWidth={2.8} />
      </a>
      <div class="feed-body">
        {!open ? (
          <>
            <p class="small muted">{t('今月、見た人がいちばんなぞりたくなった写真')}</p>
            <h2 class="head feed-name">{first.name}</h2>
            <div class="feed-actions">
              <button class="btn" onClick={onNext}>{NEXT_CARD()}</button>
              <button class="btn primary" onClick={() => { logEvent('pick_open'); setOpen(true); }}>{t('みんなの見え方')}</button>
            </div>
          </>
        ) : (
          <>
            <h2 class="head feed-q small-q">{t('みんなの見え方')}</h2>
            <div class="ways">
              <button aria-pressed={focus === first.id} class={`way${focus === first.id ? ' on' : ''}`} onClick={() => setFocus(focus === first.id ? null : first.id)}>
                <i style={{ background: INK }} />{t('さいしょ「{name}」', { name: first.name })}
              </button>
              {mine && (
                <button aria-pressed={focus === 'mine'} class={`way${focus === 'mine' ? ' on' : ''}`} onClick={() => setFocus(focus === 'mine' ? null : 'mine')}>
                  <i class="way-mine" />{mine.name ? t('あなた「{name}」', { name: mine.name }) : t('あなた')}
                </button>
              )}
              {rest.map((tr, i) => (
                <button aria-pressed={focus === tr.id} class={`way${focus === tr.id ? ' on' : ''}`} onClick={() => setFocus(focus === tr.id ? null : tr.id)}>
                  <i style={{ background: COLORS[i % COLORS.length] }} />{tr.name}
                </button>
              ))}
            </div>
            <div class="feed-actions">
              {!mine && <button class="btn" onClick={onDraw}><Pencil size={16} strokeWidth={2.4} />{t('わたしもなぞる')}</button>}
              <button class="btn primary" onClick={onNext}>{NEXT_CARD()}</button>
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
  if (item.kind === 'pick' || item.kind === 'promo') return null;

  // だれかの形をそのまま見るカード（なぞったあとは、下の「ひらいた」形で出す）
  if (item.kind === 'view' && !(mine && item.photoKey)) {
    const tr = item.trace;
    // 自分の投稿だけ、カードの縁どりにする（かざるで選んだもの。古い形はもちもので選んだもの）
    return (
      <article class={`card feed-card${item.ownPhotoId ? cardFrameClass(item.card !== undefined ? item.card || undefined : equippedCard) : ''}`}>
        <Photo item={item}>{overlay(item.aspect, item.ownPhotoId || tr.outlinePen ? (
          // 1 つの見え方だけのカードは、描いたときのペンのまま（ペンの記録がない古い見え方だけ黒）
          <>
            <PenPath d={toSvgPath(tr.outline, item.aspect, 1, true)} pen={tr.outlinePen} base={4} halo={4} />
            {tr.details.map((d, i) => <PenPath d={toSvgPath(d, item.aspect, 1, false)} pen={tr.detailPens?.[i]} base={4} halo={4} />)}
          </>
        ) : <Lines outline={tr.outline} details={tr.details} aspect={item.aspect} color={INK} width={4} />)}</Photo>
        <div class="feed-body">
          <p class="small muted">{item.ownPhotoId ? t('あなたの投稿') : t('だれかの見え方')}</p>
          <h2 class="head feed-name">{tr.name}</h2>
          {item.photoKey ? (
            // 見るだけでも、自分からなぞれる（仕様 5.3）。浮かせず、次へ と並べる
            <div class="feed-actions">
              <button class="btn" onClick={onDraw}><Pencil size={16} strokeWidth={2.4} />{t('わたしもなぞる')}</button>
              <button class="btn primary" onClick={onNext}>{NEXT_CARD()}</button>
            </div>
          ) : <button class="btn block feed-next" onClick={onNext}>{NEXT_CARD()}</button>}
        </div>
      </article>
    );
  }

  const others: SampleTrace[] = item.kind === 'view' ? [item.trace, ...(item.others ?? [])] : item.traces;
  const isOdai = item.kind === 'odai';

  // 先に描く、それから見る
  if (!mine) {
    return (
      <article class="card feed-card is-ask">
        <Photo item={item} />
        {isOdai && <span class="chip feed-tag">{item.odaiTitle}</span>}
        <div class="feed-body">
          {isOdai && <p class="small feed-drop">{t('だれかが落とした写真…？ 描いても、いいのかな！？')}</p>}
          <h2 class="head feed-q">{L({ ja: <>あなたには<br />何に見えますか？</>, zh: <>你觉得<br />它像什么？</> })}</h2>
          <p class="small feed-rule">
            <Lock size={14} strokeWidth={2.4} />
            <span><span class="mark">{t('先に描く、それから見る。')}</span>{t('見えた形をなぞると、ほかの人の形が出てきます。')}</span>
          </p>
          {others.length === 0 && <p class="small muted feed-first">{t('まだだれも描いていない写真です。')}</p>}
          <div class="feed-actions">
            <button class="btn" onClick={onNext}>{t('スキップ')}</button>
            <button class="btn primary" onClick={onDraw}><Pencil size={16} strokeWidth={2.4} />{t('なぞってみる')}</button>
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
            {others.map((tr, i) => (
              <Lines outline={tr.outline} details={tr.details} aspect={item.aspect} color={COLORS[i % COLORS.length]} width={3}
                faded={focus !== null && focus !== tr.id} />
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
        <h2 class="head feed-q small-q">{t('みんなの見え方')}</h2>
        <div class="ways">
          {mine.outline.length > 0 && ( // お題の作品を収集に入れずに 3 日たつと、線だけ消える（カードはひらいたまま）
            <button aria-pressed={focus === 'mine'} class={`way${focus === 'mine' ? ' on' : ''}`} onClick={() => setFocus(focus === 'mine' ? null : 'mine')}>
              <i style={{ background: INK }} />{mine.name ? t('あなた「{name}」', { name: mine.name }) : t('あなた')}
            </button>
          )}
          {others.map((tr, i) => (
            <button aria-pressed={focus === tr.id} class={`way${focus === tr.id ? ' on' : ''}`} onClick={() => setFocus(focus === tr.id ? null : tr.id)}>
              <i style={{ background: COLORS[i % COLORS.length] }} />{tr.name}
            </button>
          ))}
        </div>
        {others.length === 0 && <p class="small muted feed-first">{t('この写真の、最初の見え方です。')}</p>}
        <button class="btn block feed-next" onClick={onNext}>{NEXT_CARD()}</button>
      </div>
    </article>
  );
}
