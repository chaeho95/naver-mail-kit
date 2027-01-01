# 검증 범위 / Verification scope

[한국어 연결 안내](docs/CONNECT.ko.md) · [English setup](docs/CONNECT.md) · [Verify](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml) · [Windows](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/windows.yml) · [Mac Homebrew](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/macos.yml)

## 웹 연결 확인 / Verify your web connection

1. [웹 가이드](https://chaeho95.github.io/naver-mail-mcp/#ko/overview)에서 쓰는 AI를 선택하고 본인 Vercel 프로젝트의 연습 서버를 연결합니다. [연습 요청](docs/CONNECT.ko.md#practice)에서 실제 도구 실행 결과에 `demo`와 `INBOX`가 있는지 확인합니다.
2. 이동과 발송을 시험하려면 [승인 절차](docs/NAVER.md#approval)를 따릅니다. Vercel에서 전달 코드를 받는 것만으로는 실행되지 않습니다.

3. Choose your AI in the [web guide](https://chaeho95.github.io/naver-mail-mcp/#en/overview) and connect your Vercel deployment in practice mode. Check for `demo` and `INBOX` in the actual tool result using the [practice prompts](docs/CONNECT.md#practice).
4. To try moving and sending, follow the [approval steps](docs/NAVER.en.md#approval). Receiving a Vercel handoff code alone does not execute an action.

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
