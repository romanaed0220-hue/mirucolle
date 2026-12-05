// 設定：使い方をもう一度・今日のヒントと現在地・使用記録の書き出し・アンケート・データを全部消す
import { useState } from 'preact/hooks';
import { BookOpen, ClipboardList, Download, ExternalLink, Languages, Lightbulb, MapPinOff, Trash2 } from 'lucide-preact';
import { openOnboarding } from '../components/Onboarding';
import { STORAGE_PREFIX } from '../config/env';
import { SURVEY_URL } from '../config/survey';
import { usageLogFile } from '../data/exportLog';
import { clearPhotos } from '../data/photos';
import { useAppState } from '../data/store';
import { shareOrDownload } from '../lib/shareImage';
import { isHintOff, loadPref, setHintOff, stopUsingLocation } from '../lib/weather';
import { deviceLang, loadLangPref, setLangPref, t, type LangPref } from '../i18n';

/** 開発用の「サンプルを描く」帳面は残す（テスターの端末にはない） */
const KEEP = new Set([`${STORAGE_PREFIX}:sample-maker`]);

async function eraseAll() {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(`${STORAGE_PREFIX}:`) && !KEEP.has(k)) keys.push(k);
  }
  keys.forEach((k) => localStorage.removeItem(k));
  await clearPhotos();
  location.hash = '#/record';
  location.reload();
}

export function SettingsScreen() {
  const state = useAppState();
  const [hintOn, setHintOn] = useState(() => !isHintOff());
  const [usingLoc, setUsingLoc] = useState(() => loadPref()?.mode === 'auto');
  const [note, setNote] = useState<string | null>(null);

  const exportLog = async () => {
    try {
      const r = await shareOrDownload(usageLogFile(state), t('使用記録'));
      if (r !== 'cancelled') setNote(t('使用記録を書き出しました。'));
    } catch (e) {
      console.error(e);
      setNote(t('書き出せませんでした。'));
    }
  };

  const erase = () => {
    if (!confirm(t('この端末のミルコレのデータ（形・写真・コレクション・ポイントなど）を全部消します。'))) return;
    if (!confirm(t('元にはもどせません。本当に消しますか？'))) return;
    void eraseAll();
  };

  return (
    <div class="screen">
      <div class="screen-inner settings">
        <section class="card set-group">
          <button class="set-row" onClick={openOnboarding}>
            <BookOpen size={20} /><span>{t('使い方をもう一度見る')}</span>
          </button>
        </section>

        <h2 class="head set-h">{t('言語')}</h2>
        <section class="card set-group">
          <label class="set-row">
            <Languages size={20} /><span>{t('表示する言語')}</span>
            <select class="set-select" value={loadLangPref()}
              onChange={(e) => setLangPref((e.currentTarget as HTMLSelectElement).value as LangPref)}>
              <option value="auto">{t('端末に合わせる')}（{deviceLang() === 'zh' ? '简体中文' : '日本語'}）</option>
              <option value="ja">日本語</option>
              <option value="zh">简体中文</option>
            </select>
          </label>
        </section>

        <h2 class="head set-h">{t('小さな目標')}</h2>
        <section class="card set-group">
          <label class="set-row">
            <Lightbulb size={20} /><span>{t('記録に小さな目標を出す')}</span>
            <input class="set-switch" type="checkbox" checked={hintOn}
              onChange={(e) => { const on = (e.currentTarget as HTMLInputElement).checked; setHintOff(!on); setHintOn(on); }} />
          </label>
          <button class="set-row" disabled={!usingLoc} onClick={() => { stopUsingLocation(); setUsingLoc(false); setNote(t('現在地を使うのをやめました。')); }}>
            <MapPinOff size={20} /><span>{t('現在地を使うのをやめる')}</span>
          </button>
          <p class="small muted set-note">{usingLoc ? t('天気を調べるときだけ、おおまかな位置を使っています（保存しません）。') : t('いまは現在地を使っていません。')}</p>
        </section>

        <h2 class="head set-h">{t('テスト')}</h2>
        <section class="card set-group">
          <button class="set-row" onClick={exportLog}>
            <Download size={20} /><span>{t('使用記録を書き出す')}</span>
          </button>
          <p class="small muted set-note">{t('開いた日時や使った時間、見たカード、描いた回数、お題への参加などを JSON ファイルにします。写真やなぞった線は入りません。')}</p>
          {SURVEY_URL ? (
            <a class="set-row" href={SURVEY_URL} target="_blank" rel="noopener noreferrer">
              <ClipboardList size={20} /><span>{t('アンケートに答える')}</span><ExternalLink size={16} class="go" />
            </a>
          ) : (
            <div class="set-row is-off"><ClipboardList size={20} /><span>{t('アンケート')}</span><span class="chip soon">{t('準備中')}</span></div>
          )}
        </section>

        <h2 class="head set-h">{t('データ')}</h2>
        <section class="card set-group">
          <button class="set-row danger" onClick={erase}>
            <Trash2 size={20} /><span>{t('データを全部消す')}</span>
          </button>
          <p class="small muted set-note">{t('データはこの端末の中だけにあります。消すと元にもどせません。')}</p>
        </section>

        {note && <p class="small set-toast" role="status">{note}</p>}
      </div>
    </div>
  );
}
