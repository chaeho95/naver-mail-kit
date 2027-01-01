# 어떤 AI에 네이버 메일을 연결할까요?

**한국어** · [English](CONNECT.md) · [홈](../README.md) · [설치부터 따라 하기](START.ko.md) · [네이버 계정 설정](NAVER.md)

**내 PC에서 MCP 서버를 실행하고, 연결한 AI에서 메일을 요청합니다.** 번호 메뉴는 초기 연결과 승인 설정에 씁니다. 이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다. 웹에서 서버 URL이 필요하면 [직접 운영할 방법](HOSTING.ko.md)을 선택하세요.

**0.3.0-preview.6 · 개인용**. 도메인을 사거나 Cloudflare에 가입할 필요는 없습니다. **Gemini 웹**은 웹에서 서버 주소를 등록합니다. **Antigravity CLI**는 터미널에서 `agy`로 실행합니다.

| 사용하는 앱                                                                      | 필요한 것                                         |
| -------------------------------------------------------------------------------- | ------------------------------------------------- |
| [Antigravity CLI](#antigravity-cli)                                              | 내 컴퓨터의 전용 폴더                             |
| [Claude Desktop](#claude-desktop) · [Antigravity 앱](#antigravity-app)           | 내 컴퓨터에서 복사한 설정                         |
| [ChatGPT Desktop](#chatgpt-desktop)                                              | 로컬 MCP 플러그인 ZIP 가져오기 권한(Windows 제외) |
| [Gemini 웹](#gemini-web) · [ChatGPT 웹](#chatgpt-web) · [Claude 웹](#claude-web) | [내 HTTPS 서버](#web)와 앱이 지원하는 인증 방식   |

## 먼저 연습 메일로 확인하세요

1. [시작용 ZIP](START.ko.md)을 모두 풀고 [Windows](WINDOWS.ko.md)는 `start.cmd`, Mac은 `start.command`를 두 번 클릭하세요. Linux는 `bash start.sh`를 실행합니다. 전역 설치를 했다면 Windows 명령 프롬프트에서 `nmail-mcp.cmd start --lang ko`, Mac과 Linux에서는 `nmail-mcp start --lang ko`로 시작할 수 있습니다.
2. **홈 7**로 로컬 서버의 도구 7개와 연습용 받은메일함을 확인하세요. AI 앱 연결은 다음 단계입니다.
3. **홈 6 → 1**을 누르세요. 숫자마다 Enter를 누릅니다. 연습 메일함을 이미 열었다면 **메일함 5**에서 같은 화면이 나옵니다.

4. Antigravity CLI는 **1**, Antigravity 앱이나 Claude Desktop에 직접 연결하려면 **2**, ChatGPT Desktop 플러그인은 **3**(Windows 제외), 웹 연결은 **4**를 선택하세요.

아래에서 내 앱에 맞는 설정을 마치고 **AI 대화창**에서 이렇게 요청하세요.

> 연결한 네이버 메일의 `list_folders`를 호출하고 반환된 mode와 폴더 이름만 보여 줘.

결과에 **`demo`와 `INBOX`**가 보이면 [이동 연습](#practice)으로 넘어갑니다. 앱 메뉴는 계정과 지역에 따라 다릅니다. 서비스별 로그인과 연결 검증 범위는 [검증 기록](../VERIFICATION.md)에서 확인하세요.

## Antigravity CLI

1. [Antigravity CLI](https://antigravity.google/docs/getting-started/?tab=cli)를 설치하고 **홈 6 → 1 → 1**을 선택합니다. 프로그램이 전용 폴더와 설정 파일을 만듭니다. 서버 URL, Client ID, 비밀번호는 필요 없습니다.

2. 새 창에서 운영체제에 맞는 명령 하나만 실행합니다. 직접 만든 연습 폴더인지 확인한 뒤 로그인하고 폴더 신뢰 안내를 따르세요.

**Windows 명령 프롬프트**

```cmd
cd /d "%USERPROFILE%\NaverMailPractice" && agy
```

**Mac · Linux**

```sh
cd "$HOME/NaverMailPractice" && agy
```

3. [Antigravity의 MCP 관리 화면](https://antigravity.google/docs/mcp/?tab=cli)에서 안내하는 대로 `/mcp`를 입력하고 Enter를 누릅니다. `naver-mail`과 도구 7개를 확인한 뒤 Esc로 나와 `list_folders`로 `demo`와 `INBOX`를 확인합니다. AI로 도구를 사용할 때는 `agy`를 켜 두세요.

실계정은 **홈 3 → 메일함 5 → 1**로 설정한 뒤 위 명령에서 `NaverMailPractice`를 `NaverMailPersonal`로 바꾸어 실행하세요.

## Claude Desktop

1. **홈 6 → 1 → 2** 또는 **연습 메일함 5 → 2**에서 연결 설정(JSON)을 복사하세요. Windows에서도 같은 번호를 사용합니다.
2. [Claude Desktop 설정 안내](https://modelcontextprotocol.io/docs/develop/connect-local-servers)에 따라 **Settings → Developer → Edit Config**를 열고 원본 파일을 따로 보관하세요.
3. 빈 파일에는 JSON 전체를 붙입니다. 기존 설정이 있으면 `mcpServers` 아래 `naver-mail` 항목만 추가하거나 교체하세요. URL이나 비밀번호를 추가할 필요가 없습니다.
4. 저장한 뒤 앱을 완전히 종료하고 다시 엽니다. 새 채팅의 **+**에서 `naver-mail` 도구를 확인하고 `list_folders`로 `demo`와 `INBOX`를 확인합니다. 설정 오류가 나면 사본을 복원하세요.

## Antigravity App

1. [Antigravity 설정](https://antigravity.google/docs/mcp/)에서 **Plugins → Installed → MCP Servers**를 엽니다. 안 보이면 **Settings → General → Interface Layout → Software Engineering**을 확인하세요.

2. **내 컴퓨터에서 연결**할 때는 Windows에서도 **홈 6 → 1 → 2** 또는 **연습 메일함 5 → 2**로 JSON을 복사합니다. **Copy Config File Path**로 경로를 복사해 설정 파일을 열고 [Claude Desktop과 같은 방법](#claude-desktop)으로 `mcpServers.naver-mail`을 추가하세요. 저장 후 서버 옆 **⋮ → Restart**를 누르고 4단계로 가세요.

3. **원격 연결**을 원하면 **Add MCP Server (+) → + Custom**에서 **Server URL**에 [내 전체 주소](#web)를 입력하고 **Continue**를 누릅니다. 로컬 JSON은 이 칸에 넣지 않습니다. 서버에 설정한 인증 방식 하나만 선택하세요.

   - **고정 키**는 **+ Add extra header**에서 이름에 `Authorization`, 값에 `Bearer <키 원문>`을 입력합니다. `Bearer` 다음 한 칸을 띄우고 꺾쇠 없이 키를 붙이세요.
   - **OAuth**는 [Auth0](#oauth)의 **Allowed Callback URLs**에 `https://antigravity.google/oauth-callback`을 저장합니다. 앱의 **OAuth client → Your own OAuth client**에서 Antigravity용 **Client ID**와 **Client secret**을 각각 입력합니다.

   **Add**를 누르고 필요하면 **Authenticate**로 로그인합니다.

4. 새 대화에서 `list_folders`를 요청해 `demo`와 `INBOX`를 확인하세요.

## ChatGPT Desktop

[OpenAI의 플러그인 지원 조건](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt)에서 로컬 MCP와 ZIP 가져오기가 모두 허용되는지 확인하세요. 이 프로젝트의 플러그인은 Windows용 ChatGPT Desktop에서 지원하지 않습니다.

1. **메일함 5 → 3**에서 파일 이름을 확인합니다. 설치 폴더의 전용 플러그인 `plugins/NaverMail-Practice.zip`을 찾으세요. 이 ZIP은 풀지 마세요. 파일이 없다면 설치 폴더 전체를 올리지 말고 [다른 로컬 연결 방법](#claude-desktop)을 확인하세요.

2. [ChatGPT 웹의 Plugins](https://chatgpt.com/plugins)에서 **Add ZIP file**을 누르고 연습용 ZIP만 가져옵니다. 전체 소스, 계정 파일, 앱 비밀번호는 올리지 마세요.
3. 같은 컴퓨터의 **ChatGPT Desktop**에서 같은 계정과 작업공간을 열고 `naver-mail-practice`를 설치하거나 켜세요. 새 대화에서 선택해 `list_folders`로 `demo`와 `INBOX`를 확인합니다. 이 로컬 도구는 웹이나 모바일에서 실행되지 않습니다.
4. 버전을 바꾸면 해당 버전의 플러그인을 다시 가져오세요. 실계정은 연습용을 끄고 `plugins/NaverMail-Personal.zip`으로 반복합니다.

## Web

**메일함 5 → 4**는 연결 방법을 보여 줍니다. 웹에서 쓸 서버는 [내 명의로 직접 만드세요](HOSTING.ko.md#vercel). GitHub Pages는 안내 문서만 제공합니다. Vercel을 쓴다면 **내 프로젝트 → Production → Domains**에서 본인에게 배정된 기본 도메인만 복사하세요. Preview 주소나 개별 배포 주소는 쓰지 않습니다.

| 서버                                        | AI 앱의 MCP 서버 URL                                                | 가능한 인증                                                 |
| ------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------- |
| Vercel                                      | 내 Production HTTPS 주소 뒤에 `/api/agent-mcp` 한 번                | [Auth0 로그인](#oauth) 또는 [고정 키](HOSTING.ko.md#vercel) |
| [직접 운영하는 공인 IPv4](HOSTING.ko.md#ip) | `nmail-mcp up`이 표시한 내 공인 IP의 HTTPS 주소와 `/agent-mcp` 경로 | 고정 키만 지원. 앱에서 숫자 주소를 허용해야 합니다.         |

Vercel 도메인만 복사했다면 앞에 `https://`를 붙이세요. 주소 끝에 `/`가 있으면 지운 뒤 표의 경로를 한 번만 붙입니다. 이미 전체 URL이면 그대로 사용하세요. 주소나 대화창에 키·비밀번호를 넣지 마세요. 개인 메일 연결을 조직에 공유하지 마세요.

### Gemini Web

1. [Gemini 웹](https://gemini.google.com/)에서 **맞춤설정 → 커넥터 → + 맞춤**을 엽니다. 영어 화면에서는 **Customize → Connectors → + Custom**입니다. [Google 지원 조건](https://support.google.com/gemini/answer/17209137?hl=en)에는 미국·영어·만 18세 이상·기록을 켠 개인 계정이라는 제한이 있습니다. 버튼이 보여도 계정에 따라 연결이 제한될 수 있습니다.

2. **MCP 서버 URL**에 [내 Production HTTPS 주소 뒤에 `/api/agent-mcp`를 붙인 전체 URL](#web)을 입력합니다. **추가 설정 자세히 보기**를 펼칩니다.

3. [Google이 이 연결에 제공한 Redirect URI](https://developers.google.com/connected-apps/mcp/oauth)를 확인한 경우에만 [Auth0](#oauth)의 Gemini용 앱 **Allowed Callback URLs**에 그대로 저장합니다. 확인할 수 없으면 여기서 멈추세요. [Antigravity CLI](#antigravity-cli)에서는 로컬로 연습할 수 있습니다.
4. 같은 Auth0 앱의 **Client ID**를 Gemini의 **클라이언트 ID**에, **Client Secret**을 **클라이언트 비밀번호**에 입력합니다. 네이버 앱 비밀번호를 쓰면 안 됩니다.
5. [Vercel 설정](#oauth)을 마친 뒤 **다음**을 누릅니다. 본인 Auth0 계정으로 로그인하고 권한을 검토하세요. 새 대화에서 `@`로 앱을 선택하고 `list_folders`로 `demo`와 `INBOX`를 확인합니다.

화면이 다르면 [연결된 앱](https://gemini.google.com/apps)의 **Custom apps → Add a custom app → Advanced features → Show more**를 확인하세요. [개발자 모드](https://developers.google.com/connected-apps/mcp/dev-mode/usage?hl=ko)는 별도의 시험 화면입니다.

### ChatGPT Web

1. [ChatGPT Plugins](https://chatgpt.com/plugins)에서 **+ → Add custom MCP server**를 선택합니다. 이름을 정하고 **Connection**에 [내 Vercel MCP 서버 URL](#web)을 입력합니다. 메뉴가 없으면 [지원 요금제와 권한](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)을 확인하세요.
2. **OAuth**에서 사전 등록한 **Client ID**와 **Client secret**을 직접 입력할 수 있을 때만 [Auth0](#oauth)의 ChatGPT용 값을 넣습니다. 자동 등록(DCR)이나 클라이언트 문서(CIMD)만 지원하면 이 방식은 쓸 수 없습니다. 고정 키를 입력하지 마세요.
3. [OpenAI 인증 화면과 콜백 안내](https://developers.openai.com/plugins/build/auth)에 따라 **이 연결의 관리 화면에 표시된 Redirect URI 전체**를 로그인 전에 Auth0의 **Allowed Callback URLs**에 저장합니다. `https://chatgpt.com/connector_platform_oauth_redirect` 또는 `https://chatgpt.com/connector/oauth/`로 시작하는 주소가 보일 수 있습니다. 반드시 본인 화면의 값을 복사하세요.
4. 경고와 권한을 검토한 뒤 동의하면 **Create as a plugin**을 누릅니다. [공식 연결 절차](https://developers.openai.com/plugins/deploy/connect-chatgpt)에 따라 로그인하고 도구를 검토한 뒤 설치하세요. 새 대화에서 `@`로 선택해 `list_folders`로 `demo`와 `INBOX`를 확인합니다.

### Claude Web

1. **플러그인 추가 또는 관리 → 커넥터 탭 → 추가 → 커스텀 커넥터 추가**를 선택합니다. [커넥터 바로 열기](https://claude.ai/customize/connectors)

   버튼이 비활성화되어 있으면 [Claude 지원 조건](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)에서 요금제와 조직 권한을 먼저 확인하세요.

2. **Remote MCP server URL**에 [내 서버의 전체 MCP 주소](#web)를 넣고 **Continue**를 누릅니다.
3. **Sign-in method**에서 하나를 선택합니다. 개인용 고정 키라면 **API key → Send as → Authorization: Bearer**를 선택하고 키 원문만 입력합니다. Claude가 `Bearer`를 붙입니다.
4. OAuth를 쓰는 경우에는 [Auth0](#oauth)의 Claude용 **Allowed Callback URLs**에 `https://claude.ai/api/mcp/auth_callback`을 저장합니다. **OAuth → Your own OAuth client**의 **Client ID**, **Client secret**에 해당 앱의 두 값을 넣습니다.
5. **Add**를 누르고 필요하면 **Connect**로 로그인합니다. 새 대화의 **+ → Connectors**에서 켜고 `list_folders`로 `demo`와 `INBOX`를 확인합니다.

## OAuth

Vercel에서 **Auth0 로그인**을 선택할 때만 진행합니다. Auth0가 본인과 AI 앱을 확인합니다. 네이버 메일 계정은 별도로 연결합니다.

### 1. Vercel 주소 준비

1. [명령행 설치](ADVANCED.ko.md) 후 `nmail-mcp check`로 확인합니다. [Vercel 배포 안내](HOSTING.ko.md#vercel)에 따라 본인 계정에 전체 소스를 배포합니다. 소스 최상위에 `package.json`이 있다면 **Root Directory**는 `./`, **Application Preset**은 **Other**로 두고 **Deploy**를 누릅니다. Windows 명령 프롬프트에서는 `nmail-mcp` 대신 `nmail-mcp.cmd`를 입력합니다.

2. 내 Vercel 프로젝트의 **Production → Domains**에서 [기본 도메인](https://vercel.com/docs/deployments/generated-urls)을 복사하세요.

   - **`NMAIL_HOST`**에는 복사한 소문자 호스트 이름만 입력합니다. `https://`와 경로는 뺍니다.
   - **MCP 서버 URL**에는 내 Production HTTPS 주소 뒤에 `/api/agent-mcp`를 한 번만 붙입니다. 끝에 `/`를 붙이지 않습니다.
   - **Auth0 API Identifier**에는 위 MCP 서버 URL 전체를 그대로 복사합니다.

### 2. Auth0에서 본인과 앱 등록

1. [Auth0 Dashboard](https://manage.auth0.com/)에서 개인용 테넌트를 준비합니다. **Applications → APIs → Create API**에서 위 주소를 Identifier로 지정하고 **RS256**으로 만듭니다. [API 설정](https://auth0.com/docs/get-started/apis/api-settings)에서 **Permissions**에 `mail:read`와 `mail:prepare`를 추가합니다. 조회 전용은 첫 권한만 필요합니다.
2. 테넌트 **Settings → Advanced → Settings**에서 [Resource Parameter Compatibility Profile](https://support.auth0.com/center/s/article/mcp-audience-error-with-auth0)을 켜세요. MCP가 보내는 `resource`가 이 API의 대상(`aud`)이 되도록 합니다.
3. **User Management → Users**에서 실제로 로그인할 본인의 사용자를 만들거나 선택합니다. **User ID** 전체를 복사합니다. 이메일 주소나 네이버 아이디를 대신 쓰면 안 됩니다. 역할 기반 접근 제어(RBAC)가 켜져 있으면 [본인에게 권한을 부여](https://auth0.com/docs/manage-users/access-control/configure-core-rbac/rbac-users/assign-permissions-to-users)합니다.
4. **Applications → Applications → Create Application**에서 AI 서비스마다 앱 하나를 등록합니다. 비밀값을 받는 웹 클라이언트는 **Regular Web Applications**를 선택합니다. **Authorization Code**와 PKCE(S256)를 사용하고 앱이 요구하는 토큰 인증 방식에 맞춥니다. [API 접근 정책](https://auth0.com/docs/get-started/applications/application-access-to-apis-client-grants)이 권한 부여를 요구하면 해당 앱의 사용자 위임 접근에 필요한 권한만 허용하세요. 기계 간 로그인은 지원하지 않습니다.
5. 앱의 [Settings → Allowed Callback URLs](https://auth0.com/docs/get-started/applications/application-settings)에 로그인 후 돌아갈 **정확한 주소 하나**를 등록하고 저장합니다. 주소가 확인되지 않으면 등록을 멈추세요. 와일드카드(`*`), 예시 주소, MCP URL은 넣지 마세요. 위에서 만든 앱의 **Settings → Basic Information**에 있는 **Client ID**와 **Client Secret**을 그 앱의 OAuth 입력란으로 복사합니다. Vercel에는 Client ID만 등록합니다. 콜백 위치는 [Gemini](#gemini-web), [ChatGPT](#chatgpt-web), [Claude](#claude-web), [Antigravity 앱](#antigravity-app)에서 확인하세요.

### 3. Vercel에 설정하고 확인하기

승인에 사용할 컴퓨터의 개인 터미널에서 연습 설정을 생성하세요.

```sh
nmail-mcp cloud-key --oauth --write
```

Vercel 프로젝트 **Settings → Environment Variables**에서 **Production에만** 저장합니다. 등호 왼쪽은 **Key**, 오른쪽은 **Value**에 입력하세요. 기존 `NMAIL_KEY_SHA256`은 **삭제**합니다. 빈 값도 남기지 마세요.

표의 항목마다 **Add More**로 값을 추가하고 민감한 값은 **Sensitive**를 켭니다. 저장한 뒤 아래 순서대로 다시 배포하세요.

| 이름                                   | 값                                                                                                      |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `NMAIL_AUTH`, `NMAIL_MODE`             | 각각 `oauth`, `demo`                                                                                    |
| `NMAIL_EXPIRES`, `NMAIL_REVIEW_SECRET` | 같은 실행에서 나온 만료 시각과 검토용 비밀값 전체. 비밀값은 Sensitive로 지정                            |
| `NMAIL_HOST`                           | 내 Vercel 프로젝트 **Production → Domains**의 기본 호스트만 입력                                        |
| `NMAIL_OAUTH_ISSUER`                   | Auth0의 **Applications → Applications → 내 앱 → Settings → Domain** 값 앞에 `https://`, 끝에 `/`를 붙임 |
| `NMAIL_OAUTH_SUBJECT`                  | 소유자 Auth0 User ID 전체                                                                               |
| `NMAIL_OAUTH_CLIENT_ID`                | 등록한 앱의 Client ID. 여러 앱은 쉼표로 구분                                                            |

1. **Deployments → Redeploy** 후 내 Production HTTPS 주소 뒤에 `/.well-known/oauth-protected-resource/api/agent-mcp`를 붙여 브라우저에서 엽니다. `resource`는 전체 MCP URL, `authorization_servers`는 Auth0 주소인지 확인하세요. 브라우저에서 MCP 주소 자체를 열면 인증 전에는 401이 정상입니다.
2. 선택한 AI의 설정으로 돌아가 Auth0에 등록한 본인 계정으로 로그인합니다. `list_folders`에서 `demo`를 확인합니다. 401이 계속되면 발급자, User ID, Client ID, API 주소와 토큰 만료를 확인하세요. 403이면 요청 출처와 권한을, 503이면 Production 설정과 만료 시각을 확인하세요.
3. 7개 도구용 토큰에는 `mail:read`와 `mail:prepare`가 모두 필요합니다. 조회 전용은 `nmail-mcp cloud-key --oauth`로 새 값을 만들고 `NMAIL_REVIEW_SECRET`을 삭제해 재배포합니다. 이 경우 `mail:read`로 폴더와 최근 제목만 조회합니다.
4. 실제 계정은 Vercel에 전용 앱 비밀번호를 저장해도 되는 경우에만 진행합니다. 먼저 [로컬 계정](NAVER.md)을 연결하고 `nmail-mcp cloud-key --oauth --write --naver`로 출력값 네 개를 모두 교체합니다. `NMAIL_LOGIN`에 `@naver.com` 앞부분, `NMAIL_APP_PASSWORD`에 같은 앱 비밀번호를 Sensitive로 저장합니다. 재배포 후 새로 로그인해 `naver`를 확인하세요.
5. 서버 설정은 최대 30일입니다. 같은 명령으로 갱신한 뒤 출력값을 함께 교체하고 재배포하세요. 검토용 비밀값을 새로 만들면 이전 검토 코드는 무효가 됩니다. 해제하려면 AI에서 연결을 끊고, Vercel에서 해당 Client ID를 제거하거나 설정을 비활성화한 뒤 재배포합니다. 이전 배포도 차단하고 Auth0에서 해당 앱 접근을 해제하세요.

## Practice

**연습 모드에서만** 아래 요청을 하나씩 보내세요. 첫 연습은 `autoApprove` 없이 직접 승인합니다.

> 받은메일함 최근 10건을 제목만 보고 분류해 줘. 아직 옮기지 마.

> ‘오전 회의 일정’ 한 건만 기존 ‘업무’ 폴더로 이동 요청해 줘. 내가 승인할게.

`preview_only`는 제안 목록입니다. 이동 요청을 보낸 뒤 아래 결과를 확인하세요.

- **자동 처리** · `auto_executed`이면 이미 실행됐습니다. 다시 요청하지 말고 결과를 조회하세요.
- **내 컴퓨터 또는 공인 IP 서버**에서 `pending_owner_approval`이 나오면 해당 컴퓨터의 승인 대기열에 들어왔습니다.
- **Vercel**에서 `requires_local_import`가 나오면 설정을 발급한 컴퓨터에서 `nmail-mcp receive --lang ko`를 실행합니다. 실계정은 `nmail-mcp receive --naver --lang ko`입니다. 입력창에 결과의 `code`만 붙여 넣으세요. 일회용 코드를 공유하지 마세요. 요청 ID가 나오면 대기열에 들어온 것입니다.

대기 중인 요청이나 가져온 코드를 검토하려면 **홈 1(연습)** 또는 **홈 3(실계정)**을 열고 **메일함 3 → 요청 선택 → 1**로 내용을 검토합니다. 화면의 네 자리 숫자를 직접 입력해 승인하거나 **0**으로 취소합니다. AI에는 승인 도구가 없습니다.

**요청 생성부터 승인까지 총 15분**입니다. Vercel은 코드 발급 시점부터 계산합니다. 대기열은 프로그램을 다시 열어도 원래 만료 시각까지 복구됩니다. `receive` 또는 재시작으로 시간이 늘어나지 않습니다.

**자동 승인은 선택 사항입니다.** [홈 8에서 저장한 규칙](ADVANCED.ko.md#review)과 `autoApprove: true`가 모두 필요합니다. `prepare_move`는 출발·도착 폴더 쌍, `prepare_read`는 한 폴더에서 읽음·안 읽음, `prepare_send`는 받는 주소가 정확히 일치해야 합니다. 연습과 실계정 규칙은 분리되며, 같은 계정의 로컬 앱과 직접 운영하는 공인 IP 서버의 모든 쓰기 세션에 적용됩니다. Vercel은 직접 승인만 가능합니다. 중복 판정은 15분입니다. `duplicate_blocked` 또는 `result_unknown`은 재시도하지 말고 메일함을 확인하세요.

실제 계정은 [네이버 설정](NAVER.md)을 마친 뒤 연결하세요. AI가 메일과 초안을 받을 수 있고, 이 프로그램에서는 실제 발송을 취소할 수 없습니다. [발송 연습과 연결 해제](START.ko.md)
