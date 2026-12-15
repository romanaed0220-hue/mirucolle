import { Backpack, ChevronRight, Coins, Info, PenTool, Settings, X } from 'lucide-preact';
import { canMakeSamples } from '../data/maker';
import { canForceChallenge, isChallengeForced, setChallengeForced, forcedThemeChallenge } from '../config/challenges';
import { APP_ENV, APP_VERSION } from '../config/env';
import { resetChallengeEntry, useAppState } from '../data/store';
import { href } from '../router';
import { L, t } from '../i18n';
import { isConnected, requestEditProfile, useRemoteFriends } from '../data/remote';
import { Avatar } from '../screens/FriendsScreen';

export function Drawer({ onClose }: { onClose: () => void }) {
  const { points } = useAppState();
  const { me } = useRemoteFriends();
  const connected = isConnected();
  return (
    <>
      <div class="scrim" onClick={onClose} />
      <div class="drawer" role="dialog" aria-modal="true" aria-label={t('マイページ')}>
        <div class="drawer-head">
          <h2 class="head drawer-title">{t('マイページ')}</h2>
          <button class="icon-btn" aria-label={t('閉じる')} onClick={onClose}><X size={20} strokeWidth={2.4} /></button>
        </div>

        {/* 自分のアイコンと名前（ともだちに見える）。タップで変える。テスト用リンクから開いた端末だけ */}
        {connected && (
          <a class="card drawer-me" href={href('friends')} onClick={() => { if (me) requestEditProfile(); }}>
            <Avatar f={me ?? { name: '？', color: 'var(--surface)' }} />
            <span class="drawer-me-main">
              <b>{me ? me.name : t('名前を決める')}</b>
              <span class="small muted">{me ? t('ともだちに見える名前とアイコン。タップで変える') : t('ともだちに見える名前とアイコン')}</span>
            </span>
            <ChevronRight size={18} strokeWidth={2.6} />
          </a>
        )}

        <div class="card drawer-about">
          <p class="small">
            {L({
              ja: <>身のまわりの「何かに見える」を撮って、なぞって集めるアプリです。<br />
                「あなたには何に見えますか？」は、自分でなぞるとみんなの形が出てきます。</>,
              zh: <>拍下身边“像什么”的东西，描出来收集的 App。<br />
                「你觉得它像什么？」卡片自己描完后，才会显示大家的形状。</>,
            })}
          </p>
          <p class="small muted">{isConnected() ? t('※つながりに出した形などは、テストの仲間にも見えます。') : t('※データはこの端末の中だけに保存されます。')}</p>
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
                const c = forcedThemeChallenge();
                if (on && c) resetChallengeEntry(c.id);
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
