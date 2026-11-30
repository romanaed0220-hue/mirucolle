// ともだち（試作：見本のともだち）。瓶をみがく・あめを入れる。くらべる数字は出さない（仕様 5.4・6）
import { useEffect, useState } from 'preact/hooks';
import { Candy, ChevronRight, Sparkles, UserPlus, X } from 'lucide-preact';
import { BottleIcon } from '../components/BottleIcon';
import { BottleView } from '../components/BottleView';
import { CandyArt, CANDIES } from '../components/CandyArt';
import { JarFog } from '../components/JarFog';
import { Portal } from '../components/Portal';
import { bottleById } from '../config/bottles';
import { CANDY_POINTS, FRIEND_EVENTS, FRIENDS, POLISH_POINTS, friendById, friendJar, jarKey, type Friend } from '../config/friends';
import { giveCandy, polishFriendJar, receiveFriendEvents, useAppState } from '../data/store';
import { requestOrientationPermission } from '../lib/orientation';

export function Avatar({ f, size = 'm' }: { f: Friend; size?: 's' | 'm' }) {
  return <span class={`avatar avatar-${size}`} style={{ background: f.color }} aria-hidden="true">{f.name[0]}</span>;
}

export function FriendsScreen() {
  const { friends, firstOpenedAt } = useAppState();
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  useEffect(() => { receiveFriendEvents(); }, []);
  const open = openId ? friendById(openId) : null;
  const today = new Date().toLocaleDateString('sv-SE');
  const news = FRIEND_EVENTS.filter((e) => friends.seen.includes(e.id)).reverse();
  const code = `MIRU-${firstOpenedAt.replace(/\D/g, '').slice(-4)}`;

  return (
    <div class="screen">
      <div class="screen-inner friends">
        <div class="card friends-intro">
          <p class="small">ともだちの瓶を<b>みがいたり</b>、<b>あめ</b>を入れたりできます。くらべっこはありません。</p>
          <p class="small muted">テスト版では、見本のともだちが 3 人います。</p>
        </div>

        {news.length > 0 && (
          <>
            <h3 class="head record-h">おとどけ</h3>
            <ul class="news">
              {news.map((e) => {
                const f = friendById(e.friend)!;
                return (
                  <li class="card news-item">
                    <Avatar f={f} size="s" />
                    <span class="small">
                      {e.kind === 'candy'
                        ? <>{f.name}さんが、あなたの瓶にあめを入れてくれました <b>+{CANDY_POINTS}pt</b></>
                        : <>{f.name}さんが、あなたの瓶をみがいてくれました</>}
                    </span>
                    {e.kind === 'candy' ? <span class="news-candy"><CandyArt type={e.candy ?? 'pink'} /></span> : <Sparkles size={18} />}
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <h3 class="head record-h">ともだち</h3>
        <ul class="friend-list">
          {FRIENDS.map((f) => {
            const dusty = f.jars.some((_, i) => friends.polished[jarKey(f, i)] !== today);
            return (
              <li>
                <button class="card friend-card" onClick={() => setOpenId(f.id)}>
                  <Avatar f={f} />
                  <span class="friend-main">
                    <b>{f.name}</b>
                    <span class="friend-shelf">
                      {f.jars.map((j) => <BottleIcon style={bottleById(j.bottleId)} />)}
                    </span>
                  </span>
                  {dusty && <span class="chip friend-dusty">くもってる</span>}
                  <ChevronRight size={20} strokeWidth={2.6} />
                </button>
              </li>
            );
          })}
        </ul>

        <button class="btn block" onClick={() => setAdding(true)}><UserPlus size={18} strokeWidth={2.4} />ともだちを追加</button>
      </div>

      {open && <Portal><FriendDetail friend={open} onClose={() => setOpenId(null)} /></Portal>}
      {adding && (
        <Portal>
          <div class="overlay" onClick={() => setAdding(false)}>
            <div class="card add-friend" onClick={(e) => e.stopPropagation()}>
              <button class="icon-btn celebrate-x" aria-label="閉じる" onClick={() => setAdding(false)}><X size={18} strokeWidth={2.6} /></button>
              <h2 class="head">ともだちを追加</h2>
              <p class="small">あなたのコード</p>
              <p class="head add-code">{code}</p>
              <p class="small muted">テスト版では、まだ追加できません（見本のともだちだけです）。</p>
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
        <button class="icon-btn" aria-label="閉じる" onClick={onClose}><X size={20} strokeWidth={2.4} /></button>
        <Avatar f={friend} size="s" />
        <h2 class="head friend-name">{friend.name}さんの瓶</h2>
      </header>
      <ul class="friend-jars">
        {friend.jars.map((j, i) => {
          const dusty = friends.polished[jarKey(friend, i)] !== today;
          return (
            <li>
              <button class="card friend-jar" onClick={() => { requestOrientationPermission(); setJarIdx(i); }}>
                <span class={`friend-jar-pic${dusty ? ' dusty' : ''}`}><BottleIcon style={bottleById(j.bottleId)} /></span>
                <b>{j.theme}</b>
                <span class="small muted">{dusty ? 'くもってる' : 'ピカピカ'}</span>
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
  const dusty = friends.polished[key] !== today;
  const [note, setNote] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);

  return (
    <>
      <BottleView
        collection={jar.collection}
        shapes={jar.shapes}
        srcOf={jar.src}
        candies={friends.given[key] ?? []}
        label={`${friend.name}さんの瓶`}
        onClose={onClose}
        hint={note ?? (dusty ? 'くもっています。指でこすって、みがいてあげましょう。' : '瓶をタップすると、ゆれます。')}
        overlay={(w, h) => dusty && (
          <JarFog w={w} h={h} onClean={() => {
            if (polishFriendJar(key)) setNote(`ピカピカになりました！ ポイント +${POLISH_POINTS}`);
          }} />
        )}
        actions={<button class="btn primary" onClick={() => setPicking(true)}><Candy size={18} strokeWidth={2.4} />あめをあげる</button>}
      />
      {picking && (
        <div class="overlay candy-pick" onClick={() => setPicking(false)}>
          <div class="card candy-sheet" onClick={(e) => e.stopPropagation()}>
            <p class="head">どのあめをあげる？</p>
            <div class="candy-row">
              {CANDIES.map((c) => (
                <button class="candy-btn" onClick={() => { giveCandy(key, c.id); setPicking(false); setNote(`${c.name}を入れました。${friend.name}さんにとどきます。`); }}>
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
