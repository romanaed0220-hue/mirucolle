// ともだち（テスト用サーバーのテスター全員）。瓶をみがく・あめを入れる。くらべる数字は出さない（仕様 5.4・6）
import { useEffect, useState } from 'preact/hooks';
import { Bell, Candy, ChevronRight, Sparkles, X } from 'lucide-preact';
import { BottleIcon } from '../components/BottleIcon';
import { useTip } from '../components/Tip';
import { BottleView } from '../components/BottleView';
import { CandyArt, candiesFor } from '../components/CandyArt';
import { JarFog } from '../components/JarFog';
import { Portal } from '../components/Portal';
import { bottleById } from '../config/bottles';
import { CANDY_POINTS, POLISH_POINTS, dustyJarIndex, friendJar, jarKey, remoteToFriend, type Friend } from '../config/friends';
import { getState, giveCandy, polishFriendJar, receiveFriendEvents, requestCreateJar, requestOpenJar, useAppState } from '../data/store';
import type { Shape } from '../data/storage';
import { ShapeSticker } from '../components/ShapeSticker';
import { friendNews, markNewsSeen, unseenNewsIds, type RemoteAvatar, isConnected, takeEditProfile, queueFriendEvent, refreshFriends, saveProfile, scheduleJarSync, useRemoteFriends } from '../data/remote';
import { href } from '../router';
import { requestOrientationPermission } from '../lib/orientation';
import { L, t } from '../i18n';

/** アイコン：自分の収集から選んだ形（色の丸の中）か、名前の 1 文字目 */
export function Avatar({ f, size = 'm' }: { f: { name: string; color: string; avatar?: RemoteAvatar }; size?: 's' | 'm' | 'l' }) {
  const av = f.avatar;
  if (av) {
    const shape: Shape = { id: `av-${av.shapeClientId}`, createdAt: '', name: av.name, photoId: '', aspect: av.aspect,
      outline: av.trace.outline, details: av.trace.details, outlinePen: av.trace.outlinePen, detailPens: av.trace.detailPens };
    return (
      <span class={`avatar avatar-${size} avatar-shape`} style={{ background: f.color }} aria-hidden="true">
        <ShapeSticker shape={shape} maxSide={size === 's' ? 24 : size === 'l' ? 58 : 34} uid={`av-${size}-${av.shapeClientId}`} src={av.photoUrl} />
      </span>
    );
  }
  return <span class={`avatar avatar-${size}`} style={{ background: f.color }} aria-hidden="true">{f.name[0]}</span>;
}

/** おとどけ 1 件（見本のともだち・本物のともだちの両方） */
type News = { key: string; name: string; color: string; avatar?: RemoteAvatar; kind: 'polish' | 'candy'; candy?: string; fresh?: boolean };

function NewsItem({ e }: { e: News }) {
  const f = e;
  const { friends, myCandies, collections, shapes } = useAppState();
  const jarId = friends.eventJar[e.key];
  const waiting = e.kind === 'candy' && !!jarId && (myCandies[jarId] ?? []).length > 0;
  // まだ瓶がなくて受け取れていないあめ（瓶をつくると届く：仕様 5.4）
  const pending = e.kind === 'candy' && !jarId && !friends.seen.includes(e.key);
  const [ask, setAsk] = useState(false);
  // タップで、届いた瓶を開く（ふって、あめを受け取る）。瓶がまだなければ「瓶をつくりますか？」
  const open = () => {
    if (!jarId) { if (!collections.length) setAsk(true); return; }
    requestOrientationPermission();
    requestOpenJar(jarId);
    location.hash = href('collect');
  };
  return (
    <li class={`card news-item${waiting || pending ? ' waiting' : ''}`} onClick={open} role="button" tabIndex={0}>
      {e.fresh && <i class="red-dot news-dot" aria-label={t('新しい')} />}
      <Avatar f={f} size="s" />
      <span class="small">
        {e.kind === 'candy'
          ? pending
            ? <>{t('{name}さんが、あめを持ってきてくれました', { name: f.name })}<b>　{t('瓶をつくると受け取れます')}</b></>
            : <>{t('{name}さんが、あなたの瓶にあめを入れてくれました', { name: f.name })}{waiting ? <b>　{t('瓶をふって受け取る')}</b> : <> <b>+{CANDY_POINTS}pt</b></>}</>
          : <>{t('{name}さんが、あなたの瓶をみがいてくれました', { name: f.name })}</>}
      </span>
      {e.kind === 'candy' ? <span class="news-candy"><CandyArt type={e.candy ?? 'pink'} /></span> : <Sparkles size={18} />}
      {ask && (
        <Portal>
        <div class="overlay" role="dialog" aria-modal="true" onClick={(ev) => { ev.stopPropagation(); setAsk(false); }}>
          <div class="card ask-jar" onClick={(ev) => ev.stopPropagation()}>
            <p class="head">{t('まだ瓶がないので、あめを受け取れません。瓶をつくりますか？')}</p>
            {!shapes.length && <p class="small muted">{t('瓶には形を入れます。まず「記録」で、形をひとつ描いてみましょう。')}</p>}
            <div class="ask-jar-actions">
              <button class="btn" onClick={() => setAsk(false)}>{t('あとで')}</button>
              {shapes.length
                ? <button class="btn primary" onClick={() => { requestCreateJar(); location.hash = href('collect'); }}>{t('つくる')}</button>
                : <button class="btn primary" onClick={() => { location.hash = href('record'); }}>{t('記録へ')}</button>}
            </div>
          </div>
        </div>
        </Portal>
      )}
    </li>
  );
}

const COLORS = ['#FF8FB1', '#FFD23F', '#3DCCC7', '#B79CFF', '#3A6FF7', '#FF6B5B'];

export function FriendsScreen() {
  const { friends, collections } = useAppState();
  // 「ともだちとできること」は × で閉じたら、もう出さない（設定の「使い方をもう一度見る」で戻る）
  const [howOpen, closeHow] = useTip('friends-how');
  const [openId, setOpenId] = useState<string | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  // 赤い点：この画面を開いたときにまだ見ていなかったおとどけ。開いたら「見た」にする（つぎに来たときは消える）
  const [fresh, setFresh] = useState(() => new Set(unseenNewsIds()));
  // テスト用サーバーにつながる端末は、本物のテスター（全員自動でともだち）。ほかは見本の 3 人（仕様 5.4）
  const connected = isConnected();
  const remote = useRemoteFriends();
  // マイページの名前から来たときは、名前を変える画面から
  const [editing, setEditing] = useState(takeEditProfile);
  useEffect(() => { receiveFriendEvents(); if (connected) void refreshFriends(); }, []);
  // 開いているあいだに届いた分も点をつけてから「見た」にする
  const unseen = unseenNewsIds();
  useEffect(() => {
    if (!unseen.length) return;
    setFresh((old) => new Set([...old, ...unseen]));
    markNewsSeen();
  }, [unseen.join(',')]);
  const list: Friend[] = connected ? remote.friends.map(remoteToFriend) : [];
  const open = openId ? list.find((f) => f.id === openId) ?? null : null;
  const today = new Date().toLocaleDateString('sv-SE');
  const news: News[] = friendNews().map((n) => ({ key: `r-${n.id}`, name: n.name, color: n.color, avatar: n.avatar, kind: n.kind, candy: n.candy, fresh: fresh.has(n.id) }));
  const freshCount = news.filter((n) => n.fresh).length;

  // テスト用リンクから開いていない端末：ともだちはいない（見本のともだちは削除）
  if (!connected) {
    return (
      <div class="screen">
        <div class="screen-inner friends">
          <div class="card friends-intro">
            <p class="small">{t('ともだちは、作者から届いたテスト用のリンクで開いたときに使えます。テストの仲間が、みんな自動でともだちになります。')}</p>
            <p class="small muted">{t('ホーム画面から開いている場合は、マイページ → 設定 →「テスト」に、届いたリンクを貼り付けてください。')}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!remote.me || editing) {
    return <ProfileSetup initial={remote.me} onDone={() => setEditing(false)} />;
  }

  return (
    <div class="screen">
      <div class="screen-inner friends">
        {howOpen ? (
        <div class="card friends-intro">
          <button class="tip-x friends-how-x" aria-label={t('閉じる')} onClick={closeHow}><X size={16} strokeWidth={2.8} /></button>
          <p class="head friends-how-h">{t('ともだちとできること')}</p>
          <ul class="friends-how">
            <li>
              <span class="friends-how-ic" style={{ background: 'var(--c-teal)' }}><Sparkles size={18} strokeWidth={2.4} /></span>
              <span class="small"><b>{t('みがく')}</b>　{t('ともだちの瓶は、毎日どれか 1 つがくもります。ともだちを選んで瓶を開き、指でこすってピカピカに。あなたに +{n}pt、ともだちには「みがいてくれた」と届きます。', { n: POLISH_POINTS })}</span>
            </li>
            <li>
              <span class="friends-how-ic" style={{ background: 'var(--c-pink)' }}><Candy size={18} strokeWidth={2.4} /></span>
              <span class="small"><b>{t('あめ')}</b>　{t('瓶を開いて「あめをあげる」。ともだちが自分の瓶をふると受け取れて、ともだちに +{n}pt。あめは 1 人に 1 日 1 つです。', { n: CANDY_POINTS })}</span>
            </li>
            <li>
              <span class="friends-how-ic" style={{ background: 'var(--c-yellow)' }}><Bell size={18} strokeWidth={2.4} /></span>
              <span class="small"><b>{t('とどく')}</b>　{t('あなたの瓶にも、ともだちからみがき・あめが届きます。届くと、つながりのボタンと「おとどけ」に赤い点がつきます。')}{!collections.length && <><br /><b>{t('まだ瓶がなくても、お知らせは届きます。あめは、瓶（コレクション）をつくると受け取れます。')}</b></>}</span>
            </li>
          </ul>
          <p class="small muted">{t('テストの仲間は、みんな自動でともだちになります。名前は、このともだちの画面にだけ出ます。')} <button class="btn-text small" onClick={() => setEditing(true)}>{t('{name}（名前を変える）', { name: remote.me!.name })}</button></p>
        </div>
        ) : (
          <p class="small muted friends-name-line">{t('名前は、このともだちの画面にだけ出ます。')} <button class="btn-text small" onClick={() => setEditing(true)}>{t('{name}（名前を変える）', { name: remote.me!.name })}</button></p>
        )}

        {news.length > 0 && (
          <>
            <div class="sec-head">
              <h3 class="head record-h news-h">{t('おとどけ')}{freshCount > 0 && <i class="red-dot" aria-label={t('新しいおとどけがあります')} />}</h3>
              {news.length > 1 && <button class="btn-text small" onClick={() => setLogOpen(true)}>{t('すべて（{n}）', { n: news.length })}{freshCount > (news[0].fresh ? 1 : 0) && <i class="red-dot inline-dot" aria-hidden="true" />}</button>}
            </div>
            <ul class="news"><NewsItem e={news[0]} /></ul>
          </>
        )}

        <h3 class="head record-h">{t('ともだち')}</h3>
        <ul class="friend-list">
          {!list.length && <li class="small muted friend-empty">{t('まだだれもいません。ほかのテスターが名前を決めると、ここに出てきます。')}</li>}
          {list.map((f) => {
            const dusty = f.jars.length > 0 && friends.polished[jarKey(f, dustyJarIndex(f))] !== today; // 瓶がまだない人も「からっぽの瓶」がくもる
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
                  {dusty && <span class="chip friend-dusty">{t('くもってる・みがける')}</span>}
                  <ChevronRight size={20} strokeWidth={2.6} />
                </button>
              </li>
            );
          })}
        </ul>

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
      {friend.jars[0]?.empty && <p class="small muted friend-empty-note">{t('{name}さんは、まだ瓶をつくっていません。あめを入れておくと、瓶ができたときに届きます。', { name: friend.name })}</p>}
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
        hint={note ?? (friend.jars[index].empty && !dusty && !candyDone ? t('{name}さんは、まだ瓶をつくっていません。あめを入れておくと、瓶ができたときに届きます。', { name: friend.name })
          : dusty ? t('くもっています。指でこすって、みがいてあげましょう。')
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
              {candiesFor(getState().owned).map((c) => (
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
            <p class="small muted">{t('交換所で、ほかのあめと交換できます。')}</p>
          </div>
        </div>
      )}
    </>
  );
}

/** はじめて：ともだちに見える名前と色を決める（テスト用サーバーにつながる端末だけ） */
function ProfileSetup({ initial, onDone }: { initial: { name: string; color: string; avatar?: RemoteAvatar } | null; onDone: () => void }) {
  const { shapes } = useAppState();
  const [name, setName] = useState(initial?.name ?? '');
  const [color, setColor] = useState(initial?.color ?? COLORS[0]);
  // アイコン：'' ＝名前の 1 文字目／'keep'＝いまのアイコン（収集から消した形でも残る）／形の id
  const initAv = initial?.avatar ? (shapes.some((x) => x.id === initial.avatar!.shapeClientId) ? initial.avatar.shapeClientId : 'keep') : '';
  const [av, setAv] = useState(initAv);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const preview: RemoteAvatar = av === 'keep' ? initial?.avatar ?? null : (() => {
    const sh = shapes.find((x) => x.id === av);
    return sh ? { shapeClientId: sh.id, name: sh.name, aspect: sh.aspect, photoUrl: '', trace: { name: sh.name, outline: sh.outline, details: sh.details, outlinePen: sh.outlinePen, detailPens: sh.detailPens } } : null;
  })();
  const pickedShape = shapes.find((x) => x.id === av);
  const save = async () => {
    setBusy(true); setErr(false);
    const ok = await saveProfile(name.trim(), color, av === 'keep' ? undefined : av === initAv && initAv ? undefined : pickedShape ?? null);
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
          <div class="profile-preview">
            {preview && av !== 'keep'
              ? <span class="avatar avatar-l avatar-shape" style={{ background: color }}><ShapeSticker shape={pickedShape!} maxSide={58} uid="av-preview" /></span>
              : <Avatar f={{ name: name.trim() || '？', color, avatar: av === 'keep' ? initial?.avatar : null }} size="l" />}
          </div>
          <input class="name-input" value={name} maxLength={12} placeholder={t('なまえ')} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
          <div class="profile-colors">
            {COLORS.map((c) => <button class={`profile-color${c === color ? ' on' : ''}`} style={{ background: c }} aria-label={c} aria-pressed={c === color} onClick={() => setColor(c)} />)}
          </div>

          <p class="small profile-av-h"><b>{t('アイコン')}</b>　<span class="muted">{t('収集の形から選べます')}</span></p>
          <div class="profile-avs">
            <button class={`profile-av${av === '' ? ' on' : ''}`} aria-pressed={av === ''} onClick={() => setAv('')}>
              <span class="avatar avatar-m" style={{ background: color }}>{(name.trim() || '？')[0]}</span>
              <span class="pick-name">{t('名前の 1 文字')}</span>
            </button>
            {initial?.avatar && initAv === 'keep' && (
              <button class={`profile-av${av === 'keep' ? ' on' : ''}`} aria-pressed={av === 'keep'} onClick={() => setAv('keep')}>
                <Avatar f={{ name, color, avatar: initial.avatar }} />
                <span class="pick-name">{t('いまのアイコン')}</span>
              </button>
            )}
            {shapes.map((sh) => (
              <button class={`profile-av${av === sh.id ? ' on' : ''}`} aria-pressed={av === sh.id} onClick={() => setAv(sh.id)}>
                <span class="avatar avatar-m avatar-shape" style={{ background: color }}><ShapeSticker shape={sh} maxSide={34} uid={`av-pick-${sh.id}`} /></span>
                <span class="pick-name">{sh.name}</span>
              </button>
            ))}
          </div>
          {!shapes.length && <p class="small muted">{t('記録で形を集めると、ここから選べるようになります。')}</p>}

          <button class="btn primary block" disabled={!name.trim() || busy} onClick={save}>{busy ? t('送っています…') : t('これでいい')}</button>
          {err && <p class="small survey-err">{t('送れませんでした。電波のよいところで、もう一度押してください。')}</p>}
          {initial && <button class="btn-text small" onClick={onDone}>{t('やめる')}</button>}
        </div>
      </div>
    </div>
  );
}
