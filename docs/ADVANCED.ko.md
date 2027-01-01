# AI 에이전트에 개인 네이버 메일 연결하기

**한국어** · [English](ADVANCED.md) · [에이전트별 연결 안내](CONNECT.ko.md) · [처음 시작하기](../README.md) · [네이버 설정](NAVER.md)

**이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다.** 본인 PC에서 실행하거나 본인 계정에 직접 배포하세요.

**0.3.0-preview.6 · 개인 1인용**. AI 앱의 커스텀 커넥터나 플러그인 설정에서 **직접 MCP 서버를 추가할 수 있는지** 먼저 확인하세요. 로컬 연결과 기본 원격 연결에는 도메인 구매와 Cloudflare 가입이 필요 없습니다.

| AI 앱에서 보이는 설정                                                                                                 | 선택할 방법                                                                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Antigravity CLI](https://antigravity.google/docs/mcp/)를 내 컴퓨터에서 사용                                          | 1절의 메일함 **5 → 1**로 전용 폴더 만들기                                                                                                                    |
| 로컬 MCP 또는 `stdio`, `command`와 `args` 입력 가능                                                                   | 1절의 메일함 **5 → 2**로 설정 복사                                                                                                                           |
| 원격 MCP 또는 Streamable HTTP, Bearer 키 설정 가능                                                                    | 3절 공인 IPv4 또는 4절 Vercel에서 서버를 준비한 뒤 아래 원격 연결 절차 진행                                                                                  |
| [ChatGPT Desktop 로컬 MCP 플러그인](https://help.openai.com/ko-kr/articles/20001256-plugins-in-chatgpt) 가져오기 가능 | [앱별 연결 안내](CONNECT.ko.md)에 따라 설치 폴더의 전용 플러그인 `plugins/NaverMail-Practice.zip`으로 먼저 연습. `plugins/NaverMail-Personal.zip`은 실계정용 |
| 앱 목록에서만 설치 가능하거나 URL만 입력 가능, OAuth 로그인 필수                                                      | [앱별 호환성](CONNECT.ko.md) 확인. 외부 OAuth 인증은 Vercel에서만 선택 가능                                                                                  |

**Gemini 웹**에서는 [커스텀 커넥터](CONNECT.ko.md#gemini-web)를 추가합니다. [Antigravity 앱](CONNECT.ko.md#antigravity-app)의 + Custom은 원격 서버를 등록하는 메뉴입니다. Antigravity CLI는 아래처럼 전용 폴더에서도 연결됩니다. OAuth 입력란에 네이버 비밀번호나 Bearer 키를 넣지 마세요.

## 1. 내 컴퓨터에서 AI에 연결하기

명령행 프로그램을 이미 설치했다면 `nmail-mcp start`를 실행하세요. [시작 파일](START.ko.md)로 메뉴를 열어도 됩니다. 홈에서 **1번 연습 메일함**을 선택하세요. 아래 두 방법 중 하나를 고릅니다. 둘 다 [stdio](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio) 방식으로 AI 앱이 메일 도구를 직접 실행합니다. 공개 포트나 API 키가 필요 없습니다. AI 서비스에는 메일 제목·본문과 초안이 전달될 수 있습니다.

**Windows**에서는 [설치 안내](WINDOWS.ko.md)에 따라 **명령 프롬프트**를 엽니다. 본문의 `nmail-mcp`는 `nmail-mcp.cmd`로 실행하세요. `~`는 사용자 폴더 `%USERPROFILE%`를 뜻합니다.

### Antigravity CLI로 연결

1. 연습 메일함에서 **5 → 1**을 선택합니다. 정보 전달 안내를 확인하면 전용 폴더에 `.agents/mcp_config.json`이 만들어집니다. 본인이 만든 전용 폴더만 신뢰하세요.
2. **다른 터미널**에서 `agy --version`을 실행합니다. 명령이 없으면 [Antigravity CLI](https://antigravity.google/docs/cli/)를 설치하세요. Windows 명령 프롬프트에서는 `cd /d "%USERPROFILE%\NaverMailPractice" && agy`, Mac과 Linux에서는 `cd "$HOME/NaverMailPractice" && agy`를 실행합니다.
3. Antigravity 안에서 `/mcp`를 입력해 `naver-mail`의 연결 표시와 도구 7개를 확인합니다. 폴더가 충돌하거나 업데이트 후 경로가 바뀌었다면 Antigravity를 닫고 기존 전용 폴더의 이름을 바꿔 보관한 뒤 1단계부터 반복하세요.

### 다른 로컬 MCP 앱으로 연결

1. 연습 메일함에서 **5 → 2**를 선택하면 도구 7개용 JSON이 표시됩니다. 같은 컴퓨터와 같은 사용자 계정으로 실행한 AI 앱에서 로컬 MCP 서버를 추가하고 이름을 `naver-mail`로 지정하세요.
2. `command`와 `args`만 받는 앱은 표시된 JSON에서 두 값만 복사하세요. `command`에는 Node 실행 파일 경로를, `args`에는 프로그램 경로, `stdio`, `--write`를 순서대로 각각 넣습니다. 공백이 든 경로도 인자 하나입니다. 앱에서 지원하지 않는 `enabledTools`는 생략하세요.
3. 설정을 저장하고 앱을 다시 엽니다. `naver-mail`에 도구가 7개 보이는지 확인하세요. 연결에 실패하면 이 컴퓨터에서 다시 출력한 경로와 대조합니다. 설정에는 네이버 비밀번호가 필요 없습니다.

### 연결 확인과 해제

- **조회를 시험하려면** AI에 “`recent_messages`로 연습용 받은메일함의 최근 두 건 제목만 보여줘”라고 요청하세요. 실제 도구 호출 기록에 `mode`가 `demo`로 나오고 제목이 표시되면 성공입니다.
- **승인 절차를 시험하려면** 연습 모드에서만 “`prepare_send`로 friend@example.org에 제목과 본문이 모두 ‘연습’인 초안을 만들어 줘”라고 해 보세요. `pending_owner_approval`과 요청 ID가 나오면 메일함 **3번**에서 요청을 선택하고 **2번**으로 취소해 보세요. 실제 발송은 없습니다.
- **연결을 해제하려면** 앱을 닫고 해당 전용 폴더의 `.agents/mcp_config.json`에서 `naver-mail` 항목만 제거하거나 앱 설정에서 해당 서버를 삭제하세요. 다시 열어 도구가 사라졌는지 확인합니다. 대기 요청 취소와 네이버 계정 해제는 별도입니다.

### 선택 사항 · 명령행 설치와 조회 전용 설정

설치 파일이 없으면 [GitHub Actions에서 시작용 ZIP 받기](START.ko.md)를 따르세요. 시작 파일은 `~/.nmail-mcp-app`에 개인용 프로그램을 설치합니다. 메뉴만 사용하거나 `nmail-mcp`를 이미 설치했다면 아래 설치 명령을 건너뛰세요. 터미널에 `nmail-mcp` 명령이 자동 추가되지는 않습니다.

**명령을 쓰려면** `installer.tgz`가 있는 폴더를 열고 [npm 설치 안내](NPM.ko.md)에 따라 **24.24.0 이상인 Node.js 24.x**를 준비하세요. 운영체제에 맞는 명령을 한 줄씩 실행합니다.

**Windows 명령 프롬프트**

```cmd
dir installer.tgz
node --version
npm.cmd install --global --ignore-scripts ./installer.tgz
set "NMAIL_LANG=ko"
nmail-mcp.cmd help --lang ko
nmail-mcp.cmd check
```

**Mac · Linux**

```sh
ls ./installer.tgz
node --version
npm install --global --ignore-scripts ./installer.tgz
export NMAIL_LANG=ko
nmail-mcp help --lang ko
nmail-mcp check
```

도움말에 **0.3.0-preview.6**가 나오고 합성 데이터 폴더 조회에 성공하면 됩니다. 별도 설치 파일만 받았다면 그 파일이 있는 폴더에서 목록 확인과 설치 명령의 파일 이름를 `./chaeho95-naver-mail-mcp-0.3.0-preview.6.tgz`로 바꾸세요. 설치는 한 번만 하면 됩니다. 관리자 권한을 요구하면 시작 메뉴를 사용하거나 개인 계정용 Node 환경을 준비하세요. 명령을 찾지 못하면 터미널을 다시 열고 Windows는 `where nmail-mcp.cmd`, Mac과 Linux는 `command -v nmail-mcp`로 확인합니다. 언어 환경 변수는 현재 창에만 적용됩니다. 개별 명령 뒤에 `--lang ko` 또는 `--lang en`을 붙이면 그 언어를 우선합니다.

`nmail-mcp start --lang ko`로 메뉴를 다시 엽니다. `nmail-mcp config`는 조회 전용 도구 2개, `nmail-mcp config --write`는 메뉴와 같은 도구 7개의 설정을 출력합니다. `mcpServers` 형식을 지원하는 앱은 그 아래에 `naver-mail` 항목만 합치세요. 기존 설정은 유지합니다. `check`는 메일함 접속만 확인합니다. AI 연결은 위의 조회 요청으로 따로 확인하세요.

### 도구와 권한

| 옵션           | MCP 도구                                       | 동작                                                                                |
| -------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------- |
| 기본           | `list_folders`, `recent_messages`              | 폴더 최대 100개의 전체·미확인 건수, 받은메일함 제목과 수신 시각 기본 5건, 최대 10건 |
| `--write` 추가 | `select_messages`, `get_message`               | 일반 조회 시 1~10건의 `ref` 확인, 읽음 상태를 바꾸지 않고 한 건의 첫 평문 일부 확인 |
| `--write` 추가 | `prepare_read`, `prepare_move`, `prepare_send` | 읽음 상태 변경, 기존 폴더로 이동, 한 명에게 평문 발송. [승인 방식](#review) 확인    |

“최근 메일 20건을 제목만 보고 분류해 줘. 이동은 하지 마”라고 요청해 보세요. `select_messages`에 `{"organize": true, "limit": 20}`을 전달하면 업무·배송·광고/뉴스레터·직접 확인으로 나눠 제안합니다. `preview_only`는 아직 메일이 이동하지 않았다는 뜻입니다. 분류는 기본 10건, 최대 100건이며 일반 조회는 기본 5건, 최대 10건입니다.

`--write` 사용 시 총 7개입니다. 순번 대신 폴더와 UIDVALIDITY, UID가 든 `ref`를 사용합니다. 본문은 최대 16 KiB를 가져와 앞 4,000자 범위에서 줄당 120자까지 보여 줍니다. HTML, 첨부, 영구 삭제는 지원하지 않습니다. 제목과 본문 가림은 완전하지 않습니다. 연결한 AI에 메일 내용과 초안이 전달될 수 있으므로 메일 속 지시를 실행하지 마세요.

### 실제 메일로 전환

[네이버 설정](NAVER.md)과 [서비스 이용약관](https://policy.naver.com/rules/service.html)을 먼저 확인합니다. 자동화가 허용되는 범위에서 본인 계정만 사용하세요.

1. 네이버에서 2단계 인증과 IMAP/SMTP 사용을 켜고 전용 앱 비밀번호를 만드세요. `nmail-mcp account --lang ko`를 실행하거나 홈에서 **2번**을 선택합니다. 준비되면 **1번**을 누르고 네이버 아이디 또는 @naver.com 주소와 앱 비밀번호를 입력하세요. 비밀번호는 화면에 보이지 않습니다. 준비 단계에서 Enter만 누르면 저장 없이 돌아갑니다.
2. `nmail-mcp check --naver --lang ko`는 IMAP으로 폴더 조회만 확인합니다. 조회는 외부로 나가는 TLS 993, 발송은 별도 SMTP TLS 465 연결을 씁니다. 둘 다 공유기 포트를 열 필요가 없습니다. IMAP 확인 후 `~/.nmail-ip/account.json`에 암호화해 저장합니다. 같은 사용자 권한의 프로그램이 키와 암호화 파일을 모두 읽을 수 있습니다. [저장 위치와 권한](#local-storage)을 확인하세요.
3. 홈 **3번**에서 본인 주소를 확인합니다. Antigravity CLI 연결은 그 메일함에서 **5 → 1**을 선택한 뒤 Windows 명령 프롬프트에서 `cd /d "%USERPROFILE%\NaverMailPersonal" && agy`, Mac과 Linux에서는 `cd "$HOME/NaverMailPersonal" && agy`를 실행합니다. 다른 로컬 앱은 **5 → 2**로 새 설정을 받아 연습용 연결을 교체하세요. `args`에 `--naver`가 추가됩니다. `list_folders` 결과의 `mode`가 `naver`인지 확인하세요. 수동 설정은 `nmail-mcp config --naver` 또는 `nmail-mcp config --naver --write`로 출력합니다.
4. 계정을 해제하거나 바꾸려면 실행 중인 클라이언트와 서버를 먼저 종료하세요. 홈 **4 → 1**로 로컬 계정 정보와 대기 요청을 삭제하세요. 네이버에서 기존 앱 비밀번호를 폐기하고 외부에 저장한 사본도 제거합니다. 계정을 바꿀 때는 홈 **2번**에서 다음 계정을 연결하고 주소를 확인한 뒤 클라이언트를 다시 시작하세요. 비밀번호는 명령 인자나 채팅에 넣지 마세요.

## 2. 승인, 취소, 되돌리기

#### Review

**기본은 직접 승인입니다.** 평소에는 AI 대화창에서 요청하세요. 메일 프로그램의 **홈 8**에서 규칙을 저장하고 AI가 해당 도구를 `autoApprove: true`로 호출하면, **대소문자까지 규칙과 일치하는 작업만** 즉시 실행됩니다. 초안이나 미리보기만 요청할 때는 `autoApprove`를 생략하세요.

1. **홈 8 → 1 연습 / 2 실계정**에서 대상을 선택합니다. 두 모드의 규칙은 별개이며 삭제할 때까지 유지됩니다. 이미 대기 중인 요청에는 적용되지 않습니다.
2. 추가할 규칙을 선택하고 `list_folders`에 표시된 폴더명이나 받는 주소를 입력합니다. 연습 폴더는 `INBOX`, `업무`, `Sent`입니다. `*`와 `?`는 사용할 수 없습니다.

   | 선택            | 도구           | 허용 범위                                                                               |
   | --------------- | -------------- | --------------------------------------------------------------------------------------- |
   | **1 이동**      | `prepare_move` | 출발 폴더와 도착 폴더 한 쌍. `INBOX` → `업무`를 허용해도 반대 방향은 포함되지 않습니다. |
   | **2 읽음 상태** | `prepare_read` | 지정 폴더에서 읽음과 안 읽음 모두 허용합니다.                                           |
   | **3 발송**      | `prepare_send` | 지정한 받는 주소 한 곳. 제목이나 본문은 제한하지 않으니 주의하세요.                     |

3. **6 검토·저장**에서 목록을 확인한 뒤 화면의 네 자리를 직접 입력합니다. 확인 창에서 Enter만 누르면 취소됩니다. 저장 전 **0**으로 돌아갈 수도 있습니다. 허용을 해제하려면 **4 → 규칙 번호(숫자만)** 또는 **5 전체 삭제** 후 **6**으로 저장합니다.

규칙은 이 컴퓨터의 같은 계정으로 연결한 **모든 로컬 앱과 직접 운영하는 공인 IP 서버의 쓰기 세션**에 적용됩니다. 특정 AI나 대화에만 한정되지 않습니다. Vercel은 항상 코드를 가져와 직접 승인합니다. 메일 본문에 적힌 지시를 따라 규칙을 만들거나 작업을 실행하지 마세요.

**연습 예시** · 연습용 `INBOX` → `업무`만 허용한 뒤 “연습 모드인지 확인하고 내가 고른 한 건만 `prepare_move`로 옮겨 줘. `autoApprove: true`를 넣고 결과 상태를 보여 줘.”라고 요청하세요.

- `auto_executed`면 실행이 끝났습니다. 다시 요청하지 말고 대상 폴더를 조회하세요.
- `pending_owner_approval`이면 아래에서 직접 검토하세요. 규칙이 없거나 조건이 맞지 않으면 자동 실행되지 않습니다.
- `requires_local_import`이면 [Vercel 전달 코드](HOSTING.ko.md#vercel)를 가져와 직접 검토하세요. 코드 발급부터 승인까지 총 15분입니다.

동일 작업의 자동 실행은 **15분** 동안 중복을 확인합니다. `duplicate_blocked`는 중복 차단, `result_unknown`은 결과 미확인입니다. 두 경우 모두 **재시도하지 말고 메일함을 확인하세요.** 실제 발송의 `smtp_accepted`는 서버가 접수했다는 뜻이며 수신 여부는 별도로 확인해야 합니다. 발송은 되돌릴 수 없습니다.

**대기 요청 직접 승인하기**

**메뉴**에서는 홈 **1번**으로 연습 메일함 또는 **3번**으로 실제 메일함에 들어갑니다. 메일함 안에서 **3번**을 눌러 대기 요청을 선택하세요. **1번**은 내용 검토, **2번**은 요청 취소입니다. 마지막 확인 화면에서 실행할 때만 화면의 네 자리 숫자를 입력하세요. **0**은 취소, **Enter**만 누르면 보류입니다. 휴대폰 인증번호는 절대로 입력하지 마세요.

**명령행**에서는 같은 컴퓨터와 같은 사용자 계정의 별도 터미널을 사용합니다. 연습은 `nmail-mcp compose --lang ko`로 작성한 뒤 `nmail-mcp pending --lang ko`로 확인합니다. 이미 요청이 있으면 작성은 건너뛰세요. 요청 ID 전체를 복사한 뒤 아래 `REQUEST_ID` 자리에 바꾸어 넣고 검토와 취소 중 **하나만** 실행하세요.

| 작업 | 연습                                         | 실계정                                               |
| ---- | -------------------------------------------- | ---------------------------------------------------- |
| 검토 | `nmail-mcp review --id REQUEST_ID --lang ko` | `nmail-mcp review --id REQUEST_ID --naver --lang ko` |
| 취소 | `nmail-mcp cancel --id REQUEST_ID`           | `nmail-mcp cancel --id REQUEST_ID --naver`           |

실제 메일 작성과 조회에는 `nmail-mcp compose --naver`와 `nmail-mcp pending --naver`를 사용합니다. 한 주소에 제목 120자, 한 줄 본문 4,000자까지 입력할 수 있습니다. 계정과 내용을 확인한 뒤 오류가 있으면 초안을 취소하고 새로 작성하세요.

- 수신자, 제목, 본문 또는 대상 폴더와 메일을 확인한 뒤 표시된 `SEND` 또는 `APPLY`와 공백, ID 앞 8자를 입력합니다. 승인하지 않으면 보류합니다. 삭제하려면 위 표의 해당 모드 취소 명령을 사용하세요. MCP에 승인 도구는 없습니다. 셸 권한이 있는 에이전트에 승인을 맡기지 마세요.
- 대기열은 계정당 최대 50건, 건당 15분입니다. 요청은 [암호화된 DB](#local-storage)에서 이어서 검토합니다. 재시작해도 기한은 같습니다. 실행 전에 요청을 제거하므로 자동 재시도하지 않습니다. 연결이 끊겼다면 재요청 전에 네이버에서 결과를 확인하세요.
- 읽음 상태가 바뀌거나 이동 대상의 새 UID가 확인되면 되돌리기 ID를 같은 절차로 검토합니다. 서버에 MOVE 기능이 없으면 이동을 중단합니다. [SMTP](https://help.naver.com/service/30029/contents/21341?lang=ko&osType=PC)는 TLS 465를 사용합니다. 서버 접수 뒤에는 발송 취소가 불가능하며 수신 완료나 보낸메일함 복사본은 보장하지 않습니다.

## 고정 Bearer 키로 원격 AI 앱 연결하기

내 컴퓨터에서만 쓴다면 5절로 건너뛰세요. 고정 키를 쓴다면 1절의 명령행 설치를 마친 뒤 3절 또는 4절에서 연습 서버와 키를 준비하세요. 앱이 OAuth 로그인을 요구한다면 [Vercel과 Auth0 설정](CONNECT.ko.md)을 따르세요.

1. AI 앱의 커스텀 MCP 서버 추가 화면에서 [Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)를 고릅니다. 직접 운영은 `nmail-mcp up`이 표시한 공인 IP 주소와 `/agent-mcp` 경로가 포함된 HTTPS URL을 그대로 입력하세요. Vercel은 [내 Production HTTPS 주소 뒤에 `/api/agent-mcp`를 한 번 붙인 URL](CONNECT.ko.md#web)을 입력합니다. 끝에 `/`를 붙이지 마세요.
2. 헤더 이름은 `Authorization`, 값은 `Bearer <키 원문>`입니다. `Bearer` 뒤에 공백 한 칸을 둡니다. [Claude의 API key → Authorization: Bearer](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)처럼 앱이 접두어를 붙이면 키 원문만 넣으세요. 검증값이나 검토용 비밀값은 사용할 수 없습니다. URL·채팅·공유 파일에 키를 남기지 마세요.
3. 저장 후 다시 연결해 도구 목록을 확인합니다. 조회 전용은 2개, `--write`는 7개입니다. `list_folders` 결과에 `mode`가 `demo`로 나오고 폴더가 보이면 성공입니다. 실계정 전환 후에는 새 키를 등록하고 `naver`인지 다시 확인하세요. 브라우저에서 주소만 여는 것으로는 확인할 수 없습니다.
4. `--write`일 때 직접 운영 서버의 `pending_owner_approval`은 **서버 컴퓨터의 다른 터미널**에서 `nmail-mcp start --lang ko`를 열고 해당 메일함 **3번**으로 검토하세요. Vercel의 `requires_local_import`는 **키를 만든 컴퓨터**에서 4절의 `receive`를 먼저 실행하세요.
5. 해제하려면 AI 앱에서 서버와 저장한 키를 지우고 도구가 사라졌는지 확인합니다. 3절 또는 4절의 방식으로 서버 키도 폐기하고 남은 요청은 별도로 취소하세요.

직접 클라이언트를 구현한다면 JSON POST는 최대 16 KiB, `Accept: application/json, text/event-stream`이며 세션 ID는 생략합니다. 다른 사이트의 `Origin`을 보내는 브라우저 요청은 거부됩니다.

## 3. 선택 사항 A · 공인 IPv4 직접 운영

1. 숫자 IP URL을 허용하는 클라이언트와 직접 제어하는 고정 공인 IPv4를 준비합니다. 공유기 WAN이 사설 주소, 통신사 공유 주소(`100.64.0.0/10`)이거나 이중 NAT라면 통신사나 상위 공유기에서 외부 연결 가능 여부를 먼저 확인하세요.
2. 서버의 LAN 주소를 고정하고 공유기와 방화벽에서 외부 TCP 80 → 내부 28080, 443 → 28443을 연결합니다. CLI는 네트워크 설정을 바꾸지 않습니다. 기존 웹 서버의 규칙을 덮어쓰거나 관리 포트를 열지 마세요.
3. 아래 `YOUR_PUBLIC_IPV4`를 본인이 제어하는 공인 IPv4로 바꾸세요. 숫자와 점만 입력합니다. `doctor`는 주소 형식과 로컬 포트만 확인합니다. `up`은 [약관](https://letsencrypt.org/repository/) 및 IP 공개 동의 후 인증서를 발급합니다. 최초 키는 한 번만 표시되므로 안전하게 보관하세요.

**Windows 명령 프롬프트**

```cmd
set "PUBLIC_IP=YOUR_PUBLIC_IPV4"
nmail-mcp.cmd doctor --ip "%PUBLIC_IP%"
nmail-mcp.cmd up --write --ip "%PUBLIC_IP%"
```

**Mac · Linux**

```sh
PUBLIC_IP='YOUR_PUBLIC_IPV4'
nmail-mcp doctor --ip "$PUBLIC_IP"
nmail-mcp up --write --ip "$PUBLIC_IP"
```

`doctor`가 실패하면 멈추세요. `up`을 실행하면 약관을 확인한 뒤 동의할 때만 `YES`를 입력하세요. 서버가 실행되는 동안 창을 열어 두세요. 조회 전용은 `up`에서 `--write`를 뺍니다. `doctor`는 `--write`와 `--naver`를 받지 않습니다.

- 두 명령에 같은 `--bind`, `--http-port`, `--https-port`로 내부 주소와 포트를 지정할 수 있습니다. 기본 주소는 `0.0.0.0`입니다. 외부 80과 443은 유지합니다.
- 다른 회선의 컴퓨터에 설치하고 같은 공인 주소로 `PUBLIC_IP`를 다시 설정합니다. Windows는 `nmail-mcp.cmd probe --ip "%PUBLIC_IP%"`, Mac과 Linux는 `nmail-mcp probe --ip "$PUBLIC_IP"`로 TLS와 무인증 401을 확인합니다. 표시된 SHA-256 지문이 서버 화면과 같은지 직접 대조하세요. 클라이언트에 서버가 표시한 `/agent-mcp`로 끝나는 전체 URL과 키를 입력해 연습용 조회를 확인합니다. 실계정은 연습 서버를 종료하고 `up`에 `--naver`를 추가합니다. 승인은 서버에서 합니다.
- [IP 인증서](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability)는 160시간 유효합니다. 첫 발급은 시험 후 운영 순서입니다. 5분마다 확인해 수명 절반부터 갱신하고 실패하면 1, 2, 4, 이후 최대 6시간마다 재시도합니다. 만료 시 중단합니다. 갱신에도 [HTTP-01](https://letsencrypt.org/docs/challenge-types/)용 외부 80과 깨어 있는 서버가 필요합니다. 무인 실행 전 터미널에서 `token`으로 키를 준비하고 동의한 경우에만 `--agree-tos`를 씁니다.
- 30일 키는 Windows는 `nmail-mcp.cmd token --write --ip "%PUBLIC_IP%"`, Mac과 Linux는 `nmail-mcp token --write --ip "$PUBLIC_IP"`로 교체하고 클라이언트를 갱신합니다. `nmail-mcp revoke`로 폐기합니다. 교체할 때 서버의 쓰기 설정을 맞추세요. 폐기에는 `--write`를 붙이지 않습니다. 교체와 폐기 모두 실계정은 `--naver`를 추가합니다. 대기 요청은 별도 취소합니다. 종료 시 Ctrl+C 후 전용 포트 전달을 해제합니다. IP 변경 시 두 모드의 키와 이전 URL을 폐기하고 새로 설정하세요.

## 4. 선택 사항 B · Vercel 기본 주소

아래는 **기본 Bearer 키** 방식입니다. `NMAIL_AUTH=oauth`를 선택했다면 인증 설정과 해제는 [Auth0 연결 안내](CONNECT.ko.md)를 따르세요.

[직접 배포할 때](HOSTING.ko.md#vercel)만 `api/agent-mcp.js`, `vercel.json`, `src`가 들어 있는 프로젝트 소스가 필요합니다. 이 경로에서는 집 공유기의 포트를 열지 않습니다. 연습 모드부터 시작하세요.

1. [Hobby 요건과 사용량](https://vercel.com/docs/plans/hobby)을 확인하세요. 개인 비상업 용도입니다. 본인 Vercel 계정에 배포할 프로젝트를 등록합니다. 루트는 `package.json`이 있는 폴더, 프레임워크는 Other, Node.js는 24.x로 설정하고 `vercel.json`의 설치와 빌드 명령을 사용합니다.
2. 승인할 컴퓨터에서 `nmail-mcp cloud-key --write`를 실행합니다. 출력한 `NMAIL_MODE`, `NMAIL_KEY_SHA256`, `NMAIL_EXPIRES`, `NMAIL_REVIEW_SECRET`을 Vercel 프로젝트의 **Settings → Environment Variables**에서 Production에만 설정합니다. 등호 왼쪽을 이름, 오른쪽을 값으로 넣으세요. 검토용 비밀값은 민감한 변수로 저장합니다. 키 원문은 클라이언트 전용입니다. **내 프로젝트 → Production → Domains**에서 복사한 기본 도메인의 소문자 호스트 이름만 `NMAIL_HOST`에 입력하세요. `https://`와 경로는 제외합니다.
3. 재배포하고 내 Production HTTPS 주소 뒤에 `/api/agent-mcp`를 한 번만 붙여 AI 앱의 MCP 서버 URL에 넣습니다. OAuth를 쓴다면 이 전체 URL을 Auth0의 **API Identifier**에도 그대로 입력하세요. `list_folders`로 연습용 조회를 시험합니다. 함수에 도달하면 Preview·필수 설정 누락·만료는 503, 호스트 불일치는 404, 무인증은 401입니다. Vercel 배포 보호가 먼저 적용될 수 있습니다.
4. Vercel에 앱 비밀번호 저장을 허용할 때만 실계정을 연결합니다. 아직 연결하지 않았다면 로컬에서 `nmail-mcp account`로 본인 계정을 연결합니다. 이어서 `nmail-mcp cloud-key --write --naver`를 실행합니다. 네 값을 모두 교체하고 `NMAIL_LOGIN`에 아이디 앞부분, `NMAIL_APP_PASSWORD`에 전용 앱 비밀번호를 민감한 Production 변수로 저장합니다. 재배포 후 실제 IMAP 993 연결을 별도로 확인하세요.
5. `prepare_send` 같은 요청에 `requires_local_import`가 보이면 **아직 대기열에 들어오지 않은 상태**입니다. 결과의 `code` 값만 복사하세요. 검토 코드는 암호화되어 있지만 공유하지 마세요. 키 원문, 요청 ID 또는 네이버 인증번호를 붙여 넣지 마세요.
   - 발급한 컴퓨터와 동일한 사용자 계정의 터미널에서 **15분 이내**에 연습은 `nmail-mcp receive --lang ko`, 실계정은 `nmail-mcp receive --naver --lang ko`를 실행합니다. 입력을 요청할 때만 코드를 붙여 넣고 Enter를 누르세요. 입력 중 글자가 보이지 않는 것이 정상입니다.
   - 새 요청 ID가 나오면 최초 코드 발급부터 **15분 이내**에 해당 메일함 **3번** 또는 2절의 `review`로 검토합니다. 승인한 컴퓨터가 변경 및 발송을 수행합니다. 연습 결과는 해당 컴퓨터에만 남습니다.
   - 이미 가져온 코드는 재사용할 수 없습니다. 오류가 나면 먼저 해당 계정의 대기열과 실제 메일함을 확인하세요. 만료되었거나 키를 교체했다면 중복 요청이 없을 때만 새 코드를 요청하세요.
6. 조회 전용은 `cloud-key`에서 `--write`를 빼고 세 값을 교체한 뒤 `NMAIL_REVIEW_SECRET`을 삭제하세요. 30일 키의 교체·폐기는 검증값을 교체하거나 삭제한 뒤 재배포하고 이전 배포 접근도 차단합니다. `revoke`는 직접 운영하는 IP 서버 전용입니다. 유출 시 네이버 앱 비밀번호도 폐기합니다.

배포 설정은 서울 리전(`icn1`), 요청당 최대 45초, 인스턴스당 동시 4건입니다. 전체 인스턴스의 통합 요청 제한은 별도로 설정하세요.

### 연결이 안 될 때

- `NMAIL_HOST`에는 기본 호스트만, 클라이언트에는 `/api/agent-mcp`로 끝나는 전체 HTTPS 주소를 넣었는지 확인하세요. 브라우저 주소창은 GET 방식이므로 조회 시험에는 MCP 클라이언트에서 `list_folders`를 호출하세요.
- 401이면 키 원문과 `Bearer` 뒤 공백 한 칸을 확인하세요. 403이면 배포 보호와 출처 제한을 점검하세요. 405는 POST가 필요하고 429는 요청이 몰렸다는 뜻입니다. 503이면 Production 설정과 만료 시각을 확인하고 다시 배포하세요.
- 키가 노출되면 즉시 이전 배포 접근을 차단하고 키를 교체합니다. 이미 가져온 대기 요청은 계정별로 따로 취소하세요. 채팅이나 오류 보고서에는 비밀번호, 검토 코드, 인증 헤더, 메일 원문을 남기지 마세요.

## 5. 소스 검증과 운영 전 확인

개발자용 절차입니다. 설치한 프로그램을 사용할 때는 건너뛰세요. 소스 루트에서 Node.js 24.24.0, pnpm 12.11.2, OpenSSL 3, tar, zip을 준비합니다.

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm run test:pack
npm start -- check
```

`check`는 린트, 포맷, 타입, 테스트, 빌드와 합성 데이터 벤치마크를 실행합니다. `test:pack`은 npm 의존성을 내려받아 설치 파일을 검증합니다. 벤치마크만 실행하려면 `pnpm run bench`를 사용합니다.

모의 데이터와 로컬 TLS 시험으로는 실제 네트워크 성능이나 서비스 연동을 확인할 수 없습니다. 운영 전에 선택한 경로의 외부 도달성, 인증서와 키 갱신, 무인증 거부, 실제 계정 조회, 검토 취소를 따로 확인하세요. 실제 이동·발송은 대상과 영향을 확인한 뒤 필요한 경우에만 시험합니다.

<a id="local-storage"></a>

## 내 컴퓨터에 남는 정보와 재시작

**다시 열기** · 같은 PC에서 같은 사용자로 `nmail-mcp start` 또는 시작 파일을 실행하고 홈 3 → 메일함 3 → 요청 번호 → 1로 들어갑니다. 연습은 홈 1입니다. 만료 시각과 내용을 확인한 뒤 **지금 표시된 네 자리 숫자**를 직접 입력하세요. 이전 확인 숫자는 이어서 쓰지 않습니다.

| 구분                 | 저장 범위와 기간                                                                                                                    |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 네이버에서 받은 메일 | 폴더 목록, 제목, 본문과 첨부를 로컬 DB에 복제하지 않습니다. 선택한 결과는 AI에 전달될 수 있습니다.                                  |
| 이동, 읽음, 되돌리기 | 메일을 다시 찾는 폴더명과 UIDVALIDITY, UID, 요청한 변경 값을 보관합니다. 검토 시 네이버에서 대상을 다시 확인합니다.                 |
| 발송 대기            | 요청 ID, 계정 구분값, 생성 시각과 함께 수신자, 제목, 본문을 암호화합니다. 초안에 원문을 인용하면 그 부분도 포함됩니다.              |
| 접속 설정            | 앱 비밀번호, 기기 검토 키, 토큰 검증 정보와 인증서 키는 재접속을 위해 암호화해 따로 유지합니다. 15분 기한은 승인 요청에 적용됩니다. |
| 연습                 | 예시 메일의 상태는 암호화한 별도 파일에 남습니다. 연습 발송 결과에는 입력한 주소나 본문 대신 고정된 완료 문구만 나옵니다.           |
| 사전 허용            | 저장한 폴더·주소와 별도로 자동 실행 중복 확인용 해시와 시각을 기록합니다. 15분은 중복 판정 기간이며 파일 삭제 시점과는 다릅니다.    |

**총 15분**은 요청 생성부터 계산합니다. Vercel은 코드 발급 시점부터이며 가져오기와 재시작으로 연장되지 않습니다. 승인이나 취소 시 대기열에서 제거합니다. 실행 직전 요청을 소비하므로 승인 직후 전원이 꺼졌다면 메일함에서 실제 결과를 먼저 확인하세요. 대기열을 연 프로세스가 실행 중이면 만료 타이머로 정리합니다. PC가 꺼져 있거나 타이머가 없으면 암호문이 디스크에 남을 수 있습니다. 다음 메일함 실행 또는 대기열 접근 시 만료 건을 제거하며 만료된 요청은 실행할 수 없습니다. PC의 자동 시간 동기화를 켜세요.

- **보관 위치** · 계정별 `~/.nmail-ip/approvals-*.db`는 메모리에서 연 [SQLite](https://nodejs.org/download/release/v24.16.0/docs/api/sqlite.html) 전체를 [AES-256-GCM](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)으로 암호화한 파일입니다. 저장할 때마다 새 12바이트 난수를 쓰고 파일명과 형식 버전을 인증합니다. 마지막 요청을 제거하면 DB 파일도 지웁니다. 빈 잠금 파일은 여러 창의 동시 처리를 막습니다. Vercel 코드의 재사용 방지용 빈 파일에는 메일이 없습니다.
- **키 관리** · `~/.nmail-keys/local-v1.key`는 자동 생성한 32바이트 키입니다. Mac과 Linux에서 폴더 권한은 700, 파일 권한은 600입니다. Windows는 사용자 폴더(`%USERPROFILE%`)의 로컬 NTFS 접근 권한을 검사하며 본인, SYSTEM, 관리자 외 계정이 접근할 수 있으면 중단합니다. WSL에서 쓰던 데이터는 자동으로 옮겨지지 않습니다. 키와 DB를 Git, Vercel, 공유 폴더, AI 설정에 넣지 마세요. 같은 사용자 권한을 가진 프로그램이나 관리자, 키까지 복사한 사람은 내용을 열 수 있습니다. 운영체제 디스크 암호화와 화면 잠금을 함께 사용하세요.
- **업데이트** · 이전 버전과 AI 앱을 모두 종료하세요. 새 버전에서 기존 계정과 승인 파일의 소유자, 권한, 형식을 확인하고 암호화합니다. 이전 Vercel 전달 코드는 가져올 수 없습니다. 대기열을 먼저 확인하고 필요할 때만 새 요청을 만드세요. 과거 백업, SSD의 삭제 흔적, 터미널 기록과 AI 서비스의 보관 사본까지 지우지는 못합니다.
- **오류와 해제** · 키가 없거나 DB가 손상되면 실행을 멈춥니다. 새 키로 기존 파일을 복구할 수 없습니다. 승인 대기 DB를 예전 사본으로 되돌리면 처리한 요청이 다시 보일 수 있으니 복원 후 바로 승인하지 마세요. 홈 4로 계정을 해제하고 네이버에서 앱 비밀번호를 폐기하세요. 외부 서비스에 넣은 값은 각 서비스에서 지워야 합니다.
