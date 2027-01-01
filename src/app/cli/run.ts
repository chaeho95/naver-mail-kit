import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { copyFileSync, constants } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readMail } from '../../entities/mailbox/index.ts';
import { clientEntry } from '../../features/connect-agent/index.ts';
import { store, access, credentials, resumeApprovals } from '../../features/local-mail/index.ts';
import { Usage } from '../../shared/lib/usage.ts';
import { mailServer } from '../mcp/server.ts';
import { createCloudKey } from './cloud-key.ts';
import { type Language, parseLanguage, help, englishError } from './messages.ts';
import { serve } from './network.ts';
import { parseOptions } from './options.ts';
import { reviewCommand } from './review.ts';
import { interactive, terminal, ask } from './terminal.ts';

let language: Language | undefined;
const text = (ko: string, en: string) => (language === 'en' ? en : ko);
async function main(entry: string) {
  const launcher = fileURLToPath(entry);
  if (process.platform !== 'win32') process.umask(0o077);
  const parsed = parseLanguage(process.argv.slice(2), process.env.NMAIL_LANG);
  language = parsed.language;
  const [command = interactive() ? 'start' : 'help', ...args] = parsed.rest;
  if (['help', '--help', '-h'].includes(command)) return console.log(help[language ?? 'ko']);
  const values = parseOptions(command, args);
  if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') throw new Usage('TLS 검증을 활성화하세요.');
  if (command === 'site') {
    try {
      copyFileSync(new URL('../index.html', entry), 'index.html', constants.COPYFILE_EXCL);
    } catch {
      throw new Usage(
        text(
          '내보낼 수 없습니다. npm 설치본에서 쓰기 가능한 빈 폴더로 이동해 다시 실행하세요. 기존 파일은 덮어쓰지 않습니다.',
          'Use the installed package in an empty writable folder. Existing files are kept.',
        ),
      );
    }
    return console.log(text('안내 페이지를 저장했습니다.', 'Saved the setup guide.'), 'index.html');
  }
  if (command === 'cloud-key') return createCloudKey(values, text);
  if (command === 'config') {
    const entry = clientEntry(launcher, !!values.naver, !!values.write);
    return console.log(JSON.stringify({ mcpServers: { 'naver-mail': entry } }, null, 2));
  }
  if (command === 'start' || command === 'account') {
    terminal();
    const { startMenu, linkAccount } = await import('../../views/terminal/index.ts');
    if (command === 'start') return startMenu(launcher, ask, language);
    return linkAccount(store(), ask, language ?? 'ko');
  }
  if (command === 'revoke') {
    access(store(), '', values.naver ? 'naver' : 'demo').revoke();
    return console.log(
      text('해당 모드의 원격 키를 폐기했습니다.', 'The remote key for this mode has been revoked.'),
    );
  }
  const user = values.naver ? credentials(store()) : null;

  const owner = user?.id ?? 'demo';
  const flow = values.write ? { state: store(), owner } : undefined;
  if (flow && (command === 'stdio' || command === 'up')) resumeApprovals(flow.state);
  if (command === 'stdio') return mailServer(user, flow).connect(new StdioServerTransport());
  if (['pending', 'review', 'cancel', 'receive', 'compose'].includes(command))
    return reviewCommand(command, values, user, owner, text);
  if (command === 'check') {
    await readMail(user, 'list_folders').catch(() => {
      throw new Usage('폴더 조회 실패. IMAP과 계정 설정을 확인하세요.');
    });
    return console.log(
      (user ? text('네이버', 'Naver') : text('합성 데이터', 'Practice mailbox')) +
        text(
          ' 폴더 조회 성공. 내용은 출력하지 않았습니다.',
          ' folder check passed. No mail content was displayed.',
        ),
    );
  }
  return serve(command, values, user, flow, language, text);
}
// 원본 예외에는 사용자가 입력한 인자나 서버 응답이 포함될 수 있다.
function errorMessage(error: unknown) {
  if (error instanceof Usage) return error.message;
  const code = error instanceof Error && 'code' in error ? error.code : undefined;
  switch (code) {
    case 'ERR_PARSE_ARGS_UNKNOWN_OPTION':
    case 'ERR_PARSE_ARGS_UNEXPECTED_POSITIONAL':
      return '지원하지 않는 옵션이나 인자가 있습니다. nmail-mcp help를 확인하세요.';
    case 'ERR_PARSE_ARGS_INVALID_OPTION_VALUE':
      return '옵션 값이 누락되었거나 잘못되었습니다. nmail-mcp help를 확인하세요.';
    case 'EACCES':
      return '포트 또는 파일 권한을 확인하세요. 일반 사용자용 포트를 권장합니다.';
    case 'EADDRINUSE':
      return '이미 사용 중인 포트입니다. 다른 포트를 선택하세요.';
    case 'EADDRNOTAVAIL':
      return '이 컴퓨터의 LAN 주소를 확인하세요.';
    default:
      return '실행에 실패했습니다. 로컬 파일 권한과 네트워크 설정을 확인하세요.';
  }
}

export function runCli(entry: string) {
  return main(entry).catch((error: unknown) => {
    const message = errorMessage(error);
    const translated = error instanceof Usage && !/[가-힣]/u.test(message);
    console.error(language === 'en' && !translated ? englishError(message) : message);
    process.exitCode = 1;
  });
}
