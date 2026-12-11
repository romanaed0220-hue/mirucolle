// 写真の上のシール。表示だけのときと、かざる画面で動かせるときの両方で使う。
// かざる画面で選んだシールには枠と 4 つの丸（右下：回す・大きさ／右上：左右反転／左下：上下反転／左上：はがす）。仕様 4.1
import { useRef } from 'preact/hooks';
import { FlipHorizontal2, FlipVertical2, RotateCw, X } from 'lucide-preact';
import type { PlacedSticker } from '../data/storage';
import { logEvent } from '../data/events';
import { round4 } from '../lib/path';
import { StickerArt } from './StickerArt';
import { t } from '../i18n';

type Props = {
  items?: PlacedSticker[];
  editable?: boolean;
  selected?: number | null;
  onSelect?: (i: number | null) => void;
  onChange?: (i: number, next: PlacedSticker) => void;
  onRemove?: (i: number) => void;
};

export const STICKER_MIN_S = 0.08, STICKER_MAX_S = 0.9;
const clamp = (v: number) => round4(Math.min(1, Math.max(0, v)));

export function StickerLayer({ items, editable, selected, onSelect, onChange, onRemove }: Props) {
  const layerRef = useRef<HTMLDivElement>(null);
  // 動かしている：本体をドラッグ（move）か、右下の丸で回す・大きさ（turn）
  const drag = useRef<
    | { kind: 'move'; i: number; id: number; dx: number; dy: number }
    | { kind: 'turn'; i: number; id: number; cx: number; cy: number; a0: number; d0: number; r0: number; s0: number }
    | null
  >(null);
  const moved = useRef(false); // ふれただけ（動かしていない）なら記録しない
  if (!items?.length && !editable) return null;

  const down = (i: number) => (e: PointerEvent) => {
    if (!editable) return;
    e.preventDefault();
    e.stopPropagation();
    const r = layerRef.current!.getBoundingClientRect();
    const it = items![i];
    moved.current = false;
    drag.current = { kind: 'move', i, id: e.pointerId, dx: it.x - (e.clientX - r.left) / r.width, dy: it.y - (e.clientY - r.top) / r.height };
    try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch { /* 合成イベント */ }
    onSelect?.(i);
  };
  const turnDown = (i: number) => (e: PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const r = layerRef.current!.getBoundingClientRect();
    const it = items![i];
    const cx = r.left + it.x * r.width, cy = r.top + it.y * r.height;
    moved.current = false;
    drag.current = { kind: 'turn', i, id: e.pointerId, cx, cy,
      a0: Math.atan2(e.clientY - cy, e.clientX - cx), d0: Math.max(8, Math.hypot(e.clientX - cx, e.clientY - cy)), r0: it.r, s0: it.s };
    try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch { /* 合成イベント */ }
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    e.preventDefault();
    moved.current = true;
    const it = items![d.i];
    if (d.kind === 'move') {
      const r = layerRef.current!.getBoundingClientRect();
      onChange?.(d.i, { ...it, x: clamp((e.clientX - r.left) / r.width + d.dx), y: clamp((e.clientY - r.top) / r.height + d.dy) });
    } else {
      const a = Math.atan2(e.clientY - d.cy, e.clientX - d.cx);
      const dist = Math.hypot(e.clientX - d.cx, e.clientY - d.cy);
      const rot = Math.round((((d.r0 + ((a - d.a0) * 180) / Math.PI) % 360) + 360) % 360);
      const s = Math.round(Math.min(STICKER_MAX_S, Math.max(STICKER_MIN_S, d.s0 * (dist / d.d0))) * 1000) / 1000;
      onChange?.(d.i, { ...it, r: rot, s });
    }
  };
  const up = (e: PointerEvent) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    drag.current = null;
    if (moved.current) logEvent(d.kind === 'move' ? 'sticker_move' : 'sticker_turn', items?.[d.i]?.id);
  };
  // 丸をタップ：押した瞬間に枠の外のタップ（選ぶのをやめる）として扱われないよう止める
  const tap = (fn: () => void) => ({
    onPointerDown: (e: PointerEvent) => { e.stopPropagation(); },
    onClick: (e: MouseEvent) => { e.stopPropagation(); fn(); },
  });

  return (
    <div ref={layerRef} class={`sticker-layer${editable ? ' editable' : ''}`}
      onPointerDown={editable ? () => onSelect?.(null) : undefined}>
      {(items ?? []).map((s, i) => {
        const sel = editable && selected === i;
        return (
          <div class={`placed${sel ? ' sel' : ''}`}
            style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, width: `${s.s * 100}%`, transform: `translate(-50%, -50%) rotate(${s.r}deg)` }}
            onPointerDown={down(i)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <div class="placed-art"><StickerArt id={s.id} fx={s.fx} fy={s.fy} /></div>
            {sel && (
              <div class="tbox">
                <button class="tbox-h tl" aria-label={t('はがす')} {...tap(() => onRemove?.(i))}><X size={14} strokeWidth={3} /></button>
                <button class="tbox-h tr" aria-label={t('左右反転')} {...tap(() => onChange?.(i, { ...s, fx: s.fx ? undefined : 1 }))}><FlipHorizontal2 size={14} strokeWidth={2.6} /></button>
                <button class="tbox-h bl" aria-label={t('上下反転')} {...tap(() => onChange?.(i, { ...s, fy: s.fy ? undefined : 1 }))}><FlipVertical2 size={14} strokeWidth={2.6} /></button>
                <button class="tbox-h br turn" aria-label={t('回す・大きさを変える')}
                  onPointerDown={turnDown(i)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><RotateCw size={14} strokeWidth={2.8} /></button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
