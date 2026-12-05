/*
 * ポイントの数値（docs/01-app-spec.md 5.2）。2026-12-05 用户：「合理范围就行，不要太难也不要太容易」。
 * 目安：ふつうに 1 日つかう（記録 2 枚＋つながりで 3 回描く＋瓶みがき 1 回）と 10 pt ほど。
 *   シール ≈ 1 日、カード・ペン ≈ 1〜2 日、瓶の色 ≈ 2 日、瓶の形・きせかえ ≈ 3〜4 日。
 *   テスト期間（2 週間ほど）で、交換所の半分くらいが手に入る。
 * 毎日の分は 1 日の上限つき（たくさん撮るほど得、にはしない）。お題はまとまった量。
 */
export const RECORD_POINTS = 3;     // 記録を 1 枚保存
export const RECORD_DAILY = 3;      //   1 日に何枚目までもらえるか
export const TRACE_POINTS = 1;      // つながりで、ほかの人の写真に先に描いた
export const TRACE_DAILY = 5;       //   1 日に何回目までもらえるか
export const POLISH_POINTS = 2;     // ともだちの瓶をみがく（みがいた人。1 つの瓶に 1 日 1 回）
export const CANDY_POINTS = 2;      // あめをもらう（もらった人）
export const PHOTO_ODAI_POINTS = 10; // A お題に参加
export const THEME_ODAI_POINTS = 15; // B お題に参加（＋シール）
export const MAKEUP_PRICE = 15;     // これまでのお題に、あとから参加する（参加してもポイントはなし）
