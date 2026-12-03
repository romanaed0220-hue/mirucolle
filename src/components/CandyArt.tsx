import { t } from '../i18n';
// あめ（ともだちの瓶に入れる／もらう）。メンフィス：黒い輪郭＋はっきりした色
export const CANDIES: { id: string; name: string }[] = [
  { id: 'pink', name: t('いちごあめ') },
  { id: 'star', name: t('こんぺいとう') },
  { id: 'pop', name: t('ぐるぐるあめ') },
];

export function CandyArt({ type }: { type: string }) {
  if (type === 'star') {
    const pts = Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 ? 13 : 19;
      return `${(24 + r * Math.cos(a)).toFixed(1)},${(24 + r * Math.sin(a)).toFixed(1)}`;
    }).join(' ');
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <polygon points={pts} fill="#FFD23F" stroke="#1A1A1A" stroke-width="3" stroke-linejoin="round" />
        <circle cx="19" cy="19" r="3" fill="#fff" />
      </svg>
    );
  }
  if (type === 'pop') {
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="18" fill="#3DCCC7" stroke="#1A1A1A" stroke-width="3" />
        <path d="M24 24 m0 -3 a3 3 0 1 1 -3 3 a6 6 0 1 1 6 6 a9 9 0 1 1 -9 -9 a12 12 0 1 1 12 12" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" />
      </svg>
    );
  }
  // いちごあめ：包み紙つき
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M8 16 L16 22 L16 26 L8 32 Z M40 16 L32 22 L32 26 L40 32 Z" fill="#FFD23F" stroke="#1A1A1A" stroke-width="2.5" stroke-linejoin="round" />
      <circle cx="24" cy="24" r="11" fill="#FF8FB1" stroke="#1A1A1A" stroke-width="3" />
      <circle cx="20" cy="20" r="3" fill="#fff" />
    </svg>
  );
}
