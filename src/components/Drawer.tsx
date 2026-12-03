import { Backpack, ChevronRight, Coins, Info, PenTool, Settings, X } from 'lucide-preact';
import { canMakeSamples } from '../data/maker';
import { canForceChallenge, isChallengeForced, setChallengeForced, THEME_CHALLENGES } from '../config/challenges';
import { APP_ENV, APP_VERSION } from '../config/env';
import { resetChallengeEntry, useAppState } from '../data/store';
import { href } from '../router';
import { L, t } from '../i18n';

export function Drawer({ onClose }: { onClose: () => void }) {
  const { points } = useAppState();
  return (
    <>
      <div class="scrim" onClick={onClose} />
      <div class="drawer" role="dialog" aria-modal="true" aria-label={t('マイページ')}>
        <div class="drawer-head">
          <h2 class="head drawer-title">{t('マイページ')}</h2>
          <button class="icon-btn" aria-label={t('閉じる')} onClick={onClose}><X size={20} strokeWidth={2.4} /></button>
        </div>

        <div class="card drawer-about">
          <p class="small">
            {L({
              ja: <>身のまわりの「何かに見える」ものを撮って、指でなぞって集めるアプリです。<br />
                つながりの「あなたには何に見えますか？」のカードは<span class="mark">先に描く、それから見る</span>：自分でなぞると、ほかの人の形が出てきます。</>,
              zh: <>拍下身边“看起来像什么”的东西，用手指描出来、收集起来的 App。<br />
                「交流」里的「你觉得它像什么？」卡片是<span class="mark">先画，再看</span>：自己描完，才会出现别人的形状。</>,
            })}
          </p>
          <p class="small muted">{t('データはこの端末の中だけに保存されます。')}</p>
        </div>

        <a class="card drawer-mine" href={href('shop')} aria-label={t('ポイント {n}。交換所をひらく', { n: points })}>
          <Coins size={20} />
          <span class="small">{t('ポイント')} <b>{points}</b></span>
          <span class="mine-go small">{t('交換所')}<ChevronRight size={16} strokeWidth={2.6} /></span>
        </a>

        <ul class="drawer-list">
          <li><a href={href('items')}><Backpack size={20} />{t('もちもの')}<ChevronRight class="go" size={18} strokeWidth={2.6} /></a></li>
          <li><a href={href('settings')}><Settings size={20} />{t('設定')}<ChevronRight class="go" size={18} strokeWidth={2.6} /></a></li>
          <li><a href={href('about')}><Info size={20} />{t('このアプリについて')}<ChevronRight class="go" size={18} strokeWidth={2.6} /></a></li>
        </ul>

        {canMakeSamples && (
          <a class="dev-link small" href={href('maker')}><PenTool size={16} />{t('開発用：サンプルを描く')}<ChevronRight size={16} strokeWidth={2.6} /></a>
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
            {t('開発用：お題を開催中にする')}
          </label>
        )}
        <p class="drawer-foot small muted">v{APP_VERSION}{APP_ENV !== 'prod' ? ` · ${APP_ENV}` : ''}</p>
      </div>
    </>
  );
}
