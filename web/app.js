import { api } from './shared/api/owner.js';
import { t } from './shared/lib/locale.js';
import { home } from './shared/ui/elements.js';
import { show, clearAfter, page, button, bindScreen, run } from './shared/ui/screen.js';
import { accessViews } from './views/access/index.js';
import { consent } from './views/consent/index.js';
import { dashboard } from './views/dashboard/index.js';
import { firstRun } from './views/first-run/index.js';

const consentId = new URL(location.href).searchParams.get('consent');
const { setup, login, verify, enroll } = accessViews(load, consentId);
async function load() {
  let status;
  try {
    status = await api('status');
  } catch (e) {
    if (e.message !== 'configuration') throw e;
    show(firstRun);
    return;
  }
  const { stage, email, sessionExpires } = status;
  if (stage === 'ready') {
    clearAfter(sessionExpires - Date.now());
    if (consentId) {
      if (sessionExpires <= Date.now() + 10 * 60_000) {
        show(login);
        return;
      }
      const info = await api('consent', { id: consentId });
      show(() => consent(consentId, email, info));
    } else {
      const [data, { items }] = await Promise.all([
        api('connections'),
        api('pending', { lang: t('ko', 'en') }),
      ]);
      show(() => dashboard(email, { ...data, setupEnabled: status.setupEnabled }, items, load));
    }
  } else {
    show({ setup, login, verify, enroll }[stage]);
  }
}

function startScreen() {
  page(t('내 서버', 'Personal server'), null, button(t('홈으로', 'Home'), home));
}
function start() {
  show(startScreen);
  return load();
}
bindScreen({ login, startScreen, load, requiresLogin: Boolean(consentId) });
run(start);
