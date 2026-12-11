// なぞった輪郭で写真を切り抜いた「形」。背景も枠もなく、輪郭線（描いたときのペン＋細い黒ふち）と色のずらし影だけ。
import type { Shape } from '../data/storage';
import { usePhotoURL } from '../data/photos';
import { bounds, toSvgPath } from '../lib/path';
import { PenPath } from './PenPath';
import { PEN_WIDTHS } from '../lib/pen';

const SHADOWS = ['var(--deco-1)', 'var(--deco-2)', 'var(--deco-3)', 'var(--deco-4)', 'var(--deco-5)'];

export function hashOf(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** 形の外接矩形（写真座標：幅 = aspect、高さ = 1）と余白。描き足しが輪郭の外に出ても収まるよう含める */
export function stickerBox(shape: Shape) {
  const pts = shape.details.length ? [...shape.outline, ...shape.details.flat()] : shape.outline;
  const b = bounds(pts);
  const w = b.w * shape.aspect, h = b.h;
  const pad = Math.max(w, h) * 0.08;
  return { x: b.minX * shape.aspect - pad, y: b.minY - pad, w: w + pad * 2, h: h + pad * 2, unit: Math.max(w, h) };
}

/** src：端末に保存していない写真（A お題の運営の写真など）を直接使うとき */
export function ShapeSticker({ shape, maxSide, uid, src }: { shape: Shape; maxSide: number; uid: string; src?: string }) {
  const saved = usePhotoURL(src ? undefined : shape.photoId);
  const url = src ?? saved;
  const box = stickerBox(shape);
  const ob = bounds(shape.outline);
  const outlineUnit = Math.max(ob.w * shape.aspect, ob.h);
  const outline = toSvgPath(shape.outline, shape.aspect, 1, true);
  const clipId = `clip-${uid}`;
  const shadow = SHADOWS[hashOf(shape.id) % SHADOWS.length];
  const scale = maxSide / Math.max(box.w, box.h);
  // 輪郭が描き足し全体よりかなり小さいとき、影が輪郭から離れすぎないように抑える
  const off = Math.min(box.unit * 0.045, outlineUnit * 0.25);
  // 黒いふつうのペンなら、今までどおり黒い線 1 本
  const pen = shape.outlinePen && (shape.outlinePen.c !== 'ink' || shape.outlinePen.k) ? shape.outlinePen : undefined;
  const penW = pen ? 2.6 * (PEN_WIDTHS.find((x) => x.id === pen.w)?.scale ?? 1) * (pen.k === 'tenten' ? 1.5 : 1) : 0;

  return (
    <svg
      class="sticker"
      width={`${Math.round(box.w * scale)}px`}
      height={`${Math.round(box.h * scale)}px`}
      viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
      role="img"
      aria-label={shape.name}
    >
      <defs>
        <clipPath id={clipId}><path d={outline} /></clipPath>
      </defs>
      <path d={outline} fill={shadow} transform={`translate(${off} ${off * 1.2})`} stroke="var(--line)" stroke-width="2.5" vector-effect="non-scaling-stroke" />
      <g clip-path={`url(#${clipId})`}>
        <rect x="0" y="0" width={shape.aspect} height="1" fill="var(--surface)" />
        {url && <image href={url} x="0" y="0" width={shape.aspect} height="1" preserveAspectRatio="none" />}
      </g>
      {/* 形の縁：外側に細い黒のふち（メンフィスの輪郭）、その内側を描いたときのペンで。黒いペンなら今までと同じ */}
      <path d={outline} fill="none" stroke="var(--c-ink)" stroke-width={pen ? penW + 2.4 : 2.5} stroke-linejoin="round" vector-effect="non-scaling-stroke" />
      {pen && <PenPath d={outline} pen={pen} base={2.6} halo={0} />}
      {/* 描き足した線も、描いたときのペンで */}
      {shape.details.map((d, i) => (
        <PenPath d={toSvgPath(d, shape.aspect, 1, false)} pen={shape.detailPens?.[i]} base={3.4} halo={0} />
      ))}
    </svg>
  );
}
