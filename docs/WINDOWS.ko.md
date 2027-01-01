# Windows에서 네이버 메일을 AI에 연결하기

**한국어** · [English](WINDOWS.md) · [홈](../README.md) · [AI별 연결 방식](CONNECT.ko.md) · [설치와 연습](START.ko.md)

**Node.js를 한 번 설치하고 시작 파일을 두 번 클릭하세요.** Windows에서 바로 실행합니다. 처음에는 네이버 계정 없이 연습 메일을 AI에 연결할 수 있습니다.

메일 서버는 본인 PC에서 실행됩니다. **이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다.** 웹에서 AI를 쓴다면 [웹 연결 방법](CONNECT.ko.md#gemini-web)을 먼저 확인하세요.

## 1. Node.js 설치하기

1. [Node.js 공식 다운로드 페이지](https://nodejs.org/en/download)를 여세요. **Node.js 26 LTS**를 선택하세요. npm은 함께 설치됩니다.
2. 페이지 아래쪽의 **Or get a prebuilt Node.js**에서 **Windows**와 **x64**를 선택하고 **Windows Installer (.msi)**를 누르세요.
3. 다운로드한 `.msi` 파일을 두 번 클릭합니다. 설치 화면에서 기본 설정을 유지하고 **Next**, **Install**, **Finish** 순으로 진행하세요.

## 2. 메일 프로그램 받기

1. [Windows 시작용 ZIP 받기](https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/NaverMail-Start-0.3.0-preview.6.zip)를 누르세요. 이미 받았다면 다음으로 넘어가세요.
2. 파일 탐색기의 **다운로드**에서 ZIP 파일을 오른쪽 클릭하고 **압축 풀기**를 선택하세요. 안에 있는 파일은 함께 두세요.

## 3. 시작 파일 열기

1. 압축을 푼 **NaverMail-Start** 폴더에서 **`start.cmd`를 두 번 클릭**하세요. 처음에는 설치가 끝날 때까지 인터넷에 연결하고 창을 열어 두세요.
2. 이때 열린 창이 **메일 프로그램 창**입니다. 언어를 물으면 **한국어** 앞의 숫자를 입력하고 Enter를 누르세요. 앞으로도 메뉴 이름 앞의 숫자를 입력하고 Enter를 누르면 됩니다.
3. **Naver Mail MCP • 첫 화면(홈)** 에서 **이 컴퓨터에서 연결 검사**를 선택합니다. **도구 7개와 연습용 받은메일함**이 확인되면 설치가 끝났습니다. 이제 AI 앱에 연결하세요.

다음에 실행할 때는 같은 `start.cmd`를 두 번 클릭하면 됩니다. 파일이 `.tgz` 하나뿐이면 [Windows에서 npm.cmd로 열기](NPM.ko.md)를 참고하세요.

## 4. AI에 연습 메일함 연결하기

승인에 쓸 메일 프로그램 창은 열어 두세요. Windows에서는 이 프로젝트의 ChatGPT Desktop 로컬 플러그인이 지원되지 않습니다. 아래에서 사용하는 앱의 설정을 여세요.

### Windows용 Antigravity 앱 또는 Claude Desktop

1. **메일 프로그램 창**의 홈에서 **AI 에이전트 연결하기**를 고르세요. **AI에 연결할 메일함 선택** 화면에서 **연습 메일로 연결**을 선택하세요. 이미 연습 메일함에 있다면 그 안에서 **AI 에이전트 연결**을 고르세요.
2. **연습 모드 • 실제 전송 없음**을 확인하고 **Antigravity 앱, Claude Desktop 등 로컬 MCP 설정 보기**를 선택하세요.
3. 첫 `{`부터 마지막 `}`까지 설정(JSON)을 복사하세요. `command`에 Windows의 `node.exe` 경로가 표시됩니다. `args`의 프로그램 경로와 역슬래시를 그대로 유지하세요. 설정을 채팅이나 서버 주소 칸에 넣지 마세요.
4. **Antigravity 앱**에서는 **Plugins → Installed → MCP Servers → Copy Config File Path**로 경로를 복사하고 해당 파일을 메모장으로 엽니다. [Antigravity 화면 안내](CONNECT.ko.md#antigravity-app) · **Claude Desktop**에서는 **Settings → Developer → Edit Config**를 선택하세요. [Claude 화면 안내](CONNECT.ko.md#claude-desktop)
5. 원본 파일을 따로 보관한 후 빈 파일에는 전체 설정을 붙여 넣습니다. 기존 `mcpServers`가 있다면 그 안에 `naver-mail` 항목만 추가하거나 교체하세요. 저장하고 AI 앱을 완전히 종료한 뒤 다시 여세요.

## 5. 연결 확인과 내 메일로 전환

1. AI의 새 대화에서 “네이버 메일 도구로 폴더를 조회하고 mode와 폴더 수만 알려 줘”라고 요청하세요. **`demo`**가 보이면 [연습 메일 정리](START.ko.md)를 따라 하세요. 기본적으로 이동과 발송은 메일 프로그램의 연습 메일함에서 **승인 대기 및 되돌리기**를 열고 요청을 고른 뒤 **내용 검토**에서 네 자리 숫자를 직접 입력해야 실행됩니다.
2. [네이버 설정](NAVER.md)에 따라 앱 비밀번호를 만들고 메일 프로그램 홈에서 **네이버 메일 연결**을 고르세요. ‘준비됐으면 1’이 보이면 `1`을 입력하고 Enter를 누릅니다. 아이디와 앱 비밀번호를 차례로 입력하세요. 앱 비밀번호와 승인 대기 요청은 `%USERPROFILE%\.nmail-ip`에 암호화해 저장하며 키는 `%USERPROFILE%\.nmail-keys`에 둡니다. AI 설정이나 채팅에 비밀번호를 넣지 마세요.
3. 홈에서 **내 네이버 메일 열기**를 선택해 본인 주소를 확인합니다. 메일함에서 **AI 에이전트 연결**을 고르세요. **Antigravity 앱, Claude Desktop 등 로컬 MCP 설정 보기**에서 `--naver`가 포함된 새 설정으로 `naver-mail` 항목을 교체하고 다시 엽니다.
4. 다시 폴더 조회를 요청해 **`naver`**를 확인하세요. 메일 조회에는 별도 승인이 없으며 내용이 AI 서비스에 전달될 수 있습니다. 이후 설치 위치나 Node.js 경로가 바뀌면 메일함의 **AI 에이전트 연결**에서 설정을 다시 만들어 주세요.

**선택 사항** · 메일 프로그램 홈에서 [AI 자동 승인 범위 설정](ADVANCED.ko.md#review)을 열고 **연습** 또는 **실제 네이버 계정**을 골라 규칙을 저장하면 AI가 `autoApprove: true`로 요청한 일치 작업만 자동 실행됩니다. 연습과 실계정은 별도입니다. `auto_executed`는 이미 실행됐고 `pending_owner_approval`은 직접 검토해야 합니다. Vercel은 항상 코드를 가져와 승인합니다.

**실행이 안 되거나 다른 설치 방법이 필요한 경우**

- **Node.js 버전 오류**가 뜨면 1단계의 설치 파일로 다시 설치하고 프로그램 창을 새로 여세요. 지원 범위는 26.x의 26.15.1 이상과 24.x의 24.24.0 이상입니다. 버전은 시작 메뉴에서 **명령 프롬프트**를 열어 `node --version`과 `npm.cmd --version`으로 확인할 수 있습니다.
- **설치 파일이 맞지 않으면** Windows의 **설정 → 시스템 → 정보 → 시스템 종류**에서 x64 기반 PC인지 확인하세요.
- **폴더 권한 오류**가 뜨면 개인 계정의 로컬 NTFS 드라이브에서 실행하세요. 권한 확인에는 Windows 기본 PowerShell 5.1이 필요합니다. 보안 설정을 끄지 마세요.
- **기존 WSL 사용자만** 확인하세요. Windows에서 직접 실행하면 Ubuntu의 계정, 대기 요청과 키가 자동으로 옮겨지지 않습니다. 이전 요청은 Ubuntu에서 처리하세요. 메일 프로그램을 WSL에서 계속 실행하고 AI 앱만 Windows에 둘 때는 메일함에서 **AI 에이전트 연결**을 고른 뒤 **Windows 앱에서 WSL로 연결할 설정 보기**를 선택하세요.

[버전별 검증 범위](../VERIFICATION.md)
