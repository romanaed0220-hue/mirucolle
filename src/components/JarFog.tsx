// ともだちの瓶のくもり。指でこすると消えていき、だいたい消えたら onClean。
// 瓶の形（config/jars の silhouette）の中だけをくもらせる
import { useEffect, useRef } from 'preact/hooks';
import { jarShapeById } from '../config/jars';
import { t } from '../i18n';

const BRUSH = 26; // こする太さ（px）
const CLEAN_AT = 0.35; // 残りがこの割合を下回ったらきれい

export function JarFog({ w, h, shape, onClean }: { w: number; h: number; shape?: string; onClean: () => void }) {
  const g = jarShapeById(shape).geom;
  const ref = useRef<HTMLCanvasElement>(null);
  const done = useRef(false);
  const cleanRef = useRef(onClean);
  cleanRef.current = onClean;

  useEffect(() => {
    const c = ref.current;
    if (!c || !w) return;
    c.width = w; c.height = h; // くもりは粗くてよいので dpr 1 で軽く
    const ctx = c.getContext('2d')!;
    const sx = w / g.viewBox[0], sy = h / g.viewBox[1];
    ctx.save();
    ctx.beginPath();
    g.silhouette.forEach(([x, y], i) => (i ? ctx.lineTo(x * sx, y * sy) : ctx.moveTo(x * sx, y * sy)));
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = 'rgba(214, 208, 196, 0.82)';
    ctx.fillRect(0, 0, w, h);
    // ほこりの点とよごれ（メンフィスらしく、はっきりした形で）
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = i % 3 ? 'rgba(120, 110, 95, 0.35)' : 'rgba(255, 255, 255, 0.6)';
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, 1.5 + Math.random() * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    const total = alphaSum(ctx, w, h);
    done.current = false;

    let moves = 0;
    let last: { x: number; y: number } | null = null;
    const pos = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
    };
    const rub = (p: { x: number; y: number }) => {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineCap = 'round';
      ctx.lineWidth = BRUSH * 2;
      ctx.beginPath();
      ctx.moveTo((last ?? p).x, (last ?? p).y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      last = p;
      if (++moves % 8 === 0 && !done.current && alphaSum(ctx, w, h) < total * CLEAN_AT) {
        done.current = true;
        // 残りのくもりをさっと消して、きれいに
        ctx.clearRect(0, 0, w, h);
        cleanRef.current();
      }
    };
    const down = (e: PointerEvent) => { e.preventDefault(); e.stopPropagation(); try { c.setPointerCapture(e.pointerId); } catch { /* noop */ } last = null; rub(pos(e)); };
    const move = (e: PointerEvent) => { if (last === null && e.buttons === 0 && e.pointerType === 'mouse') return; e.preventDefault(); if (last) rub(pos(e)); };
    const up = () => { last = null; };
    c.addEventListener('pointerdown', down);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    return () => {
      c.removeEventListener('pointerdown', down);
      c.removeEventListener('pointermove', move);
      c.removeEventListener('pointerup', up);
      c.removeEventListener('pointercancel', up);
    };
  }, [w, h, g]);

  return <canvas ref={ref} class="jar-fog" style={{ width: `${w}px`, height: `${h}px` }} aria-label={t('くもった瓶。指でこすってみがく')} />;
}

function alphaSum(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const d = ctx.getImageData(0, 0, w, h).data;
  let sum = 0;
  for (let i = 3; i < d.length; i += 16) sum += d[i]; // 4 画素に 1 つ見れば十分
  return sum;
}
