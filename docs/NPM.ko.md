# Windows와 Linux에서 npm으로 설치하기

**한국어** · [English](NPM.md) · [홈](../README.md) · [설치 안내](START.ko.md) · [AI 연결](CONNECT.ko.md)

**Mac에서는 [Homebrew로 설치하세요](START.ko.md#mac).** 이미 설치했다면 3단계부터 확인하세요.

**이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다.** 프로그램은 내 컴퓨터에서 실행됩니다. 웹에서 연결할 때는 [내 HTTPS 서버](HOSTING.ko.md)가 필요합니다.

## 1. Node.js와 npm 준비하기

[Node.js 공식 다운로드 페이지](https://nodejs.org/en/download)에서 **26 LTS**를 선택하세요. npm은 함께 설치됩니다. 이미 26.15.1 이상인 26.x 또는 24.24.0 이상인 24.x를 사용한다면 바로 다음 단계로 가세요.

- **Windows**는 [Windows 설치 안내](WINDOWS.ko.md)에 따라 설치한 뒤 **시작** 메뉴에서 **명령 프롬프트**를 검색해 여세요.
- **Linux**는 공식 페이지에서 Linux를 선택하고 안내대로 설치한 뒤 터미널을 다시 여세요.

## 2. 내 운영체제에 맞는 명령 실행하기

아래에서 내 컴퓨터에 맞는 **두 줄만** 한 줄씩 실행하세요. 첫 줄은 npm으로 이 프로젝트의 GitHub 릴리스를 설치합니다. 두 번째 줄은 프로그램을 엽니다. **다음부터는 두 번째 줄만 실행하세요.**

**Windows 명령 프롬프트**

```cmd
npm.cmd install --global --ignore-scripts https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/naver-mail-mcp.tgz
```

설치가 끝나면 같은 창에서 실행하세요.

```cmd
nmail-mcp.cmd start --lang ko
```

**Linux 터미널**

```sh
npm install --global --ignore-scripts https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/naver-mail-mcp.tgz
```

설치가 끝나면 같은 창에서 실행하세요.

```sh
nmail-mcp start --lang ko
```

이 버전은 npm에 게시하지 않았습니다. 주소를 패키지 이름으로 바꾸지 마세요.

## 3. AI에서 연습 메일함 확인하기

1. **Naver Mail MCP** 창에서 **이 컴퓨터에서 연결 검사** 옆의 숫자를 입력하고 Enter를 누르세요. 연습용 받은메일함과 도구 7개가 확인되면 설치가 끝났습니다.
2. 같은 창에서 **AI 에이전트 연결하기**를 선택한 뒤 **연습 메일로 연결**을 고르세요. [앱별 설정](CONNECT.ko.md)이나 [터미널 연결 안내](CLI.ko.md)를 따라 사용 중인 AI에 등록하세요.
3. **AI 대화창**에서 “네이버 메일의 `list_folders`를 호출해 mode와 폴더 이름만 보여 줘”라고 요청하세요. 결과가 `demo`이고 `INBOX`가 보이면 [메일 정리를 연습](CONNECT.ko.md#practice)할 수 있습니다. `naver`가 보이면 실제 계정입니다. 연습을 멈추고 연결 설정을 확인하세요.

**ChatGPT Desktop 플러그인**은 Mac의 Homebrew 설치와 Linux의 npm 설치에 포함됩니다. **ChatGPT Desktop 플러그인 연결 방법**을 선택하고 표시된 경로에서 연습용 `NaverMail-Practice.zip`만 가져오세요. Windows에서는 이 플러그인을 지원하지 않습니다.

## 4. 설치나 실행이 막힐 때

- **명령을 찾지 못하면** 창을 다시 열고 `node --version`을 확인하세요. Windows에서는 `npm.cmd --version`과 `where nmail-mcp.cmd`, Linux에서는 `npm --version`과 `command -v nmail-mcp`로 경로를 확인하세요.
- **Linux에서 설치 중 EACCES가 뜨면** 아래 두 줄로 내 홈 폴더에 설치하세요. 관리자 권한은 필요 없습니다.

```sh
npm install --global --prefix "$HOME/.local" --ignore-scripts https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/naver-mail-mcp.tgz
```

설치가 끝나면 같은 창에서 실행하세요.

```sh
"$HOME/.local/bin/nmail-mcp" start --lang ko
```

이 방법으로 설치했다면 다음에도 두 번째 줄로 실행하세요. AI 앱에서 `nmail-mcp`를 찾지 못하면 앱의 실행 경로에 `$HOME/.local/bin`이 포함되어 있는지 확인하세요. [앱별 설정](CONNECT.ko.md)에서 직접 경로를 입력할 수 있다면 프로그램이 표시한 절대 경로를 사용하세요.

## 5. 연결 해제와 프로그램 삭제

먼저 AI 앱에서 메일 연결을 해제하세요. 이 컴퓨터에 저장한 계정도 삭제하려면 프로그램에서 **이 컴퓨터에서 연결 해제**를 선택해 삭제 항목을 확인하고 [네이버 앱 비밀번호도 해제](NAVER.md)하세요. 프로그램을 종료하고 설치 방법에 맞는 명령 하나만 실행하세요.

- **Windows**에서 `npm.cmd uninstall --global @chaeho95/naver-mail-mcp`
- **Linux**에서 `npm uninstall --global @chaeho95/naver-mail-mcp`
- **Linux에서 4단계로 설치했다면** `npm uninstall --global --prefix "$HOME/.local" @chaeho95/naver-mail-mcp`
- **Mac에서 Homebrew로 설치했다면** `brew uninstall chaeho95/naver-mail-mcp/naver-mail-mcp`

프로그램 삭제만으로는 [계정 데이터와 암호화 키](ADVANCED.ko.md#local-storage)가 지워지지 않습니다.
