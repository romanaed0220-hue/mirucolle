// 記録の「今日のヒント」：天気や時間帯から、見つけやすそうな場所を問いかける（仕様 4.1）。答えは言わない
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, Lightbulb, MapPin, Moon, Shuffle, Sun, X } from 'lucide-preact';
import { logEvent } from '../data/events';
import { hintsToday, PICKABLE, WEATHER_NAMES, type WeatherKind } from '../config/hints';
import { closeToday, fetchWeather, isClosedToday, isHintOff, loadPref, modsFor, savePref, todayStr, type Weather, type WeatherPref } from '../lib/weather';
import { t } from '../i18n';

const ICONS = { clear: Sun, cloudy: Cloud, rain: CloudRain, snow: CloudSnow, fog: CloudFog, storm: CloudLightning };

/** 日ごとに出だしのヒントを変える */
function daySeed(): number {
  let h = 0;
  for (const ch of todayStr()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function HintCard() {
  const [pref, setPref] = useState<WeatherPref | null>(loadPref);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [picking, setPicking] = useState(false);
  const [turn, setTurn] = useState(0);
  const [closed, setClosed] = useState(() => isHintOff() || isClosedToday());

  const choose = (p: WeatherPref | null) => { logEvent('hint_weather', p ? (p.mode === 'auto' ? 'auto' : p.kind) : 'none'); savePref(p); setPref(p); setPicking(false); setTurn(0); };

  useEffect(() => {
    if (pref?.mode !== 'auto' || closed) return;
    let alive = true;
    setStatus('loading');
    fetchWeather()
      .then((w) => { if (alive) { setWeather(w); setStatus('idle'); } })
      .catch((e) => { console.warn('[weather]', e); if (alive) setStatus('error'); });
    return () => { alive = false; };
  }, [pref]);

  const kind: WeatherKind | null = pref?.mode === 'manual' ? pref.kind : pref?.mode === 'auto' ? weather?.kind ?? null : null;
  const mods = modsFor(pref?.mode === 'auto' ? weather : kind ? { kind } : null);
  const { season, all } = useMemo(() => hintsToday(kind, mods), [kind, mods.join()]);
  // その日の 1 文目は季節・行事の文を優先。「ほかの目標」からは全部をまぜて回す
  const hint = turn === 0 && season.length ? season[daySeed() % season.length] : all[(daySeed() + turn) % all.length];

  if (closed) return null;

  const Icon = mods.includes('night') && kind !== 'rain' && kind !== 'snow' ? Moon : kind ? ICONS[kind] : Lightbulb;
  const where = pref?.mode === 'auto'
    ? status === 'loading' ? t('いまの天気をしらべています…')
      : status === 'error' ? t('天気がわかりませんでした。下から選べます。')
      : weather ? t('現在地：{w}・{c}℃', { w: WEATHER_NAMES[weather.kind], c: Math.round(weather.temp) }) : ''
    : pref?.mode === 'manual' ? t('今日の天気：{w}', { w: WEATHER_NAMES[pref.kind] }) : '';
  const showPicker = picking || !pref || status === 'error';

  return (
    <section class={`card hint-card${kind ? ` w-${kind}` : ''}`} aria-label={t('小さな目標')}>
      <div class="hint-head">
        <span class="hint-icon"><Icon size={20} strokeWidth={2.4} /></span>
        <b class="small">{t('小さな目標がほしいなら…')}</b>
        <button class="icon-btn hint-btn" aria-label={t('ほかの目標')} onClick={() => { logEvent('hint_shuffle'); setTurn((n) => n + 1); }}><Shuffle size={16} strokeWidth={2.6} /></button>
        <button class="icon-btn hint-btn" aria-label={t('今日はとじる')} onClick={() => { logEvent('hint_close'); closeToday(); setClosed(true); }}><X size={16} strokeWidth={2.6} /></button>
      </div>
      {hint.tag && <span class="hint-tag">{hint.tag}</span>}
      <p class="hint-text">{hint.text}</p>

      {where && !showPicker && (
        <p class="small muted hint-where">{where}<button class="link-btn" onClick={() => setPicking(true)}>{t('変える')}</button></p>
      )}
      {showPicker && (
        <div class="hint-pick">
          {where && status === 'error' && <p class="small muted hint-where">{where}</p>}
          <span class="small muted">{t('天気に合わせる')}</span>
          <div class="hint-chips">
            <button class={`hint-chip${pref?.mode === 'auto' ? ' on' : ''}`} onClick={() => choose({ mode: 'auto' })}>
              <MapPin size={14} strokeWidth={2.6} />{t('現在地')}
            </button>
            {PICKABLE.map((k) => {
              const I = ICONS[k];
              return (
                <button class={`hint-chip${pref?.mode === 'manual' && pref.kind === k ? ' on' : ''}`} onClick={() => choose({ mode: 'manual', kind: k, day: todayStr() })}>
                  <I size={14} strokeWidth={2.6} />{WEATHER_NAMES[k]}
                </button>
              );
            })}
          </div>
          {!pref && <p class="small muted hint-note">{t('現在地は天気を調べるときだけ、おおまかに使います（保存しません）。')}</p>}
        </div>
      )}
    </section>
  );
}
