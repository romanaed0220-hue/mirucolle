/*
 * テスト用サーバー（仕様 7.3・docs/07-server-handoff.md）。テストと論文の分析が終わったら消す。
 * 鍵はここに書かない（リポジトリは公開）。テスト用リンク …/mirucolle/?k=<鍵> を開いた端末だけがつながる。
 */
export const API_BASE = 'https://43-163-209-182.sslip.io/mirucolle-api';

/** 使用記録を自動で送る間隔 */
export const LOG_SEND_EVERY_MS = 6 * 60 * 60 * 1000;
