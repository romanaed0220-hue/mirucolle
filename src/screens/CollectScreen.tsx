import { useEffect, useState } from 'preact/hooks';
import { Plus } from 'lucide-preact';
import { BottleIcon } from '../components/BottleIcon';
import { BottleView } from '../components/BottleView';
import { CollectionCreate } from '../components/CollectionCreate';
import { bottleById } from '../config/bottles';
import { Dots, HalfCircle, Ring, Squiggle } from '../components/Deco';
import { Portal } from '../components/Portal';
import { ShapeDetail } from '../components/ShapeDetail';
import { hashOf, ShapeSticker } from '../components/ShapeSticker';
import { addCollection, collectCandies, deleteCollection, deleteShape, takeCreateJar, takeLastAddedId, takeOpenJar, updateCollection, useAppState } from '../data/store';
import type { Shape } from '../data/storage';
import { requestOrientationPermission } from '../lib/orientation';
import { href } from '../router';
import { L, t } from '../i18n';
import { Tip, useTip } from '../components/Tip';

// 形をばらばらに散らす配置（id から決まるので毎回同じ位置）
const ROW = 118;
function place(shape: Shape, i: number) {
  const h = hashOf(shape.id);
  const left = i % 2 === 0 ? 4 + (h % 14) : 46 + (h % 12); // %
  const top = 16 + i * ROW + ((h >> 4) % 30); // px
  const size = 118 + ((h >> 8) % 34);
  const r0 = ((h >> 12) % 12) - 6;
  return { left, top, size, r0, r1: r0 + (((h >> 16) % 2) ? 4 : -4), delay: ((h >> 20) % 10) / 10 };
}

/** 瓶づくりの案内を出す形の数（暫定） */
const JAR_HINT_AT = 3;

export function CollectScreen() {
  const { shapes, collections, myCandies } = useAppState();
  // 1 回だけの説明：はじめて形ができたとき
  const [colTip, doneCol] = useTip('collect', shapes.length > 0);
  // 瓶をつくれることに気づかない人が多い：形が JAR_HINT_AT 個たまって、まだ瓶がないとき（仕様 7.3 ⑤）
  const wantJar = shapes.length >= JAR_HINT_AT && collections.length === 0;
  const [jarTip, doneJar] = useTip('collect-jar', wantJar && !colTip);
  const [creating, setCreating] = useState(false);
  const [bottleOpenId, setBottleOpenId] = useState<string | null>(null);
  const bottleOpen = collections.find((c) => c.id === bottleOpenId) ?? null;
  const [openId, setOpenId] = useState<string | null>(null);
  const open = shapes.find((s) => s.id === openId) ?? null;
  const [newId] = useState(takeLastAddedId);
  // 消すと決めた形：画面の外へ飛ばしてから、ほんとうに消す
  const [leaving, setLeaving] = useState<string | null>(null);
  const removeShape = (id: string) => {
    setOpenId(null);
    setLeaving(id);
    setTimeout(() => { deleteShape(id); setLeaving(null); }, 750);
  };
  // おとどけから来たら、その瓶を開く（傾きの許可は、おとどけをタップしたときに取ってある）
  useEffect(() => {
    const id = takeOpenJar();
    if (id && collections.some((c) => c.id === id)) setBottleOpenId(id);
    // おとどけの「瓶をつくる」から来たら、すぐ瓶づくりへ
    if (takeCreateJar() && shapes.length) setCreating(true);
  }, []);

  return (
    <div class="screen fill">
      <Dots x="70%" y="10px" cols={5} rows={4} />
      <HalfCircle x="14px" y="150px" s={46} color={4} rot={-20} />
      <Ring x="80%" y="58%" s={40} color={2} />
      {shapes.length === 0 && <Squiggle x="12%" y="36%" w={80} color={1} rot={10} />}

      {shapes.length === 0 ? (
        <div class="screen-inner center">
          <div>
            <p class="head empty-title">{t('まだ形がありません')}</p>
            <p class="small muted empty-text">
              {L({
                ja: <><a href={href('record')}><b>記録</b></a>で写真をなぞると、切り抜かれた形がここに並びます。</>,
                zh: <>在<a href={href('record')}><b>记录</b></a>里描完照片后，抠下来的形状会排在这里。</>,
              })}
            </p>
          </div>
        </div>
      ) : (
        <div class="float-field" style={{ height: `${shapes.length * ROW + 120}px` }}>
          {colTip && (
            <Tip class="tip-collect" arrow="none" onClose={doneCol}>
              {t('あなたが描いた形です。タップすると、元の写真となぞった線が見られます。')}
            </Tip>
          )}
          {shapes.map((s, i) => {
            const p = place(s, i);
            return (
              <button
                class={`floater${s.id === newId ? ' is-new' : ''}${s.id === leaving ? ' is-leaving' : ''}`}
                style={{ left: `${p.left}%`, top: `${p.top}px`, '--r0': `${p.r0}deg`, '--r1': `${p.r1}deg`, '--fly': p.left < 45 ? -1 : 1, animationDelay: s.id === leaving ? '0s' : `-${p.delay}s` }}
                onClick={() => { if (colTip) doneCol(); setOpenId(s.id); }}
                aria-label={t('{name}をひらく', { name: s.name })}
              >
                <ShapeSticker shape={s} maxSide={p.size} uid={`c-${s.id}`} />
              </button>
            );
          })}
        </div>
      )}

      <div class="shelf">
        {jarTip && (
          <Tip class="tip-jar" onClose={doneJar}>
            {L({
              ja: <>見つけた形を瓶に入れよう！下の<b>「つくる」</b>で、形を集めるガラス瓶を作ってみて。ともだちが見に来て、瓶をみがいてくれたり、あめを入れてくれるよ。</>,
              zh: <>把找到的形状装进瓶子里吧！点下面<b>「制作」</b>，创建一个用来收集形状的玻璃瓶。朋友看到后还能来帮你擦瓶子、投糖果。</>,
            })}
          </Tip>
        )}
        <span class="chip shelf-cap">{t('コレクション')}</span>
        <div class="shelf-row">
          {collections.map((c) => (
            <button class="shelf-bottle" onClick={() => { requestOrientationPermission(); setBottleOpenId(c.id); }} aria-label={t('コレクション「{name}」をひらく', { name: c.theme })}>
              <BottleIcon style={bottleById(c.bottleId)} shape={c.jarShape} />
              <span class="shelf-label">{c.theme}</span>
            </button>
          ))}
          <button class={`shelf-bottle make${wantJar ? ' nudge' : ''}`} onClick={() => { if (jarTip) doneJar(); setCreating(true); }} disabled={shapes.length === 0}
            aria-label={t('コレクションをつくる')}>
            <span class="shelf-plus"><BottleIcon empty /><Plus size={18} strokeWidth={3} /></span>
            <span class="shelf-label">{t('つくる')}</span>
          </button>
        </div>
        {shapes.length === 0 && <p class="small muted shelf-note">{L({ ja: <><b>コレクション</b>：形をいくつか選んで、テーマをつけて瓶にまとめられます。（形を記録するとつくれます）</>, zh: <><b>合集</b>：挑几个形状，起个主题装进瓶子。（记录形状后即可创建）</> })}</p>}
      </div>

      {open && <Portal><ShapeDetail shape={open} onClose={() => setOpenId(null)} onDelete={() => removeShape(open.id)} /></Portal>}
      {creating && (
        <Portal>
          <CollectionCreate
            shapes={shapes}
            onClose={() => setCreating(false)}
            onCreate={(c) => {
              requestOrientationPermission(); // 「発表する」のタップの中で傾きの許可を取る
              addCollection(c);
              setCreating(false);
              setBottleOpenId(c.id);
            }}
          />
        </Portal>
      )}
      {bottleOpen && (
        <Portal>
          <BottleView
            collection={bottleOpen}
            shapes={bottleOpen.shapeIds.map((id) => shapes.find((s) => s.id === id)).filter((s): s is Shape => !!s)}
            allShapes={shapes}
            candies={myCandies[bottleOpen.id] ?? []}
            onCollect={() => collectCandies(bottleOpen.id)}
            onSave={(patch) => updateCollection(bottleOpen.id, patch)}
            onDelete={() => { deleteCollection(bottleOpen.id); setBottleOpenId(null); }}
            onClose={() => setBottleOpenId(null)}
          />
        </Portal>
      )}
    </div>
  );
}
