// 瓶の形と色を選ぶ（コレクションをつくる／編集する）。形も色も、交換所で交換したもの（とお題のごほうび）だけ
import { useEffect, useRef } from 'preact/hooks';
import { Lock } from 'lucide-preact';
import { BOTTLES, bottleById, isBottleOpen } from '../config/bottles';
import { JAR_SHAPES, isJarOpen } from '../config/jars';
import { useAppState } from '../data/store';
import { BottleIcon } from './BottleIcon';
import { t } from '../i18n';

type Props = { shape: string; color: string; onShape: (id: string) => void; onColor: (id: string) => void };

export function JarPicker({ shape, color, onShape, onColor }: Props) {
  const { owned } = useAppState();
  const locked = JAR_SHAPES.some((j) => !isJarOpen(j.id, owned));
  const colorLocked = BOTTLES.some((b) => !isBottleOpen(b.id, owned));
  // 選んでいる形・色が横スクロールの外にあったら見えるところへ
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelectorAll<HTMLElement>('.jar-pick-row .on').forEach((el) => {
      const row = el.parentElement!;
      row.scrollLeft = el.offsetLeft - row.offsetLeft - (row.clientWidth - el.offsetWidth) / 2;
    });
  }, []);
  return (
    <div class="jar-pick" ref={ref}>
      <p class="jar-pick-label">{t('瓶の形')}</p>
      <div class="bottle-pick jar-pick-row" role="radiogroup" aria-label={t('瓶の形')}>
        {JAR_SHAPES.map((j) => {
          const open = isJarOpen(j.id, owned);
          return (
            <button role="radio" aria-checked={shape === j.id} class={`bottle-choice${shape === j.id ? ' on' : ''}`}
              disabled={!open} onClick={() => onShape(j.id)} aria-label={open ? j.name : t('{name}（交換所で交換すると使えます）', { name: j.name })}>
              <BottleIcon style={bottleById(color)} shape={j.id} />
              <span class="small">{open ? j.name : <Lock size={12} strokeWidth={2.6} />}</span>
            </button>
          );
        })}
      </div>
      {locked && <p class="small muted">{t('ほかの形は、マイページの交換所で交換すると使えます。')}</p>}

      <p class="jar-pick-label">{t('瓶の色')}</p>
      <div class="bottle-pick jar-pick-row" role="radiogroup" aria-label={t('瓶の色')}>
        {BOTTLES.map((b) => {
          const open = isBottleOpen(b.id, owned);
          return (
            <button role="radio" aria-checked={color === b.id} class={`bottle-choice${color === b.id ? ' on' : ''}`}
              disabled={!open} onClick={() => onColor(b.id)} aria-label={open ? b.name : t('{name}（交換所で交換すると使えます）', { name: b.name })}>
              <BottleIcon style={b} shape={shape} locked={!open} />
              <span class="small">{open ? b.name : <Lock size={12} strokeWidth={2.6} />}</span>
            </button>
          );
        })}
      </div>
      {colorLocked && <p class="small muted">{t('ほかの色も、交換所で色カードと交換すると使えます。お題のごほうびでもらえることも。')}</p>}
    </div>
  );
}
