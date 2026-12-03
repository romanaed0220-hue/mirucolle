// コレクションをつくる：形を選ぶ → テーマと瓶を決めて発表する。
import { useState } from 'preact/hooks';
import { X } from 'lucide-preact';
import { BOTTLE_MAX_SHAPES, unlockedBottles } from '../config/bottles';
import { DEFAULT_JAR } from '../config/jars';
import type { Collection, Shape } from '../data/storage';
import { newId } from '../lib/path';
import { JarPicker } from './JarPicker';
import { ShapePickGrid } from './ShapePickGrid';
import { t } from '../i18n';

const THEME_MAX = 24;

type Props = {
  shapes: Shape[];
  publishedCount: number;
  onCreate: (c: Collection) => void;
  onClose: () => void;
};

export function CollectionCreate({ shapes, publishedCount, onCreate, onClose }: Props) {
  const [step, setStep] = useState<'pick' | 'theme'>('pick');
  const [picked, setPicked] = useState<string[]>([]);
  const [theme, setTheme] = useState('');
  const unlocked = unlockedBottles(publishedCount);
  const [bottleId, setBottleId] = useState(unlocked[unlocked.length - 1].id); // いちばん新しく解けた色を選んでおく
  const [jarShape, setJarShape] = useState(DEFAULT_JAR);

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= BOTTLE_MAX_SHAPES ? p : [...p, id]));

  const close = () => {
    if (picked.length && !confirm(t('つくりかけのコレクションは保存されません。やめますか？'))) return;
    onClose();
  };

  const publish = () => {
    if (!theme.trim()) return;
    onCreate({ id: newId(), createdAt: new Date().toISOString(), theme: theme.trim(), shapeIds: picked, bottleId, jarShape });
  };

  return (
    <div class="flow">
      <header class="flow-head">
        <button class="icon-btn" aria-label={t('やめる')} onClick={close}><X size={20} strokeWidth={2.4} /></button>
        <ol class="flow-steps" aria-label={t('ステップ')}>
          <li class={step === 'pick' ? 'on' : 'done'}>{t('形を選ぶ')}</li>
          <li class={step === 'theme' ? 'on' : ''}>{t('テーマと瓶')}</li>
        </ol>
      </header>

      {step === 'pick' ? (
        <>
          <p class="flow-hint small">{t('瓶に入れたい形を選んでください。')}</p>
          <ShapePickGrid shapes={shapes} picked={picked} onToggle={toggle} />
          <footer class="flow-foot">
            <button class="btn primary" onClick={() => setStep('theme')} disabled={picked.length === 0}>{t('次へ')}</button>
          </footer>
        </>
      ) : (
        <>
          <p class="flow-hint small">{t('テーマをつけて、入れる瓶を選びましょう。')}</p>
          <div class="theme-step">
            <input
              class="name-input"
              type="text"
              enterKeyHint="done"
              maxLength={THEME_MAX}
              placeholder={t('テーマ（例：雨の日に見つけた顔）')}
              value={theme}
              onInput={(e) => setTheme((e.currentTarget as HTMLInputElement).value)}
            />
            <JarPicker shape={jarShape} color={bottleId} onShape={setJarShape} onColor={setBottleId} />
          </div>
          <footer class="flow-foot">
            <button class="btn" onClick={() => setStep('pick')}>{t('戻る')}</button>
            <button class="btn primary" onClick={publish} disabled={!theme.trim()}>{t('発表する')}</button>
          </footer>
        </>
      )}
    </div>
  );
}
