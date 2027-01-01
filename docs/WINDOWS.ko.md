# Windows에서 네이버 메일을 AI에 연결하기

**한국어** · [English](WINDOWS.md) · [홈](../README.md) · [AI별 연결 방식](CONNECT.ko.md) · [설치와 연습](START.ko.md)

**Windows에서 Node.js와 npm으로 바로 실행합니다.** WSL이나 Ubuntu 설치는 필요 없습니다. 시작용 ZIP이 있다면 **`start.cmd` 더블클릭**이 가장 간단합니다. `.tgz`만 있다면 3단계에서 npm 명령을 사용하세요. 설정 후에는 AI 대화창에서 메일을 요청하세요.

**이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다.** 내 PC에서 연습할 때는 네이버 계정, 도메인, 공인 IP, Cloudflare가 필요 없습니다. **Gemini 웹**에서 서버 주소를 요구하면 [웹 연결 안내](CONNECT.ko.md#gemini-web)를 따르세요. 이 프로젝트의 **Windows용 ChatGPT Desktop 로컬 플러그인은 지원하지 않습니다.** [버전별 검증 범위](../VERIFICATION.md)

## 1. 내 PC와 사용자 계정 확인하기

- **설정 → 시스템 → 정보 → 시스템 종류**에서 x64 기반 PC인지 확인하세요. 아래 설치 파일은 Windows x64용입니다.
- 평소 쓰는 본인 계정으로 로그인하세요. 사용자 폴더와 프로그램을 둘 곳은 **로컬 NTFS 드라이브**여야 합니다. 파일 탐색기의 **내 PC**에서 해당 드라이브를 오른쪽 클릭하고 **속성 → 파일 시스템**을 확인하세요. 공유 드라이브나 동기화 폴더는 피하세요.
- 파일 권한 확인에는 Windows에 포함된 [Windows PowerShell 5.1](https://learn.microsoft.com/ko-kr/powershell/scripting/what-is-windows-powershell?view=powershell-5.1)이 필요합니다. 명령을 직접 입력할 때는 시작 메뉴에서 `cmd`를 검색해 **명령 프롬프트**를 여세요. 메일 프로그램은 일반 사용자로 실행합니다.

**기존 WSL 사용자**는 Windows로 전환하면 빈 상태에서 시작합니다. Ubuntu에 있는 계정 설정, 승인 대기 요청, 키는 자동으로 옮겨지지 않습니다. 기존 요청은 Ubuntu에서 처리하세요. 같은 네이버 계정을 쓰려면 5단계에서 다시 연결하세요. 기존 방식을 유지하려면 Ubuntu에서 시작용 폴더의 `bash start.sh`를 실행하세요. 메일 프로그램이 WSL 안에 있고 AI 앱만 Windows에 있을 때만 **메일함 5 → 5**의 `wsl.exe` 설정을 씁니다.

## 2. Windows에 Node.js 24와 npm 설치하기

1. [Node.js 24 공식 다운로드 목록](https://nodejs.org/dist/latest-v24.x/)에서 Ctrl+F로 `-x64.msi`를 찾으세요. **24.24.0 이상인 24.x**를 선택합니다. 예를 들어 [Node.js 24.24.0 공식 배포 페이지](https://nodejs.org/en/blog/release/v24.24.0)의 **Windows 64-bit Installer**는 `node-v24.24.0-x64.msi`입니다. 25 이상은 이 버전에서 사용하지 않습니다.
2. 받은 파일을 열고 **npm package manager**와 **Add to PATH**를 포함해 설치합니다. 설치가 끝나면 기존 명령 프롬프트를 닫고 새로 여세요.
3. 아래 명령을 한 줄씩 입력하고 Enter를 누르세요. 이미 설치했다면 이 확인만 해도 됩니다.

```cmd
node -p "process.platform + ' ' + process.arch + ' ' + process.version"
npm.cmd --version
```

첫 줄에 `win32 x64 v24.24.0` 또는 더 높은 24.x, 둘째 줄에 npm 버전 숫자가 보이면 준비됐습니다. 다른 버전이 나오면 `where node`와 `where npm.cmd`로 어느 설치본을 사용 중인지 확인하세요.

## 3. 메일 프로그램 열기

**시작용 ZIP으로 열기**

1. 파일이 없으면 [GitHub Actions에서 시작용 ZIP 받기](START.ko.md)를 따르세요. 파일 탐색기에서 ZIP을 오른쪽 클릭해 **압축 풀기**를 선택합니다.
2. `NaverMail-Start` 폴더 안의 **`start.cmd`를 두 번 클릭**하세요. `installer.tgz`는 풀지 말고 다른 파일도 함께 두세요. 처음에는 인터넷에 연결하고 설치가 끝날 때까지 기다립니다.
3. 언어를 물으면 **1**을 입력하고 Enter를 누르세요. 다음에도 같은 `start.cmd`를 엽니다.

**설치 파일을 npm으로 열기** · 위에서 이미 실행했다면 건너뛰세요. `installer.tgz`가 보이는 폴더의 주소 표시줄에 `cmd`를 입력하고 Enter를 누릅니다. 열린 명령 프롬프트에서 아래 한 줄을 실행하세요.

```cmd
npm.cmd exec --yes --package=./installer.tgz -- nmail-mcp start --lang ko
```

어느 폴더에서나 명령으로 열고 싶다면 [npm 설치 안내](NPM.ko.md)에 따라 아래 첫 줄을 한 번 실행하고, 이후에는 두 번째 줄만 실행하세요.

```cmd
npm.cmd install --global --ignore-scripts ./installer.tgz
nmail-mcp.cmd start --lang ko
```

**홈 7. 이 컴퓨터에서 연결 검사**를 선택해 도구 7개와 연습용 받은메일함을 확인합니다. AI 앱 연결은 다음 단계에서 따로 확인합니다.

## 4. AI에 연습 메일함 연결하기

승인에 쓸 메일 프로그램 창은 열어 두세요. 아래 두 가지 중 사용할 AI에 맞는 방법 한 가지만 고르세요.

### Windows용 Antigravity 앱 또는 Claude Desktop

1. **홈 6 → 1 → 2**를 선택하세요. 이미 연습 메일함에 있다면 **메일함 5 → 2**입니다.
2. 첫 `{`부터 마지막 `}`까지 설정(JSON)을 복사하세요. `command`에 Windows의 `node.exe` 경로가 표시됩니다. `args`의 프로그램 경로와 역슬래시를 그대로 유지하세요. 설정을 채팅이나 서버 주소 칸에 넣지 마세요.
3. **Antigravity 앱**에서는 **Plugins → Installed → MCP Servers → Copy Config File Path**로 경로를 복사하고 해당 파일을 메모장으로 엽니다. [Antigravity 화면 안내](CONNECT.ko.md#antigravity-app) · **Claude Desktop**에서는 **Settings → Developer → Edit Config**를 선택하세요. [Claude 화면 안내](CONNECT.ko.md#claude-desktop)
4. 원본 파일을 따로 보관한 후 빈 파일에는 전체 설정을 붙여 넣습니다. 기존 `mcpServers`가 있다면 그 안에 `naver-mail` 항목만 추가하거나 교체하세요. 저장하고 AI 앱을 완전히 종료한 뒤 다시 여세요.

### Windows용 Antigravity CLI

[Antigravity CLI](https://antigravity.google/docs/getting-started/?tab=cli)를 별도로 설치합니다. **홈 6 → 1 → 1**로 연습 폴더를 만든 뒤 **새 명령 프롬프트**에서 아래 한 줄을 실행하세요.

```cmd
cd /d "%USERPROFILE%\NaverMailPractice" && agy
```

직접 만든 폴더인지 확인하고 신뢰 안내를 따릅니다. Antigravity에서 `/mcp`를 입력해 `naver-mail`과 도구 7개를 확인하세요.

## 5. 연결 확인과 내 메일로 전환

1. AI의 새 대화에서 “네이버 메일 도구로 폴더를 조회하고 mode와 폴더 수만 알려 줘”라고 요청하세요. **`demo`**가 보이면 [연습 메일 정리](START.ko.md)를 따라 하세요. 기본적으로 이동과 발송은 **메일함 3**에서 내용을 검토하고 네 자리 숫자를 직접 입력해야 실행됩니다.
2. [네이버 설정](NAVER.md)에 따라 앱 비밀번호를 만들고 **홈 2 → 1**에서 계정을 연결하세요. 앱 비밀번호와 승인 대기 요청은 `%USERPROFILE%\.nmail-ip`에 암호화해 저장하며 키는 `%USERPROFILE%\.nmail-keys`에 둡니다. AI 설정이나 채팅에 비밀번호를 넣지 마세요.
3. **홈 3**에서 본인 주소를 확인합니다. **앱**은 **메일함 5 → 2**에서 `--naver`가 포함된 새 설정으로 `naver-mail` 항목을 교체하고 다시 엽니다. **CLI**는 **메일함 5 → 1**을 선택하고 새 명령 프롬프트에서 `cd /d "%USERPROFILE%\NaverMailPersonal" && agy`를 실행합니다.
4. 다시 폴더 조회를 요청해 **`naver`**를 확인하세요. 메일 조회에는 별도 승인이 없으며 내용이 AI 서비스에 전달될 수 있습니다. 이후 설치 위치나 Node.js 경로가 바뀌면 **메일함 5**에서 설정을 다시 만들어 주세요.

**선택 사항** · [홈 8에서 규칙을 저장](ADVANCED.ko.md#review)하면 AI가 `autoApprove: true`로 요청한 일치 작업만 자동 실행됩니다. 연습과 실계정은 별도입니다. `auto_executed`는 이미 실행됐고 `pending_owner_approval`은 직접 검토해야 합니다. Vercel은 항상 코드를 가져와 승인합니다.
