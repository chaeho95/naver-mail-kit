# 검증 범위 / Verification scope

[한국어 연결 안내](docs/CONNECT.ko.md) · [English setup](docs/CONNECT.md) · [Verify](https://github.com/chaeho95/naver-agent-kit/actions/workflows/ci.yml) · [Windows](https://github.com/chaeho95/naver-agent-kit/actions/workflows/windows.yml) · [Mac Homebrew](https://github.com/chaeho95/naver-agent-kit/actions/workflows/macos.yml)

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
| Mac · Homebrew            | 공개 저장소에서 설치하고 도구 9개, 연습 메일, 플러그인과 가이드를 확인합니다. Install from the public tap and test practice mail, nine tools, plugins and guide export.                                                                 |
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

웹에서 전체 정리는 한 번 요청하고 한 번 승인합니다. 직접 고르는 이동과 읽음 상태 변경은 한 폴더에서 최대 100통씩, 새 메일은 수신자 한 명에게 한 통씩 요청할 수 있습니다. 발송, 읽음 변경, 삭제는 전체 정리에 포함되지 않습니다. 기존 이동을 되돌리는 기능, 새 폴더 만들기, 받은메일함 상시 감시, 첨부파일 발송은 제공하지 않습니다.

Web users can approve one background pass. Interactive moves and read-status changes cover up to 100 messages from one folder. A send goes to a single recipient. Background sorting only moves mail. The project has no web undo, folder creation, continuous inbox monitoring or outgoing attachments.

## 일정 파일과 지도 링크 / Calendar files and map links

`node --test test/planning.check.mjs`

두 도구에는 CalDAV 설정이나 네이버 클라우드 가입이 필요 없습니다. 입력과 결과가 AI 대화에 포함될 수 있으므로 확인한 일정과 장소만 전달하세요. 메일에서 정보를 찾으려면 별도로 메일 조회 권한이 필요합니다.

- `make_calendar_file`은 시간대가 명시된 일정 한 건을 메모리에서 `event.ics`로 만듭니다. 파일을 저장한 뒤 PC 네이버 캘린더에서 [가져오기](https://help.naver.com/service/5620/contents/18399?lang=ko&osType=PC)를 완료해야 등록됩니다.
- `make_map_link`는 검색어와 지도 앱 링크를 만듭니다. 직접 열면 검색어가 네이버 지도에 전달됩니다. 열리지 않으면 검색어를 복사해 사용하세요.

MCP SDK로 시간대와 줄바꿈 처리, 잘못된 입력 거부, 링크 인코딩, 파일과 네트워크 접근 여부를 검사합니다. ChatGPT 등 실제 AI 앱에서 첨부 리소스를 저장하거나 링크를 열 수 있는지, 실제 일정 가져오기가 되는지는 검증하지 않았습니다.

Neither helper requires CalDAV or a Naver Cloud account. Only supply confirmed details since inputs and results may appear in chat. Reading mail requires separate permission. Import the single `event.ics` from `make_calendar_file` yourself in Naver Calendar on the web. Opening the `make_map_link` result sends the query to Naver Map. Copy the query if the link does not open.

The in-memory SDK tests cover time zones, line folding, invalid input, URL encoding and checks for file or network access. Saving embedded resources in ChatGPT or other clients, opening app links and importing real events remain unverified.

## 한 번 승인하는 전체 정리 시험 / Background workload

**아래는 모의 부하 시험입니다. 무료 사용 보장이나 실제 처리 속도를 뜻하지 않습니다.** 사용자 가이드는 별도로 여유를 둔 월 예상 범위만 제시합니다.

| 시험용 메일 수 / Messages         | 작업 전달 / Deliveries | Redis 명령 / Commands | Redis 요청과 응답 / JSON bytes | 결과 / Result                           |
| --------------------------------- | ---------------------: | --------------------: | -----------------------------: | --------------------------------------- |
| 5,000                             |                     50 |                 6,142 |                      7,517,002 | 전체 이동 / all moved                   |
| 20,000                            |                    200 |                24,461 |                     30,415,120 | 전체 이동 / all moved                   |
| 100,000                           |                  1,000 |               122,161 |                    153,456,893 | 전체 이동 / all moved                   |
| 100,000 중간 장애 / interruptions |                  1,002 |               122,198 |                    153,551,947 | 99,983 확인, 17 미확인 / 17 unconfirmed |

- 로컬 Redis 7.4.12에서 실제 암호화와 Lua 스크립트를 사용했습니다. 한 원본에서 100통씩 여섯 분류를 각기 다른 폴더로 옮겼습니다. 메일, 대기열 전달, 완료 알림은 모의로 처리했습니다. 대기 시간을 가상 시계로 앞당기고 분당 한도는 같은 길이의 별도 시간 구간으로 재현했습니다.
- 계획 생성과 승인부터 결과 알림 상태 기록까지 집계했습니다. 정상 10만 통 시험의 앱 집계와 Redis 명령 통계는 준비와 확인을 포함해 모두 122,180회였습니다. 전송량은 REST 형식으로 직렬화한 본문만 합산했습니다. 헤더, 암호화 통신, IMAP 트래픽은 제외했습니다.
- 10만 통 정상 시험은 모의 이동 6,000회에서 대상 누락과 중복이 없었습니다. 분류 결과는 규칙별로 작성한 제목과 대조했습니다. 실제 메일 분류 정확도는 측정하지 않았습니다. 가상 시계에서 작업 사이의 지연만 합하면 7,996초입니다. 외부 서비스 응답 시간은 별도입니다.
- 오류 시험에서는 조회 중 한 번, 이동 직후 응답이 오기 전에 한 번 중단했습니다. 누락된 응답을 성공으로 계산하지 않았습니다. 영향을 받은 17통을 다시 옮기지 않고 나머지를 처리했습니다. 모의 서버에서 중복 이동은 없었습니다.
- Vercel Hobby의 실제 CPU와 메모리, 배포된 큐의 전달, Upstash 청구량, 네이버 연결 제한, 유료 AI 계정 조건은 별도 확인이 필요합니다. 예를 들어 첫 1,000회 호출이 평균 CPU 5초를 쓴다는 가정에서 약 1.39 CPU시간입니다. 평균 14.4초면 4 CPU시간을 모두 쓰므로 단순히 메일 수만으로 무료 여부를 판단할 수 없습니다.

These are local synthetic measurements. One source was sorted into six destinations with a page size of 100. Real Redis 7.4.12 ran the production Lua and encrypted state operations. The queue, mail and notification providers were simulated. Accelerated time used independent 60-second quota windows. Totals span plan creation through completion notification status. JSON sizes exclude headers, transport overhead and IMAP. The 100,000-message control had 6,000 simulated moves and no skipped or repeated UIDs. The interrupted run lost a read and a move response, resumed, and left 17 results unconfirmed without replaying the move. This does not measure live speed, classification quality or a guaranteed free allowance.

### 중단과 보안 / Recovery and security

`node --test test/background-sort.check.mjs test/sort-bounds.check.mjs test/queue-transport.check.mjs`

- `prepare_sort`는 한 번에 계획 한 건만 만들고 최초 요청의 UIDNEXT, UIDVALIDITY와 폴더 이름을 기록합니다. 15분 안에 소유자가 승인해야 합니다. 실행 기한은 최초 승인 후 최대 7일입니다. 대화와 로그인은 종료해도 됩니다. 승인한 뒤 폴더 이름을 바꾸거나 같은 이름으로 다시 만들지 마세요.
- 대기열에는 서명된 작업 번호만 전달합니다. 새 묶음마다 실행 권한을 한 작업자가 차지하고, 이동 직전에 취소와 만료를 다시 확인합니다. 진행 중인 작업자 종료, 큐 전달 중복, 조회 재시도, 연결 해제, 예상 사용량에 따른 중지, 패스키 재인증과 알림 중복 방지를 검사했습니다. 일시적인 메일 오류가 다섯 번 계속되면 직접 확인 후 재개해야 합니다.
- The queue receives a signed identifier. The vault holds a single time-limited plan and the current batch. Only owner approval can start a run. Tests cover replay, stale leases, cancellation, expiry, interrupted handoffs, ambiguous results and budget stops. A submitted move can finish after cancellation. Keep folder names and the original deployment unchanged during a run.

[Queue delivery](https://vercel.com/docs/queues/concepts) | [Queue pricing](https://vercel.com/docs/queues/pricing) | [Function limits](https://vercel.com/docs/functions/limitations)

## 기존 대화형 10,100통 처리 시험 / Interactive 10,100-message workload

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
