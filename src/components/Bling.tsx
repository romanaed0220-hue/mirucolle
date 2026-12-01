// 「ピカッ」：星がいくつか光って、瓶の形に沿って光の帯がななめに通りすぎる。
// 瓶の絵（bottle-box）の上に重ねる。key を変えると最初からもう一度
import { useMemo } from 'preact/hooks';
import { jarShapeById } from '../config/jars';

export function Bling({ shape }: { shape?: string }) {
  const g = jarShapeById(shape).geom;
  const [VW, VH] = g.viewBox;
  // 光の帯を瓶の形で切り抜く（% にした輪郭）
  const CLIP = `polygon(${g.silhouette.map(([x, y]) => `${((x / VW) * 100).toFixed(1)}% ${((y / VH) * 100).toFixed(1)}%`).join(', ')})`;
  const stars = useMemo(() => Array.from({ length: 9 }, (_, i) => ({
    x: 14 + Math.random() * 72,
    y: 22 + Math.random() * 66,
    s: 14 + Math.random() * 22,
    d: i * 0.07 + Math.random() * 0.12,
    c: ['#FFD23F', '#FFFFFF', '#FF8FB1', '#3DCCC7'][i % 4],
  })), []);
  return (
    <div class="bling" aria-hidden="true">
      <div class="bling-shine" style={{ clipPath: CLIP, WebkitClipPath: CLIP }}><i /></div>
      {stars.map((st) => (
        <svg class="bling-star" viewBox="0 0 24 24" style={{ left: `${st.x}%`, top: `${st.y}%`, width: `${st.s}px`, height: `${st.s}px`, animationDelay: `${st.d}s` }}>
          <path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z" fill={st.c} stroke="#1A1A1A" stroke-width="1.4" stroke-linejoin="round" />
        </svg>
      ))}
    </div>
  );
}
