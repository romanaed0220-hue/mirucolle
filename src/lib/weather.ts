/*
 * いまの天気（記録の「今日のヒント」用）。
 * 現在地を使うと決めた人だけ、おおまかな位置（小数 1 桁 ≒ 10km）で Open-Meteo（キー不要・無料）に聞く。
 * 位置は保存しない。保存するのは、天気の結果と「現在地を使う／手で選んだ天気」だけ。
 */
import { STORAGE_PREFIX } from '../config/env';
import type { HintMod, WeatherKind } from '../config/hints';

export type Weather = { kind: WeatherKind; isDay: boolean; temp: number; wind: number; at: number };

/** 'auto'＝現在地の天気。手で選んだ天気はその日だけ */
export type WeatherPref = { mode: 'auto' } | { mode: 'manual'; kind: WeatherKind; day: string };

const PREF_KEY = `${STORAGE_PREFIX}:weather-pref`;
const CACHE_KEY = `${STORAGE_PREFIX}:weather-cache`;
const CLOSED_KEY = `${STORAGE_PREFIX}:hint-closed`;
const OFF_KEY = `${STORAGE_PREFIX}:hint-off`;
const CACHE_MS = 60 * 60 * 1000;

export const todayStr = () => new Date().toLocaleDateString('sv-SE');

function read<T>(key: string): T | null {
  try { const s = localStorage.getItem(key); return s ? (JSON.parse(s) as T) : null; } catch { return null; }
}
function write(key: string, v: unknown) {
  try { v == null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(v)); } catch { /* noop */ }
}

/** 日付が変わった「手で選んだ天気」は無効にする */
export function loadPref(): WeatherPref | null {
  const p = read<WeatherPref>(PREF_KEY);
  if (!p) return null;
  if (p.mode === 'manual' && p.day !== todayStr()) return null;
  return p;
}
export function savePref(p: WeatherPref | null) { write(PREF_KEY, p); }

/** 「今日はとじる」（次の日にはまた出る。現在地を使う設定はそのまま） */
export const isClosedToday = () => read<string>(CLOSED_KEY) === todayStr();
export const closeToday = () => write(CLOSED_KEY, todayStr());

/** 設定で「今日のヒント」を出さないことにした */
export const isHintOff = () => read<boolean>(OFF_KEY) === true;
export const setHintOff = (off: boolean) => write(OFF_KEY, off ? true : null);
/** 設定の「現在地を使うのをやめる」：設定と天気のキャッシュを消す */
export function stopUsingLocation() { if (loadPref()?.mode === 'auto') write(PREF_KEY, null); write(CACHE_KEY, null); }

export function cachedWeather(): Weather | null {
  const w = read<Weather>(CACHE_KEY);
  return w && Date.now() - w.at < CACHE_MS ? w : null;
}

/** WMO 天気コード → 天気 */
export function kindFromCode(code: number): WeatherKind {
  if (code <= 1) return 'clear';
  if (code <= 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'rain'; // 51–67, 80–82
}

function position(): Promise<GeolocationPosition> {
  return new Promise((res, rej) => {
    if (!('geolocation' in navigator)) { rej(new Error('no geolocation')); return; }
    navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: false, timeout: 12000, maximumAge: 30 * 60 * 1000 });
  });
}

/** 現在地の天気を取る（1 時間はキャッシュ）。位置が使えない・通信できないときは throw */
export async function fetchWeather(): Promise<Weather> {
  const c = cachedWeather();
  if (c) return c;
  const pos = await position();
  const lat = pos.coords.latitude.toFixed(1);
  const lon = pos.coords.longitude.toFixed(1);
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=weather_code,is_day,temperature_2m,wind_speed_10m&timezone=auto`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`weather ${r.status}`);
  const j = await r.json();
  const cur = j.current;
  const w: Weather = {
    kind: kindFromCode(Number(cur.weather_code)),
    isDay: Number(cur.is_day) === 1,
    temp: Number(cur.temperature_2m),
    wind: Number(cur.wind_speed_10m),
    at: Date.now(),
  };
  write(CACHE_KEY, w);
  return w;
}

/** 天気と時刻から、重ねる条件を決める（天気がなくても時刻だけで night は出る） */
export function modsFor(w: Pick<Weather, 'kind'> & Partial<Weather> | null, now = new Date()): HintMod[] {
  const h = now.getHours();
  const night = w?.isDay === false || h >= 19 || h < 5;
  const mods: HintMod[] = [];
  if (night) mods.push('night');
  else if (h >= 15 && h < 18 && w?.kind === 'clear') mods.push('evening');
  if (w?.temp != null && w.temp >= 28) mods.push('hot');
  if (w?.temp != null && w.temp <= 5) mods.push('cold');
  if (w?.wind != null && w.wind >= 30) mods.push('windy');
  return mods;
}
