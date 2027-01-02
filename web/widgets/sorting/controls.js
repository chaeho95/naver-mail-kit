import { signIn } from '../../features/passkey/index.js';
import { api } from '../../shared/api/owner.js';
import { formatNumber, t } from '../../shared/lib/locale.js';
import { styled, notice, check, tag } from '../../shared/ui/elements.js';
import { button, confirmed, form } from '../../shared/ui/screen.js';

export function sortControls(job, available, refreshSort) {
  const { id, total, state, expires } = job;
  const pending = state === 'pending';
  const controls = styled(
    'div',
    state === 'running' ? 'sort-controls single-action' : 'sort-controls',
  );
  function question(action) {
    if (action !== 'sortCancel')
      return {
        title: pending
          ? t('메일 정리를 시작할까요?', 'Start sorting?')
          : t('정리를 이어서 할까요?', 'Resume sorting?'),
        body: [
          tag(
            'p',
            t(
              '전체 ' +
                formatNumber(total) +
                '통 중 분류 기준에 맞는 메일을 이동합니다. 이동은 취소할 수 없습니다.',
              'This moves matching mail from a set of ' +
                formatNumber(total) +
                ' messages. Moves cannot be undone.',
            ),
          ),
        ],
        action: pending ? t('정리 시작', 'Start') : t('이어서 정리', 'Resume'),
      };
    if (pending)
      return {
        title: t('이 정리 계획을 거절할까요?', 'Reject this sorting plan?'),
        body: [
          tag(
            'p',
            t(
              '메일은 그대로 남습니다. 필요하면 AI에 새 계획을 요청하세요.',
              'Your mail stays where it is. Ask your AI for a new plan if you need one.',
            ),
          ),
        ],
        action: t('계획 거절', 'Reject plan'),
        kind: 'danger',
      };
    return {
      title: t('정리를 중지할까요?', 'Stop sorting?'),
      body: [
        tag(
          'p',
          t(
            '이미 시작된 이동은 끝날 수 있고 옮긴 메일은 되돌아오지 않습니다.',
            'In-flight moves can finish and previous moves will remain.',
          ),
        ),
      ],
      action: t('정리 중지', 'Stop sorting'),
      kind: 'danger',
    };
  }
  async function decide(action) {
    if (Date.now() >= expires) return refreshSort();
    if (!(await confirmed(question(action)))) return;
    // Remove all action controls as soon as the request leaves the browser.
    // Only an explicit refresh of the owner's plan can restore them.
    controls.replaceChildren();
    try {
      const result = await api(action, { id });
      if (result.message !== 'updated') throw Error('unavailable');
    } catch (e) {
      if (e.message === 'recent_login' && action !== 'sortCancel') {
        const prompt = notice(
          t(
            '최근 5분 이내에 패스키로 로그인해야 합니다. 로그인한 뒤 정리 범위를 다시 확인하세요.',
            'Sign in with your passkey within five minutes of approval. Review the plan again after signing in.',
          ),
        );
        prompt.tabIndex = -1;
        controls.append(
          prompt,
          button(
            t('패스키로 다시 로그인', 'Sign in again with passkey'),
            () => signIn(refreshSort),
            'primary',
          ),
        );
        prompt.focus();
        return;
      }
      if (e.message === 'unauthorized') throw e;
      if (e.message === 'rate_limit') throw Error('sort_rate_limit', { cause: e });
      if (['expired', 'conflict'].includes(e.message)) throw Error('sort_changed', { cause: e });
      throw Error('sort_unknown', { cause: e });
    }
    try {
      await refreshSort();
    } catch (e) {
      if (e.message === 'unauthorized') throw e;
      throw Error('sort_unknown', { cause: e });
    }
  }
  if (available && (pending || state === 'paused')) {
    const checked = check();
    checked.required = true;
    controls.append(
      form(
        pending ? t('일괄 승인하고 시작', 'Approve and start') : t('이어서 정리', 'Resume sorting'),
        () => decide(pending ? 'sortApprove' : 'sortResume'),
        styled(
          'label',
          'choice',
          checked,
          t('폴더와 분류 기준을 확인했습니다.', 'I checked the folders and sorting rules.'),
        ),
      ),
    );
  }
  controls.append(
    button(
      pending ? t('정리 계획 거절', 'Reject sorting plan') : t('정리 중지', 'Stop sorting'),
      () => decide('sortCancel'),
      'danger',
    ),
  );
  return controls;
}
