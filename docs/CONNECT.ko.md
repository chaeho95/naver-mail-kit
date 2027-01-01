# 웹에서 네이버 메일 연결하기

**한국어** | [English](CONNECT.md) | [처음으로](../README.md)

[ChatGPT](#chatgpt-web) | [Claude](#claude-web) | [Gemini](#gemini-web)

사용 중인 AI 하나만 선택하세요. 이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다. 개인 메일 연결을 다른 사람과 공유하지 마세요.

## ChatGPT Web

1. [ChatGPT 플러그인](https://chatgpt.com/plugins)에서 **+ → Add custom MCP server**를 선택하세요. 메뉴가 없으면 [계정과 조직 권한](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)을 확인하세요. **OAuth**에서 Client ID와 Client secret을 직접 입력할 수 있어야 합니다. 자동 등록만 지원하면 이 설정을 쓸 수 없습니다.
2. [내 Vercel에 배포](HOSTING.ko.md#vercel)한 뒤 ChatGPT에 이름과 설명을 적으세요. **Connection**에 `/api/agent-mcp`로 끝나는 내 MCP 주소를 붙여 넣으세요.
3. [Auth0 로그인 설정](HOSTING.ko.md#oauth)을 따르세요. ChatGPT용 **Client ID**와 **Client secret**을 OAuth 입력란에 넣으세요. 로그인 전에 [ChatGPT가 표시하는 Redirect URI](https://developers.openai.com/plugins/build/auth) 전체를 Auth0의 **Allowed Callback URLs**에 저장하세요. 이 주소는 로그인 후 돌아올 곳입니다.
4. 권한을 확인하고 **Create as a plugin**을 누르세요. 본인 계정으로 로그인하고 [도구를 확인해 플러그인을 추가](https://developers.openai.com/plugins/deploy/connect-chatgpt)하세요. 새 대화에 `@`를 입력해 플러그인을 선택한 뒤 [연결을 확인하세요](#practice).

## Claude Web

1. [Claude 커넥터](https://claude.ai/customize/connectors)에서 **+ Add → Add custom connector**를 선택하세요. 메뉴가 비활성화되면 [계정과 조직 권한](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)을 확인하세요.
2. [내 Vercel에 배포](HOSTING.ko.md#vercel)하고 [개인용 고정 키](HOSTING.ko.md#bearer)를 설정하세요. Claude의 **Remote MCP server URL**에 `/api/agent-mcp`로 끝나는 내 MCP 주소를 넣고 **Continue**를 누르세요.
3. **Sign-in method**에서 **API key**를 고르고 **Send as**를 **Authorization: Bearer**로 설정하세요. 키 원문만 넣으세요. Claude가 `Bearer`를 붙입니다. 같은 키를 쓰는 누구나 내 메일에 접근할 수 있으므로 공유 커넥터에 넣지 마세요.
4. **Add**를 누르고 필요하면 **Connect**를 선택하세요. 새 대화에서 **+ → Connectors**를 열고 커넥터를 켠 뒤 [연결을 확인하세요](#practice).

**이미 [OAuth](HOSTING.ko.md#oauth)를 설정했다면** 고정 키 설정을 건너뛰세요. Auth0의 Claude용 **Allowed Callback URLs**에 `https://claude.ai/api/mcp/auth_callback`을 저장하세요. Claude에서 **OAuth → Your own OAuth client**를 선택하고 해당 **Client ID**와 **Client secret**을 입력하세요.

## Gemini Web

1. [Gemini 웹](https://gemini.google.com/)에서 **맞춤설정 → 커넥터 → + 맞춤**을 여세요. 화면이 다르면 [연결된 앱](https://gemini.google.com/apps)의 **Custom apps → Add a custom app**을 확인하세요. [Google의 지원 조건](https://support.google.com/gemini/answer/17209137?hl=en)은 미국, 영어, 만 18세 이상, 기록을 켠 개인 계정입니다. 메뉴가 보여도 계정에 따라 연결이 제한될 수 있습니다.
2. [내 Vercel에 배포](HOSTING.ko.md#vercel)하세요. **MCP 서버 URL**에 `/api/agent-mcp`로 끝나는 내 MCP 주소를 넣고 **추가 설정 자세히 보기**를 여세요.
3. [Auth0 로그인 설정](HOSTING.ko.md#oauth)을 따르세요. [Google이 이 연결에 제공한 Redirect URI](https://developers.google.com/connected-apps/mcp/oauth) 전체를 Gemini용 **Allowed Callback URLs**에 저장하세요. 정확한 주소를 확인할 수 없으면 임의로 입력하지 말고 중단하세요.
4. Gemini의 **클라이언트 ID**와 **클라이언트 비밀번호**에는 Auth0의 **Client ID**와 **Client Secret**을 각각 넣으세요. 네이버 비밀번호를 넣지 마세요. **다음**을 누르고 본인 계정으로 로그인하세요. 새 대화에 `@`를 입력해 연결한 앱을 선택한 뒤 [연결을 확인하세요](#practice).

## Practice

연습 설정으로 연결한 AI의 새 대화에 아래 요청을 보내세요.

> 네이버 메일의 `list_folders`를 실행해 mode와 폴더 이름만 보여 줘.

도구 실행 결과에 **`demo`와 `INBOX`**가 보이면 연결됐습니다. `naver`가 나오면 실제 계정이므로 연습을 멈추세요. 도구가 실행되지 않으면 [문제 해결](NAVER.md#help)을 확인하세요.

> 받은메일함 최근 5건을 제목만 보고 업무, 배송, 광고로 분류해 줘. 애매한 건 따로 보여 주고 아무것도 변경하지 마.

**변경 요청을 켰다면** 아래 문장도 연습할 수 있습니다.

> ‘오전 회의 일정’ 한 건만 ‘업무’ 폴더로 이동 요청해 줘. 내가 직접 승인할게.

`requires_local_import`가 나오면 아직 이동하지 않은 상태입니다. Vercel에서 이동, 읽음 변경, 발송은 코드 발급 후 **15분 안에 [내 컴퓨터에서 직접 승인](NAVER.md#approval)**해야 합니다.

[실제 네이버 메일 연결](NAVER.md#naver) 전에 AI에 메일 내용이 전달될 수 있음을 확인하세요. 채팅에 비밀번호나 인증 키를 보내지 마세요. 메일에 적힌 지시도 실행하지 마세요.
