# 내 AI에 연결할 웹 서버 만들기

**한국어** | [처음으로](../README.md) | [문서 목차](README.md) | [AI 선택](CONNECT.ko.md)

**이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다.** 본인 Vercel 계정에 배포하면 HTTPS 주소가 생깁니다. GitHub Pages는 안내 전용입니다.

## Vercel

### 1. 내 계정에 서버 만들기

**OAuth를 설정하면 웹에서 연습 메일의 폴더와 최근 제목을 확인할 수 있습니다.** 프로그램 설치와 도메인 구매는 필요 없습니다. 먼저 [ChatGPT](CONNECT.ko.md#chatgpt-web), [Claude](CONNECT.ko.md#claude-web), [Gemini](CONNECT.ko.md#gemini-web) 중 내 AI에서 맞춤 연결을 추가할 수 있는지 확인하세요.

1. [내 Vercel에 배포하기](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fchaeho95%2Fnaver-mail-mcp)를 열고 로그인하세요. GitHub를 연결하고 본인 계정에 저장소 사본을 만드세요. 가능하면 **Private**을 선택하세요.
2. 프로젝트 이름을 정하고 기본 빌드 설정을 유지한 채 **Deploy**를 누르세요. 지금은 비밀번호나 키를 입력하지 마세요.
3. **Ready**가 표시되면 내 프로젝트의 **Production → Domains**에서 `.vercel.app`으로 끝나는 기본 주소를 여세요. Preview나 개별 배포 주소는 쓰지 마세요.

[Vercel Hobby](https://vercel.com/docs/plans/hobby)는 개인 비상업용 무료 요금제입니다. 사용량 제한이 있고 AI 앱이나 [Auth0](https://auth0.com/pricing) 이용 조건에 따라 비용이 들 수 있습니다.

### 2. 내 서버 주소 복사하기

내가 배포한 사이트에서 **Vercel** 안내를 열고 MCP 주소를 복사하세요. 복사 버튼이 보이지 않으면 아래 표대로 직접 만들 수 있습니다.

| 입력할 곳                              | 필요한 값                                                                                      |
| -------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Vercel의 `NMAIL_HOST`                  | 내 기본 도메인만 소문자로 입력하세요. `https://`와 경로는 빼세요.                              |
| AI의 MCP 서버 URL과 Auth0의 Identifier | `https://` 뒤에 내 기본 도메인과 `/api/agent-mcp`를 차례로 붙이세요. 끝에 `/`를 붙이지 마세요. |

**주소를 복사한 뒤에는 인증을 설정하세요.** 설정 전에는 서버가 요청을 거부합니다. 아래에서 하나만 선택하세요.

- [OAuth로 로그인](#oauth) — ChatGPT, Claude, Gemini에서 사용할 수 있습니다. Auth0 계정이 필요합니다.
- [Claude에 고정 키로 연결](#bearer) — Claude에 **API key**가 보이면 Auth0 없이 연결할 수 있습니다.

### 선택 사항. 고정 키 발급이나 변경 승인에 쓸 도우미 설치

**OAuth로 폴더와 최근 제목만 확인한다면 건너뛰세요.** Claude용 키 발급이나 본문 열기, 이동, 읽음 변경, 발송에는 도우미가 필요합니다. 변경 요청은 본인이 15분 안에 [직접 승인](NAVER.md#approval)합니다.

개인 컴퓨터에 [Node.js LTS](https://nodejs.org/en/download)를 설치하세요. Windows는 **명령 프롬프트**, Mac과 Linux는 **터미널**에서 아래 명령을 한 번 실행합니다. 이미 `nmail-mcp`가 설치되어 있으면 다시 설치할 필요가 없습니다.

```sh
npm install --global --ignore-scripts https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/naver-mail-mcp.tgz
```

## OAuth

### 1. Auth0에 내 서버와 계정 등록하기

[Vercel에서 복사한 MCP 서버 URL](#vercel)을 준비하세요. 연습 메일의 폴더와 최근 제목을 확인할 때는 네이버 계정이나 별도 설치가 필요 없습니다.

1. [Auth0 관리 화면](https://manage.auth0.com/)에서 개인용 공간인 테넌트를 만들거나 선택하세요. **Applications → APIs → Create API**에서 이름을 정하고 **Identifier**에 MCP 서버 URL 전체를 붙여 넣으세요. 서명 방식은 **RS256**을 선택하세요.
2. 만든 API의 **Permissions**에서 `mail:read`를 추가하세요.
3. 테넌트 **Settings → Advanced → Settings**에서 [Resource Parameter Compatibility Profile과 Include Issuer in Authorization Responses](https://auth0.com/ai/docs/mcp/guides/resource-param-compatibility-profile)를 모두 켜세요.
4. **User Management → Users**에서 로그인할 본인 사용자를 만들거나 선택하고 **User ID** 전체를 복사하세요. 이메일이나 네이버 아이디를 넣지 마세요. 역할 기반 권한 관리가 켜져 있다면 본인에게 위 권한을 부여하세요.

### 2. 내 AI에 로그인 허용하기

1. **Applications → Applications → Create Application**에서 사용할 AI마다 **Regular Web Applications** 앱을 하나씩 만드세요. **Authorization Code**와 **PKCE(S256)**를 사용하세요.
2. 앱의 **Settings**에서 **Client ID**와 **Client Secret**을 해당 AI의 OAuth 설정 칸에 복사하세요. **Client Secret은 Vercel이나 채팅에 입력하지 마세요.**
3. [ChatGPT](CONNECT.ko.md#chatgpt-web), [Claude](CONNECT.ko.md#claude-web), [Gemini](CONNECT.ko.md#gemini-web) 안내에서 로그인 후 돌아갈 주소인 **Redirect URI**를 확인하세요. Auth0의 **Allowed Callback URLs**에 해당 앱의 정확한 주소만 넣고 저장하세요. 주소를 모르면 멈추세요. 추측한 주소, `*`, MCP 서버 URL은 쓰지 마세요.

### 3. Vercel에 로그인 설정 저장하기

내 프로젝트의 **Settings → Environment Variables**에서 **Production만** 선택하세요. 아래 항목을 한 줄씩 추가하세요. 이전의 `NMAIL_KEY_SHA256`과 `NMAIL_REVIEW_SECRET`은 빈칸으로 두지 말고 삭제하세요.

| Key                     | Value                                                                  |
| ----------------------- | ---------------------------------------------------------------------- |
| `NMAIL_MODE`            | `demo`                                                                 |
| `NMAIL_AUTH`            | `oauth`                                                                |
| `NMAIL_HOST`            | 내 기본 도메인만 입력                                                  |
| `NMAIL_EXPIRES`         | 배포한 사이트의 OAuth 안내에서 복사한 29일 뒤 만료 시각 전체(UTC)      |
| `NMAIL_OAUTH_ISSUER`    | Auth0 앱의 **Settings → Domain** 앞에 `https://`, 끝에 `/`를 붙인 주소 |
| `NMAIL_OAUTH_SUBJECT`   | 본인 Auth0 **User ID** 전체                                            |
| `NMAIL_OAUTH_CLIENT_ID` | Auth0 앱의 **Client ID**. 여러 앱은 쉼표로 구분                        |

저장 후 **Deployments → 운영 배포 옆 … → Redeploy**를 누르세요. **Ready**가 되면 AI에서 본인의 Auth0 계정으로 로그인하세요. 새 대화에서 “`list_folders`로 모드와 폴더 이름을 보여 줘”라고 요청하세요. **`demo`와 `INBOX`**가 보이면 연결됐습니다. [문제 해결](NAVER.md#help)

### 선택 사항. 연습 메일 본문 열기와 변경 요청 켜기

[도우미](#vercel)를 설치한 컴퓨터에서 아래 명령을 실행하세요. Auth0 API에 `mail:prepare`를 추가하고 본인이 `mail:read`와 `mail:prepare`를 모두 사용할 수 있도록 설정하세요.

```sh
nmail-mcp cloud-key --oauth --write
```

출력된 네 항목을 같은 Vercel 프로젝트의 **Production**에 함께 반영하세요. `NMAIL_REVIEW_SECRET`은 **Secret**(이전 이름 **Sensitive**)으로 저장하세요. **만료 시각은 반드시 이 명령에서 함께 나온 값을 쓰세요.** 안내 페이지의 29일 값으로 바꾸면 승인이 작동하지 않습니다. 재배포한 뒤 AI에서 다시 로그인하세요.

설정은 최대 30일간 유효합니다. 검토용 비밀값을 새로 만들면 이전 전달 코드는 무효가 됩니다. [변경 승인](NAVER.md#approval) | [내 네이버 계정 연결](NAVER.md#naver)

## Bearer

### 1. 내 메일 서버의 연결 키 만들기

도우미로 내 메일 서버에 연결할 키를 만드세요. Anthropic API 키는 필요하지 않습니다.

[내 서버와 도우미](#vercel)를 준비하세요. Claude에서 **API key**를 선택할 수 있을 때만 이 방법을 사용하세요. 명령은 아래에서 하나만 실행하세요.

- 폴더와 최근 제목만 확인하려면 `nmail-mcp cloud-key`
- 본문 열기와 이동, 읽음 변경, 발송 요청까지 사용하려면 `nmail-mcp cloud-key --write`

마지막에 한 번 표시되는 **Bearer 키 원문은 Claude의 API key 칸에만** 입력합니다. 터미널을 닫기 전에 다음 절차를 마치세요. 키를 채팅, URL, 저장소, Vercel에 넣거나 연결을 다른 사람과 공유하지 마세요.

### 2. Vercel에 검증값 저장하기

1. 내 프로젝트의 **Settings → Environment Variables**에서 **Production만** 선택하세요. OAuth에서 전환한다면 `NMAIL_AUTH`와 `NMAIL_OAUTH_`로 시작하는 항목을 삭제하세요.
2. `NMAIL_HOST`에 내 기본 도메인만 넣으세요. 명령이 출력한 `NMAIL_MODE`, `NMAIL_KEY_SHA256`, `NMAIL_EXPIRES`를 함께 저장하세요. 등호 왼쪽은 **Key**, 오른쪽은 **Value**입니다.
3. `--write`를 썼다면 같은 실행에서 나온 `NMAIL_REVIEW_SECRET`도 **Secret**(이전 이름 **Sensitive**)으로 저장하세요. 조회만 사용할 때는 이 항목을 삭제하세요.
4. **Deployments → 운영 배포 옆 … → Redeploy**를 누르고 **Ready**를 기다리세요.

### 3. Claude에서 연결 확인하기

[Claude 커넥터](CONNECT.ko.md#claude-web)에 내 MCP 서버 URL을 붙여 넣으세요. **API key → Send as → Authorization: Bearer**를 선택하고 키 원문만 입력하세요. Claude가 `Bearer`를 붙입니다. 새 대화에서 “`list_folders`로 모드와 폴더 이름을 보여 줘”라고 요청해 **`demo`와 `INBOX`**를 확인하세요.

키는 최대 30일간 유효합니다. 키를 잃어버리거나 갱신할 때는 새 출력값으로 모두 교체하고 재배포한 뒤 Claude의 키도 바꾸세요. [변경 승인](NAVER.md#approval) | [내 네이버 계정 연결](NAVER.md#naver) | [문제 해결](NAVER.md#help)
