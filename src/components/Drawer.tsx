import { Backpack, CalendarHeart, ChevronRight, Coins, Info, PenTool, Settings, X } from 'lucide-preact';
import { canMakeSamples } from '../data/maker';
import { canForceChallenge, isChallengeForced, setChallengeForced, THEME_CHALLENGES } from '../config/challenges';
import { APP_ENV, APP_VERSION } from '../config/env';
import { resetChallengeEntry, useAppState } from '../data/store';
import { href } from '../router';

export function Drawer({ onClose }: { onClose: () => void }) {
  const { points } = useAppState();
  return (
    <>
      <div class="scrim" onClick={onClose} />
      <div class="drawer" role="dialog" aria-modal="true" aria-label="マイページ">
        <div class="drawer-head">
          <h2 class="head drawer-title">マイページ</h2>
          <button class="icon-btn" aria-label="閉じる" onClick={onClose}><X size={20} strokeWidth={2.4} /></button>
        </div>

        <div class="card drawer-about">
          <p class="small">
            ミルコレは<span class="mark">先に描く、それから見る</span>アプリです。
            ほかの人の見え方は、自分で描いたあとにひらきます。
          </p>
          <p class="small muted">データはこの端末の中だけに保存されます。</p>
        </div>

        <a class="card drawer-mine" href={href('shop')} aria-label={`ポイント ${points}。交換所をひらく`}>
          <Coins size={20} />
          <span class="small">ポイント <b>{points}</b></span>
          <span class="mine-go small">交換所<ChevronRight size={16} strokeWidth={2.6} /></span>
        </a>

        <ul class="drawer-list">
          <li><a href={href('items')}><Backpack size={20} />もちもの<ChevronRight class="go" size={18} strokeWidth={2.6} /></a></li>
          <li><a href={href('review')}><CalendarHeart size={20} />月のふりかえり<ChevronRight class="go" size={18} strokeWidth={2.6} /></a></li>
          <li><a href={href('settings')}><Settings size={20} />設定<ChevronRight class="go" size={18} strokeWidth={2.6} /></a></li>
          <li><a href={href('about')}><Info size={20} />このアプリについて<ChevronRight class="go" size={18} strokeWidth={2.6} /></a></li>
        </ul>

        {canMakeSamples && (
          <a class="dev-link small" href={href('maker')}><PenTool size={16} />開発用：サンプルを描く<ChevronRight size={16} strokeWidth={2.6} /></a>
        )}
        {canForceChallenge && (
          <label class="dev-toggle muted">
            <input type="checkbox" checked={isChallengeForced()}
              onChange={(e) => {
                const on = (e.currentTarget as HTMLInputElement).checked;
                // 入れなおすたびに、参加前の状態からためせるように
                if (on && THEME_CHALLENGES[0]) resetChallengeEntry(THEME_CHALLENGES[0].id);
                setChallengeForced(on);
                location.reload();
              }} />
            開発用：お題を開催中にする
          </label>
        )}
        <p class="drawer-foot small muted">v{APP_VERSION}{APP_ENV !== 'prod' ? ` · ${APP_ENV}` : ''}</p>
      </div>
    </>
  );
}
