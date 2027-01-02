import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { connectWorkspace } from '../../features/connect-agent/index.ts';
import { clientEntry } from '../../shared/config/server-info.ts';
import type { MailboxContext } from './mailbox/context.ts';
import { say, clean } from './prompts.ts';

export async function connect(
  { mode, t, pick, user }: MailboxContext,
  launcher: string,
  home: string,
) {
  say('\n[' + mode + '] ' + t('AI 에이전트 연결', 'Connect an AI agent'));
  say(
    t(
      '연결한 AI에 폴더명과 메일 내용이 전달될 수 있습니다. 비밀번호와 인증 코드는 채팅에 입력하지 마세요.',
      'Your AI may receive folder names and messages. Keep passwords and verification codes out of chat.',
    ),
  );
  const type = await pick([
    t('Antigravity CLI 전용 설정 만들기', 'Set up an Antigravity CLI workspace'),
    t(
      'Antigravity 앱, Claude Desktop 등 로컬 MCP 설정 보기',
      'Show local MCP settings for Antigravity app, Claude Desktop and others',
    ),
    t('ChatGPT Desktop 플러그인 연결 방법', 'How to install the ChatGPT Desktop plugin'),
    t(
      'Gemini, ChatGPT, Claude, Antigravity 원격 커넥터 추가',
      'Add a remote connector for Gemini, ChatGPT, Claude or Antigravity',
    ),
    ...(process.platform === 'linux' && process.env.WSL_DISTRO_NAME !== undefined
      ? [t('Windows 앱에서 WSL로 연결할 설정 보기', 'Connect a Windows app to WSL')]
      : []),
  ]);
  if (type < 0) return;
  if (type === 3) {
    say(
      t(
        "브라우저에서 Gemini를 열고 맞춤설정(Customize) → 커넥터(Connectors) → + 맞춤(+ Custom)을 누르고 주소를 붙여 넣으세요. 버튼이 없으면 기록(History)이 켜져 있는지 보고 설정(Settings) → 개인 인텔리전스(Personal Intelligence) → 연결된 앱(Connected Apps)도 확인하세요. Antigravity 앱은 Plugins → Installed → MCP Servers → Add MCP Server → + Custom입니다. MCP Servers가 없으면 Settings → General → Interface Layout을 Software Engineering으로 바꾸세요. 본인 서버의 HTTPS 주소를 입력하세요. Vercel에 배포했다면 '내 AI 연결'에서 MCP 주소를 복사하고 아래 안내에 따라 OAuth로 연결하세요.",
        'Open Gemini in a browser, click Customize → Connectors → + Custom and paste the address. If the button is missing, check that History is on and look at Settings → Personal Intelligence → Connected Apps. In the Antigravity app, use Plugins → Installed → MCP Servers → Add MCP Server → + Custom. If MCP Servers is missing, set Settings → General → Interface Layout to Software Engineering. Use your own HTTPS endpoint. For a Vercel deployment, copy the MCP address from your server and follow the OAuth steps in the guide below.',
      ),
    );

    say(
      'https://github.com/chaeho95/naver-mail-kit/blob/main/docs/' +
        t('CONNECT.ko.md', 'CONNECT.md'),
    );
    const receive =
      (process.platform === 'win32' ? 'nmail-mcp.cmd' : 'nmail-mcp') +
      ' receive' +
      (user ? ' --naver' : '');
    say(
      t(
        'Vercel에서 requires_local_import가 나오면 15분 안에 키를 만든 컴퓨터에서 직접 승인하세요. 터미널에서 ' +
          receive +
          '를 실행해 전달 코드를 가져오세요.',
        'For requires_local_import on Vercel, open a terminal on the computer that generated the key. Run ' +
          receive +
          ' to import the code. Review and approve within 15 minutes of issue.',
      ),
    );
  }
  if (type === 2 && process.platform === 'win32') {
    say(
      t(
        "Windows에서는 이 플러그인을 지원하지 않습니다. 이 메일함의 'AI 에이전트 연결'을 다시 열어 'Antigravity 앱, Claude Desktop 등 로컬 MCP 설정 보기' 또는 'Gemini, ChatGPT, Claude, Antigravity 원격 커넥터 추가'를 선택하세요.",
        'This plugin is unavailable on Windows. Reopen "Connect an AI agent" in this mailbox. Choose "Show local MCP settings for Antigravity app, Claude Desktop and others" or "Add a remote connector for Gemini, ChatGPT, Claude or Antigravity".',
      ),
    );
    return;
  }
  if (type === 2) {
    const filename = user ? 'NaverMail-Personal.zip' : 'NaverMail-Practice.zip';
    const plugin = join(dirname(launcher), '..', 'plugins', filename);
    const brew = ['/opt/homebrew', '/usr/local'].some(
      (prefix) => launcher === join(prefix, 'opt/naver-mail-mcp/libexec/dist/cli.js'),
    );
    if (brew) {
      say(
        t(
          "Homebrew가 플러그인 파일도 설치했습니다. Finder에서 Cmd+Shift+G를 누르고 아래 경로를 붙여 넣으세요. ChatGPT 웹의 플러그인에서 'ZIP 파일 추가'를 선택하고 이 파일만 올리세요. 이 Mac의 ChatGPT Desktop에서 사용하세요.",
          'Homebrew installed the plugin files. In Finder, press Cmd+Shift+G and paste the path below. In ChatGPT web Plugins, choose "Add ZIP file" and upload only this file. Use it in ChatGPT Desktop on this Mac.',
        ),
      );
      say(plugin);
    } else if (!launcher.startsWith(join(home, '.nmail-mcp-app') + '/') && existsSync(plugin)) {
      say(
        t(
          "ChatGPT 웹의 플러그인에서 'ZIP 파일 추가'를 누르고 아래 파일만 선택하세요. 이 컴퓨터의 ChatGPT Desktop에서 사용하세요. 앱은 PATH(명령을 찾는 폴더 목록)에서 nmail-mcp를 찾습니다. 연결이 안 되면 터미널에서 command -v nmail-mcp로 설치 경로를 확인하고 앱을 다시 여세요.",
          'In ChatGPT web Plugins, choose "Add ZIP file" and select only the file below. Use ChatGPT Desktop on this computer. The app looks for nmail-mcp on PATH, the list of command folders. If it cannot connect, check the installation path with command -v nmail-mcp in a terminal and reopen the app.',
        ),
      );
      say(clean(plugin));
    } else {
      say(
        t(
          '설치한 폴더의 plugins 폴더에서 아래 파일을 선택하세요. ChatGPT 웹의 플러그인에서 ZIP을 추가한 뒤 이 컴퓨터의 ChatGPT Desktop에서 사용하세요. 설치 폴더 전체를 올리지 마세요.',
          'After running the launcher, select the file below in its plugins folder. Use Add ZIP file in ChatGPT web Plugins, then run in ChatGPT Desktop on this computer. Never upload the entire installation folder.',
        ),
      );
      say(filename);
    }
  }
  if (type === 1 || type === 4) {
    let { command, args } = clientEntry(launcher, !!user, true);
    if (type === 4) {
      const distro = process.env.WSL_DISTRO_NAME;
      if (
        process.platform !== 'linux' ||
        !distro ||
        !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(distro)
      ) {
        say(
          t(
            "Windows에서는 'AI 에이전트 연결'을 다시 열어 'Antigravity 앱, Claude Desktop 등 로컬 MCP 설정 보기'를 선택하세요. WSL을 사용 중이면 Ubuntu에서 nmail-mcp start를 실행하고 배포판 이름을 확인하세요.",
            'On Windows reopen "Connect an AI agent" and choose "Show local MCP settings for Antigravity app, Claude Desktop and others". For WSL, run nmail-mcp start in Ubuntu and check the distribution name.',
          ),
        );
        return;
      }
      args = ['--distribution', distro, '--exec', command, ...args];
      command = 'wsl.exe';
    }
    say(
      t(
        'Antigravity 앱은 Plugins → Installed → MCP Servers → Copy Config File Path에서 가리키는 파일을 여세요. Claude Desktop은 Settings → Developer → Edit Config를 여세요. 기존 mcpServers가 있으면 naver-mail만 추가하세요. 저장 후 앱을 완전히 종료하고 다시 여세요.',
        'In the Antigravity app open the file from Plugins → Installed → MCP Servers → Copy Config File Path. In Claude Desktop open Settings → Developer → Edit Config. If mcpServers already exists, add only naver-mail. Save, quit and reopen the app.',
      ),
    );
    say(JSON.stringify({ mcpServers: { 'naver-mail': { command, args } } }, null, 2));
  }
  if (type === 0) {
    try {
      connectWorkspace(launcher, !!user, home);
    } catch {
      say(
        t(
          '기존 폴더나 설정을 바꾸지 않았습니다. 전용 폴더의 다른 파일이나 권한을 확인하세요.',
          'Existing settings were left intact. Check the workspace for other files or permission issues.',
        ),
      );
      return;
    }
    say(
      t(
        '새 터미널에서 다음 줄을 실행하세요. 열린 뒤 /mcp를 입력하면 도구 7개를 확인할 수 있습니다.',
        'Run this line in a new terminal. Then enter /mcp to check for seven tools.',
      ),
    );
    const workspace = user ? 'NaverMailPersonal' : 'NaverMailPractice';
    say(
      process.platform === 'win32'
        ? 'cd /d "%USERPROFILE%\\' + workspace + '" && agy'
        : 'cd "$HOME/' + workspace + '" && agy',
    );
  }
  say(
    t(
      '연결한 AI 대화창에 "현재 메일함을 확인하고 어떤 메일이 왔는지 알려 줘"라고 입력하세요. ' +
        (user
          ? '내 폴더 이름과 최근 메일이 보일 때만 진행하세요.'
          : "'오전 회의 일정' 같은 연습 메일이 보일 때만 진행하세요."),
      'In your AI chat, ask "Check my Naver mailbox and tell me what mail has arrived." ' +
        (user
          ? 'Continue only if you see your own folders and recent mail.'
          : 'Continue only if you see practice mail such as "오전 회의 일정" (Morning meeting).'),
    ),
  );
  say(
    t(
      'AI에게 이렇게 요청해 보세요. "받은메일함 최근 10건을 제목만 보고 분류해 줘. 옮기지 말고 먼저 목록을 보여 줘."',
      'Ask your AI "Group my 10 latest inbox messages by subject. Show me the list without moving anything."',
    ),
  );
  say(
    t(
      "pending_owner_approval은 승인 대기입니다. 요청 후 15분 안에 서버를 실행한 컴퓨터의 Naver Mail Kit 창에서 해당 메일함의 '승인 대기 및 되돌리기'를 선택하세요.",
      'For pending_owner_approval, open Naver Mail Kit on the server computer. Select "Review requests and undo" in the same mailbox within 15 minutes of the request.',
    ),
  );
  say(
    t(
      "자동 승인을 쓰려면 Naver Mail Kit 첫 화면의 'AI 자동 승인 범위 설정'에서 규칙을 저장하세요. AI가 autoApprove: true로 요청한 작업 중 규칙에 맞는 것만 실행됩니다.",
      'To opt in, select "Set AI auto-approval rules" in the Naver Mail Kit main menu. Only matching actions requested with autoApprove: true run automatically.',
    ),
  );
  say(
    t(
      'auto_executed는 이미 실행됐습니다. duplicate_blocked 또는 result_unknown이면 재시도하지 말고 메일함을 확인하세요.',
      'auto_executed means the action already ran. For duplicate_blocked or result_unknown, check your mailbox and do not retry.',
    ),
  );
}
