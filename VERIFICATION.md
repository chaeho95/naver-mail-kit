# 검증 범위 / Verification scope

[한국어 연결 안내](docs/CONNECT.ko.md) · [English setup](docs/CONNECT.md) · [Verify](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml) · [Windows](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/windows.yml) · [Mac Homebrew](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/macos.yml)

## 내 AI에서 직접 확인하기

1. [설치 안내](docs/START.ko.md)를 따라 컴퓨터에서 **Naver Mail MCP**를 엽니다. 창에 언어 선택이 보이면 **한국어**를 고르세요. 각 메뉴 이름 앞의 숫자를 입력한 뒤 Enter를 누르면 됩니다.
2. 첫 화면에서 **이 컴퓨터에서 연결 검사**를 선택합니다. 도구 7개와 연습용 받은메일함이 확인되면 다음 단계로 넘어갑니다.
3. 같은 창에서 **AI 에이전트 연결하기**를 엽니다. **연습 메일로 연결**을 선택한 다음 [사용하는 AI 앱](docs/CONNECT.ko.md)에 맞게 설정하세요.
4. **연결한 AI의 대화창**에 “`list_folders`로 mode와 폴더 이름만 보여 줘”라고 입력합니다. 실제 도구 호출 결과에서 `demo`와 `INBOX`를 확인하세요.
5. [제목 분류와 이동](docs/CONNECT.ko.md#practice)을 연습합니다. 승인 대기 중이면 Naver Mail MCP의 **연습 메일함 열기**에서 **승인 대기 및 되돌리기**를 선택하세요. 자동 승인은 첫 화면의 **AI 자동 승인 범위 설정**에서 연습과 실계정에 따로 지정할 수 있습니다.

## Check your AI connection

1. Follow the [installation guide](docs/START.md) to open **Naver Mail MCP** on your computer. Choose **English** if prompted. Type the number beside each menu item and press Enter.
2. Select **Test the local MCP server** in the main menu. Check that it finds seven tools and the practice inbox.
3. In the same window, open **Connect an AI agent**. Select **Try sample mail**, then follow the [steps for your AI app](docs/CONNECT.md).
4. In **your connected AI chat**, ask “Call `list_folders` and show only the mode and folder names.” Check the actual tool result for `demo` and `INBOX`.
5. Try [sorting and moving practice mail](docs/CONNECT.md#practice). For pending requests, select **Open practice mailbox** in Naver Mail MCP, then **Review requests and undo**. You can also choose **Set AI auto-approval rules** in the main menu to configure practice and live mail separately.

## 자동 검사 / Automated checks

각 커밋의 실행 결과는 위 GitHub Actions에서 확인하세요. Check the linked workflow runs for the exact commit you plan to use.

| 범위 / Scope              | 확인 항목 / What is checked                                                                                                                                                                                                             |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Verify · Ubuntu           | 로컬 MCP 클라이언트와 서버, 모의 메일, 승인과 재시작, 패키지, 플러그인. Local MCP client and server, simulated mail, approvals, restart, packaging and plugin tests.                                                                    |
| Mac · Homebrew            | 공개 저장소에서 설치하고 도구 7개, 연습 메일, 플러그인과 가이드를 확인합니다. Install from the public tap and test practice mail, seven tools, plugins and guide export.                                                                |
| Windows · windows-2025    | Windows Node.js와 npm으로 전역 설치, 연습 메일과 파일 권한 확인. Native Windows installation, practice mail and file permissions.                                                                                                       |
| 별도 확인 / Manual checks | 개인 기기의 설치와 AI 앱 로그인, 실제 네이버 IMAP/SMTP, 공인 IP 인증서 발급, Vercel과 OAuth 연결. Device setup, AI app sign-in, live Naver IMAP/SMTP, public IP certificate issuance, Vercel and OAuth sign-in require separate checks. |

**개발자용 재현 명령 / Developer commands** · Linux, Node.js `.nvmrc`, pnpm `package.json`

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm run starter
```

실제 계정이나 비밀값을 테스트에 사용하지 마세요. Use synthetic data only. Keep credentials out of tests and logs.

## 현재 기능 / Current capabilities

조회 전용 연결은 메일함과 최근 제목을 확인합니다. 전체 연결은 제목 기준 분류, 메일 한 통의 평문 확인, 한 건씩 이동, 읽음 상태 변경, 수신자 한 명에게 보내기를 지원합니다. 이동과 읽음 변경은 복구 요청이 있는 경우에 되돌릴 수 있습니다. 실제 발송은 취소할 수 없습니다.

Read-only connections show folders and recent subjects. Full connections add subject grouping, plain-text excerpts, moves and read status changes one message at a time, and sending to a single recipient. Undo is available for eligible moves and read status changes. A sent message cannot be recalled.

**지원 범위 밖** · 여러 폴더를 한 번에 검색하거나 폴더를 생성·삭제하는 기능, 예약된 자동 분류, 장기 이력, 첨부파일 발송은 제공하지 않습니다. 자동 승인 규칙은 AI가 요청한 작업을 확인하며 백그라운드에서 메일함을 감시하지 않습니다.

**Outside the current scope** · Cross-folder searches, folder creation or deletion, scheduled sorting, long-term history and outgoing attachments. Approval rules check actions requested by your AI. They do not monitor the inbox in the background.
