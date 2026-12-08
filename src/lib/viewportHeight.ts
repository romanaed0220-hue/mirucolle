/*
 * 実際に見えている画面の高さを CSS 変数 --vh に入れる。
 * スマホのブラウザは 100vh / 100dvh を「ツールバーを除いた高さ」より大きく計算することがあり、
 * 全画面レイヤーの下端のボタン（次へ・発表する など）がツールバーの裏に隠れてしまうため。
 * visualViewport はキーボードが出ているときも縮むので、入力中も下のボタンが見える。
 */
export function trackViewportHeight() {
  const vv = window.visualViewport;
  // スクロール中は何度も呼ばれる。<html> の CSS 変数を書くと全体のスタイル計算がやり直しになるので、
  // 1 フレームに 1 回、値が変わったときだけ書く（iPhone で動きが重くなるのを防ぐ）
  let last = { h: -1, top: -1 };
  let raf = 0;
  const write = () => {
    raf = 0;
    const h = Math.round(vv ? vv.height : window.innerHeight);
    // ずらすのは文字を入力しているとき（キーボードが出ているとき）だけ。
    // 端まで行ってさらに引っぱったときの弾み（offsetTop が一瞬動く）にまで付いていくと、UI ごと反対へ引きずられて見える。
    // 高さの差でキーボードを見分けるのは NG：iPhone はキーボードが出ると innerHeight も縮むので、見分けられずに画面が上へ押し出された
    const keyboard = !!(document.activeElement as HTMLElement | null)?.matches?.('input, textarea, [contenteditable="true"]');
    const top = keyboard && vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
    if (h !== last.h) document.documentElement.style.setProperty('--vh', `${h}px`);
    if (top !== last.top) document.documentElement.style.setProperty('--vv-top', `${top}px`);
    last = { h, top };
  };
  const apply = () => { if (!raf) raf = requestAnimationFrame(write); };
  write();
  vv?.addEventListener('resize', apply);
  vv?.addEventListener('scroll', apply);
  window.addEventListener('resize', apply);
  window.addEventListener('orientationchange', apply);
  // 入力が終わったら（キーボードが閉じたら）ずらしを戻す
  document.addEventListener('focusout', () => setTimeout(apply, 50));
  document.addEventListener('focusin', apply);
  // キーボードが出て画面が縮んだあと、入力欄が見えるところまでスクロールする
  document.addEventListener('focusin', (e) => {
    const el = e.target as HTMLElement;
    if (!el.matches?.('input, textarea')) return;
    setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350);
  });
}
