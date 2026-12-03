import { useEffect, useRef, useState } from 'preact/hooks';
import { Camera, Check, ChevronRight, Image as ImageIcon } from 'lucide-preact';
import { Dots, Ring, Squiggle } from '../components/Deco';
import { ChallengeDone } from '../components/ChallengeDone';
import { HintCard } from '../components/HintCard';
import { Portal } from '../components/Portal';
import { StickerArt } from '../components/StickerArt';
import { TraceFlow } from '../components/TraceFlow';
import { activeThemeChallenge, currentPhotoChallenge, pastChallenges, takeChallengeFocus } from '../config/challenges';
import { samplePhotoURL } from '../config/samplePhotos';
import { PastChallenge } from '../components/PastChallenge';
import { OdaiInfo } from '../components/OdaiInfo';
import { PastCard, PastList } from '../components/PastList';
import { resetConnectToTop } from './ConnectScreen';
import { compressPhoto, savePhoto } from '../data/photos';
import { addShape, joinChallenge, useAppState } from '../data/store';
import { newId } from '../lib/path';
import { href } from '../router';

/** 記録に並べる「これまでのお題」の数（それより前は「すべて見る」で） */
const PAST_IN_ROW = 4;

type PickedPhoto = { blob: Blob; url: string; width: number; height: number };

const STEPS = [
  { n: 1, title: '撮る', text: '「何かに見える」瞬間を撮る' },
  { n: 2, title: 'なぞる', text: '指で形をぐるっと囲む' },
  { n: 3, title: '描き足す・名付ける', text: '目や手足を足して、名前をつける' },
];

export function RecordScreen() {
  const cameraRef = useRef<HTMLInputElement>(null);
  const albumRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [loading, setLoading] = useState(false);
  const { challengeEntries } = useAppState();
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
    ref.current?.click();
  };

  const onPick = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // 同じ写真をもう一度選べるように
    if (!file) return;
    setLoading(true);
    try {
      const { blob, width, height } = await compressPhoto(file);
      setPhoto({ blob, width, height, url: URL.createObjectURL(blob) });
    } catch (err) {
      console.error(err);
      alert('写真を読み込めませんでした。別の写真でお試しください。');
    } finally {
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
        <h2 class="head record-title">今日、何に見えた？</h2>
        <p class="small record-steps">
          {STEPS.map((st, i) => <><span class="record-step"><b>{st.n}</b>{st.title}</span>{i < STEPS.length - 1 && <span class="record-arrow">→</span>}</>)}
        </p>
        <div class="record-actions">
          <button class="btn primary record-cta" onClick={() => pick(cameraRef, false)} disabled={loading}>
            <Camera size={20} strokeWidth={2.4} />{loading ? '読み込み中…' : '写真を撮る'}
          </button>
          <button class="btn record-album" onClick={() => pick(albumRef, false)} disabled={loading} aria-label="アルバムから選ぶ">
            <ImageIcon size={18} strokeWidth={2.4} />アルバム
          </button>
        </div>
        <p class="small muted record-note">保存されるのは、あなたが描いた「形」です。</p>
        <HintCard />

        {(challenge && !joined) || photoNow ? <h3 class="head record-h">いまのお題</h3> : null}
        {challenge && !joined && (
          <section ref={challengeRef} class="card challenge-card" aria-label={challenge.label}>
            <div class="challenge-art"><StickerArt id={challenge.reward.stickerId} /></div>
            <span class="chip challenge-chip">{challenge.label}</span>
            <h2 class="head challenge-theme">{challenge.theme}</h2>
            <p class="small challenge-lead">{challenge.lead}</p>
            <div class="challenge-actions">
              <button class="btn primary" onClick={() => pick(cameraRef, true)} disabled={loading}>
                <Camera size={18} strokeWidth={2.4} />撮って参加
              </button>
              <button class="btn" onClick={() => pick(albumRef, true)} disabled={loading} aria-label="アルバムから選んで参加">
                <ImageIcon size={18} strokeWidth={2.4} />アルバム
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
              <span class="small muted">{photoJoined ? '参加ずみ・みんなの見え方を見る' : 'みんなで同じ写真に描くお題'}</span>
            </span>
            {photoJoined ? <Check size={20} strokeWidth={2.8} /> : <ChevronRight size={20} strokeWidth={2.6} />}
          </button>
        )}

        {photoNow && odaiInfo && (
          <Portal>
            <OdaiInfo c={photoNow} joined={photoJoined} onClose={() => setOdaiInfo(false)}
              onGo={() => { setOdaiInfo(false); resetConnectToTop(); location.hash = href('connect'); }} />
          </Portal>
        )}

        {past.length > 0 && (
          <>
            <h3 class="head record-h">これまでのお題</h3>
            <div class="past-row">
              {past.slice(0, PAST_IN_ROW).map((c) => (
                <PastCard c={c} did={challengeEntries.some((e) => e.challengeId === c.id)} onOpen={() => setPastId(c.id)} />
              ))}
              {past.length > PAST_IN_ROW && (
                <button class="card past-card past-more" onClick={() => setPastAll(true)}>
                  <b>すべて見る</b><span class="small muted">{past.length} のお題</span>
                </button>
              )}
            </div>
          </>
        )}

        <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={onPick} />
        <input ref={albumRef} type="file" accept="image/*" hidden onChange={onPick} />
      </div>

      {photo && (
        <Portal>
          <TraceFlow
            photoURL={photo.url}
            aspect={photo.width / photo.height}
            showTakeStep
            topic={forChallenge && challenge ? `${challenge.label}「${challenge.theme}」` : undefined}
            saveLabel={forChallenge ? '参加する' : undefined}
            decorate={!forChallenge}
            onClose={closeFlow}
            onSave={async ({ outline, details, name, outlinePen, detailPens, stickers, card }) => {
              const id = newId();
              await savePhoto(id, photo.blob);
              if (forChallenge && challenge) {
                // お題の作品は収集とは別に残す（収集にも入れるかは、このあと選ぶ）
                joinChallenge(
                  { challengeId: challenge.id, createdAt: new Date().toISOString(), name, photoId: id, aspect: photo.width / photo.height, outline, details, outlinePen, detailPens },
                  challenge.reward,
                );
                closeFlow();
                setDoneId(challenge.id);
                return;
              }
              addShape({ id, createdAt: new Date().toISOString(), name, photoId: id, aspect: photo.width / photo.height, outline, details, outlinePen, detailPens, stickers, card });
              closeFlow();
              location.hash = href('collect');
            }}
          />
        </Portal>
      )}
      {pastAll && <Portal><PastList items={past} onOpen={setPastId} onClose={() => setPastAll(false)} /></Portal>}
      {pastOpen && <Portal><PastChallenge challenge={pastOpen} onClose={() => setPastId(null)} /></Portal>}
      {doneEntry && challenge && (
        <Portal><ChallengeDone challenge={challenge} entry={doneEntry} onClose={() => setDoneId(null)} /></Portal>
      )}
    </div>
  );
}
