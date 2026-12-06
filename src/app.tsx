import { useEffect, useState } from 'preact/hooks';
import { ArrowLeft, Users } from 'lucide-preact';
import { BottomNav } from './components/BottomNav';
import { Drawer } from './components/Drawer';
import { Onboarding } from './components/Onboarding';
import { TopBar } from './components/TopBar';
import { receiveFriendEvents, useAppState } from './data/store';
import { startFriendPolling, useHasUnseenNews } from './data/remote';
import { logEvent } from './data/events';
import { href, useRoute, type Route } from './router';
import { RecordScreen } from './screens/RecordScreen';
import { CollectScreen } from './screens/CollectScreen';
import { ConnectScreen } from './screens/ConnectScreen';
import { AboutScreen } from './screens/AboutScreen';
import { ItemsScreen } from './screens/ItemsScreen';
import { FriendsScreen } from './screens/FriendsScreen';
import { MakerScreen } from './screens/MakerScreen';
import { canMakeSamples } from './data/maker';
import { LANG, t } from './i18n';
import { loadRakugakiFont } from './lib/themeFonts';
import { ShopScreen } from './screens/ShopScreen';
import { ReviewScreen } from './screens/ReviewScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SurveyScreen } from './screens/SurveyScreen';

const TITLES: Record<Route, string> = { record: t('記録'), collect: t('収集'), connect: t('つながり'), shop: t('交換所'), items: t('もちもの'), about: t('このアプリについて'), maker: t('サンプルを描く'), friends: t('ともだち'), review: t('これまでのピックアップ'), settings: t('設定'), survey: t('アンケート') };

export function App() {
  const route = useRoute();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { equipped } = useAppState();
  const hasNews = useHasUnseenNews();

  useEffect(() => { setDrawerOpen(false); logEvent('screen', route); }, [route]);
  // 使用ログ：起動・アプリから離れた・戻った（利用時間の目安）
  useEffect(() => {
    logEvent('open', LANG);
    const onVis = () => logEvent(document.visibilityState === 'hidden' ? 'hide' : 'show');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  // ともだちからのあめ・みがき：起動時・戻ったとき・2 分ごとに受け取る（赤い点。仕様 5.4）
  useEffect(() => { startFriendPolling(receiveFriendEvents); }, []);
  // きせかえ：<html> に付けるので、Portal で body に出す全画面レイヤーにも効く
  useEffect(() => {
    if (equipped.theme) document.documentElement.dataset.theme = equipped.theme;
    if (equipped.theme === 'rakugaki') loadRakugakiFont();
    else delete document.documentElement.dataset.theme;
  }, [equipped.theme]);

  // 交換所・もちものはマイページから入る下層の画面なので、戻るボタンを出す
  const sub = route === 'shop' || route === 'items' || route === 'about' || route === 'maker' || route === 'friends' || route === 'review' || route === 'settings' || route === 'survey';
  const back = () => (history.length > 1 ? history.back() : (location.hash = href('record')));

  return (
    <div class="app">
      <TopBar title={TITLES[route]} onMenu={() => setDrawerOpen(true)}
        right={sub ? <button class="icon-btn" aria-label={t('もどる')} onClick={back}><ArrowLeft size={18} strokeWidth={2.4} /></button>
          : route === 'connect' ? <a class="icon-btn friends-btn" href={href('friends')} aria-label={hasNews ? t('ともだち（新しいおとどけがあります）') : t('ともだち')}><Users size={18} strokeWidth={2.4} />{hasNews && <i class="red-dot" aria-hidden="true" />}</a>
          : null} />
      {route === 'record' && <RecordScreen />}
      {route === 'collect' && <CollectScreen />}
      {route === 'connect' && <ConnectScreen />}
      {route === 'shop' && <ShopScreen />}
      {route === 'items' && <ItemsScreen />}
      {route === 'about' && <AboutScreen />}
      {route === 'friends' && <FriendsScreen />}
      {route === 'review' && <ReviewScreen />}
      {route === 'settings' && <SettingsScreen />}
      {route === 'survey' && <SurveyScreen />}
      {route === 'maker' && canMakeSamples && <MakerScreen />}
      <BottomNav route={route} dot={hasNews ? 'connect' : null} />
      {drawerOpen && <Drawer onClose={() => setDrawerOpen(false)} />}
      <Onboarding />
    </div>
  );
}
