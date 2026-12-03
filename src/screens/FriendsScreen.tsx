// ともだち（試作：見本のともだち）。瓶をみがく・あめを入れる。くらべる数字は出さない（仕様 5.4・6）
import { useEffect, useState } from 'preact/hooks';
import { Candy, ChevronRight, Sparkles, UserPlus, X } from 'lucide-preact';
import { BottleIcon } from '../components/BottleIcon';
import { BottleView } from '../components/BottleView';
import { CandyArt, CANDIES } from '../components/CandyArt';
import { JarFog } from '../components/JarFog';
import { Portal } from '../components/Portal';
import { bottleById } from '../config/bottles';
import { CANDY_POINTS, FRIEND_EVENTS, FRIENDS, POLISH_POINTS, dustyJarIndex, friendById, friendJar, jarKey, type Friend } from '../config/friends';
import { giveCandy, polishFriendJar, receiveFriendEvents, requestOpenJar, useAppState } from '../data/store';
import { href } from '../router';
import { requestOrientationPermission } from '../lib/orientation';
import { L, t } from '../i18n';

export function Avatar({ f, size = 'm' }: { f: Friend; size?: 's' | 'm' }) {
  return <span class={`avatar avatar-${size}`} style={{ background: f.color }} aria-hidden="true">{f.name[0]}</span>;
}

function NewsItem({ e }: { e: (typeof FRIEND_EVENTS)[number] }) {
  const f = friendById(e.friend)!;
  const { friends, myCandies } = useAppState();
  const jarId = friends.eventJar[e.id];
  const waiting = e.kind === 'candy' && !!jarId && (myCandies[jarId] ?? []).length > 0;
  // タップで、届いた瓶を開く（ふって、あめを受け取る）
  const open = () => {
    if (!jarId) return;
    requestOrientationPermission();
    requestOpenJar(jarId);
    location.hash = href('collect');
  };
  return (
    <li class={`card news-item${waiting ? ' waiting' : ''}`} onClick={open} role="button" tabIndex={0}>
      <Avatar f={f} size="s" />
      <span class="small">
        {e.kind === 'candy'
          ? <>{t('{name}さんが、あなたの瓶にあめを入れてくれました', { name: f.name })}{waiting ? <b>　{t('瓶をふって受け取る')}</b> : <> <b>+{CANDY_POINTS}pt</b></>}</>
          : <>{t('{name}さんが、あなたの瓶をみがいてくれました', { name: f.name })}</>}
      </span>
      {e.kind === 'candy' ? <span class="news-candy"><CandyArt type={e.candy ?? 'pink'} /></span> : <Sparkles size={18} />}
    </li>
  );
}

export function FriendsScreen() {
  const { friends, firstOpenedAt } = useAppState();
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  useEffect(() => { receiveFriendEvents(); }, []);
  const open = openId ? friendById(openId) : null;
  const today = new Date().toLocaleDateString('sv-SE');
  const news = FRIEND_EVENTS.filter((e) => friends.seen.includes(e.id)).reverse();
  const code = `MIRU-${firstOpenedAt.replace(/\D/g, '').slice(-4)}`;

  return (
    <div class="screen">
      <div class="screen-inner friends">
        <div class="card friends-intro">
          <p class="small">{L({ ja: <><b>みがく</b>：くもっている瓶を指でこすると、あなたにポイントが入ります。<br /><b>あめ</b>：ともだちの瓶にあめを入れると、ともだちにポイントが入ります（1 人に 1 日 1 つ）。</>, zh: <><b>擦亮</b>：用手指擦起雾的瓶子，你会得到积分。<br /><b>糖果</b>：往朋友的瓶子里放糖果，朋友会得到积分（每人每天 1 颗）。</> })}</p>
          <p class="small muted">{t('テスト版では、見本のともだちが 3 人います。')}</p>
        </div>

        {news.length > 0 && (
          <>
            <div class="sec-head">
              <h3 class="head record-h">{t('おとどけ')}</h3>
              {news.length > 1 && <button class="btn-text small" onClick={() => setLogOpen(true)}>{t('すべて（{n}）', { n: news.length })}</button>}
            </div>
            <ul class="news"><NewsItem e={news[0]} /></ul>
          </>
        )}

        <h3 class="head record-h">{t('ともだち')}</h3>
        <ul class="friend-list">
          {FRIENDS.map((f) => {
            const dusty = friends.polished[jarKey(f, dustyJarIndex(f))] !== today;
            return (
              <li>
                <button class="card friend-card" onClick={() => setOpenId(f.id)}>
                  <Avatar f={f} />
                  <span class="friend-main">
                    <b>{f.name}</b>
                    <span class="friend-shelf">
                      {f.jars.map((j) => <BottleIcon style={bottleById(j.bottleId)} shape={j.jarShape} />)}
                    </span>
                  </span>
                  {dusty && <span class="chip friend-dusty">{t('くもってる')}</span>}
                  <ChevronRight size={20} strokeWidth={2.6} />
                </button>
              </li>
            );
          })}
        </ul>

        <button class="btn block" onClick={() => setAdding(true)}><UserPlus size={18} strokeWidth={2.4} />{t('ともだちを追加')}</button>
      </div>

      {open && <Portal><FriendDetail friend={open} onClose={() => setOpenId(null)} /></Portal>}
      {logOpen && (
        <Portal>
          <div class="flow news-log">
            <header class="flow-head">
              <button class="icon-btn" aria-label={t('閉じる')} onClick={() => setLogOpen(false)}><X size={20} strokeWidth={2.4} /></button>
              <h2 class="head friend-name">{t('おとどけ')}</h2>
            </header>
            <ul class="news news-all">{news.map((e) => <NewsItem e={e} />)}</ul>
          </div>
        </Portal>
      )}
      {adding && (
        <Portal>
          <div class="overlay" onClick={() => setAdding(false)}>
            <div class="card add-friend" onClick={(e) => e.stopPropagation()}>
              <button class="icon-btn celebrate-x" aria-label={t('閉じる')} onClick={() => setAdding(false)}><X size={18} strokeWidth={2.6} /></button>
              <h2 class="head">{t('ともだちを追加')}</h2>
              <p class="small">{t('あなたのコード')}</p>
              <p class="head add-code">{code}</p>
              <p class="small muted">{t('テスト版では、まだ追加できません（見本のともだちだけです）。')}</p>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}

function FriendDetail({ friend, onClose }: { friend: Friend; onClose: () => void }) {
  const { friends } = useAppState();
  const [jarIdx, setJarIdx] = useState<number | null>(null);
  const today = new Date().toLocaleDateString('sv-SE');
  return (
    <div class="flow friend-detail">
      <header class="flow-head">
        <button class="icon-btn" aria-label={t('閉じる')} onClick={onClose}><X size={20} strokeWidth={2.4} /></button>
        <Avatar f={friend} size="s" />
        <h2 class="head friend-name">{t('{name}さんの瓶', { name: friend.name })}</h2>
      </header>
      <ul class="friend-jars">
        {friend.jars.map((j, i) => {
          const dusty = i === dustyJarIndex(friend) && friends.polished[jarKey(friend, i)] !== today;
          return (
            <li>
              <button class="card friend-jar" onClick={() => { requestOrientationPermission(); setJarIdx(i); }}>
                <span class={`friend-jar-pic${dusty ? ' dusty' : ''}`}><BottleIcon style={bottleById(j.bottleId)} shape={j.jarShape} /></span>
                <b>{j.theme}</b>
                <span class="small muted">{dusty ? t('くもってる') : t('ピカピカ')}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {jarIdx !== null && <FriendJarView friend={friend} index={jarIdx} onClose={() => setJarIdx(null)} />}
    </div>
  );
}

function FriendJarView({ friend, index, onClose }: { friend: Friend; index: number; onClose: () => void }) {
  const { friends } = useAppState();
  const key = jarKey(friend, index);
  const [jar] = useState(() => friendJar(friend, index));
  const today = new Date().toLocaleDateString('sv-SE');
  // くもるのは、その日えらばれた 1 つの瓶だけ
  // くもるのは、その日の 1 つの瓶だけ（どの瓶かは見せない。みがいたら、そのまま同じ瓶にあめをあげる流れ）
  const dusty = index === dustyJarIndex(friend) && friends.polished[key] !== today;
  const candyDone = friends.candyDay[friend.id] === today;
  const [blingKey, setBlingKey] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);

  return (
    <>
      <BottleView
        collection={jar.collection}
        shapes={jar.shapes}
        srcOf={jar.src}
        candies={friends.given[key] ?? []}
        label={t('{name}さんの瓶', { name: friend.name })}
        onClose={onClose}
        blingKey={blingKey}
        hint={note ?? (dusty ? t('くもっています。指でこすって、みがいてあげましょう。')
          : candyDone ? t('きょうは{name}さんにあめをあげました。瓶をタップすると、ゆれます。', { name: friend.name }) : t('瓶をタップすると、ゆれます。'))}
        overlay={(w, h) => dusty && (
          <JarFog w={w} h={h} shape={jar.collection.jarShape} onClean={() => {
            if (polishFriendJar(key)) { setBlingKey((k) => k + 1); setNote(t('ピカピカになりました！ ポイント +{n}', { n: POLISH_POINTS })); }
          }} />
        )}
        actions={
          <button class="btn primary" onClick={() => setPicking(true)} disabled={candyDone}>
            <Candy size={18} strokeWidth={2.4} />{candyDone ? t('きょうはあげました') : t('あめをあげる')}
          </button>
        }
      />
      {picking && (
        <div class="overlay candy-pick" onClick={() => setPicking(false)}>
          <div class="card candy-sheet" onClick={(e) => e.stopPropagation()}>
            <p class="head">{t('どのあめをあげる？')}</p>
            <p class="small muted">{t('あめは、ひとりに 1 日 1 つです。')}</p>
            <div class="candy-row">
              {CANDIES.map((c) => (
                <button class="candy-btn" onClick={() => { if (giveCandy(friend.id, key, c.id)) setNote(t('{candy}を入れました。{name}さんにとどきます。', { candy: c.name, name: friend.name })); setPicking(false); }}>
                  <CandyArt type={c.id} /><span class="small">{c.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
