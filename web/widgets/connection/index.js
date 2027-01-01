import { clientName, prepareAccess, limitText } from '../../entities/connection/index.js';
import { signIn } from '../../features/passkey/index.js';
import { policyEditor } from '../../features/edit-policy/index.js';
import { api } from '../../shared/api/owner.js';
import { t, timestamp, formatNumber } from '../../shared/lib/locale.js';
import { styled, row, tag, done } from '../../shared/ui/elements.js';
import { button, itemTimers } from '../../shared/ui/screen.js';

export function connection(record, load) {
  const { id, client, scopes, policy, scans } = record;
  const canWrite = scopes.includes('mail:prepare');
  const panel = styled(
    'div',
    'connection',
    row(
      tag('strong', clientName(record)),
      button(
        t('연결 해제', 'Disconnect'),
        async () => {
          if (
            !globalThis.confirm(
              t(
                client + '의 메일 접근 권한을 해제할까요?',
                'Revoke mail access for ' + client + '?',
              ),
            )
          )
            return;
          await api('disconnect', { id });
          await load();
          done(t('연결을 해제했습니다.', 'Access revoked.'));
        },
        'danger',
      ),
    ),
    tag('p', t('조회', 'Read') + (canWrite ? ' / ' + prepareAccess() : '')),
  );
  if (scans?.length)
    panel.append(
      tag('strong', t('중단한 메일 정리', 'Saved progress')),
      ...scans.map((scan) => row(tag('bdi', scan.folder), tag('time', timestamp(scan.at)))),
      tag(
        'p',
        t(
          '마지막 저장 후 7일 안에 이 AI에 해당 폴더 정리를 이어 달라고 요청하세요.',
          'Ask this AI to resume organizing the folder within seven days of the last save.',
        ),
      ),
    );
  if (canWrite) {
    const state = tag('p');
    const scope = tag('div');
    const disable = button(
      t('자동 승인 끄기', 'Turn off automatic approval'),
      async () => {
        await api('policy', { id, policy: null });
        await load();
        done(t('자동 승인을 껐습니다.', 'Automatic approval is off.'));
      },
      'danger',
    );
    if (policy) {
      const rules = [
        [t('이동 경로', 'Move rules'), policy.moves.length],
        [t('읽음 상태 변경', 'Read status rules'), policy.read.length],
        [t('발송 주소', 'Recipients'), policy.send.length],
      ];
      scope.append(
        tag(
          'strong',
          rules
            .filter(([, n]) => n)
            .map(([name, n]) => name + ' ' + n)
            .join(' · '),
        ),
        tag(
          'p',
          t(
            '새로고침 시점의 잔여 건수입니다. 자세한 범위는 자동 승인 설정에서 확인하세요.',
            'Actions left as of the last refresh. Open the settings to check the exact rules.',
          ),
        ),
      );
    }
    function status() {
      const available = policy?.expires > Date.now();
      scope.hidden = !available;
      disable.hidden = !available;
      if (!available) {
        state.textContent = t(
          '자동 승인 꺼짐. 직접 승인해야 실행됩니다.',
          'Automatic approval off. You review each request.',
        );
      } else if (policy.remaining === 0) {
        state.textContent = t(
          '남은 건수가 0건이라 자동 승인이 중단됐습니다.',
          'No actions left. Automatic approval has stopped.',
        );
        disable.textContent = t('자동 승인 설정 삭제', 'Remove automatic approval rules');
      } else {
        state.textContent = t(
          '자동 승인 중. ' +
            limitText(policy.max) +
            ' 중 ' +
            limitText(policy.remaining) +
            ' 남음. ' +
            timestamp(policy.expires) +
            '까지.',
          'Automatic approval on. ' +
            formatNumber(policy.remaining) +
            ' of ' +
            limitText(policy.max) +
            ' left until ' +
            timestamp(policy.expires) +
            '.',
        );
      }
    }
    status();
    if (policy?.expires > Date.now())
      itemTimers.add(setTimeout(status, policy.expires - Date.now() + 1));
    panel.append(
      state,
      scope,
      row(
        button(t('자동 승인 설정', 'Set up automatic approval'), () =>
          policyEditor(record, load, signIn),
        ),
        disable,
      ),
    );
  }
  return panel;
}
