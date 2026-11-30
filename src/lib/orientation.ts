/*
 * 傾き（ジャイロ）の許可。iOS はユーザーのタップの中でしか許可ダイアログを出せないので、
 * 瓶を開くボタンの onClick の中で、同期的にこれを呼ぶ。Android などでは何もしない（許可不要）。
 */
let asked = false;

export function requestOrientationPermission(): void {
  const DOE = (window as any).DeviceOrientationEvent;
  const DME = (window as any).DeviceMotionEvent; // 振る（あめを受け取る）用の加速度も同じタップで
  if (asked) return;
  const reqs: Promise<unknown>[] = [];
  if (DOE && typeof DOE.requestPermission === 'function') reqs.push(DOE.requestPermission());
  if (DME && typeof DME.requestPermission === 'function') reqs.push(DME.requestPermission());
  if (!reqs.length) return;
  asked = true;
  Promise.all(reqs).catch(() => { asked = false; });
}
