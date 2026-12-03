// Root component: theme, routing between auth → onboarding → the tabbed app.
import { html, useEffect } from '../vendor/preact.js';
import { useStore, setUI, setState, getState } from './store.js';
import { SheetHost, ToastHost } from './ui.js';
import { Icon } from './icons.js';
import { AppIcon } from './brand.js';
import { AuthScreen } from './screens/auth.js';
import { Onboarding } from './screens/onboarding.js';
import { HomeScreen } from './screens/home.js';
import { TrendsScreen } from './screens/trends.js';
import { SocialScreen } from './screens/social.js';
import { ProfileScreen } from './screens/profile.js';
import { applyTheme } from './theme.js';
import { haptic, sound } from './feedback.js';
import { planReminders, updateBadge } from './notify.js';
import { cx } from './util.js';

const TABS = [
  { id: 'today', label: 'Today', icon: 'today' },
  { id: 'trends', label: 'Trends', icon: 'chart' },
  { id: 'friends', label: 'Friends', icon: 'users' },
  { id: 'you', label: 'You', icon: 'user' },
];

function Shell() {
  const tab = useStore((s) => s.ui.tab);
  const go = (id) => {
    if (id === tab) {
      // tapping the active tab scrolls to top, like iOS
      document.querySelector('.screen')?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    haptic('select'); sound('tap');
    setUI({ tab: id });
  };
  const Screen = { today: HomeScreen, trends: TrendsScreen, friends: SocialScreen, you: ProfileScreen }[tab] || HomeScreen;
  return html`<div class="shell">
    <div class="screens"><${Screen} key=${tab} /></div>
    <nav class="tabbar" aria-label="Main">
      <div class="brand-rail"><${AppIcon} size=${36} /> Sip</div>
      ${TABS.map((t) => html`<button class=${cx('tab', tab === t.id && 'on')} aria-current=${tab === t.id ? 'page' : undefined} onClick=${() => go(t.id)}>
        <span class="tab-blob" />
        <span class="tab-ic"><${Icon} name=${t.icon} size=${24} stroke=${tab === t.id ? 2.4 : 2} /></span>
        <span class="tab-label">${t.label}</span>
      </button>`)}
    </nav>
  </div>`;
}

export function App() {
  const { account, data, now } = useStore((s) => s);
  const settings = data?.settings;
  useEffect(() => { applyTheme(settings); }, [settings?.theme, settings?.accent]);
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const on = () => { applyTheme(getState().data?.settings); setState({}); };
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  useEffect(() => { planReminders(); updateBadge(); }, [data?.logs?.length, settings?.notifications, settings?.strictness, data?.goal?.target]);

  const stage = !account ? 'auth' : !data.onboarded ? 'onboarding' : 'app';
  return html`<div class="root">
    <div key=${stage} class="stage">
      ${stage === 'auth' ? html`<${AuthScreen} />` : stage === 'onboarding' ? html`<${Onboarding} />` : html`<${Shell} />`}
    </div>
    <${SheetHost} tick=${now} />
    <${ToastHost} />
  </div>`;
}
