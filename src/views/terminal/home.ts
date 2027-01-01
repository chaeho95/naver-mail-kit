import { homedir } from 'node:os';
import { checkLocal } from '../../features/connect-agent/index.ts';
import {
  store,
  resumeApprovals,
  credentials,
  clearPolicy,
  approvals,
} from '../../features/local-mail/index.ts';
import { Usage } from '../../shared/lib/usage.ts';
import { linkAccount } from './link-account.ts';
import { mailbox } from './mailbox/menu.ts';
import { policyMenu } from './policy.ts';
import { type Ask, type Language, translate, say } from './prompts.ts';

export async function startMenu(
  launcher: string,
  ask: Ask,
  language?: Language,
  home = homedir(),
): Promise<void> {
  let lang = language;

  for (;;) {
    if (!lang) {
      const answer = await ask(
        '\nNaver Mail MCP\n1. 한국어    2. English    0. Exit\n언어 선택 / Language > ',
      );
      if (answer === '0') return;
      if (answer !== '1' && answer !== '2') continue;
      lang = answer === '1' ? 'ko' : 'en';
    }
    const t = translate(lang);
    say(
      t(
        '\nNaver Mail MCP • 첫 화면(홈)\n처음이라면 ‘이 컴퓨터에서 연결 검사’를 선택하세요. 검사에 성공하면 ‘AI 에이전트 연결하기’를 선택하세요.\n이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다.',
        '\nNaver Mail MCP • Main menu (Home)\nStart with “Test the local MCP server”. Once it passes, select “Connect an AI agent”.\nThis project does not provide a hosted MCP server or a shared endpoint.',
      ),
    );
    say(
      t(
        '6. AI 에이전트 연결하기\n7. 이 컴퓨터에서 연결 검사\n8. AI 자동 승인 범위 설정\n1. 연습 메일함 열기\n2. 네이버 메일 연결\n3. 내 네이버 메일 열기\n4. 이 컴퓨터에서 연결 해제\n5. 언어 변경 / Language\n0. 종료',
        '6. Connect an AI agent\n7. Test the local MCP server\n8. Set AI auto-approval rules\n1. Open practice mailbox\n2. Connect Naver Mail\n3. Open my Naver Mail\n4. Disconnect on this computer\n5. Language / 언어 변경\n0. Exit',
      ),
    );
    const action = await ask(t('번호를 입력하고 Enter > ', 'Type a number and press Enter > '));
    if (action === '0') return;
    if (action === '5') {
      lang = undefined;
      continue;
    }
    if (action === '7') {
      say(t('연습용 메일 서버를 검사하고 있습니다.', 'Testing the local server with sample mail.'));
      const ok = await checkLocal(launcher);
      say(
        ok
          ? t(
              '이 컴퓨터에서 연결 검사 성공. 도구 7개와 연습용 받은메일함을 확인했습니다. 이 창에서 ‘AI 에이전트 연결하기’를 선택한 다음 ‘연습 메일로 연결’을 선택하세요.',
              'Local check passed. Found 7 tools and the practice inbox. In this window, choose “Connect an AI agent”, then “Try sample mail”.',
            )
          : t(
              '연결 검사를 마치지 못했습니다. Naver Mail MCP를 다시 열고 ‘이 컴퓨터에서 연결 검사’를 선택하세요. 계속 실패하면 설치 가이드에서 운영체제에 맞는 설치 방법과 Node.js 버전을 확인하세요.',
              'Local check failed. Reopen Naver Mail MCP and choose “Test the local MCP server”. If it still fails, check the installation steps and Node.js version for your operating system in the guide.',
            ),
      );
      continue;
    }
    if (!['1', '2', '3', '4', '6', '8'].includes(action)) {
      say(t('0부터 8까지 숫자를 입력하세요.', 'Enter a number from 0 to 8.'));
      continue;
    }
    try {
      const state = store(home + '/.nmail-ip');
      if (action === '8') {
        await policyMenu(state, (label, hidden) => ask(label, hidden, true), lang);
        continue;
      }
      resumeApprovals(state);
      if (action === '6') {
        const source = await ask(
          t(
            'Naver Mail MCP • AI에 연결할 메일함 선택\n1. 연습 메일로 연결   2. 연결한 내 계정 사용   0. 돌아가기\n번호를 입력하고 Enter > ',
            'Naver Mail MCP • Choose the mailbox for your AI\n1. Try sample mail   2. Use my linked account   0. Back\nType a number and press Enter > ',
          ),
        );
        if (source === '2' && state.read('account.json') === undefined) {
          say(
            t(
              '실제 메일을 쓰려면 Naver Mail MCP 첫 화면에서 ‘네이버 메일 연결’을 선택해 계정을 등록하세요.',
              'First select “Connect Naver Mail” in the Naver Mail MCP main menu to link your Naver account.',
            ),
          );
          continue;
        }
        if (source === '1' || source === '2')
          await mailbox(
            state,
            source === '1' ? null : credentials(state),
            launcher,
            ask,
            lang,
            home,
            true,
          );
        else if (source && source !== '0')
          say(
            t(
              '‘연습 메일로 연결’ 또는 ‘연결한 내 계정 사용’ 앞의 번호를 입력하세요.',
              'Enter the number beside “Try sample mail” or “Use my linked account”.',
            ),
          );
        continue;
      }
      if (action === '1') await mailbox(state, null, launcher, ask, lang, home);
      if (action === '2') await linkAccount(state, ask, lang);
      if (action === '3' || action === '4') {
        if (state.read('account.json') === undefined) {
          say(
            t(
              '연결된 계정이 없습니다. Naver Mail MCP 첫 화면에서 ‘네이버 메일 연결’을 선택하세요.',
              'No account linked. Select “Connect Naver Mail” in the Naver Mail MCP main menu first.',
            ),
          );
          continue;
        }
        const user = credentials(state);
        if (action === '3') await mailbox(state, user, launcher, ask, lang, home);
        else {
          say(
            t(
              '메일 앱과 AI 연결을 먼저 종료하세요. 이 컴퓨터의 실계정 정보, 원격 키, 자동 승인 규칙과 대기 요청이 삭제됩니다. 네이버 메일은 그대로 남습니다.',
              'Close mail tools and AI connections first. This removes local credentials, remote keys, auto-approval rules and pending requests for the live account. Your mailbox stays intact.',
            ),
          );
          if (
            (await ask(
              t(
                '연결 해제는 1, 돌아가려면 Enter > ',
                'Press 1 to disconnect or Enter to go back > ',
              ),
            )) !== '1'
          )
            continue;
          if (credentials(state).id !== user.id) throw Error('STALE');
          clearPolicy(state, user.id);
          state.remove('naver-claims.json');
          const queue = approvals(state, user.id);
          for (const row of queue.pending()) queue.cancel(row.id);
          for (const file of ['naver-token.json', 'naver-review.json', 'account.json'])
            state.remove(file);
          say(
            t(
              '이 컴퓨터에서 연결 해제 완료. 네이버에서 앱 비밀번호도 삭제하세요. Vercel에 등록했다면 해당 환경 변수도 삭제하고 다시 배포하세요.',
              'Disconnected locally. Revoke the app password on Naver. If you used Vercel, remove its credentials and redeploy.',
            ),
          );
        }
      }
    } catch (e) {
      say(
        e instanceof Usage && (lang === 'ko' || !/[가-힣]/u.test(e.message))
          ? e.message
          : t(
              '이 컴퓨터의 폴더 접근 권한과 계정 설정을 확인하세요.',
              'Check your account and home folder permissions.',
            ),
      );
    }
  }
}
