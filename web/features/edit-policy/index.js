import { clientName, limitText } from '../../entities/connection/index.js';
import { errorText } from '../../shared/api/errors.js';
import { api } from '../../shared/api/owner.js';
import { t } from '../../shared/lib/locale.js';
import { byId, done, badge, notice, tag, styled, field } from '../../shared/ui/elements.js';
import { button, clearAfter, sessionLimit, show, page, form } from '../../shared/ui/screen.js';
import { ruleFields } from './rules.js';

export function policyEditor(connection, load, signIn) {
  const { id, policy } = connection;
  const present = (values) => (values?.length ? values : [{}]);
  const moves = present(policy?.moves.map(({ from, to }) => ({ from, to })));
  const read = present(policy?.read.map((folder) => ({ folder })));
  const send = present(policy?.send.map((email) => ({ email })));
  const name = clientName(connection);
  async function save(values) {
    const { max, hours } = values;
    const config = {
      moves: moves
        .map((_, i) => ({ from: values['from' + i].trim(), to: values['to' + i].trim() }))
        .filter((m) => m.from || m.to),
      read: read.map((_, i) => values['folder' + i].trim()).filter(Boolean),
      send: send.map((_, i) => values['email' + i].trim()).filter(Boolean),
      max: Number(max),
      hours: Number(hours),
    };
    if (!config.moves.length && !config.read.length && !config.send.length) throw Error('no_rules');
    if (config.moves.some((m) => !m.from || !m.to || m.from.toLowerCase() === m.to.toLowerCase()))
      throw Error('invalid_move');
    if (
      [...config.moves.flatMap((m) => [m.from, m.to]), ...config.read, ...config.send].some(
        (value) => /[*?]/u.test(value),
      ) ||
      new TextEncoder().encode(JSON.stringify(config)).length > 4096
    )
      throw Error('invalid_policy');
    const warning = t(
      name +
        '에 ' +
        hours +
        '시간 동안 최대 ' +
        limitText(config.max) +
        '의 자동 실행을 허용할까요? 메일 속 지시로도 AI가 잘못 요청할 수 있습니다.',
      'Allow ' +
        name +
        ' to run up to ' +
        limitText(config.max) +
        ' over ' +
        hours +
        ' h? Instructions in mail can mislead your AI.',
    );
    const destinations = t(
      '자동 발송을 허용할 주소',
      'Recipients who can receive mail automatically',
    );
    if (
      !globalThis.confirm(
        warning + (config.send.length ? '\n\n' + destinations + '\n' + config.send.join('\n') : ''),
      )
    )
      return;
    try {
      await api('policy', { id, policy: config });
    } catch (e) {
      if (e.message !== 'recent_login') throw e;
      const prompt = byId('error');
      prompt.replaceChildren(
        errorText(e.message),
        ' ',
        button(t('패스키로 다시 로그인', 'Sign in again with passkey'), async () => {
          await signIn(() => {
            clearAfter(sessionLimit);
            done(
              t(
                '로그인했습니다. 승인 범위를 다시 확인한 뒤 설정을 저장하세요.',
                'Signed in. Review and submit your settings again.',
              ),
            );
          });
        }),
      );
      prompt.focus();
      return;
    }
    await load();
    done(t('자동 승인을 켰습니다.', 'Automatic approval is on.'));
  }
  show(() =>
    page(
      t('자동 승인 설정', 'Set up automatic approval'),
      badge(name),
      notice(
        t(
          'AI가 메일 내용에 속아 잘못된 요청을 할 수 있습니다. 허용한 작업은 추가 확인 없이 실행됩니다. 신뢰하는 폴더와 받는 사람만 입력하세요.',
          'Messages can mislead an AI. Allowed actions can run without further confirmation. Enter only trusted folders and recipients.',
        ),
      ),
      policy &&
        tag(
          'p',
          t(
            '다시 저장하면 기존 범위가 교체되고 허용 시간과 처리 건수가 새로 시작됩니다.',
            'Saving replaces the previous rules and starts a new time and action allowance.',
          ),
        ),
      tag(
        'p',
        t(
          '허용할 항목만 채우세요. 폴더 이름과 이메일 주소는 정확히 입력하세요. 항목별로 10개까지 등록할 수 있습니다.',
          'Leave permissions blank to keep them off. Use exact folder names and addresses. Add up to ten rules per action.',
        ),
      ),
      form(
        t('자동 승인 켜기', 'Enable automatic approval'),
        save,
        ruleFields(
          t('이동할 폴더', 'Move mail'),
          [
            ['from', t('현재 폴더', 'From folder'), 'text'],
            ['to', t('대상 폴더', 'To folder'), 'text'],
          ],
          moves,
          t('이동 경로 추가', 'Add a move rule'),
        ),
        ruleFields(
          t('읽음 상태를 바꿀 폴더', 'Change read status'),
          [['folder', t('폴더 이름', 'Folder name'), 'text']],
          read,
          t('폴더 추가', 'Add a folder'),
        ),
        ruleFields(
          t('발송을 허용할 주소', 'Allowed recipients'),
          [['email', t('받는 사람 이메일', 'Recipient email'), 'email']],
          send,
          t('받는 사람 추가', 'Add a recipient'),
        ),
        tag(
          'p',
          t(
            '자동 발송은 24시간에 최대 10통입니다. 주소를 추가하면 AI가 해당 주소로 본문을 전송할 수 있습니다.',
            'Automatic sends are limited to ten messages per 24 hours. Adding a recipient allows your AI to send message content to that address.',
          ),
        ),
        styled(
          'div',
          'limits',
          field(t('최대 처리 건수', 'Action limit'), 'max', 'number', {
            min: 1,
            max: 10000,
            placeholder: t('1~10,000', '1 to 10,000'),
            value: policy?.max ?? '',
          }),
          field(t('허용 시간', 'Hours'), 'hours', 'number', {
            min: 1,
            max: 24,
            placeholder: t('1~24', '1 to 24'),
          }),
        ),
        tag(
          'p',
          t(
            '이동, 읽음 변경, 발송을 합쳐 최대 10,000건까지 허용합니다. 100통을 옮기면 100건이 차감됩니다. 허용 시간은 1~24시간입니다.',
            'Allow up to 10,000 actions across moves, read status changes and sends. Moving 100 messages uses 100 actions. Choose 1 to 24 hours.',
          ),
        ),
        tag(
          'p',
          t(
            '자동 승인을 켜려면 최근 5분 이내에 패스키로 로그인해야 합니다.',
            'Enabling automatic approval requires a passkey sign-in within the last five minutes.',
          ),
        ),
      ),
      button(t('취소', 'Cancel'), load),
    ),
  );
}
