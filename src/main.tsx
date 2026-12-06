import { render } from 'preact';
import { App } from './app';
import './styles/tokens.css';
import './styles/base.css';
import './styles/screens.css';
import './styles/theme-rakugaki.css';
import './styles/theme-yuki.css';
import { maybeSendLog, scheduleJarSync, startRemote } from './data/remote'; // 読み込んだ時点でテスト用リンクの鍵を覚える（仕様 7.3）
import { getState } from './data/store'; // 起動時に「開いた日」を記録
import { buildUsageLog } from './data/exportLog';
import { loadNickname } from './config/survey';
import { trackViewportHeight } from './lib/viewportHeight';
import { applyLang } from './i18n';
import { requestPersist } from './data/persist';

applyLang();
trackViewportHeight();
requestPersist(); // iPhone でデータが消されにくいように
startRemote(); // テスト用サーバー：たまった分を送り、最新を取る
void maybeSendLog(loadNickname(), () => buildUsageLog(getState()));
scheduleJarSync(getState); // ともだちが見る自分の瓶を最新に

render(<App />, document.getElementById('root')!);
