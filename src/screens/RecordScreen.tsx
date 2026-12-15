import { useEffect, useRef, useState } from 'preact/hooks';
import { Camera, Check, ChevronRight, FlaskConical, History, Image as ImageIcon } from 'lucide-preact';
import { Dots, Ring, Squiggle } from '../components/Deco';
import { ChallengeDone } from '../components/ChallengeDone';
import { HintCard } from '../components/HintCard';
import { Portal } from '../components/Portal';
import { StickerArt } from '../components/StickerArt';
import { TraceFlow } from '../components/TraceFlow';
import { SavedPopup } from '../components/SavedPopup';
import { activeThemeChallenge, currentPhotoChallenge, pastChallenges, takeChallengeFocus } from '../config/challenges';
import { samplePhotoURL } from '../config/samplePhotos';
import { PastChallenge } from '../components/PastChallenge';
import { OdaiInfo } from '../components/OdaiInfo';
import { ThemeAnnounce } from '../components/ThemeAnnounce';
import { needsOnboarding } from '../components/Onboarding';
import { PastList } from '../components/PastList';
import { PendingEntries } from '../components/PendingEntries';
import { resetConnectToTop } from './ConnectScreen';
import { compressPhoto, savePhoto } from '../data/photos';
import { addShape, joinChallenge, pendingEntries, useAppState } from '../data/store';
import { logEvent } from '../data/events';
import { clearCapture, inAppBrowser, markCapture, readImageSize } from '../data/capture';
import { Tip, useTip } from '../components/Tip';
import { newId } from '../lib/path';
import { href } from '../router';
import { t } from '../i18n';
import { TAKE_PHOTO_EVENT } from '../components/Onboarding';

type PickedPhoto = { blob: Blob; url: string; width: number; height: number };

const STEPS = [
  { n: 1, title: t('撮る'), text: t('「何かに見える」瞬間を撮る') },
  { n: 2, title: t('なぞる'), text: t('指で形をぐるっと囲む') },
  { n: 3, title: t('描き足す・名付ける'), text: t('目や手足を足して、名前をつける') },
];

export function RecordScreen() {
  const cameraRef = useRef<HTMLInputElement>(null);
  const albumRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [loading, setLoading] = useState(false);
  const app = useAppState();
  const { challengeEntries } = app;
  const pending = pendingEntries(app);
  const [pendingOpen, setPendingOpen] = useState(false);
  const [saved, setSaved] = useState<{ id: string; points: number } | null>(null); // 保存したあとのポップアップ
  // 開催中の B 主題型お題。参加したら入口は消える
  const challenge = activeThemeChallenge();
  const joined = !!challenge && challengeEntries.some((e) => e.challengeId === challenge.id);
  /** いま選んでいる写真がお題への参加か */
  const [forChallenge, setForChallenge] = useState(false);
  const [doneId, setDoneId] = useState<string | null>(null);
  const doneEntry = doneId ? challengeEntries.find((e) => e.challengeId === doneId) : undefined;
  // A お題（いま）と、これまでのお題
  const photoNow = currentPhotoChallenge();
  const photoJoined = !!photoNow && challengeEntries.some((e) => e.challengeId === photoNow.id);
  const past = pastChallenges();
  const [pastId, setPastId] = useState<string | null>(null);
  const [pastAll, setPastAll] = useState(false);
  const [odaiInfo, setOdaiInfo] = useState(false);
  const pastOpen = past.find((c) => c.id === pastId);
  // 開催中でまだ参加していない B お題があるときは、ヒントはお題の下に下げる
  const hintBelow = !!challenge && !joined;

  // LINE・WeChat などアプリの中のブラウザで開いた人へ。データはブラウザごとに別なので、まだ何も描いていない人にだけ出す
  const [inAppTip, doneInApp] = useTip('in-app', !!inAppBrowser() && !app.shapes.length && !challengeEntries.length);
  // 季節のお題がはじまったお知らせ（お題ごとに 1 回。はじめての使い方説明とは重ねない）
  const [announce, doneAnnounce] = useTip(`theme-open:${challenge?.id ?? ''}`, !!challenge && !joined && !needsOnboarding());

  const challengeRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!takeChallengeFocus()) return;
    const el = challengeRef.current;
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.add('pulse');
    const t = setTimeout(() => el.classList.remove('pulse'), 1600);
    return () => clearTimeout(t);
  }, []);

  const pick = (ref: typeof cameraRef, challengeMode: boolean) => {
    setForChallenge(challengeMode);
    markCapture(ref === cameraRef ? 'camera' : 'album');
    ref.current?.click();
  };
  // はじめての説明の「さっそく1枚撮ってみる」
  useEffect(() => {
    const on = () => pick(cameraRef, false);
    window.addEventListener(TAKE_PHOTO_EVENT, on);
    return () => window.removeEventListener(TAKE_PHOTO_EVENT, on);
  }, []);

  const onPick = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // 同じ写真をもう一度選べるように
    if (!file) { clearCapture(); return; }
    setLoading(true);
    markCapture('load');
    const mode = forChallenge ? 'challenge' : 'normal';
    try {
      // 読み込む前に残す（読み込みで落ちても、どんな写真だったかわかるように）
      const px = await readImageSize(file);
      logEvent('record_pick', `${mode}:size=${file.size}:type=${file.type || '?'}${px ? `:px=${px.width}x${px.height}` : ''}`);
      const { blob, width, height } = await compressPhoto(file);
      setPhoto({ blob, width, height, url: URL.createObjectURL(blob) });
      logEvent('record_photo', mode);
    } catch (err) {
      console.error(err);
      const { name, message } = err as Error;
      logEvent('record_photo_error', `${mode}:${name}: ${message}`.slice(0, 80));
      alert(t('写真を読み込めませんでした。別の写真でお試しください。'));
    } finally {
      clearCapture();
      setLoading(false);
    }
  };

  const closeFlow = () => {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null);
  };

  return (
    <div class="screen">
      <Dots x="68%" y="10px" cols={5} rows={3} />
      <Squiggle x="-12px" y="470px" w={90} color={5} rot={-8} />
      <Ring x="84%" y="540px" s={36} color={2} />

      <div class="screen-inner record">
        {inAppTip && <Tip arrow="none" onClose={doneInApp}>{t('Safari や Chrome で開くと、写真の読み込みがより安定します。メニューの「ブラウザで開く」などから開けます。')}</Tip>}
        <h2 class="head record-title">{t('今日、何に見えた？')}</h2>
        <p class="small record-steps">
          {STEPS.map((st, i) => <><span class="record-step"><b>{st.n}</b>{st.title}</span>{i < STEPS.length - 1 && <span class="record-arrow">→</span>}</>)}
        </p>
        <div class="record-actions">
          <button class="btn primary record-cta" onClick={() => pick(cameraRef, false)} disabled={loading}>
            <Camera size={20} strokeWidth={2.4} />{loading ? t('読み込み中…') : t('写真を撮る')}
          </button>
          <button class="btn record-album" onClick={() => pick(albumRef, false)} disabled={loading} aria-label={t('アルバムから選ぶ')}>
            <ImageIcon size={18} strokeWidth={2.4} />{t('アルバム')}
          </button>
        </div>
        <p class="small muted record-note">{t('なぞった内側が切り抜かれて、収集に入ります。')}</p>
        {!hintBelow && <HintCard />}

        {challenge && !joined ? <h3 class="head record-h">{t('いまのお題')}</h3> : null}
        {challenge && !joined && (
          <section ref={challengeRef} class="card challenge-card" aria-label={challenge.label}>
            <div class="challenge-art"><StickerArt id={challenge.reward.stickerId} /></div>
            <span class="chip challenge-chip">{challenge.label}</span>
            <h2 class="head challenge-theme">{challenge.theme}</h2>
            <p class="small challenge-lead">{challenge.lead}</p>
            <div class="challenge-actions">
              <button class="btn primary" onClick={() => pick(cameraRef, true)} disabled={loading}>
                <Camera size={18} strokeWidth={2.4} />{t('撮って参加')}
              </button>
              <button class="btn" onClick={() => pick(albumRef, true)} disabled={loading} aria-label={t('アルバムから選んで参加')}>
                <ImageIcon size={18} strokeWidth={2.4} />{t('アルバム')}
              </button>
            </div>
          </section>
        )}
        {photoNow && (
          <button class="card odai-card" onClick={() => setOdaiInfo(true)}>
            <img decoding="async" src={samplePhotoURL(photoNow.slug)} alt="" />
            <span class="odai-card-text">
              <span class="chip odai-card-chip">{photoNow.label}</span>
              <b class="head">{photoNow.theme}</b>
              <span class="small muted">{photoJoined ? t('描いた・みんなの見え方を見る') : t('だれかが落とした写真。描いても…いいのかな！？')}</span>
            </span>
            {photoJoined ? <Check size={20} strokeWidth={2.8} /> : <ChevronRight size={20} strokeWidth={2.6} />}
          </button>
        )}

        {challenge && announce && (
          <Portal>
            <ThemeAnnounce c={challenge} onClose={doneAnnounce} onJoin={() => { doneAnnounce(); pick(cameraRef, true); }} />
          </Portal>
        )}

        {photoNow && odaiInfo && (
          <Portal>
            <OdaiInfo c={photoNow} joined={photoJoined} onClose={() => setOdaiInfo(false)}
              onGo={() => { setOdaiInfo(false); resetConnectToTop(); location.hash = href('connect'); }} />
          </Portal>
        )}

        {/* お題が開催中のときは、ヒントはお題の下に */}
        {hintBelow && <HintCard />}

        {past.length > 0 && (
          <button class="card past-link" onClick={() => setPastAll(true)}>
            <History size={20} strokeWidth={2.4} />
            <span class="past-link-text"><b>{t('これまでのおとしもの・お題')}</b><span class="small muted">{t('見る・あとから参加する')}</span></span>
            <ChevronRight size={20} strokeWidth={2.6} />
          </button>
        )}

        {pending.length > 0 && (
          <button class="card past-link" onClick={() => setPendingOpen(true)}>
            <FlaskConical size={20} strokeWidth={2.4} />
            <span class="past-link-text"><b>{t('収集に入れていない作品')}</b><span class="small muted">{t('お題・おとしものの作品は、収集に入れないと 3 日で消えます')}</span></span>
            <ChevronRight size={20} strokeWidth={2.6} />
          </button>
        )}

        <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={onPick} onCancel={clearCapture} />
        <input ref={albumRef} type="file" accept="image/*" hidden onChange={onPick} onCancel={clearCapture} />
      </div>

      {photo && (
        <Portal>
          <TraceFlow
            photoURL={photo.url}
            aspect={photo.width / photo.height}
            showTakeStep
            topic={forChallenge && challenge ? `${challenge.label}「${challenge.theme}」` : undefined}
            saveLabel={forChallenge ? t('参加する') : undefined}
            decorate={!forChallenge}
            onClose={() => { logEvent('record_cancel', forChallenge ? 'challenge' : 'normal'); closeFlow(); }}
            onSave={async ({ outline, details, name, outlinePen, detailPens, stickers, card }) => {
              const id = newId();
              await savePhoto(id, photo.blob);
              if (forChallenge && challenge) {
                // お題の作品は収集とは別に残す（収集にも入れるかは、このあと選ぶ）
                joinChallenge(
                  { challengeId: challenge.id, createdAt: new Date().toISOString(), name, photoId: id, aspect: photo.width / photo.height, outline, details, outlinePen, detailPens },
                  challenge.reward,
                );
                logEvent('record_save', 'challenge');
                closeFlow();
                setDoneId(challenge.id);
                return;
              }
              logEvent('record_save', `normal:stickers=${stickers?.length ?? 0}`);
              const points = addShape({ id, createdAt: new Date().toISOString(), name, photoId: id, aspect: photo.width / photo.height, outline, details, outlinePen, detailPens, stickers, card });
              closeFlow();
              setSaved({ id, points });
            }}
          />
        </Portal>
      )}
      {saved && <Portal><SavedPopup shapeId={saved.id} points={saved.points} onClose={() => { setSaved(null); location.hash = href('collect'); }} /></Portal>}
      {pendingOpen && <Portal><PendingEntries onClose={() => setPendingOpen(false)} /></Portal>}
      {pastAll && <Portal><PastList items={past} onOpen={setPastId} onClose={() => setPastAll(false)} /></Portal>}
      {pastOpen && <Portal><PastChallenge challenge={pastOpen} onClose={() => setPastId(null)} /></Portal>}
      {doneEntry && challenge && (
        <Portal><ChallengeDone challenge={challenge} entry={doneEntry} onClose={() => setDoneId(null)} /></Portal>
      )}
    </div>
  );
}
