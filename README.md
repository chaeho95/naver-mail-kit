**한국어** | [English](./README.en.md) | [사용 가이드](https://chaeho95.github.io/naver-mail-mcp/#ko/overview) | [설치](https://chaeho95.github.io/naver-mail-mcp/#ko/install) | [도움말](https://chaeho95.github.io/naver-mail-mcp/#ko/help)

[![Naver Mail MCP](docs/assets/mail.svg)](https://chaeho95.github.io/naver-mail-mcp/#ko/overview)

[![MIT](https://img.shields.io/badge/license-MIT-116b59)](LICENSE)
[![Version 0.3.0-preview.6](https://img.shields.io/badge/version-0.3.0--preview.6-116b59)](https://github.com/chaeho95/naver-mail-mcp/releases/tag/v0.3.0-preview.6)
[![Node.js 24 and 26 LTS](https://img.shields.io/badge/Node.js-24%20%7C%2026%20LTS-397643)](https://nodejs.org/en/download)
[![Verify](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml)
[![Pages](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/pages.yml/badge.svg?branch=main)](https://chaeho95.github.io/naver-mail-mcp/#ko/overview)

**내가 쓰는 AI에 네이버 메일을 연결하세요.** 메일을 읽고 분류한 뒤, 선택한 메일을 옮기거나 읽음 상태를 바꾸고 새 메일을 보낼 수 있습니다.

> “최근 메일 30통을 제목만 보고 업무, 배송, 광고로 나눠 줘. 애매한 건 따로 보여 주고 아직 옮기지 마.”

## [어떤 AI를 쓰시나요?](https://chaeho95.github.io/naver-mail-mcp/#ko/connect)

| AI                   | 컴퓨터에 설치한 앱                                                                               | 웹                                                                       | [터미널에서 연결](https://chaeho95.github.io/naver-mail-mcp/#ko/cli)                   |
| -------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| ChatGPT              | [Desktop 플러그인](https://chaeho95.github.io/naver-mail-mcp/#ko/chatgpt-desktop) (Windows 제외) | [웹 플러그인](https://chaeho95.github.io/naver-mail-mcp/#ko/chatgpt-web) | —                                                                                      |
| Claude               | [Desktop](https://chaeho95.github.io/naver-mail-mcp/#ko/claude-desktop)                          | [웹 커넥터](https://chaeho95.github.io/naver-mail-mcp/#ko/claude-web)    | [Claude Code](https://chaeho95.github.io/naver-mail-mcp/#ko/claude-code)               |
| Gemini · Antigravity | [Antigravity 앱](https://chaeho95.github.io/naver-mail-mcp/#ko/antigravity-app)                  | [Gemini 웹](https://chaeho95.github.io/naver-mail-mcp/#ko/gemini-web)    | [Antigravity CLI (agy)](https://chaeho95.github.io/naver-mail-mcp/#ko/antigravity-cli) |
| Codex                | —                                                                                                | —                                                                        | [Codex CLI](https://chaeho95.github.io/naver-mail-mcp/#ko/codex-cli)                   |

**공용 MCP 서버나 접속 주소를 제공하지 않습니다.** 내 PC에서 연결하면 도메인이 필요 없습니다. [웹 연결](https://chaeho95.github.io/naver-mail-mcp/#ko/web)은 본인 [Vercel 주소](https://chaeho95.github.io/naver-mail-mcp/#ko/vercel) 또는 [공인 IP와 HTTPS](https://chaeho95.github.io/naver-mail-mcp/#ko/ip)를 씁니다. GitHub Pages는 안내 전용입니다.

## 내 컴퓨터에 설치하기

- **[Mac · Homebrew](https://chaeho95.github.io/naver-mail-mcp/#ko/mac)** — 터미널에 아래 한 줄을 붙여 넣고 Return을 누르세요. 다음부터는 `nmail-mcp start`만 실행하세요.

  ```sh
  brew tap chaeho95/naver-mail-mcp https://github.com/chaeho95/naver-mail-mcp.git && brew install chaeho95/naver-mail-mcp/naver-mail-mcp && nmail-mcp start --lang ko
  ```

- **[Windows](https://chaeho95.github.io/naver-mail-mcp/#ko/windows)** — [Node.js LTS](https://nodejs.org/en/download)를 설치한 뒤 [시작 파일 받기](https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/NaverMail-Start-0.3.0-preview.6.zip)를 누르세요. 압축을 풀고 **`start.cmd`** 를 두 번 클릭하세요.
- **[Linux](https://chaeho95.github.io/naver-mail-mcp/#ko/linux)** — [Node.js LTS](https://nodejs.org/en/download)를 설치한 뒤 [시작 파일](https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/NaverMail-Start-0.3.0-preview.6.zip)의 압축을 풀고 그 폴더에서 `bash start.sh`를 실행하세요.

[설치 문서](docs/START.ko.md) · [npm으로 실행](https://chaeho95.github.io/naver-mail-mcp/#ko/npm) — npm 게시 전에는 시작 파일에 포함된 `installer.tgz`를 사용합니다.

## AI 대화창에서 확인하기

1. **Naver Mail MCP가 열린 창**에서 **AI 에이전트 연결하기** 옆의 숫자를 입력하고 Enter를 누르세요.
2. 다음 화면에서 **연습 메일로 연결**을 선택하세요. 위 표에서 사용하는 앱을 눌러 설정을 마치세요.
3. **AI 대화창**에서 “네이버 메일의 `list_folders`를 실행해 모드와 폴더 이름을 보여 줘”라고 요청하세요. [결과에 `demo`와 `INBOX`가 보이면 연결 성공입니다.](https://chaeho95.github.io/naver-mail-mcp/#ko/verify)

[제목 분류](https://chaeho95.github.io/naver-mail-mcp/#ko/practice)와 [이동·발송](https://chaeho95.github.io/naver-mail-mcp/#ko/approve)을 연습한 뒤 [네이버 계정을 연결](https://chaeho95.github.io/naver-mail-mcp/#ko/naver)하세요.

**승인은 직접 하는 것이 기본입니다.** 메일 프로그램에서 사용 중인 메일함을 열고 **승인 대기 및 되돌리기**에서 15분 안에 확인하세요. [AI 자동 승인 범위 설정](https://chaeho95.github.io/naver-mail-mcp/#ko/review)에서는 이동할 폴더 쌍, 읽음 상태를 바꿀 폴더, 받을 주소를 따로 허용합니다. Vercel은 직접 승인만 지원합니다.

[암호화와 재시작](https://chaeho95.github.io/naver-mail-mcp/#ko/local-storage) · [권한과 운영](docs/ADVANCED.ko.md) · [검증 범위](VERIFICATION.md) · [MIT 라이선스](LICENSE)
