# 검증 범위 / Verification scope

[한국어 연결 안내](docs/CONNECT.ko.md) | [English setup](docs/CONNECT.md) | [Verify](https://github.com/chaeho95/naver-mail-kit/actions/workflows/ci.yml) | [Release](https://github.com/chaeho95/naver-mail-kit/actions/workflows/release.yml)

## 연결 확인 / Verify your connection

1. [운영 주소 설정](docs/HOSTING.ko.md#vercel)과 [패스키 등록](docs/NAVER.md#naver)을 마친 다음 본인 AI에 [어떤 메일이 왔는지 물어보세요](docs/CONNECT.ko.md#practice). 내 폴더 이름과 최근 메일이 보이는지 확인하세요. 이 확인은 실제 메일함에 접근합니다.
2. 변경 권한을 선택했다면 [발송 요청](docs/NAVER.md#approval) 한 건을 검토하고 **거절**하세요. 네이버에서 발송되지 않았는지 확인하세요. 연결 해제 후 새 대화에서는 이전 권한으로 폴더를 조회할 수 없어야 합니다.
3. [Set up Production](docs/HOSTING.md#vercel) and [register a passkey](docs/NAVER.en.md#naver). [Ask your AI what mail has arrived](docs/CONNECT.md#practice) and verify your own folders and recent mail. This reads your real mailbox.
4. With requests enabled, review and **reject** one [proposed send](docs/NAVER.en.md#approval). Confirm no message was sent. Disconnect and verify that the former credentials cannot list folders.

## 코드와 검사 위치 / Code and tests

| 구역 / Area                                         | 구현 / Implementation                                                              | 검사 / Tests                                             |
| --------------------------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------- |
| 터미널과 연결 검사 / Terminal and connection checks | `src/app/cli/`, `src/views/terminal/`, `src/features/connect-agent/`               | `tests/cli/`                                             |
| MCP와 HTTPS / MCP and HTTPS                         | `src/app/mcp/`, `src/app/tls/`, `src/shared/api/acme.ts`                           | `tests/mcp/`                                             |
| 메일 조회, 변경과 발송 / Mail operations            | `src/entities/mailbox/api/imap/`, `read.ts`, `smtp.ts`                             | `tests/mail/`                                            |
| 기기 설정과 승인 / Local settings and approvals     | `src/features/local-mail/`                                                         | `tests/storage/`, `tests/access/auto-policy.check.mjs`   |
| 웹 인증과 승인 / Web access and approvals           | `api/`, `src/app/http/`, `src/features/manage-access/`, `src/features/web-review/` | `tests/access/`, `tests/web/`                            |
| 승인 상태와 진행 기록 / Approval state and progress | `src/entities/mailbox/model/`, `src/entities/mailbox/api/vault/`                   | `tests/storage/vault.check.mjs`                          |
| 분류와 작업자 / Classification and worker           | `src/features/organize-mail/`, `scripts/sort-queue.mjs`                            | `tests/sorting/`, `tests/access/bulk-workflow.check.mjs` |
| 소유자 화면 / Owner interface                       | `web/app.js`, `web/views/`, `web/widgets/`, `web/features/`                        | `tests/web/`                                             |
| 안내서와 설치 파일 / Guide and installer            | `scripts/guide/`, `scripts/site.mjs`, `scripts/start-source.mjs`, `starter/`       | `tests/packaging/`                                       |

`pnpm run lint`는 계층을 거스르는 참조와 다른 기능의 내부 파일 접근을 검사합니다. `node --test tests/architecture/boundaries.check.mjs`로 타입 가져오기, 동적 가져오기, 재내보내기, 순환 참조와 진입점에서 도달할 수 없는 모듈을 확인합니다.

Run `pnpm run lint` to check layer direction and public entry points. The architecture tests cover type imports, dynamic imports, re-exports, cycles and unreachable modules.

[Parnas의 모듈 분리 기준](https://cse.hkust.edu.hk/~charlesz/comp610/paper/p1053-parnas.pdf)을 참고해 변경 이유가 다른 CLI 입력, 권한 판단, 메일 통신과 화면 표시를 분리했습니다. 기능 외부에서는 각 슬라이스의 `index.ts` 또는 `index.js`를 사용합니다.

Following Parnas's information hiding principle, CLI input, authorization, mail transport and presentation have separate boundaries. Access a slice through its public index.

## 자체 인증 검토 / Built-in authentication review

| 검사 / Test                     | 확인 내용 / Coverage                                                                                                                                               |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tests/access/owner.check.mjs`  | 설치 소유자와 OTP, 가상 인증기의 서명 및 복구, 기한과 시도 제한. Setup binding, email confirmation, virtual passkeys, expiry and recovery.                         |
| `tests/access/sdk.check.mjs`    | 실제 MCP SDK, 모의 AI 콜백, 자동 등록, PKCE, 동의, 재사용 차단, 권한 폐기. MCP SDK with simulated callbacks, DCR, S256, scope and token lifecycle.                 |
| `tests/storage/vault.check.mjs` | Redis 명령 모형으로 암호문 변경, 동시 갱신과 만료를 확인합니다. Redis command double for tampering, concurrent updates and expiry.                                 |
| `tests/web/web.check.mjs`       | 출처, 쿠키, 미리보기 확인값, 중복 승인과 불명확한 발송 결과. Origin, cookies, review receipts, duplicate approval and uncertain outcomes.                          |
| `tests/web/session.check.mjs`   | 세션 만료, 지연된 응답과 화면 이탈 시 패스키 처리 취소. Session expiry, stale responses and passkey cancellation on page exit.                                     |
| `tests/web/approval.check.mjs`  | 내용 확인 전 승인 차단, 한 번만 승인, 불명확한 결과의 재요청 금지와 기한 만료. Review before approval, single approval, no repeat after an unknown result, expiry. |
| `tests/web/menu.check.mjs`      | 메뉴 이동, 자동 승인 저장 전 확인, 전체 정리 승인과 중지. Menu moves, confirmation before automatic approval, sorting approval and stop.                           |

**보안 알림 검증**은 `tests/access/notices.check.mjs`, `tests/access/owner.check.mjs`, `tests/access/token-replay.check.mjs`에서 진행합니다. 본인 주소 고정, 확인 전 발송 차단, 인증 실패 합산, 토큰 재사용 차단, 중복 경보 억제와 SMTP 오류를 검사합니다. 보안 메일의 발송 서버 접수는 최종 도착을 보장하지 않습니다.

**Notification tests** cover recipient binding, verified enrollment, aggregated failures, replay revocation, duplicate suppression and SMTP errors. Mail server acceptance does not guarantee inbox delivery.

추가로 격리된 Redis 7.4.12에서 동시 처리와 개별 만료를 확인했습니다. 소유자 화면은 메모리 저장소를 쓰는 실제 서버 코드에 연결해 Chrome 159의 가상 인증기로 시험했습니다. 설치용 값 만들기, 가입, 로그인, 권한 선택, 메일 이동 승인, 발송 요청 거절, 자동 승인, 전체 정리 시작과 중지, 연결 해제, 복구가 범위입니다. 외부 AI와 네이버 통신은 모의 처리했습니다. Vercel 운영 배포, Upstash REST와 실계정 연동은 별도 검증이 필요합니다.

Additional offline checks used an isolated Redis 7.4.12 server for concurrency and expiry. The owner interface ran against the real server code with in-memory storage in Chrome 159 with a virtual authenticator. That run covered setup values, sign-up, sign-in, permissions, a move approval, a rejected send, automatic approval, starting and stopping a sorting plan, disconnection and recovery. The mail provider and external AI were simulated. These checks do not certify a production Vercel deployment, Upstash REST service, live Naver account or AI account integration.

2027년 1월 2일에는 Vercel Hobby와 Upstash Redis Free로 만든 서버에 실제 네이버 계정을 등록하고 ChatGPT, Claude, Gemini를 연결했습니다. 세 AI 모두 메일함을 조회해 최근 메일의 제목을 답했습니다. AI가 요청한 이동과 발송, 예약 실행은 이 서버에서 시험하지 않았습니다.

On January 2, 2027, we registered a real Naver account on a server running on Vercel Hobby and Upstash Redis Free, then connected ChatGPT, Claude and Gemini. All three read the mailbox and answered with recent subjects. We did not test moves or sends requested by an AI, or scheduled runs, on that server.

## 검증 방법 / Verification methods

각 커밋의 실행 결과는 위 GitHub Actions에서 확인하세요. Check the linked workflow runs for the exact commit you plan to use.

| 범위 / Scope              | 확인 항목 / What is checked                                                                                                                                                                                                                     |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Verify                    | 커밋 형식, 린트, 서식, TypeScript 빌드, 테스트, 모의 부하, 배포 파일 목록과 메타데이터를 검사합니다. CI checks commit messages, code, tests, build, benchmark and archive contents.                                                             |
| Pages                     | 공개 원본 main에서 안내 페이지가 처음 만들어지거나 게시된 HTML과 다를 때만 배포합니다. Only new or changed guide HTML on main is deployed.                                                                                                      |
| Release                   | 수동 배포에서 같은 main 커밋의 CI 성공과 SHA-256 일치를 확인합니다. A manual release uses the exact archive from a successful CI run.                                                                                                           |
| 로컬 설치 / Local install | `pnpm run starter`로 새 폴더 설치와 플러그인을 검증합니다. Windows 기본 설치와 Homebrew 검사는 별도 환경에서 실행하며 GitHub Actions에서 자동 실행하지 않습니다. Run installer checks locally. Windows and Homebrew need separate environments. |
| 별도 확인 / Manual checks | 개인 기기의 설치와 AI 앱 로그인, 실제 네이버 IMAP/SMTP, 공인 IP 인증서 발급, Vercel과 OAuth 연결. Device setup, AI app sign-in, live Naver IMAP/SMTP, public IP certificate issuance, Vercel and OAuth sign-in require separate checks.         |

macOS나 Linux에서 실행하세요. Node.js는 `.nvmrc`, pnpm은 `package.json`에 적힌 버전을 씁니다. Run these on macOS or Linux with the Node.js version in `.nvmrc` and the pnpm version in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm run site
pnpm run starter
```

실제 계정이나 비밀값을 테스트에 사용하지 마세요. Use synthetic data only. Keep credentials out of tests and logs.

### 브라우저 검사 / Browser checks

Chromium 161, Firefox 162, WebKit 27.2에서 모의 소유자 API와 로컬 안내서로 확인했습니다. 소유자 화면은 38개 상태를 한국어와 영어로 320~1600px의 10개 너비에서, 안내서는 12개 경로를 두 언어로 320~1280px의 5개 너비에서 점검했습니다. 가로 넘침은 없었습니다. 승인, 거절, 발송, 자동 승인, 전체 정리, 로그인과 복구 등 11개 흐름을 자동 조작으로 확인했고 키보드 이동도 포함했습니다. 승인 응답이 늦는 동안 세션이 끝나도 로그인 화면이 유지됐습니다.

Headless checks covered 2,280 owner screen and 360 guide combinations across Chromium, Firefox and WebKit and found no sideways scrolling. Eleven scripted flows covered approvals, rejections, sends, automatic approval, sorting, sign-in, recovery and keyboard navigation. The sign-in screen stayed in place when an approval response arrived after the session ended. These checks use simulated data. They do not validate device passkeys, assistive technology or a live AI connection.

## CLI 시작 비용 / CLI startup cost

`pnpm run bench:cli`는 빌드 후 같은 컴퓨터에서 두 명령을 번갈아 실행합니다. 각 명령을 두 번 예열한 뒤 새 프로세스 20개를 측정한 결과입니다. macOS arm64와 Node.js 24.24.0에서 `a80effc`의 CLI 소스와 명령별 모듈 로딩을 적용한 `bb08151`의 CLI 소스를 비교했습니다. 파일 캐시나 장비 부하에 따라 달라지므로 시간은 합격 기준으로 쓰지 않습니다.

`pnpm run bench:cli` alternates the commands after building. Results below compare the CLI sources at `a80effc` and `bb08151` on macOS arm64 and Node.js 24.24.0, with two warmups and 20 fresh processes per command. Elapsed time includes process startup and output. CPU time combines user and system time. The regression test in `tests/cli/cli.check.mjs` checks imports independently of machine speed.

| 명령 / Command   | 경과 중앙값 / Median ms |         p95 ms | CPU 중앙값 / Median ms | 최대 RSS 중앙값 / Median peak MiB |
| ---------------- | ----------------------: | -------------: | ---------------------: | --------------------------------: |
| `help --lang en` |          274.52 → 39.22 | 298.31 → 52.73 |         340.05 → 35.45 |                    119.16 → 50.19 |
| `config --write` |          262.60 → 40.02 | 349.56 → 45.88 |         327.01 → 36.63 |                    119.66 → 50.30 |

## 삭제된 페이지 경계 / Missing page anchors

직전 페이지의 마지막 메일을 옮겼다면 현재 메일함에서 그 UID보다 작은 마지막 순번을 찾습니다. [RFC 9051 §2.3.1.2](https://www.rfc-editor.org/rfc/rfc9051.html#section-2.3.1.2)에 따라 UID는 순번과 함께 증가하므로 `UID - 순번`은 감소하지 않습니다. `src/shared/lib/sequence.ts`는 이 차이로 탐색 양쪽의 불가능한 구간을 제외합니다. 이전과 같이 최악의 조회 횟수는 O(log n), 추가 공간은 O(1)입니다. 삭제로 순번이 바뀌거나 UIDVALIDITY가 달라지면 해당 페이지를 폐기합니다.

The search uses increasing integer UIDs to narrow both bounds after each probe. The [list search study by Oliveira and Takahashi](https://arxiv.org/abs/2105.11919) assumes uniformity for its average-case result. Mailbox gaps can vary after moves, so we keep a binary midpoint and make no distribution assumption. The worst-case cost remains O(log n) reads and O(1) extra space.

`pnpm run bench`는 10만 통에서 UID 간격 세 가지와 새 메일 수 일곱 가지를 조합합니다. 21개 모의 사례에서 경계 조회 합계는 313회에서 186회로 감소했습니다. 간격이 1이고 새 메일이 세 통인 사례는 19회에서 4회로 줄었습니다. `tests/mail/sequence.check.mjs`는 1~10의 모든 부분집합과 11개 경계값을 조합한 11,264건을 순차 탐색과 대조합니다.

On 100,000 synthetic messages, the 21 cases in `scripts/bench-pages.mjs` cut total `fetchOne` calls from 313 to 186, including the failed anchor lookup. Page downloads are excluded. The benchmark checks the same end position and a maximum of 19 calls per case. Results depend on UID gaps and arrival counts. These figures do not measure network latency.

## 현재 기능 / Current capabilities

Vercel에 만든 서버의 전체 정리는 한 번 요청하고 한 번 승인하면 됩니다. 직접 고르는 이동과 읽음 상태 변경은 한 폴더에서 최대 100통씩, 새 메일은 수신자 한 명에게 한 통씩 요청할 수 있습니다. 발송, 읽음 변경, 삭제는 전체 정리에 포함되지 않습니다. 기존 이동을 되돌리는 기능, 새 폴더 만들기, 받은메일함 상시 감시, 첨부파일 발송은 제공하지 않습니다. ChatGPT의 dot, Claude Duet, Gemini 태스크의 예약 실행은 각 회사의 도움말만 확인했으며 실제 계정으로 시험하지 않았습니다.

On a Vercel server, you can approve one background pass. Interactive moves and read-status changes cover up to 100 messages from one folder. A send goes to a single recipient. Background sorting only moves mail. The project has no web undo, folder creation, continuous inbox monitoring or outgoing attachments. Scheduled runs in ChatGPT dots, Claude Duet and Gemini tasks were checked only against each company's help pages, not with live accounts.

## 한 번 승인하는 전체 정리 시험 / Background workload

**아래는 모의 부하 시험입니다. 실제 청구액과 처리 속도를 측정하지 않았으며 무료 사용을 보장하지 않습니다.** 사용자 가이드는 별도로 여유를 둔 월 예상 범위만 제시합니다.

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
- Vercel Hobby의 실제 CPU와 메모리, 배포된 큐의 전달, Upstash 청구량, 네이버 연결 제한, 유료 AI 계정 조건은 별도 확인이 필요합니다. 예를 들어 첫 1,000회 호출이 평균 CPU 5초를 쓴다는 가정에서 약 1.39 CPU시간입니다. 평균 14.4초면 4 CPU시간을 모두 쓰므로 메일 수만으로 무료 여부를 판단할 수 없습니다.

These are local synthetic measurements. One source was sorted into six destinations with a page size of 100. Real Redis 7.4.12 ran the production Lua and encrypted state operations. The queue, mail and notification providers were simulated. Accelerated time used independent 60-second quota windows. Totals span plan creation through completion notification status. JSON sizes exclude headers, transport overhead and IMAP. The 100,000-message control had 6,000 simulated moves and no skipped or repeated UIDs. The interrupted run lost a read and a move response, resumed, and left 17 results unconfirmed without replaying the move. This does not measure live speed, classification quality or a guaranteed free allowance.

### 폴더 수에 따른 사용량 검증 / Folder count and usage

`tests/sorting/background-sort.check.mjs`에서 메모리 저장소와 가상 시계로 사용자 가이드의 예시를 다시 확인합니다. 메일 5,000통을 원본 한 곳에서 처리하면 작업 전달 50회와 명령 추정치 6,142회입니다. 같은 메일을 50통씩 원본 100곳으로 나누면 작업 전달 100회와 명령 추정치 12,248회입니다. 한 원본에 20,000통이 있으면 작업 전달 200회와 명령 추정치 24,461회입니다. 이 수치에는 가이드의 재시도 여유분이 들어 있지 않습니다. 실제 서비스의 통신량과 요금을 측정한 결과가 아닙니다.

An in-memory regression test with a virtual clock checks the guide examples. At 5,000 messages, switching from one source to 100 folders of 50 messages changes deliveries from 50 to 100 and estimated Redis commands from 6,142 to 12,248. One source with 20,000 messages takes 200 deliveries and an estimated 24,461 commands. These simulated counts exclude the extra margin used in the guide. They do not measure network usage or provider bills.

## 중단과 보안 / Recovery and security

`node --test tests/sorting/background-sort.check.mjs tests/sorting/sort-bounds.check.mjs tests/sorting/queue-transport.check.mjs`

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

The table spans the first scan through the last move. It excludes setup, SMTP alerts, extra AI calls, token refresh, clearing the checkpoint and conflict retries. We did not measure live AI latency, Vercel CPU, Upstash dashboard totals or Naver limits. Smaller groups and multiple destinations require more requests. Moves require native IMAP MOVE support. Check the mailbox after uncertain outcomes.

### 회귀 검사 / Regression tests

`node --test tests/mail/bulk-imap.check.mjs tests/access/bulk-workflow.check.mjs tests/sorting/organize.check.mjs tests/storage/vault.check.mjs`

- `tests/mail/bulk-imap.check.mjs`는 UID 누락, 새 메일 도착, UIDVALIDITY 변경과 부분 응답을 확인합니다. It checks UID gaps, new arrivals, UIDVALIDITY changes and partial results.
- `tests/access/bulk-workflow.check.mjs`는 메모리 저장소와 MCP SDK로 1만 통 한도 초과 거절과 마지막 직접 승인을 재현합니다. The SDK test adds a denied action and an explicit finish call. It uses an in-memory vault and does not reproduce the separate Redis measurement.
- 같은 파일에서 사용자 가이드의 평소 사용량 계산에 쓰는 명령 수도 확인합니다. 새로운 1분의 첫 AI 요청은 5회, 같은 1분의 다음 요청은 4회, 목록 분류 요청은 16회, 내 서버 화면 조회는 14회입니다. The same file pins the counts behind the daily-use estimate: 5 commands for the first AI request in a new minute, 4 for the next one in that minute, 16 for a request that sorts a list into categories and 14 for loading the owner's server page. These are counts from the app's own meter, and no live Upstash total was measured.
- `tests/sorting/organize.check.mjs`와 `tests/storage/vault.check.mjs`는 권한, 만료, 중단 후 재개, 중복 방지, 암호화와 사용량을 확인합니다. They cover scope, expiry, resumption, duplicate handling, encryption and metering.

[Upstash 명령 집계 / Command billing](https://upstash.com/docs/redis/overall/billing) | [Vercel Hobby](https://vercel.com/docs/plans/hobby) | [IMAP MOVE](https://www.rfc-editor.org/rfc/rfc6851)
