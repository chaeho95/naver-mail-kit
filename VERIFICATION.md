# 검증 범위 / Verification scope

[한국어 연결 안내](docs/CONNECT.ko.md) · [English setup](docs/CONNECT.md) · [Verify](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml) · [Windows](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/windows.yml) · [Mac Homebrew](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/macos.yml)

## 웹 연결 확인 / Verify your web connection

1. [운영 주소 설정](docs/HOSTING.ko.md#vercel)과 [패스키 등록](docs/NAVER.md#naver)을 마친 다음 본인 AI에서 [폴더만 확인](docs/CONNECT.ko.md#practice)하세요. `naver`와 `INBOX`가 보이는지 확인하세요. 이 확인은 실제 메일함에 접근합니다.
2. 변경 권한을 선택했다면 [발송 요청](docs/NAVER.md#approval) 한 건을 검토하고 **거절**하세요. 네이버에서 발송되지 않았는지 확인하세요. 연결 해제 후 새 대화에서는 이전 권한으로 폴더를 조회할 수 없어야 합니다.
3. [Set up Production](docs/HOSTING.md#vercel) and [register a passkey](docs/NAVER.en.md#naver). [Check folders](docs/CONNECT.md#practice) and verify `naver` and `INBOX`. This reads your real mailbox.
4. With requests enabled, review and **reject** one [proposed send](docs/NAVER.en.md#approval). Confirm no message was sent. Disconnect and verify that the former credentials cannot list folders.

## 자체 인증 검토 / Built-in authentication review

| 검사 / Test             | 확인 내용 / Coverage                                                                                                                               |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `test/owner.check.mjs`  | 설치 소유자와 OTP, 가상 인증기의 서명 및 복구, 기한과 시도 제한. Setup binding, email confirmation, virtual passkeys, expiry and recovery.         |
| `test/grants.check.mjs` | 실제 MCP SDK, 모의 AI 콜백, 자동 등록, PKCE, 동의, 재사용 차단, 권한 폐기. MCP SDK with simulated callbacks, DCR, S256, scope and token lifecycle. |
| `test/vault.check.mjs`  | Redis 명령 모형으로 암호문 변경, 동시 갱신과 만료를 확인합니다. Redis command double for tampering, concurrent updates and expiry.                 |
| `test/web.check.mjs`    | 출처, 쿠키, 미리보기 확인값, 중복 승인과 불명확한 발송 결과. Origin, cookies, review receipts, duplicate approval and uncertain outcomes.          |

**보안 알림 검증**은 `test/notices.check.mjs`, `test/owner.check.mjs`, `test/grants.check.mjs`에서 진행합니다. 본인 주소 고정, 확인 전 발송 차단, 인증 실패 합산, 토큰 재사용 차단, 중복 경보 억제와 SMTP 오류를 검사합니다. 보안 메일의 발송 서버 접수는 최종 도착을 보장하지 않습니다.

**Notification tests** cover recipient binding, verified enrollment, aggregated failures, replay revocation, duplicate suppression and SMTP errors. Mail server acceptance does not guarantee inbox delivery.

추가로 격리된 Redis 7.4.12에서 동시 처리와 개별 만료를 확인했습니다. Chromium의 가상 인증기로 가입, 로그인, 권한 선택, 발송 요청 거절, 연결 해제와 복구를 확인했습니다. 외부 AI와 네이버 통신은 모의 처리했습니다. Vercel 운영 배포, Upstash REST와 실계정 연동은 별도 검증이 필요합니다.

Additional offline checks used an isolated Redis 7.4.12 server and Chromium with a virtual authenticator. The mail provider and external AI were simulated. These checks do not certify a production Vercel deployment, Upstash REST service, live Naver account or AI account integration.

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

웹의 조회 권한은 메일함과 최근 제목, 제목 분류 및 평문 일부를 포함합니다. 선택 권한을 켜면 이동, 읽음 변경과 발송을 요청할 수 있습니다. 실행 전 웹에서 본인이 승인하세요. 실행한 작업은 해당 웹 화면에서 되돌릴 수 없습니다.

Web read permission includes folders, recent subjects, grouping and plain-text excerpts. The optional scope queues moves, read status changes and sends for owner approval. The web page does not undo completed actions.

**지원 범위 밖** · 여러 폴더를 한 번에 검색하거나 폴더를 생성·삭제하는 기능, 예약된 자동 분류, 장기 이력, 첨부파일 발송은 제공하지 않습니다. 자동 승인 규칙은 AI가 요청한 작업을 확인하며 백그라운드에서 메일함을 감시하지 않습니다.

**Outside the current scope** · Cross-folder searches, folder creation or deletion, scheduled sorting, long-term history and outgoing attachments. Approval rules check actions requested by your AI. They do not monitor the inbox in the background.
