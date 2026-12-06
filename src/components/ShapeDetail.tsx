// 形をタップしたときの詳細：元の写真の全体と、そのときなぞった輪郭・描き足した線。
// 右上の「⋯」から、名前を変える・つながりへの投稿・外部への共有・消すができる（線は変えられない）。
import { useEffect, useState } from 'preact/hooks';
import { isZh, t } from '../i18n';
import { MoreHorizontal, Pencil, Send, Share2, Trash2, Undo2, X } from 'lucide-preact';
import type { Shape } from '../data/storage';
import { loadPhoto, usePhotoURL } from '../data/photos';
import { renameShape, setPosted } from '../data/store';
import { logEvent } from '../data/events';

const NAME_MAX = 20;
import { toSvgPath } from '../lib/path';
import { makeShareImage, shareOrDownload } from '../lib/shareImage';
import { PenPath } from './PenPath';
import { StickerLayer } from './StickerLayer';
import { isConnected } from '../data/remote';

/** onDelete：消すと決めたとき（収集で飛んでいく演出をしてから、呼んだ側が消す） */
export function ShapeDetail({ shape, onClose, onDelete }: { shape: Shape; onClose: () => void; onDelete?: () => void }) {
  const url = usePhotoURL(shape.photoId);
  const [menu, setMenu] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [shareFile, setShareFile] = useState<File | null>(null);
  const [editing, setEditing] = useState<string | null>(null); // 名前を変えているあいだの入力
  const [confirmDel, setConfirmDel] = useState(false);
  const date = new Date(shape.createdAt).toLocaleDateString(isZh ? 'zh-CN' : 'ja-JP', { year: 'numeric', month: 'long', day: 'numeric' });

  // 共有画像はメニューを開いた時点で作っておく（iOS ではタップ直後でないと共有シートが開かないため）
  useEffect(() => {
    if (!menu || shareFile) return;
    let alive = true;
    loadPhoto(shape.photoId)
      .then((blob) => (blob ? makeShareImage(shape, blob) : null))
      .then((f) => { if (alive && f) setShareFile(f); })
      .catch((e) => console.error(e));
    return () => { alive = false; };
  }, [menu]);

  const togglePost = () => {
    const posting = !shape.postedAt;
    setPosted(shape.id, posting);
    setMenu(false);
    setNote(posting ? (isConnected() ? t('つながりに投稿しました。テストの仲間にも見えます（名前は出ません）。') : t('つながりに投稿しました。')) : t('投稿を取り消しました。'));
  };

  const saveName = () => {
    if (editing === null || !editing.trim()) return;
    renameShape(shape.id, editing);
    setEditing(null);
    setNote(t('名前を変えました。'));
  };

  const share = async () => {
    if (!shareFile) return;
    setMenu(false);
    try {
      const r = await shareOrDownload(shareFile, shape.name);
      if (r !== 'cancelled') logEvent('share');
      if (r === 'downloaded') setNote(t('画像を保存しました。'));
    } catch (e) {
      console.error(e);
      setNote(t('共有できませんでした。'));
    }
  };

  return (
    <div class="overlay" role="dialog" aria-modal="true" aria-label={shape.name} onClick={onClose}>
      <div class="detail card" onClick={(e) => { e.stopPropagation(); if (menu) setMenu(false); }}>
        <header class="detail-head">
          {editing !== null ? (
            <form class="detail-rename" onSubmit={(e) => { e.preventDefault(); saveName(); }}>
              <input class="name-input" type="text" enterKeyHint="done" maxLength={NAME_MAX} aria-label={t('新しい名前')} autoFocus
                value={editing} onInput={(e) => setEditing((e.currentTarget as HTMLInputElement).value)} />
              <div class="detail-rename-row">
                <button type="button" class="btn" onClick={() => setEditing(null)}>{t('やめる')}</button>
                <button type="submit" class="btn primary" disabled={!editing.trim()}>{t('保存する')}</button>
              </div>
            </form>
          ) : (
            <div>
              <h2 class="head detail-name">{shape.name}</h2>
              <p class="small muted">{date}{shape.postedAt ? t('・つながりに投稿中') : ''}</p>
            </div>
          )}
          {editing === null && <div class="detail-tools">
            <button class="icon-btn" aria-label={t('メニュー')} aria-expanded={menu} onClick={(e) => { e.stopPropagation(); setMenu(!menu); }}>
              <MoreHorizontal size={20} strokeWidth={2.4} />
            </button>
            <button class="icon-btn" aria-label={t('閉じる')} onClick={onClose}><X size={20} strokeWidth={2.4} /></button>
            {menu && (
              <ul class="menu card" role="menu" onClick={(e) => e.stopPropagation()}>
                <li><button role="menuitem" onClick={() => { setMenu(false); setNote(null); setEditing(shape.name); }}>
                  <Pencil size={18} />{t('名前を変える')}
                </button></li>
                <li><button role="menuitem" onClick={togglePost}>
                  {shape.postedAt ? <><Undo2 size={18} />{t('投稿を取り消す')}</> : <><Send size={18} />{t('つながりに投稿')}</>}
                </button></li>
                <li><button role="menuitem" onClick={share} disabled={!shareFile}>
                  <Share2 size={18} />{shareFile ? t('外部に共有') : t('画像を準備中…')}
                </button></li>
                {onDelete && <li><button role="menuitem" class="menu-danger" onClick={() => { setMenu(false); setNote(null); setConfirmDel(true); }}>
                  <Trash2 size={18} />{t('この形を消す')}
                </button></li>}
              </ul>
            )}
          </div>}
        </header>
        <div class="detail-photo" style={{ aspectRatio: `${shape.aspect}` }}>
          {url && <img decoding="async" src={url} alt="" />}
          <svg viewBox={`0 0 ${shape.aspect} 1`} preserveAspectRatio="none" aria-hidden="true">
            <PenPath d={toSvgPath(shape.outline, shape.aspect, 1, true)} pen={shape.outlinePen} base={3} halo={4} />
            {shape.details.map((d, i) => (
              <PenPath d={toSvgPath(d, shape.aspect, 1, false)} pen={shape.detailPens?.[i]} base={5} halo={4} />
            ))}
          </svg>
          <StickerLayer items={shape.stickers} />
        </div>
        {confirmDel && onDelete && (
          <div class="detail-confirm" role="alertdialog" aria-label={t('この形を消しますか？')}>
            <p class="small"><b>{t('この形を消しますか？')}</b><br />{t('写真も消えて、元にもどせません。')}{shape.postedAt ? t('つながりへの投稿も取り消されます。') : ''}</p>
            <div class="detail-rename-row">
              <button class="btn" onClick={() => setConfirmDel(false)}>{t('やめる')}</button>
              <button class="btn danger" onClick={onDelete}><Trash2 size={18} strokeWidth={2.4} />{t('消す')}</button>
            </div>
          </div>
        )}
        {note && <p class="small detail-note">{note}</p>}
      </div>
    </div>
  );
}
