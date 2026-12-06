// アンケート（docs/06-user-test-survey.md）。マイページ → 設定 から。使用記録といっしょにテスト用サーバーへ送る
import { useState } from 'preact/hooks';
import { Check, Send } from 'lucide-preact';
import { loadDraft, loadNickname, markSurveyDone, saveDraft, saveNickname, SCALE_ENDS, SURVEY, surveyComplete, surveyDoneAt, type SurveyAnswers } from '../config/survey';
import { isConnected, submitSurvey } from '../data/remote';
import { buildUsageLog } from '../data/exportLog';
import { getState } from '../data/store';
import { logEvent } from '../data/events';
import { href } from '../router';
import { LANG, t } from '../i18n';

export function SurveyScreen() {
  const [nick, setNick] = useState(loadNickname);
  const [a, setA] = useState<SurveyAnswers>(loadDraft);
  const [state, setState] = useState<'edit' | 'sending' | 'done' | 'failed'>(() => (surveyDoneAt() ? 'done' : 'edit'));
  const set = (id: string, v: SurveyAnswers[string]) => { const next = { ...a, [id]: v }; setA(next); saveDraft(next); };
  const ok = surveyComplete(nick, a);
  const online = isConnected();

  const send = async () => {
    setState('sending');
    saveNickname(nick.trim());
    const sent = await submitSurvey(nick.trim(), LANG, a, buildUsageLog(getState()));
    logEvent('survey', sent ? 'sent' : 'failed');
    if (sent) { markSurveyDone(); setState('done'); } else setState('failed');
  };

  if (state === 'done') {
    return (
      <div class="screen">
        <div class="screen-inner survey survey-done">
          <span class="survey-done-mark"><Check size={36} strokeWidth={3} /></span>
          <h2 class="head">{t('ご協力ありがとうございました！')}</h2>
          <p class="small muted">{t('回答と使用記録を受け取りました。')}</p>
          <a class="btn block" href={href('record')}>{t('もどる')}</a>
          <button class="btn-text small" onClick={() => setState('edit')}>{t('回答をなおして、もう一度送る')}</button>
        </div>
      </div>
    );
  }

  return (
    <div class="screen">
      <div class="screen-inner survey">
        <p class="small">{t('ミルコレを使っていただき、ありがとうございました。感じたことをそのまま教えてください。よかった点も、使いにくかった点も、どちらも役に立ちます。回答は研究（修了課題）にのみ使います。所要時間は約 4 分です。')}</p>

        <label class="card survey-q">
          <span class="survey-qt">{t('ニックネーム')}<small class="muted">{t('（作者にわかれば OK。本名でなくてよい）')}</small></span>
          <input class="name-input" value={nick} maxLength={20} onInput={(e) => setNick((e.target as HTMLInputElement).value)} />
        </label>

        {SURVEY.map((q, i) => (
          <div class="card survey-q" key={q.id}>
            <p class="survey-qt"><b>{i + 1}.</b> {t(q.q)}{q.kind === 'text' && q.optional && <small class="muted">{t('（任意）')}</small>}</p>
            {q.kind === 'choice' && (
              <div class="survey-opts">
                {q.options.map((o) => (
                  <button class={`chip survey-opt${a[q.id] === o ? ' on' : ''}`} aria-pressed={a[q.id] === o} onClick={() => set(q.id, o)}>{t(o)}</button>
                ))}
              </div>
            )}
            {q.kind === 'multi' && (
              <div class="survey-opts">
                {q.options.map((o) => {
                  const cur = (a[q.id] as string[] | undefined) ?? [];
                  const on = cur.includes(o);
                  return <button class={`chip survey-opt${on ? ' on' : ''}`} aria-pressed={on} onClick={() => set(q.id, on ? cur.filter((x) => x !== o) : [...cur, o])}>{t(o)}</button>;
                })}
              </div>
            )}
            {q.kind === 'scale' && (
              <div class="survey-scale">
                <div class="survey-scale-btns">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button class={`survey-dot${a[q.id] === n ? ' on' : ''}`} aria-pressed={a[q.id] === n} aria-label={String(n)} onClick={() => set(q.id, n)}>{n}</button>
                  ))}
                </div>
                <div class="survey-scale-ends small muted"><span>{SCALE_ENDS()[0]}</span><span>{SCALE_ENDS()[1]}</span></div>
              </div>
            )}
            {q.kind === 'text' && (
              <textarea class="name-input survey-text" rows={3} maxLength={2000} value={(a[q.id] as string) ?? ''}
                onInput={(e) => set(q.id, (e.target as HTMLTextAreaElement).value)} />
            )}
          </div>
        ))}

        {online ? (
          <>
            <p class="small muted">{t('「送る」を押すと、回答と使用記録（写真と線は入りません）が作者に届きます。')}</p>
            <button class="btn primary block" disabled={!ok || state === 'sending'} onClick={send}>
              <Send size={18} strokeWidth={2.4} />{state === 'sending' ? t('送っています…') : t('送る')}
            </button>
            {!ok && <p class="small muted survey-need">{t('ニックネームと、（任意）以外の質問に答えると送れます。')}</p>}
            {state === 'failed' && <p class="small survey-err">{t('送れませんでした。電波のよいところで、もう一度押してください。回答はこの端末に残っています。')}</p>}
          </>
        ) : (
          <p class="small survey-err">{t('この端末はテスト用のリンクから開かれていないので、送れません。作者から届いたリンクで開き直すか、マイページ → 設定 →「テスト」にリンクを貼り付けてください。（回答はこの端末に残っています）')}</p>
        )}
      </div>
    </div>
  );
}
