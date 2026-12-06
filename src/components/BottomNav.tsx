import { Camera, Eye, FlaskConical } from 'lucide-preact';
import { href, type Route } from '../router';
import { t } from '../i18n';

const ITEMS = [
  { route: 'record', label: '記録', Icon: Camera },
  { route: 'collect', label: '収集', Icon: FlaskConical },
  { route: 'connect', label: 'つながり', Icon: Eye },
] as const;

/** dot：赤い点をつける画面（ともだちから新しいおとどけがあると つながり） */
export function BottomNav({ route, dot }: { route: Route; dot?: Route | null }) {
  return (
    <nav class="nav">
      {ITEMS.map(({ route: r, label, Icon }) => (
        <a href={href(r)} aria-current={route === r ? 'page' : undefined}>
          <span class="nav-ic"><Icon size={22} strokeWidth={2} />{dot === r && <i class="red-dot" aria-hidden="true" />}</span>
          {t(label)}
        </a>
      ))}
    </nav>
  );
}
