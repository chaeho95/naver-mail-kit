import { randomInt } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { policyFields } from '../../entities/mailbox/index.ts';
import {
  type Policy,
  type State,
  credentials,
  readPolicy,
  setPolicy,
  clearPolicy,
} from '../../features/local-mail/index.ts';

type Ask = (label: string, hidden?: boolean) => Promise<string>;
type Translate = (ko: string, en: string) => string;

function rules(policy: Policy, t: Translate) {
  return [
    ...policy.moves.map(({ from, to }, index) => ({
      label: t('이동', 'Move') + '  ' + JSON.stringify(from) + ' → ' + JSON.stringify(to),
      remove: () => policy.moves.splice(index, 1),
    })),
    ...policy.read.map((name, index) => ({
      label: t('읽음/안읽음', 'Read/unread') + '  ' + JSON.stringify(name),
      remove: () => policy.read.splice(index, 1),
    })),
    ...policy.recipients.map((address, index) => ({
      label: t('발송', 'Send to') + '  ' + address,
      remove: () => policy.recipients.splice(index, 1),
    })),
  ];
}

export async function policyMenu(state: State, ask: Ask, language: 'ko' | 'en'): Promise<void> {
  const t: Translate = (ko, en) => (language === 'ko' ? ko : en);
  const say = (ko: string, en: string) => console.log(t(ko, en));
  say(
    '\nAI 자동 승인 • 설정은 이 컴퓨터에서만 변경할 수 있습니다.',
    '\nAI auto-approval • Change these settings only on this computer.',
  );
  const mode = await ask(
    t(
      '1. 연습   2. 실제 네이버 계정   0. 돌아가기 > ',
      '1. Practice   2. Live Naver account   0. Back > ',
    ),
  );
  if (mode !== '1' && mode !== '2') {
    if (mode && mode !== '0')
      say(
        "'연습' 또는 '실제 네이버 계정' 앞의 번호를 입력하세요.",
        'Enter the number beside "Practice" or "Live Naver account".',
      );
    return;
  }
  const live = mode === '2';
  if (live && state.read('account.json') === undefined) {
    say(
      "Naver Mail Kit 첫 화면에서 먼저 '네이버 메일 연결'을 선택해 계정을 등록하세요.",
      'First select "Connect Naver Mail" in the Naver Mail Kit main menu to link your Naver account.',
    );
    return;
  }
  const owner = live ? credentials(state).id : 'demo';
  const account = live
    ? t('실제 네이버 계정', 'Live Naver account')
    : t('연습 • 실제 발송 없음', 'Practice • No real mail');
  const saved = readPolicy(state, owner);
  const original = saved ?? { owner, moves: [], read: [], recipients: [] };
  const draft: Policy = structuredClone(original);

  async function folder(label: string) {
    const name = await ask(label);
    if (!name) return;
    if (
      !policyFields.shape.read.element.safeParse(name).success ||
      (name.toUpperCase() === 'INBOX' && name !== 'INBOX') ||
      (!live && !['INBOX', '업무', 'Sent'].includes(name))
    ) {
      say(
        '폴더 이름을 정확히 입력하세요. 받은메일함은 INBOX입니다. *와 ?는 쓸 수 없습니다.',
        'Enter the exact folder name. Use INBOX for the inbox. * and ? are not allowed.',
      );
      return;
    }
    return name;
  }
  function add<T>(list: T[], value: T) {
    if (list.some((item) => isDeepStrictEqual(item, value))) {
      say('이미 추가한 규칙입니다.', 'This rule is already listed.');
    } else if (list.length >= 30) {
      say(
        '각 종류별로 최대 30개까지 허용할 수 있습니다.',
        'You can allow up to 30 rules of each kind.',
      );
    } else list.push(value);
  }
  function show(title: string) {
    const entries = rules(draft, t);
    console.log('\n[' + account + '] ' + title);
    if (!entries.length)
      say('규칙 없음 • 모든 작업을 직접 승인합니다.', 'No rules • Review each request manually.');
    entries.forEach((entry, index) => console.log('#' + (index + 1) + '  ' + entry.label));
    return entries;
  }

  say(
    "기존 규칙을 바꾸려면 '선택 삭제'로 지우고 새로 추가하세요. '검토 후 저장'에서 확인해야 변경됩니다.",
    'To replace a rule, choose "Remove one" and add a new one. Confirm with "Review and save" to apply your changes.',
  );
  for (;;) {
    const changed = !isDeepStrictEqual(original, draft);
    const entries = show(
      changed ? t('수정 중 • 저장 전', 'Unsaved changes') : t('현재 규칙', 'Current rules'),
    );
    say(
      '1. 이동 추가   2. 읽음/안읽음 추가   3. 발송 추가\n4. 선택 삭제   5. 전체 삭제   6. 검토 후 저장   0. 저장 없이 나가기',
      '1. Add move   2. Add read/unread   3. Add send\n4. Remove one   5. Remove all   6. Review and save   0. Leave without saving',
    );
    const step = await ask(t('번호를 입력하고 Enter > ', 'Type a number and press Enter > '));
    if (!step || step === '0') return;
    if (step === '1' || step === '2') {
      if (live)
        say(
          '폴더 이름을 직접 입력하세요. 받은메일함은 INBOX입니다. Enter만 누르면 취소합니다.',
          'Enter the exact folder name. Use INBOX for the inbox. Press Enter to cancel.',
        );
      else
        say(
          '연습 폴더는 INBOX(받은메일함), 업무, Sent(보낸메일함)입니다. Enter만 누르면 취소합니다.',
          'Type INBOX, 업무 (Work) or Sent exactly. Press Enter to cancel.',
        );
      const from = await folder(
        step === '1'
          ? t('옮기기 전 폴더 > ', 'Source folder > ')
          : t('읽음과 안읽음 변경을 허용할 폴더 > ', 'Folder for read and unread changes > '),
      );
      if (!from) continue;
      if (step === '2') add(draft.read, from);
      else {
        const to = await folder(t('옮길 폴더 > ', 'Destination folder > '));
        if (!to) continue;
        if (from.toLowerCase() === to.toLowerCase())
          say('서로 다른 폴더를 입력하세요.', 'Choose two different folders.');
        else add(draft.moves, { from, to });
      }
    } else if (step === '3') {
      const address = await ask(
        t('받는 주소 한 개 (취소는 Enter) > ', 'One recipient address (Enter to cancel) > '),
      );
      if (!address) continue;
      if (!policyFields.shape.recipients.element.safeParse(address).success) {
        say(
          '받는 주소 한 개를 정확히 입력하세요. *와 ?는 쓸 수 없습니다.',
          'Enter one exact address without * or ?.',
        );
      } else add(draft.recipients, address);
    } else if (step === '4') {
      if (!entries.length) continue;
      const number = await ask(
        t('삭제할 규칙 번호 (취소는 Enter) > ', 'Rule number to remove (Enter to cancel) > '),
      );
      if (!number) continue;
      const selected = /^[1-9]\d?$/u.test(number) && entries[Number(number) - 1];
      if (selected) selected.remove();
      else say('목록의 번호를 선택하세요.', 'Choose a number from the list.');
    } else if (step === '5') {
      draft.moves = [];
      draft.read = [];
      draft.recipients = [];
    } else if (step === '6') {
      if (!changed) {
        say('변경된 규칙이 없습니다.', 'No changes to save.');
        return;
      }
      const active = show(t('저장할 규칙 • 최종 확인', 'Review the rules to save')).length > 0;
      if (active) {
        say(
          '이 계정의 모든 로컬 및 직접 운영하는 공인 IP 쓰기 연결에 적용됩니다. 규칙을 삭제할 때까지 유지됩니다.',
          'These rules apply to all local and self-hosted public IP connections with write access for this account until removed.',
        );
        say(
          '앞으로 AI가 autoApprove:true로 요청하고 대소문자까지 규칙과 일치하면 추가 확인 없이 즉시 실행합니다. 나머지는 직접 승인합니다.',
          'Future AI requests with autoApprove:true and an exact, case-sensitive match run immediately without another prompt. Other requests require manual approval.',
        );
        if (draft.recipients.length)
          say(
            '허용한 주소에는 AI가 작성한 제목과 본문으로 바로 발송할 수 있습니다. 실제 발송은 취소할 수 없습니다.',
            'AI can send any subject and message to the allowed addresses. Real sends cannot be undone.',
          );
      } else
        say(
          '이 계정의 로컬 및 공인 IP 서버 자동 승인을 해제합니다.',
          'This disables auto-approval for local and public IP connections on this account.',
        );
      say(
        '기존 승인 대기 요청에는 적용되지 않습니다. Vercel의 자동 승인은 웹에서 AI 연결별로 설정하세요.',
        'Existing pending requests are unchanged. Configure auto-approval separately for each AI connection on your Vercel site.',
      );
      const code = String(randomInt(1000, 10000));
      if (
        (await ask(
          t(
            '저장하려면 ' + code + ' 입력, 취소는 Enter > ',
            'Type ' + code + ' to save or press Enter to cancel > ',
          ),
        )) !== code
      ) {
        say('저장하지 않았습니다.', 'Nothing was saved.');
        return;
      }
      if (
        (live && (state.read('account.json') === undefined || credentials(state).id !== owner)) ||
        !isDeepStrictEqual(readPolicy(state, owner), saved)
      ) {
        say(
          "계정이나 규칙이 바뀌어 저장하지 않았습니다. Naver Mail Kit 첫 화면에서 'AI 자동 승인 범위 설정'을 다시 열어 확인하세요.",
          'The account or rules changed. Nothing was saved. Reopen "Set AI auto-approval rules" in the Naver Mail Kit main menu.',
        );
        return;
      }
      if (active) setPolicy(state, draft, saved ?? null);
      else clearPolicy(state, owner, saved ?? null);
      say('자동 승인 설정을 저장했습니다.', 'Auto-approval settings saved.');
      return;
    } else say('0부터 6까지 숫자를 입력하세요.', 'Enter a number from 0 to 6.');
  }
}
