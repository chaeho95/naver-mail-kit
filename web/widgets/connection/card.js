import {
  automatic,
  canPrepare,
  clientBadge,
  clientName,
  limitText,
  prepareAccess,
  readLabel,
} from '../../entities/connection/index.js';
import { api } from '../../shared/api/owner.js';
import { formatNumber, t, timestamp } from '../../shared/lib/locale.js';
import { later } from '../../shared/ui/clock.js';
import { card, done, hint, pill, row, stack, styled, tag } from '../../shared/ui/elements.js';
import { icon } from '../../shared/ui/icons.js';
import { button, confirmed } from '../../shared/ui/screen.js';

function automation(record, load, edit) {
  const { id, policy } = record;
  const box = styled('div', 'automation');
  async function turnOff() {
    await api('policy', { id, policy: null });
    await load();
    done(t('자동 승인을 껐습니다.', 'Automatic approval is off.'));
  }
  const settings = () => button(t('자동 승인 설정', 'Set up automatic approval'), edit);
  const heading = (text, tone) =>
    row(tag('h3', t('자동 승인', 'Automatic approval')), pill(text, tone));
  function draw() {
    if (!(policy?.expires > Date.now())) {
      box.replaceChildren(
        heading(t('꺼짐', 'Off')),
        tag('p', t('직접 승인해야 실행됩니다.', 'You review each request.')),
        row(settings()),
      );
      return;
    }
    const spent = policy.remaining === 0;
    const bar = tag('progress');
    bar.max = policy.max;
    bar.value = policy.remaining;
    bar.setAttribute('aria-label', t('자동 승인 남은 건수', 'Automatic approval actions left'));
    const rules = [
      [t('이동 경로', 'Move rules'), policy.moves.length],
      [t('읽음 상태 변경', 'Read status rules'), policy.read.length],
      [t('발송 주소', 'Recipients'), policy.send.length],
    ].filter(([, n]) => n);
    box.replaceChildren(
      ...[
        heading(spent ? t('중단됨', 'Stopped') : t('자동 승인 중', 'On'), spent ? 'stop' : 'wait'),
        tag(
          'p',
          spent
            ? t(
                '남은 건수가 0건이라 자동 승인이 중단됐습니다.',
                'No actions left. Automatic approval has stopped.',
              )
            : t(
                limitText(policy.max) +
                  ' 중 ' +
                  limitText(policy.remaining) +
                  ' 남음. ' +
                  timestamp(policy.expires) +
                  '까지.',
                formatNumber(policy.remaining) +
                  ' of ' +
                  limitText(policy.max) +
                  ' left until ' +
                  timestamp(policy.expires) +
                  '.',
              ),
        ),
        bar,
        styled(
          'div',
          'tags',
          ...rules.map(([name, n]) => styled('span', 'folder', name + ' ' + n)),
        ),
        hint(
          t(
            '새로고침 시점의 잔여 건수입니다. 자세한 범위는 자동 승인 설정에서 확인하세요.',
            'Actions left as of the last refresh. Open the settings to check the exact rules.',
          ),
        ),
        row(
          settings(),
          button(
            spent
              ? t('자동 승인 설정 삭제', 'Remove automatic approval rules')
              : t('자동 승인 끄기', 'Turn off automatic approval'),
            turnOff,
            'danger',
          ),
        ),
      ],
    );
  }
  draw();
  if (policy?.expires > Date.now()) later(draw, policy.expires - Date.now() + 1);
  return box;
}

export function connectionCard(record, load, edit) {
  const { id, client, scans } = record;
  const writable = canPrepare(record);
  const access = (text, allowed) =>
    styled('li', allowed ? '' : 'off', icon(allowed ? 'check' : 'lock'), tag('span', text));
  async function disconnect() {
    const accepted = await confirmed({
      title: t(client + ' 연결을 해제할까요?', 'Disconnect ' + client + '?'),
      body: [
        tag('strong', clientName(record)),
        tag(
          'p',
          t(
            '이 AI는 더 이상 메일을 조회하거나 변경을 요청할 수 없습니다. 이 연결의 자동 승인 설정과 메일 정리 위치도 사라집니다.',
            'This AI can no longer read mail or request changes. Its automatic approval settings and sorting positions are deleted.',
          ),
        ),
      ],
      action: t('연결 해제', 'Disconnect'),
      kind: 'danger',
    });
    if (!accepted) return;
    await api('disconnect', { id });
    await load();
    done(t('연결을 해제했습니다.', 'Access revoked.'));
  }
  return card(
    styled(
      'div',
      'client-head',
      styled(
        'div',
        'client',
        clientBadge(client),
        tag(
          'div',
          tag('h3', clientName(record)),
          hint(
            automatic(record)
              ? t('일부 요청을 자동으로 실행합니다.', 'Runs some requests automatically.')
              : writable
                ? t('변경할 때마다 내 승인을 받습니다.', 'Asks for your approval before changes.')
                : t('조회만 할 수 있습니다.', 'Can only read mail.'),
          ),
        ),
      ),
      button(t('연결 해제', 'Disconnect'), disconnect, 'danger'),
    ),
    styled(
      'ul',
      'access',
      access(readLabel(), true),
      access(
        writable ? prepareAccess() : t('변경 요청 권한 없음', 'No permission to request changes'),
        writable,
      ),
    ),
    writable && automation(record, load, edit),
    scans?.length > 0 &&
      styled(
        'div',
        'automation',
        tag('h3', t('중단한 메일 정리', 'Saved progress')),
        stack(
          ...scans.map((scan) =>
            row(styled('bdi', 'folder', scan.folder), tag('time', timestamp(scan.at))),
          ),
        ),
        hint(
          t(
            '마지막 저장 후 7일 안에 이 AI에 해당 폴더 정리를 이어 달라고 요청하세요.',
            'Ask this AI to resume organizing the folder within seven days of the last save.',
          ),
        ),
      ),
  );
}
