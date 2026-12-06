// 紙ふぶき（お題のお祝い・保存のポップアップで使う）。位置・色・形・速さは毎回ばらばら
import { useMemo } from 'preact/hooks';

const CONFETTI = ['#FF8FB1', '#FFD23F', '#3DCCC7', '#B79CFF', '#3A6FF7', '#FF6B5B'];

export function Confetti({ count = 34 }: { count?: number }) {
  const pieces = useMemo(() => Array.from({ length: count }, (_, i) => ({
    left: Math.random() * 100,
    delay: Math.random() * 0.9,
    dur: 1.8 + Math.random() * 1.6,
    rot: Math.random() * 360,
    drift: (Math.random() - 0.5) * 80,
    color: CONFETTI[i % CONFETTI.length],
    kind: i % 3, // 0：細長い紙 1：丸 2：くるくるリボン
  })), []);
  return (
    <div class="confetti" aria-hidden="true">
      {pieces.map((p) => (
        <i class={`cf cf-${p.kind}`} style={{
          left: `${p.left}%`, background: p.kind === 2 ? 'none' : p.color, color: p.color,
          animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`,
          '--rot': `${p.rot}deg`, '--drift': `${p.drift}px`,
        }} />
      ))}
    </div>
  );
}
