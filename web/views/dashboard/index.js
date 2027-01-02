import { readAlerts } from '../../entities/alert/index.js';
import { canPrepare } from '../../entities/connection/index.js';
import { needsOwner } from '../../entities/sort/index.js';
import { readUsage } from '../../entities/usage/index.js';
import { t } from '../../shared/lib/locale.js';
import { stack, styled, tag } from '../../shared/ui/elements.js';
import { icon } from '../../shared/ui/icons.js';
import { button, heading } from '../../shared/ui/screen.js';
import { connectPanel } from '../../widgets/connect/index.js';
import { connectionsPanel } from '../../widgets/connection/index.js';
import { overview, planPanel, startPanel } from '../../widgets/overview/index.js';
import { pendingPanel } from '../../widgets/pending/index.js';
import { securityPanel } from '../../widgets/security/index.js';
import { sortPanel } from '../../widgets/sorting/index.js';
import { usageAlert, usagePanel } from '../../widgets/usage/index.js';
import { openMenu } from './menu.js';

export function dashboard(email, data, items, load) {
  const { connections, notices, usage, sort, sortingAvailable } = data;
  let mark = () => {};
  let waiting = 0;
  const showWaiting = (count) => {
    waiting = count;
    mark('home', count ? String(count) : '', t('건 승인 대기', 'pending'));
  };
  const reload = (text) => button([icon('refresh'), text], load);
  const refresh = () => reload(t('새로고침', 'Refresh'));
  function section({ title, lead, action, ...entry }, ...children) {
    const top = heading(title);
    return {
      ...entry,
      title,
      heading: top,
      panel: styled(
        'div',
        'panel',
        styled('div', 'panel-head', top, action, tag('p', lead)),
        ...children,
      ),
    };
  }
  const connected = connectionsPanel(connections, load);
  const access = connections.some(canPrepare) ? 'ready' : connections.length ? 'read-only' : 'none';
  const pages = [
    section(
      {
        id: 'home',
        mark: 'home',
        label: t('홈', 'Home'),
        title: t('홈', 'Home'),
        lead: t(
          '연결한 AI가 요청한 작업을 확인하고 승인합니다.',
          'Review and approve what your connected AI asks to do.',
        ),
      },
      usageAlert(usage),
      styled(
        'div',
        'split',
        stack(startPanel(data), planPanel(sort), pendingPanel(items, load, showWaiting)),
        overview(data),
      ),
    ),
    section(
      {
        id: 'sorting',
        mark: 'sort',
        label: t('메일 정리', 'Sorting'),
        title: t('전체 메일 정리', 'Background mail sorting'),
        lead: t(
          '폴더에 쌓인 메일을 계획 하나로 승인하고 백그라운드에서 옮깁니다.',
          'Approve one plan and this server moves accumulated mail in the background.',
        ),
        action: reload(t('진행 상황 확인', 'Check progress')),
      },
      sortPanel(sort, sortingAvailable, load, access),
    ),
    section(
      {
        id: 'ai',
        mark: 'link',
        label: t('내 AI 연결', 'My AI'),
        title: t('내 AI 연결', 'My AI connections'),
        lead: t(
          'AI를 연결하거나 해제하고 자동 승인 범위를 정합니다.',
          'Connect or disconnect an AI and set automatic approval.',
        ),
        action: refresh(),
      },
      ...(connections.length
        ? [styled('div', 'split', connected, connectPanel())]
        : [connectPanel(), connected]),
    ),
    section(
      {
        id: 'usage',
        mark: 'usage',
        label: t('사용량', 'Usage'),
        title: t('이달의 Redis 사용량', 'Monthly Redis usage'),
        lead: t(
          '전체 메일 정리에 적용하는 월 한도와 지금까지 쓴 추정치입니다.',
          'Estimated use this month and the limits that apply to background sorting.',
        ),
        action: refresh(),
      },
      usagePanel(usage),
    ),
    section(
      {
        id: 'security',
        mark: 'shield',
        label: t('보안', 'Security'),
        title: t('보안 알림', 'Security alerts'),
        lead: t(
          '새 AI 연결, 패스키 복구, 자동 승인 변경과 거절된 인증 시도를 여기와 네이버 메일로 알립니다.',
          'New AI connections, passkey recovery, automatic approval changes and rejected sign-in attempts are reported here and by email.',
        ),
        action: refresh(),
      },
      securityPanel(notices),
    ),
  ];
  mark = openMenu(pages, email);
  showWaiting(waiting);
  if (needsOwner(sort)) mark('sorting', '1', t('건 확인 필요', 'to review'));
  if (readUsage(usage)?.near.length) mark('usage', '!', t('한도 확인 필요', 'limit to check'));
  const urgent = readAlerts(notices).filter((item) => item.urgent).length;
  if (urgent) mark('security', String(urgent), t('건 확인 필요', 'to review'));
}
