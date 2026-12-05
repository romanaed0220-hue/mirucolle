// ともだち（試作：見本のともだち）。瓶をみがく・あめを入れる。くらべる数字は出さない（仕様 5.4・6）
import { useEffect, useState } from 'preact/hooks';
import { Candy, ChevronRight, Sparkles, UserPlus, X } from 'lucide-preact';
import { BottleIcon } from '../components/BottleIcon';
import { BottleView } from '../components/BottleView';
import { CandyArt, CANDIES } from '../components/CandyArt';
import { JarFog } from '../components/JarFog';
import { Portal } from '../components/Portal';
import { bottleById } from '../config/bottles';
import { CANDY_POINTS, FRIEND_EVENTS, FRIENDS, POLISH_POINTS, dustyJarIndex, friendById, friendJar, jarKey, remoteToFriend, type Friend } from '../config/friends';
import { getState, giveCandy, polishFriendJar, receiveFriendEvents, requestOpenJar, useAppState } from '../data/store';
import { friendNews, isConnected, queueFriendEvent, refreshFriends, saveProfile, scheduleJarSync, useRemoteFriends } from '../data/remote';
import { href } from '../router';
import { requestOrientationPermission } from '../lib/orientation';
import { L, t } from '../i18n';

export function Avatar({ f, size = 'm' }: { f: { name: string; color: string }; size?: 's' | 'm' }) {
  return <span class={`avatar avatar-${size}`} style={{ background: f.color }} aria-hidden="true">{f.name[0]}</span>;
}

/** おとどけ 1 件（見本のともだち・本物のともだちの両方） */
type News = { key: string; name: string; color: string; kind: 'polish' | 'candy'; candy?: string };

function NewsItem({ e }: { e: News }) {
  const f = e;
  const { friends, myCandies } = useAppState();
  const jarId = friends.eventJar[e.key];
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

const COLORS = ['#FF8FB1', '#FFD23F', '#3DCCC7', '#B79CFF', '#3A6FF7', '#FF6B5B'];

export function FriendsScreen() {
  const { friends, firstOpenedAt } = useAppState();
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  // テスト用サーバーにつながる端末は、本物のテスター（全員自動でともだち）。ほかは見本の 3 人（仕様 5.4）
  const connected = isConnected();
  const remote = useRemoteFriends();
  const [editing, setEditing] = useState(false);
  useEffect(() => { receiveFriendEvents(); if (connected) void refreshFriends(); }, []);
  const list: Friend[] = connected ? remote.friends.map(remoteToFriend) : FRIENDS;
  const open = openId ? list.find((f) => f.id === openId) ?? null : null;
  const today = new Date().toLocaleDateString('sv-SE');
  const news: News[] = connected
    ? friendNews().map((n) => ({ key: `r-${n.id}`, name: n.name, color: n.color, kind: n.kind, candy: n.candy }))
    : FRIEND_EVENTS.filter((e) => friends.seen.includes(e.id)).reverse().map((e) => {
      const f = friendById(e.friend)!;
      return { key: e.id, name: f.name, color: f.color, kind: e.kind, candy: e.candy };
    });
  const code = `MIRU-${firstOpenedAt.replace(/\D/g, '').slice(-4)}`;

  if (connected && (!remote.me || editing)) {
    return <ProfileSetup initial={remote.me} onDone={() => setEditing(false)} />;
  }

  return (
    <div class="screen">
      <div class="screen-inner friends">
        <div class="card friends-intro">
          <p class="small">{L({ ja: <><b>みがく</b>：くもった瓶を指でこすると、あなたにポイントが入ります。<br /><b>あめ</b>：ともだちの瓶にあめを入れると、ともだちにポイントが入ります（1人につき1日1つ）。</>, zh: <><b>擦亮</b>：用手指擦起雾的瓶子，你能获得积分。<br /><b>糖果</b>：往朋友的瓶子里放糖果，朋友能获得积分（每人每天限 1 颗）。</> })}</p>
          {connected
            ? <p class="small muted">{t('テストの仲間は、みんな自動でともだちになります。名前は、このともだちの画面にだけ出ます。')} <button class="btn-text small" onClick={() => setEditing(true)}>{t('{name}（名前を変える）', { name: remote.me!.name })}</button></p>
            : <p class="small muted">{t('※テスト版では、見本のともだちが3人います。')}</p>}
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
          {connected && !list.length && <li class="small muted friend-empty">{t('まだだれもいません。ほかのテスターが名前を決めると、ここに出てきます。')}</li>}
          {list.map((f) => {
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

        {!connected && <button class="btn block" onClick={() => setAdding(true)}><UserPlus size={18} strokeWidth={2.4} />{t('ともだちを追加')}</button>}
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
            if (polishFriendJar(key)) {
              setBlingKey((k) => k + 1); setNote(t('ピカピカになりました！ ポイント +{n}', { n: POLISH_POINTS }));
              const real = friend.jars[index].real;
              if (friend.real && real) queueFriendEvent(friend.id, 'polish', real.clientId);
            }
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
                <button class="candy-btn" onClick={() => { if (giveCandy(friend.id, key, c.id)) {
                    setNote(t('{candy}を入れました。{name}さんにとどきます。', { candy: c.name, name: friend.name }));
                    const real = friend.jars[index].real;
                    if (friend.real && real) queueFriendEvent(friend.id, 'candy', real.clientId, c.id);
                  }
                  setPicking(false); }}>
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

/** はじめて：ともだちに見える名前と色を決める（テスト用サーバーにつながる端末だけ） */
function ProfileSetup({ initial, onDone }: { initial: { name: string; color: string } | null; onDone: () => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [color, setColor] = useState(initial?.color ?? COLORS[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const save = async () => {
    setBusy(true); setErr(false);
    const ok = await saveProfile(name.trim(), color);
    setBusy(false);
    if (!ok) { setErr(true); return; }
    scheduleJarSync(getState);
    void refreshFriends();
    onDone();
  };
  return (
    <div class="screen">
      <div class="screen-inner friends">
        <div class="card profile-setup">
          <h2 class="head">{t('ともだちに見える名前')}</h2>
          <p class="small">{t('テストの仲間は、みんな自動でともだちになります。おたがいの瓶を見たり、みがいたり、あめをあげたりできます。')}</p>
          <p class="small muted">{t('名前は、ともだちの画面にだけ出ます（つながりには出ません）。あなたの瓶と中の形は、ほかのテスターにも見えます。')}</p>
          <div class="profile-preview"><Avatar f={{ name: name.trim() || '？', color }} /></div>
          <input class="name-input" value={name} maxLength={12} placeholder={t('なまえ')} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
          <div class="profile-colors">
            {COLORS.map((c) => <button class={`profile-color${c === color ? ' on' : ''}`} style={{ background: c }} aria-label={c} aria-pressed={c === color} onClick={() => setColor(c)} />)}
          </div>
          <button class="btn primary block" disabled={!name.trim() || busy} onClick={save}>{busy ? t('送っています…') : t('これでいい')}</button>
          {err && <p class="small survey-err">{t('送れませんでした。電波のよいところで、もう一度押してください。')}</p>}
          {initial && <button class="btn-text small" onClick={onDone}>{t('やめる')}</button>}
        </div>
      </div>
    </div>
  );
}
