// 棚に並ぶ小さな瓶。瓶の絵は BottleView と同じ画像を縮小して使う。
// locked は未解放の剪影、empty は「つくる」用の点線の空き。
import type { BottleStyle } from '../config/bottles';
import { jarImg, jarShapeById } from '../config/jars';

export function BottleIcon({ style, shape, locked, empty }: { style?: BottleStyle; shape?: string; locked?: boolean; empty?: boolean }) {
  const g = jarShapeById(shape).geom;
  const [VW, VH] = g.viewBox;
  const ratio = { aspectRatio: `${VW} / ${VH}` };
  if (locked || empty || !style) {
    return (
      <svg class="bottle" style={ratio} viewBox={`0 0 ${VW} ${VH}`} aria-hidden="true">
        <polygon points={g.silhouette.map((p) => p.join(',')).join(' ')} fill={locked ? 'var(--line)' : 'none'} opacity={locked ? 0.12 : 1}
          stroke={locked ? 'none' : 'var(--muted)'} stroke-width="14" stroke-dasharray={empty ? '28 20' : undefined}
          stroke-linejoin="round" />
      </svg>
    );
  }
  return (
    <span class="bottle bottle-pic" style={ratio} aria-hidden="true">
      <img src={jarImg(shape, style.id, 'back')} alt="" />
      <img src={jarImg(shape, style.id, 'front')} alt="" />
    </span>
  );
}
