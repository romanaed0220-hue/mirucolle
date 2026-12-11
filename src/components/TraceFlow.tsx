// なぞる → 描き足す・名付ける の全画面フロー。記録（自分の写真）とつながり（ほかの人の写真）で共用。
import { useState } from 'preact/hooks';
import { RotateCcw, Undo2, X, Pointer } from 'lucide-preact';
import { DrawCanvas } from '../components/DrawCanvas';
import type { PlacedSticker, Point } from '../data/storage';
import { useAppState } from '../data/store';
import { DecorateStep } from './DecorateStep';
import { DEFAULT_PEN, type PenStyle } from '../lib/pen';
import { PenBar } from './PenBar';
import { t } from '../i18n';
import { useTip } from './Tip';

export type TraceResult = {
  outline: Point[]; details: Point[][]; name: string; outlinePen?: PenStyle; detailPens?: PenStyle[];
  stickers?: PlacedSticker[]; card?: string;
};

const NAME_MAX = 20;

type Props = {
  photoURL: string;
  aspect: number;
  /** 記録では「撮る」を済みとして表示する */
  showTakeStep?: boolean;
  /** つながりの「先に描く」用：輪郭をなぞるだけで保存（描き足し・名前なし） */
  outlineOnly?: boolean;
  saveLabel?: string;
  /** 記録：最後に「かざる」（シール・カード）を入れる */
  decorate?: boolean;
  /** チャレンジ参加中のときのお題（例：お正月のお題「ひつじ」） */
  topic?: string;
  onSave: (r: TraceResult) => Promise<void>;
  onClose: () => void;
};

export function TraceFlow({ photoURL, aspect, showTakeStep, outlineOnly, saveLabel = t('保存する'), decorate, topic, onSave, onClose }: Props) {
  const [step, setStep] = useState<'trace' | 'detail' | 'decorate'>('trace');
  const { equipped } = useAppState();
  const [stickers, setStickers] = useState<PlacedSticker[]>([]);
  const [card, setCard] = useState(equipped.card ?? '');
  const [outline, setOutline] = useState<Point[] | null>(null);
  const [tooSmall, setTooSmall] = useState(false);
  const [details, setDetails] = useState<Point[][]>([]);
  // ペン：なぞる段階では輪郭のペンをそのまま変える。描き足しでは次に描く線のペン
  const [pen, setPen] = useState<PenStyle>(DEFAULT_PEN);
  const [outlinePen, setOutlinePen] = useState<PenStyle>(DEFAULT_PEN);
  const [detailPens, setDetailPens] = useState<PenStyle[]>([]);
  const changePen = (patch: Partial<PenStyle>) => {
    setPen((p) => ({ ...p, ...patch }));
    if (step === 'trace') setOutlinePen((p) => ({ ...p, ...patch }));
  };
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  const close = () => {
    if (outline && !confirm(t('描いた形は保存されません。やめますか？'))) return;
    onClose();
  };

  const save = async () => {
    if (!outline || saving) return;
    setSaving(true);
    try {
      await onSave({
        outline, details, name: outlineOnly ? "" : name.trim() || t('なまえのない形'),
        ...(outlineOnly ? {} : { outlinePen, detailPens }),
        ...(decorate ? { stickers, card } : {}),
      });
    } catch (e) {
      console.error(e);
      alert(t('保存できませんでした。もう一度お試しください。'));
      setSaving(false);
    }
  };

  // 1 回だけの説明：はじめてなぞるとき、指で一周するアニメーション。画面にふれたら消える
  const [traceTip, doneTrace] = useTip('trace', step === 'trace' && !outline);

  return (
    <div class="flow" onPointerDownCapture={traceTip ? doneTrace : undefined}>
      {traceTip && (
        <div class="trace-tip" aria-hidden="true">
          <div class="trace-tip-stage">
            <svg viewBox="0 0 120 120" class="trace-tip-ring"><path d="M60 14 C 92 14 106 40 104 62 C 102 90 80 106 58 104 C 30 102 14 82 16 58 C 18 32 36 14 60 14 Z" /></svg>
            <span class="trace-tip-finger"><Pointer size={26} strokeWidth={2.2} /></span>
          </div>
          <p class="trace-tip-text small">{t('指で、見えた形をぐるっと一周なぞる')}</p>
        </div>
      )}
      <header class="flow-head">
        <button class="icon-btn" aria-label={t('やめる')} onClick={close}><X size={20} strokeWidth={2.4} /></button>
        <ol class="flow-steps" aria-label={t('ステップ')}>
          {showTakeStep && <li class="done">{t('撮る')}</li>}
          <li class={step === 'trace' ? 'on' : 'done'}>{t('なぞる')}</li>
          {!outlineOnly && <li class={step === 'detail' ? 'on' : step === 'decorate' ? 'done' : ''}>{t('描き足す・名付ける')}</li>}
          {decorate && <li class={step === 'decorate' ? 'on' : ''}>{t('かざる')}</li>}
        </ol>
      </header>

      {topic && <p class="flow-topic small"><span class="chip challenge-chip">{topic}</span></p>}
      <p class="flow-hint small">
        {step === 'trace'
          ? outline
            ? t('形ができました。描き直すときは「やり直す」を押してください。')
            : tooSmall
            ? t('もう少し大きく、ぐるっと一周囲んでみてください。')
            : t('見えた形を、指でぐるっと一周なぞってください。2本指で拡大できます。')
          : step === 'detail'
          ? t('目や口、手足などを描き足して、名前をつけましょう。細かいところは2本指で拡大。')
          : t('シールを貼ったり、投稿したときのカードを選んだり。しなくても大丈夫です。')}
      </p>

      {!outlineOnly && step !== 'decorate' && <PenBar pen={pen} onChange={changePen} />}

      {step === 'decorate' && outline ? (
        <DecorateStep photoURL={photoURL} aspect={aspect} outline={outline} details={details}
          outlinePen={outlinePen} detailPens={detailPens}
          stickers={stickers} onStickers={setStickers} card={card} onCard={setCard} />
      ) : (
      <DrawCanvas
        photoURL={photoURL}
        aspect={aspect}
        mode={step === 'trace' ? 'outline' : 'detail'}
        outline={outline}
        details={details}
        outlinePen={outlineOnly ? undefined : outlinePen}
        detailPens={detailPens}
        pen={outlineOnly ? undefined : step === 'trace' ? outlinePen : pen}
        onOutline={(pts, invalid) => {
          setOutline(pts);
          setTooSmall(invalid);
        }}
        onDetail={(pts) => { setDetails((d) => [...d, pts]); setDetailPens((p) => [...p, pen]); }}
      />
      )}

      {step === 'decorate' ? (
        <footer class="flow-foot">
          <button class="btn" onClick={() => setStep('detail')}><Undo2 size={18} strokeWidth={2.4} />{t('もどる')}</button>
          <button class="btn primary" onClick={save} disabled={saving}>
            {saving ? t('保存中…') : saveLabel}{stickers.length > 0 && <span class="chip save-stickers">{t('シール {n} 枚', { n: stickers.length })}</span>}
          </button>
        </footer>
      ) : step === 'trace' ? (
        <footer class="flow-foot">
          <button class="btn" onClick={() => { setOutline(null); setTooSmall(false); }} disabled={!outline}>
            <RotateCcw size={18} strokeWidth={2.4} />{t('やり直す')}
          </button>
          {outlineOnly ? (
            <button class="btn primary" onClick={save} disabled={!outline || saving}>{saving ? t('保存中…') : saveLabel}</button>
          ) : (
            <button class="btn primary" onClick={() => setStep("detail")} disabled={!outline}>{t('次へ')}</button>
          )}
        </footer>
      ) : (
        <footer class="flow-foot detail">
          <input
            class="name-input"
            type="text"
            inputMode="text"
            enterKeyHint="done"
            maxLength={NAME_MAX}
            placeholder={t('なまえ（例：ねむいくじら）')}
            value={name}
            onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)}
          />
          <div class="flow-foot-row">
            <button class="btn" onClick={() => (details.length ? (setDetails((d) => d.slice(0, -1)), setDetailPens((p) => p.slice(0, -1))) : setStep('trace'))}>
              <Undo2 size={18} strokeWidth={2.4} />{details.length ? t('一つ戻す') : t('なぞり直す')}
            </button>
            {decorate ? (
              <button class="btn primary" onClick={() => setStep('decorate')}>{t('次へ')}</button>
            ) : (
              <button class="btn primary" onClick={save} disabled={saving}>{saving ? t('保存中…') : saveLabel}</button>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
