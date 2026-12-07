// つながり：重なったカードを 1 枚ずつ払ってめくる。1 枚目は必ず今月のお題。
import { useEffect, useMemo, useState } from 'preact/hooks';
import { CardStack } from '../components/CardStack';
import { FeedCard } from '../components/FeedCard';
import { Portal } from '../components/Portal';
import { TraceFlow } from '../components/TraceFlow';
import { buildFeed, mergeBooks, remoteBook, remoteItems, traceKeyOf, type FeedItem } from '../config/feed';
import { deviceSeed, queueTrace, queueView, refreshFeed, useRemoteFeed, type RemoteFeed } from '../data/remote';
import { joinChallenge, setMyTrace, useAppState } from '../data/store';
import { Celebrate } from '../components/Celebrate';
import { activeThemeChallenge, PHOTO_CHALLENGES, requestChallengeFocus } from '../config/challenges';
import { href } from '../router';
import type { Shape } from '../data/storage';
import { loadMakerBook } from '../data/maker';
import { logEvent } from '../data/events';
import { monthStr, pickupFor } from '../config/pickup';
import { L, t } from '../i18n';
import { Hand } from 'lucide-preact';
import { Tip, useTip } from '../components/Tip';


/** 投稿した自分の形を「見るだけ」のカードにする */
function ownItems(shapes: Shape[]): FeedItem[] {
  return shapes
    .filter((s) => s.postedAt)
    .sort((a, b) => (b.postedAt! > a.postedAt! ? 1 : -1))
    .map((s) => ({
      id: `own-${s.id}`,
      kind: 'view',
      photo: '',
      ownPhotoId: s.photoId,
      stickers: s.stickers,
      card: s.card,
      aspect: s.aspect,
      trace: { id: s.id, name: s.name, outline: s.outline, details: s.details, outlinePen: s.outlinePen, detailPens: s.detailPens },
    }));
}

// タブを切り替えても、めくった位置を覚えておく（アプリを開き直すとお題から）
let savedIndex = 0;
/** B お題のお知らせカードを入れる位置（開いているあいだは同じ。2〜6 枚目のどこか） */
const promoAt = 2 + Math.floor(Math.random() * 5);
/** 記録の「いまのお題」から来たとき、1 枚目（お題）から見せる */
export const resetConnectToTop = () => { savedIndex = 0; };

export function ConnectScreen() {
  const { myTraces, shapes, challengeEntries } = useAppState();
  const [celebrateId, setCelebrateId] = useState<string | null>(null);
  // テスト用サーバーで受け取ったもの。並びが途中で変わらないよう、いちばん上（1 枚目）にいて描いていないときだけ入れかえる
  const remote = useRemoteFeed();
  const [shown, setShown] = useState<RemoteFeed | null>(remote);
  useEffect(() => { void refreshFeed(); }, []);
  // お題は必ず先頭（buildFeed が並べる）。開発版は「サンプルを描く」で描いたものも混ぜる
  const { FEED, PICK, REMOTE } = useMemo(() => {
    const book = mergeBooks(loadMakerBook(), remoteBook(shown));
    const p = pickupFor(monthStr(), book, shown);
    const pick: FeedItem | null = p && { id: `pick-${p.month}`, kind: 'pick', photo: p.photo, aspect: p.aspect, month: p.month, traces: p.traces, photoKey: p.photoKey };
    // ピックアップの写真は、ふつうのカードには出さない（同じ写真が 2 回出ないように）
    const feed = buildFeed(book).filter((it) => !pick || it.photo !== pick.photo);
    const remote = remoteItems(shown, deviceSeed()).filter((it) => !pick || it.photoKey !== pick.photoKey);
    return { FEED: feed, PICK: pick, REMOTE: remote };
  }, [shown]);
  const ODAI = FEED.filter((p) => p.kind === 'odai');
  const REST = FEED.filter((p) => p.kind !== 'odai');
  // お題とほかの人の 2 枚のあとに、ピックアップを 1 枚、そのあと自分の投稿を混ぜる（専用の帯や順位は出さない）
  const BASE: FeedItem[] = [...ODAI, ...REMOTE, ...REST.slice(0, 2), ...(PICK ? [PICK] : []), ...ownItems(shapes), ...REST.slice(2)];
  // ほかのテスターの投稿はお題のすぐあと（新しい順）
  // 開催中でまだ参加していない B お題があれば、お知らせを 1 枚（仕様 4.3・2026-12-05）
  const theme = activeThemeChallenge();
  const promo: FeedItem | null = theme && !challengeEntries.some((e) => e.challengeId === theme.id)
    ? { id: `promo-${theme.id}`, kind: 'promo', photo: '', aspect: 1, challengeId: theme.id } : null;
  const at = Math.min(promoAt, BASE.length);
  const ITEMS: FeedItem[] = promo ? [...BASE.slice(0, at), promo, ...BASE.slice(at)] : BASE;
  const [index, setIndex] = useState(savedIndex);
  const [drawing, setDrawing] = useState<FeedItem | null>(null);
  useEffect(() => { if (remote !== shown && index === 0 && !drawing) setShown(remote); }, [remote, index, drawing]);
  // 使用ログ：いちばん上に出てきたカード
  const topItem = ITEMS[index];
  // 1 回だけの説明：はじめての「先に描く」カード／はじめての見るだけのカード（一度に 1 つ）
  const isAsk = !!topItem && (topItem.kind === 'ask' || topItem.kind === 'odai') && !myTraces[topItem.id];
  // おとしもの（A）がはじめて上に来たときだけ：暗くして、この 1 枚を特別に見せる（仕様 7.3）
  const [odaiIntro, doneOdaiIntro] = useTip('odai-intro', !!topItem && topItem.kind === 'odai' && !myTraces[topItem.id] && !drawing && !celebrateId);
  const [askTip, doneAsk] = useTip('connect-ask', isAsk && !drawing && !odaiIntro);
  const [swipeTip, doneSwipe] = useTip('connect-swipe', !!topItem && !isAsk && !drawing);
  const go = (i: number) => { if (odaiIntro) doneOdaiIntro(); if (askTip) doneAsk(); if (swipeTip) doneSwipe(); savedIndex = i; setIndex(i); };
  useEffect(() => {
    if (!topItem) return;
    logEvent('card', `${topItem.kind}:${topItem.id}`);
    // ほかのテスターの投稿を見た（月間ピックアップの「見た人」。仕様 5.3）
    if (topItem.photoKey) queueView(topItem.photoKey);
  }, [topItem?.id]);
  const startDraw = (it: FeedItem) => { if (odaiIntro) doneOdaiIntro(); if (askTip) doneAsk(); logEvent('draw_start', it.kind); setDrawing(it); };
  const cancelDraw = () => { if (drawing) logEvent('draw_cancel', drawing.kind); setDrawing(null); };

  return (
    <div class={`screen fill connect-screen${odaiIntro ? ' odai-spot' : ''}`}>
      {odaiIntro && topItem && (
        <>
          <div class="odai-dim" aria-hidden="true" onClick={doneOdaiIntro} />
          <div class="odai-sparkles" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <i class={`os os-${i}`} />)}</div>
          <div class="odai-intro card" role="note">
            <p class="odai-intro-text">{t('おや…？ だれかが落とした写真が出てきたみたい。')}<br />{t('上に形を描いても、よさそう…')}</p>
            <div class="odai-intro-btns">
              <button class="btn-text small" onClick={doneOdaiIntro}>{t('あとで')}</button>
              <button class="btn primary small" onClick={() => startDraw(topItem)}>{t('描いてみる')}</button>
            </div>
          </div>
        </>
      )}
      {askTip && (
        <Tip class="tip-connect" onClose={doneAsk}>
          {L({
            ja: <>このカードは、<b>先に自分でなぞると</b>みんなの形が出てきます。下の「なぞってみる」からどうぞ。</>,
            zh: <>这张卡片要<b>先自己描</b>，描完才会出现大家的形状。点下面的「描一描」开始。</>,
          })}
        </Tip>
      )}
      {swipeTip && (
        <Tip class="tip-connect" onClose={doneSwipe}>
          <span class="tip-swipe"><Hand size={18} strokeWidth={2.4} /></span>
          {t('カードを左右にはらうと、次のカードへ')}
        </Tip>
      )}
      <CardStack
        items={ITEMS}
        index={index}
        onIndex={go}
        keyOf={(it) => it.id}
        render={(it, next) => <FeedCard item={it} mine={myTraces[traceKeyOf(it)]} onDraw={() => startDraw(it)} onNext={next} />}
        end={
          <div class="card feed-end">
            <p class="head">{t('今日はここまで')}</p>
            <p class="small muted">{t('外に出て、何かに見えるものを探してみませんか。')}</p>
            <button class="btn" onClick={() => go(0)}>{t('はじめから見る')}</button>
          </div>
        }
      />

      {drawing && drawing.kind === 'odai' ? (
        // A お題：記録と同じく、なぞる → 描き足す・名付ける まで
        <Portal>
          <TraceFlow
            photoURL={drawing.photo}
            aspect={drawing.aspect}
            topic={drawing.odaiTitle}
            saveLabel={t('できた')}
            onClose={cancelDraw}
            onSave={async ({ outline, details, name, outlinePen, detailPens }) => {
              const ch = PHOTO_CHALLENGES.find((c) => c.id === drawing.challengeId)!;
              const now = new Date().toISOString();
              logEvent('draw_save', 'odai');
              setMyTrace(drawing.id, { createdAt: now, name, outline, details, outlinePen, detailPens });
              if (drawing.photoKey) queueTrace(drawing.photoKey, { name, outline, details, outlinePen, detailPens }, now);
              joinChallenge(
                { challengeId: ch.id, createdAt: now, name, photoId: '', sampleSlug: ch.slug, aspect: drawing.aspect, outline, details, outlinePen, detailPens },
                ch.reward,
              );
              setDrawing(null);
              setCelebrateId(ch.id);
            }}
          />
        </Portal>
      ) : drawing && (
        <Portal>
          <TraceFlow
            photoURL={drawing.photo}
            aspect={drawing.aspect}
            saveLabel={t('描いて、見る')}
            onClose={cancelDraw}
            onSave={async ({ outline, details, name, outlinePen, detailPens }) => {
              logEvent('draw_save', drawing.kind);
              const now = new Date().toISOString();
              setMyTrace(traceKeyOf(drawing), { createdAt: now, name, outline, details, outlinePen, detailPens }, true);
              if (drawing.photoKey) queueTrace(drawing.photoKey, { name, outline, details, outlinePen, detailPens }, now);
              setDrawing(null);
            }}
          />
        </Portal>
      )}
      {celebrateId && (() => {
        const ch = PHOTO_CHALLENGES.find((c) => c.id === celebrateId);
        const entry = challengeEntries.find((e) => e.challengeId === celebrateId);
        if (!ch || !entry) return null;
        const b = activeThemeChallenge();
        const next = b && !challengeEntries.some((e) => e.challengeId === b.id) ? b : null;
        return (
          <Portal>
            <Celebrate challenge={ch} entry={entry} next={next} onClose={() => setCelebrateId(null)}
              onGoNext={() => { setCelebrateId(null); requestChallengeFocus(); location.hash = href('record'); }} />
          </Portal>
        );
      })()}
    </div>
  );
}
