import { clientName, limitText } from '../../entities/connection/index.js';
import { errorText } from '../../shared/api/errors.js';
import { api } from '../../shared/api/owner.js';
import { formatNumber, t } from '../../shared/lib/locale.js';
import {
  byId,
  card,
  done,
  facts,
  field,
  hint,
  notice,
  route,
  styled,
  tag,
} from '../../shared/ui/elements.js';
import { icon } from '../../shared/ui/icons.js';
import { button, clearAfter, confirmed, form, sessionLimit } from '../../shared/ui/screen.js';
import { ruleFields } from './rules.js';

const hourText = (n) => t(formatNumber(n) + '시간', n + (n === 1 ? ' hour' : ' hours'));

// Quick picks fill the field. Nothing is chosen until the owner selects or types a value.
function limitField(label, name, max, value, choices, text) {
  const el = field(label, name, 'number', { min: 1, max, value, inputMode: 'numeric' });
  const input = el.querySelector('input');
  const picks = choices.map((n) => {
    const pick = styled('button', 'pick', text(n));
    pick.type = 'button';
    pick.onclick = () => {
      input.value = n;
    };
    return pick;
  });
  el.append(styled('div', 'picks', ...picks));
  return el;
}

export function policyEditor(connection, load, signIn, cancel) {
  const { id, policy } = connection;
  const present = (values) => (values?.length ? values : [{}]);
  const moves = present(policy?.moves.map(({ from, to }) => ({ from, to })));
  const read = present(policy?.read.map((folder) => ({ folder })));
  const send = present(policy?.send.map((email) => ({ email })));
  const name = clientName(connection);

  function question(config) {
    const list = (items) => styled('ul', 'folders', ...items.map((item) => tag('li', item)));
    const plain = (value) => styled('bdi', 'folder', value);
    return {
      title: t('자동 승인을 켤까요?', 'Turn on automatic approval?'),
      body: [
        tag(
          'p',
          t(
            name + '의 요청을 아래 범위 안에서 추가 확인 없이 실행합니다.',
            'Requests from ' + name + ' will run within these limits without further confirmation.',
          ),
        ),
        facts(
          [
            t('한도', 'Limit'),
            t(
              hourText(config.hours) + ' 동안 최대 ' + limitText(config.max),
              'Up to ' + limitText(config.max) + ' over ' + hourText(config.hours),
            ),
          ],
          config.moves.length && [
            t('이동', 'Move'),
            list(config.moves.map(({ from, to }) => route(from, to))),
          ],
          config.read.length && [t('읽음 변경', 'Read status'), list(config.read.map(plain))],
          config.send.length && [
            t('자동 발송을 허용할 주소', 'Recipients who can receive mail automatically'),
            list(config.send.map(plain)),
          ],
        ),
        notice(
          t(
            'AI가 메일 속 지시에 속아 잘못된 요청을 할 수 있습니다.',
            'Instructions in mail can mislead your AI.',
          ),
        ),
      ],
      action: t('자동 승인 켜기', 'Enable automatic approval'),
    };
  }

  async function save(values) {
    const value = (key) => (values[key] ?? '').trim();
    const config = {
      moves: moves
        .map((_, i) => ({ from: value('from' + i), to: value('to' + i) }))
        .filter((m) => m.from || m.to),
      read: read.map((_, i) => value('folder' + i)).filter(Boolean),
      send: send.map((_, i) => value('email' + i)).filter(Boolean),
      max: Number(values.max),
      hours: Number(values.hours),
    };
    if (!config.moves.length && !config.read.length && !config.send.length) throw Error('no_rules');
    if (config.moves.some((m) => !m.from || !m.to || m.from.toLowerCase() === m.to.toLowerCase()))
      throw Error('invalid_move');
    if (
      [...config.moves.flatMap((m) => [m.from, m.to]), ...config.read, ...config.send].some(
        (text) => /[*?]/u.test(text),
      ) ||
      new TextEncoder().encode(JSON.stringify(config)).length > 4096
    )
      throw Error('invalid_policy');
    if (!(await confirmed(question(config)))) return;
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

  const heading = Object.assign(tag('h2', t('자동 승인 설정', 'Set up automatic approval')), {
    tabIndex: -1,
  });
  const settings = form(
    t('자동 승인 켜기', 'Enable automatic approval'),
    save,
    tag('h3', t('1. 허용할 작업', '1. Actions to allow')),
    hint(
      t(
        '필요한 작업만 켜세요. 폴더 이름과 이메일 주소는 정확히 입력하세요. 항목별로 10개까지 등록할 수 있습니다.',
        'Turn on only what you need. Use exact folder names and addresses. Add up to ten rules per action.',
      ),
    ),
    ruleFields({
      title: t('이동할 폴더', 'Move mail'),
      help: t(
        '현재 폴더에서 대상 폴더로만 옮깁니다.',
        'Moves only from the first folder to the second.',
      ),
      columns: [
        ['from', t('현재 폴더', 'From folder'), 'text'],
        ['to', t('대상 폴더', 'To folder'), 'text'],
      ],
      entries: moves,
      addText: t('이동 경로 추가', 'Add a move rule'),
    }),
    ruleFields({
      title: t('읽음 상태를 바꿀 폴더', 'Change read status'),
      help: t(
        '지정한 폴더에서 읽음이나 안 읽음으로 바꿉니다.',
        'Marks mail in these folders as read or unread.',
      ),
      columns: [['folder', t('폴더 이름', 'Folder name'), 'text']],
      entries: read,
      addText: t('폴더 추가', 'Add a folder'),
    }),
    ruleFields({
      title: t('발송을 허용할 주소', 'Allowed recipients'),
      help: t(
        '자동 발송은 24시간에 최대 10통입니다. 주소를 추가하면 AI가 해당 주소로 본문을 전송할 수 있습니다.',
        'Automatic sends are limited to ten messages per 24 hours. Adding a recipient allows your AI to send message content to that address.',
      ),
      columns: [['email', t('받는 사람 이메일', 'Recipient email'), 'email']],
      entries: send,
      addText: t('받는 사람 추가', 'Add a recipient'),
    }),
    tag('h3', t('2. 한도', '2. Limits')),
    styled(
      'div',
      'limits',
      limitField(
        t('최대 처리 건수', 'Action limit'),
        'max',
        10000,
        policy?.max ?? '',
        [10, 50, 100, 500],
        limitText,
      ),
      limitField(t('허용 시간', 'Hours'), 'hours', 24, '', [1, 3, 12, 24], hourText),
    ),
    hint(
      t(
        '이동, 읽음 변경, 발송을 합쳐 최대 10,000건까지 허용합니다. 100통을 옮기면 100건이 차감됩니다. 허용 시간은 1~24시간입니다.',
        'Allow up to 10,000 actions across moves, read status changes and sends. Moving 100 messages uses 100 actions. Choose 1 to 24 hours.',
      ),
    ),
    hint(
      t(
        '자동 승인을 켜려면 최근 5분 이내에 패스키로 로그인해야 합니다.',
        'Enabling automatic approval requires a passkey sign-in within the last five minutes.',
      ),
    ),
  );
  settings.append(
    styled('div', 'actions', button(t('취소', 'Cancel'), cancel), settings.lastChild),
  );
  return styled(
    'div',
    'stack editor',
    button([icon('back'), t('연결된 AI로 돌아가기', 'Back to connected AI')], cancel, 'plain'),
    card(
      heading,
      hint(name),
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
      settings,
    ),
  );
}
