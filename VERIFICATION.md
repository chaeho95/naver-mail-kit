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

웹에서는 선택한 폴더의 과거 메일까지 100통씩 분류합니다. 자동 승인은 기본으로 꺼져 있습니다. 이동과 읽음 상태는 한 폴더에서 최대 100통, 발송은 수신자 한 명에게 한 통씩 요청합니다. 소유자가 사전에 허용한 범위를 벗어난 자동 요청은 실행되지 않습니다. 웹에는 실행 취소 기능이 없습니다.

Web scans reach older messages in pages of up to 100. Automatic approval is off by default. Move or change read status for up to 100 messages from one folder, or send one message to one recipient. Automatic requests outside the configured scope stop. There is no web undo.

**지원 범위 밖** · 여러 폴더를 한 번에 검색하거나 폴더를 생성·삭제하는 기능, 예약된 자동 분류, 장기 이력, 첨부파일 발송은 제공하지 않습니다. 자동 승인 규칙은 AI가 요청한 작업을 확인하며 백그라운드에서 메일함을 감시하지 않습니다.

**Outside the current scope** · Cross-folder searches, folder creation or deletion, scheduled sorting, long-term history and outgoing attachments. Approval rules check actions requested by your AI. They do not monitor the inbox in the background.

## 10,100통 처리 시험 / 10,100-message workload

로컬 Redis 7.4.12와 내장 OAuth를 사용했습니다. 모의 메일 10,100통의 UID 사이에 빈 번호를 두고 한 분류로 설정했습니다. 한 번에 100통씩 본문 없이 분류하고 같은 폴더로 이동했습니다. 두 경우 모두 101묶음으로 끝났고 원본에 남은 메일과 중복 이동은 각각 0통이었습니다.

An isolated Redis 7.4.12 instance backed the built-in OAuth and web handlers. Simulated mail used sparse UIDs, one category and one destination. Both runs finished in 101 batches with no duplicates and no messages left in the source folder.

| 처리 방법 / Workflow                                           | HTTP 요청 / Requests | IMAP 연결 / Sessions | Redis 명령 / Commands | 월 50만 회 기준 / Share |
| -------------------------------------------------------------- | -------------------: | -------------------: | --------------------: | ----------------------: |
| 101묶음 직접 승인 / All manual                                 |                  707 |                  303 |                 5,460 |                  1.092% |
| 100묶음 자동 승인 후 1묶음 직접 승인 / 100 automatic, 1 manual |                  207 |                  203 |                 2,857 |                 0.5714% |

- `organize_page`에 `compact=true`를 써서 분류한 메일 번호만 받았습니다. 조회에 16회, `prepare_batch`에 12회가 듭니다. 직접 승인 시 상태, 연결과 대기 목록을 불러오는 데 14회, 미리보기 4회, 실행 8회가 더 듭니다.
- 자동 28회와 직접 54회는 각각 100통 한 묶음 기준입니다. 직접 승인 시험은 16묶음, 혼합 시험은 32묶음마다 60.5초 쉬었습니다. 분당 제한을 새로 시작하는 만료 설정 6회와 3회를 각각 포함했습니다. 20묶음씩 빠르게 직접 승인한 별도 시험은 요청 제한에 걸렸습니다.
- Redis 명령 통계와 앱 집계를 대조했습니다. 표는 첫 분류부터 마지막 이동까지입니다. 초기 인증, 규칙 설정, 집계 확인까지 포함한 격리 시험 전체는 각각 5,505회와 2,910회였습니다. SMTP 알림, AI의 추가 도구 호출, 토큰 갱신, 작업 종료 표시, 충돌에 따른 재조회는 표에서 제외했습니다.
- 실제 AI 응답 시간, Vercel CPU, Upstash 대시보드 사용량과 네이버 속도 제한은 측정하지 않았습니다. 폴더가 여러 개이거나 각 묶음이 작으면 요청 수가 늘어납니다. 서버에 IMAP MOVE가 없으면 이동을 중단합니다. 불확실한 결과는 네이버에서 확인하세요.

Each compact page used 16 commands and each batch request used 12. Manual review added 14 to load the dashboard, 4 to preview and 8 to execute. The test paused for 60.5 seconds every 16 manual or 32 mixed batches. The table includes six or three rate-window expirations. The app meter agreed with Redis command statistics. The complete isolated runs including setup and meter checks used 5,505 and 2,910 commands respectively.

The table spans the first scan through the last move. It excludes setup, SMTP alerts, extra AI calls, token refresh, clearing the checkpoint and conflict retries. We did not measure live AI latency, Vercel CPU, Upstash dashboard totals or Naver limits. Smaller groups and multiple destinations cost more. Moves require native IMAP MOVE support. Check the mailbox after uncertain outcomes.

### 회귀 검사 / Regression tests

`node --test test/bulk-imap.check.mjs test/grants.check.mjs test/organize.check.mjs test/vault.check.mjs`

- `test/bulk-imap.check.mjs`는 UID 누락, 새 메일 도착, UIDVALIDITY 변경과 부분 응답을 확인합니다. It checks UID gaps, new arrivals, UIDVALIDITY changes and partial results.
- `test/grants.check.mjs`는 메모리 저장소와 MCP SDK로 1만 통 한도 초과 거절과 마지막 직접 승인을 재현합니다. The SDK test adds a denied action and an explicit finish call. It uses an in-memory vault and does not reproduce the separate Redis measurement.
- `test/organize.check.mjs`와 `test/vault.check.mjs`는 권한, 만료, 중단 후 재개, 중복 방지, 암호화와 사용량을 확인합니다. They cover scope, expiry, resumption, duplicate handling, encryption and metering.

[Upstash 명령 집계 / Command billing](https://upstash.com/docs/redis/overall/billing) | [Vercel Hobby](https://vercel.com/docs/plans/hobby) | [IMAP MOVE](https://www.rfc-editor.org/rfc/rfc6851)
