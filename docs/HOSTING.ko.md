# 내 AI에 연결할 메일 서버 만들기

**한국어** · [English](HOSTING.md) · [처음으로](../README.md) · [AI 앱별 연결](CONNECT.ko.md) · [세부 설정](ADVANCED.ko.md)

**이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다.** [Claude Desktop 등 로컬 앱](CONNECT.ko.md#claude-desktop)은 내 PC에서 바로 연결할 수 있습니다. [Gemini 웹](CONNECT.ko.md#gemini-web) 등에서 서버 주소를 요구하면 먼저 [앱의 인증 방식](CONNECT.ko.md#web)을 확인하세요.

**0.3.0-preview.6 · 개인용**. 두 방법 모두 도메인 구매나 Cloudflare 가입이 필요 없습니다. GitHub Pages는 안내 문서만 제공합니다.

| 운영 방법                     | 준비물                                                          | AI 연결 경로     |
| ----------------------------- | --------------------------------------------------------------- | ---------------- |
| [내 Vercel 프로젝트](#vercel) | 개인 Vercel 계정과 내 저장소 또는 소스 폴더. 공유기 설정 불필요 | `/api/agent-mcp` |
| [내 공인 IP](#ip)             | 고정 공인 IPv4, 계속 켜 둘 컴퓨터, 외부 TCP 80·443              | `/agent-mcp`     |

표의 경로는 **본인 HTTPS 주소 끝에 붙이는 부분**입니다. Vercel은 항상 내 컴퓨터에서 직접 승인합니다. 공인 IP 서버는 [사전 허용](ADVANCED.ko.md#review)을 선택할 수 있습니다.

## Vercel

### 1. 비용과 준비물 확인

- [Vercel Hobby](https://vercel.com/docs/plans/hobby)는 개인 비상업용 무료 요금제로, 기본 HTTPS 주소를 제공합니다. 함수 호출·CPU·전송량 한도를 넘으면 이용이 일시 제한될 수 있습니다. **Usage**에서 확인하세요.
- 앱이 OAuth만 지원하면 이 설정에는 별도 Auth0 계정이 필요합니다. [요금제](https://auth0.com/pricing)와 [Resource Parameter Compatibility Profile](https://auth0.com/ai/docs/mcp/guides/resource-param-compatibility-profile), **Include Issuer in Authorization Responses** 사용 가능 여부를 확인하세요. Auth0 기능과 AI 앱의 커넥터 권한은 무료가 아닐 수 있습니다.
- 승인할 컴퓨터에 [명령행 프로그램](NPM.ko.md)을 설치하고 `nmail-mcp check`로 연습 메일을 확인하세요.
- Windows에서는 **명령 프롬프트**에서 `nmail-mcp.cmd`와 `npx.cmd`를 사용하세요. 예를 들어 `nmail-mcp.cmd check`로 검사합니다.

### 2. 내 프로젝트 배포

**내 GitHub 저장소** 또는 **이미 갖고 있는 소스 폴더**에서 `package.json`, `vercel.json`, `pnpm-lock.yaml`, `api/`, `src/`, `scripts/`가 함께 있는지 확인하세요. 저장소의 공개 범위와 별도로 배포한 사이트의 접근 권한을 확인하세요. **`.env`, `.vercel`, `.nmail-ip`, `.nmail-keys`, 비밀번호, 키, 메일, 로그는 올리지 마세요.**

**방법 A · 내 GitHub 저장소 가져오기**
저장소가 없다면 GitHub에 로그인해 [프로젝트 저장소](https://github.com/chaeho95/naver-mail-mcp)를 여세요. 오른쪽 위 **Fork**를 누르고 **Owner**에서 내 계정을 고른 뒤 **Create fork**를 누르세요. 공개 사본에는 비밀번호나 환경 변수를 입력하지 마세요.

1. [Vercel 가져오기](https://vercel.com/new/import)에서 내 저장소를 선택하고 **Import**를 누릅니다. 조직 소유 저장소라면 [Hobby에서 가져올 수 있는 저장소 조건](https://vercel.com/docs/git)을 먼저 확인하세요.
2. 저장소 최상위에 `package.json`이 있으면 **Root Directory**는 `./`로 둡니다. **Application Preset**은 **Other**, Node.js는 **24.x**로 맞춥니다. 설치·빌드·출력은 `vercel.json` 설정을 유지하고 **Deploy**를 누릅니다. 이후 운영 브랜치 변경은 자동 배포됩니다.

**방법 B · 내 소스 폴더에서 배포**

소스 폴더에서 터미널을 열고 [Vercel CLI](https://vercel.com/docs/cli/deploy) 명령을 한 줄씩 실행합니다. 본인 계정, 새 프로젝트, 현재 폴더를 선택하세요. 두 번째 명령으로 운영 배포가 시작됩니다.

```sh
npx vercel@latest login
npx vercel@latest deploy --prod
```

### 3. 내 주소 확인

배포 상태가 **Ready**이면 **내 Vercel 프로젝트 → Production → Domains**에서 본인이 배포한 [기본 도메인](https://vercel.com/docs/deployments/generated-urls)을 찾습니다. **`.vercel.app`으로 끝나는 운영 호스트만** 복사하세요. Preview 주소나 개별 배포 주소는 쓰지 않습니다. 내 프로젝트에 표시되지 않은 주소에는 인증 정보를 입력하지 마세요.

| 어디에 쓰나요?                | 무엇을 넣나요?                                                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- |
| Vercel 환경 변수 `NMAIL_HOST` | 복사한 소문자 호스트만 입력합니다. `https://`, 슬래시, 경로는 빼세요.                                   |
| 브라우저에서 안내 열기        | 호스트 앞에 `https://`를 붙인 **내 Production HTTPS 주소**를 엽니다. 루트에는 안내 페이지가 표시됩니다. |
| AI 앱의 MCP 서버 URL          | 내 Production HTTPS 주소 끝의 `/`를 지우고 **`/api/agent-mcp`를 한 번만** 붙입니다.                     |

### 4. 연습용 인증 설정

[AI 앱에 맞는 방법](CONNECT.ko.md#web) 하나를 골라 **승인할 컴퓨터**에서 실행합니다. 폴더와 최근 제목만 보려면 `--write`를 빼고 `NMAIL_REVIEW_SECRET`을 삭제하세요.

| 인증 방법    | 연습용 명령                           | 주의점                                                             |
| ------------ | ------------------------------------- | ------------------------------------------------------------------ |
| 고정 키      | `nmail-mcp cloud-key --write`         | 한 번 표시되는 키 원문은 AI 앱의 보안 입력란에만 사용하세요.       |
| Auth0 로그인 | `nmail-mcp cloud-key --oauth --write` | [Auth0 설정](CONNECT.ko.md#oauth)에서 본인과 허용 앱만 지정하세요. |

1. Vercel 프로젝트 **Settings → Environment Variables**에서 **Production만** 선택하고 3단계의 `NMAIL_HOST`를 입력합니다.
2. 출력된 `NMAIL_` 항목마다 등호 왼쪽은 **Key**, 오른쪽은 **Value**에 넣습니다. `NMAIL_MODE`는 `demo`, `NMAIL_EXPIRES`는 출력 그대로 입력합니다. `NMAIL_REVIEW_SECRET`은 자물쇠로 **Sensitive**를 켭니다.
3. 고정 키는 검증값 `NMAIL_KEY_SHA256`만 저장합니다. OAuth는 이 항목을 삭제하고 `NMAIL_AUTH=oauth`, `NMAIL_OAUTH_ISSUER`, `NMAIL_OAUTH_SUBJECT`, `NMAIL_OAUTH_CLIENT_ID`를 지정합니다.

4. **Add More**로 변수를 추가하고 설정을 저장합니다. **Deployments → 운영 배포 옆 … → Redeploy**를 누르세요. [환경 변수](https://vercel.com/docs/environment-variables/managing-environment-variables)는 새 배포부터 적용됩니다.

### 5. 내 주소에서 연결 확인

1. 터미널에 `curl -q -i`를 입력하고 **공백 한 칸** 뒤에 3단계에서 만든 **내 MCP 서버 URL**을 붙입니다. 내 프로젝트의 호스트와 경로를 다시 확인한 뒤 Enter를 누르세요. **키나 비밀번호는 넣지 않습니다.**
2. **401**과 `WWW-Authenticate`의 `nmail-vercel`이 보이면 인증을 요구하는 정상 응답입니다. Vercel 로그인 화면은 배포 보호, 404는 호스트·경로, 503은 운영 설정·만료일을 확인하세요.
3. [앱별 안내](CONNECT.ko.md#web)에 따라 **Streamable HTTP**에 같은 MCP 주소를 넣습니다. 고정 키는 `Authorization`에 `Bearer`와 공백 한 칸 뒤에 키 원문을 넣습니다. 앱이 접두어를 붙이면 원문만 넣으세요. OAuth는 본인 Auth0 계정으로 로그인합니다.
4. AI에 “`list_folders`로 메일함 이름과 mode만 보여 줘”라고 요청합니다. `demo`와 `INBOX`가 나오면 성공입니다. 조회 전용은 도구 2개, `--write`는 7개입니다.

**연습 모드에서만** `--write`를 썼다면 “`prepare_send`로 friend@example.org에 제목과 본문이 ‘연습’인 초안을 만들어 줘”라고 요청하세요. `requires_local_import`는 아직 발송되지 않았다는 뜻입니다.

1. 키를 발급한 컴퓨터와 사용자 계정에서 `nmail-mcp receive --lang ko`를 실행하고 입력을 요청할 때 결과의 `code`만 붙여 넣습니다.
2. 요청 ID가 나오면 터미널에서 `nmail-mcp start --lang ko`를 실행합니다. **연습 메일함 열기**를 고른 뒤 **승인 대기 및 되돌리기**에서 해당 요청을 선택하세요. **요청 취소**를 고르거나 **내용 검토**에서 확인한 뒤 화면에 나온 네 자리를 직접 입력하세요. 연습 결과는 컴퓨터에만 남습니다.

**발급부터 승인까지 총 15분**입니다. 일회용 코드와 로컬 대기열은 AES-256-GCM으로 암호화하고 변조 여부를 확인합니다. 코드를 공유하지 마세요. 재시작하면 만료 전 요청이 복구되며, 가져오거나 재시작해도 시간이 늘어나지 않습니다. Vercel은 로컬 자동 승인 규칙이 있어도 자동 실행하지 않습니다.

### 6. 실계정 전환과 중단

**Vercel에 앱 비밀번호를 저장해도 될 때만** [네이버 설정](NAVER.md) 후 메일 프로그램에서 **네이버 메일 연결**을 선택하고 계정을 등록하세요. 4단계 명령에 `--naver`를 추가하고 새 출력값으로 교체합니다. `NMAIL_LOGIN`은 `@naver.com` 앞부분, `NMAIL_APP_PASSWORD`는 전용 앱 비밀번호입니다. 둘 다 **Sensitive**로 지정하세요.

재배포하고 AI를 다시 연결해 `naver`를 확인합니다. 실계정은 `nmail-mcp receive --naver --lang ko`로 가져와 메일 프로그램에서 **내 네이버 메일 열기**를 선택한 뒤 **승인 대기 및 되돌리기**에서 검토합니다. 발송은 되돌릴 수 없습니다.

- **갱신**하려면 새 값을 발급해 교체하고 재배포합니다. 설정은 최대 30일간 유효합니다.
- [잠시 멈추려면](https://vercel.com/docs/projects/managing-projects) **Settings → General → Pause Project**를 사용합니다.
- **종료**할 때는 AI 연결과 기존 배포 접근을 차단하고 인증 정보와 전용 앱 비밀번호를 폐기하세요. 대기 요청도 따로 취소합니다. `nmail-mcp revoke`는 공인 IP 서버 전용입니다.

## IP

고정 공인 IPv4를 직접 관리하고 AI 앱이 숫자 주소와 고정 키를 허용할 때 선택하세요. 인증서는 무료지만 회선·고정 IP·서버 비용이 생길 수 있습니다. 통신사가 포트를 막거나 공유 주소를 제공한다면 [Vercel](#vercel)을 확인하세요.

1. [세부 설정 1·3절](ADVANCED.ko.md)에 따라 명령행을 준비하고 서버의 내부 주소를 고정합니다. 공유기와 방화벽에서 외부 **TCP 80 → 서버 28080**, **TCP 443 → 서버 28443**을 연결합니다. 기존 웹 서버와 충돌하면 멈추고 관리 포트는 열지 마세요.
2. 아래 `YOUR_PUBLIC_IPV4`를 내 공인 IPv4 숫자 주소로 바꿉니다. 한 줄씩 실행하세요. `doctor`는 주소 형식과 내부 포트만 확인합니다. 오류를 해결한 뒤 `up`을 실행하세요.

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

3. [Let’s Encrypt 약관](https://letsencrypt.org/repository/)과 공인 IP 공개에 동의할 때만 진행합니다. 시험 발급 후 실제 인증서를 받습니다. 한 번 표시되는 키를 안전하게 보관하고 서버 창을 열어 두세요.
4. 다른 인터넷 회선의 컴퓨터에서 첫 줄로 같은 주소를 설정하고 Windows는 `nmail-mcp.cmd probe --ip "%PUBLIC_IP%"`, Mac과 Linux는 `nmail-mcp probe --ip "$PUBLIC_IP"`를 실행하세요. 인증 없는 요청에 401이 나오는지 확인하고 인증서 지문을 서버 화면과 대조합니다.
5. AI 앱에는 내 공인 IPv4 앞에 `https://`, 끝에 **`/agent-mcp`**를 붙인 주소와 Bearer 키를 넣습니다. 이 경로에는 **`/api`가 없습니다**. `list_folders`로 `demo`를 확인합니다. `pending_owner_approval` 요청은 서버 컴퓨터에서 메일 프로그램을 열고 **연습 메일함 열기**를 선택한 뒤 **승인 대기 및 되돌리기**에서 요청 생성 후 15분 안에 검토합니다.
6. [IP 인증서](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability)는 160시간 유효합니다. 서버는 유효기간 절반부터 갱신을 시도합니다. 갱신에도 [외부 80번 포트](https://letsencrypt.org/docs/challenge-types/)가 필요하며 만료되면 서버가 멈춥니다. 실계정 전환과 30일 키 교체는 [세부 설정 3절](ADVANCED.ko.md)을 따르세요.

**공인 IP 서버의 자동 승인**은 같은 계정의 모든 쓰기 세션에 적용됩니다. [AI 자동 승인 범위 설정에서 규칙을 저장](ADVANCED.ko.md#review)하고 AI가 `autoApprove: true`로 요청한 경우에만 실행합니다. `auto_executed`면 완료된 작업입니다. 중복 판정은 15분이며 결과가 불분명하면 재시도하지 마세요.

**중단**하려면 서버 창에서 **Ctrl+C**를 누르고 `nmail-mcp revoke`로 연습 키를 폐기합니다. 실계정은 `nmail-mcp revoke --naver`를 사용하세요. AI 앱의 연결을 지우고 전용 포트 전달 규칙을 해제한 뒤 대기 요청도 취소합니다.
