/*
 * 「使用記録を書き出す」（仕様 7.3・テスト用）。写真と、なぞった線の座標は入れない。
 * テストのあと、テスターに JSON ファイルを送ってもらう。
 */
import { APP_ENV, APP_VERSION, STORAGE_PREFIX } from '../config/env';
import { loadPref } from '../lib/weather';
import type { AppState } from './storage';
import { loadEvents, summarize } from './events';
import { deviceInfo } from './capture';
import { persistState } from './persist';
import { LANG, loadLangPref } from '../i18n';

export function buildUsageLog(s: AppState) {
  const pref = loadPref();
  const events = loadEvents();
  return {
    app: 'mirucolle',
    appVersion: APP_VERSION,
    env: APP_ENV,
    lang: LANG,
    langPref: loadLangPref(),
    schema: s.version,
    // 端末（写真の読み込みの不具合を調べるため）
    device: deviceInfo(),
    exportedAt: new Date().toISOString(),
    firstOpenedAt: s.firstOpenedAt,
    openedDays: s.openedDays,
    // 記録でなぞって保存した形（名前と日時だけ）
    shapes: s.shapes.map((x) => ({
      createdAt: x.createdAt, name: x.name, details: x.details.length,
      stickers: x.stickers?.length ?? 0, postedAt: x.postedAt ?? null,
    })),
    // つながりで、先になぞった写真
    traced: Object.entries(s.myTraces).map(([post, t]) => ({ post, createdAt: t.createdAt, name: t.name })),
    challenges: s.challengeEntries.map((e) => ({ challengeId: e.challengeId, createdAt: e.createdAt, name: e.name, savedToCollection: !!e.shapeId })),
    collections: s.collections.map((c) => ({ createdAt: c.createdAt, theme: c.theme, shapes: c.shapeIds.length, jar: `${c.jarShape}/${c.bottleId}` })),
    publishCount: s.publishCount,
    points: s.points,
    stickers: s.stickers,
    owned: s.owned,
    equipped: s.equipped,
    friends: { polished: Object.keys(s.friends.polished).length, candiesGiven: Object.values(s.friends.given).flat().length, eventsReceived: s.friends.seen.length },
    weatherHint: pref?.mode ?? null,
    onboardedAt: localStorage.getItem(`${STORAGE_PREFIX}:onboarded`),
    // ブラウザが持続的な保存を認めたか（data/persist.ts）
    storagePersisted: persistState(),
    // 使用ログ（いつ・何をしたか。src/data/events.ts）
    summary: summarize(events),
    events,
  };
}

export function usageLogFile(s: AppState): File {
  const day = new Date().toLocaleDateString('sv-SE');
  return new File([JSON.stringify(buildUsageLog(s), null, 2)], `mirucolle-log-${day}.json`, { type: 'application/json' });
}
