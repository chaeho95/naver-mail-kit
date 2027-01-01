# 받은 설치 파일로 네이버 메일 도구 실행하기

**한국어** · [English](NPM.md) · [홈](../README.md) · [문서 목차](README.md) · [AI 연결](CONNECT.ko.md)

**이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다.** 온라인 설명서는 안내 전용입니다. AI에 입력할 서버는 내 컴퓨터에서 실행하거나 [본인 계정에 배포](HOSTING.ko.md)하세요. 설치 후에는 AI 대화창에서 메일을 요청하세요. 번호 메뉴는 연결과 [승인 설정](ADVANCED.ko.md#review)에 사용합니다.

**0.3.0-preview.6은 아직 npm에 게시하지 않았습니다.** [시작 파일](https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/NaverMail-Start-0.3.0-preview.6.zip)을 받아 압축을 풀면 `installer.tgz`가 있습니다. [일반 설치](START.ko.md)를 마쳤다면 이 단계는 건너뛰세요. Mac은 [Homebrew](START.ko.md#mac)를 권장합니다.

## 1. 설치 파일이 있는 폴더 열기

시작용 ZIP을 풀면 `NaverMail-Start` 폴더에 `installer.tgz`가 있습니다. 이 파일은 풀지 마세요. 파일을 따로 받았다면 먼저 출처를 확인하세요.

- **Mac**에서는 터미널에 `cd`와 공백 하나를 입력하고 Finder에서 파일이 있는 **폴더**를 끌어 놓은 뒤 Return을 누릅니다.
- **Linux**에서는 그 폴더에서 마우스 오른쪽 버튼을 누르고 **터미널에서 열기**를 선택합니다.
- **Windows**에서는 [Node.js 24와 npm](WINDOWS.ko.md)을 설치하세요. 파일 탐색기에서 설치 파일이 있는 폴더를 열고 주소 표시줄에 `cmd`를 입력한 뒤 Enter를 누르면 **명령 프롬프트**가 열립니다. WSL은 필요 없습니다.

[Node.js 공식 다운로드](https://nodejs.org/en/download)에서 **26 LTS**를 선택하면 npm도 같이 설치됩니다. 이미 설치했다면 26.15.1 이상인 26.x 또는 24.24.0 이상인 24.x를 사용하세요. 아래 명령을 한 줄씩 실행해 버전과 설치 파일 이름이 보이는지 확인하세요.

**Windows 명령 프롬프트**

```cmd
node --version
npm.cmd --version
dir installer.tgz
```

**Mac · Linux**

```sh
node --version
npm --version
ls ./installer.tgz
```

파일 이름이 `chaeho95-naver-mail-mcp-0.3.0-preview.6.tgz`라면 아래 명령의 `./installer.tgz`만 `./chaeho95-naver-mail-mcp-0.3.0-preview.6.tgz`로 바꾸세요.

## 2. 전역 설치 없이 연습하기

처음 실행할 때 npm이 필요한 구성 요소를 내려받으므로 인터넷에 연결하세요. 아래 한 줄을 복사해 터미널에 붙여 넣고 Enter를 누릅니다.

**Windows 명령 프롬프트**

```cmd
npm.cmd exec --yes --package=./installer.tgz -- nmail-mcp start --lang ko
```

**Mac · Linux**

```sh
npm exec --yes --package=./installer.tgz -- nmail-mcp start --lang ko
```

1. 메일 프로그램 첫 화면에서 **이 컴퓨터에서 연결 검사** 옆 숫자를 입력하고 Enter를 누르세요. 연습용 받은메일함과 도구 7개가 보이면 준비됐습니다.
2. **AI 에이전트 연결하기**를 선택합니다. 다음 화면에서 **연습 메일로 연결**을 고른 뒤 [사용하는 AI 연결](CONNECT.ko.md)을 따라 하세요. AI에게 “연결한 네이버 메일의 폴더 이름과 mode만 알려 줘”라고 요청하세요. 결과에서 `demo`와 `INBOX`를 확인합니다.
3. 첫 화면에서 **종료**를 선택합니다. 다시 열려면 같은 폴더에서 위 명령을 반복하세요. 영어로 열려면 끝의 `ko`를 `en`으로 바꿉니다.

**ChatGPT Desktop 플러그인**은 Mac의 Homebrew 설치 또는 Linux 시작 파일에 포함됩니다. Windows에서는 지원하지 않습니다.

## 3. 계속 사용하려면 전역 설치하기

어느 폴더에서든 `nmail-mcp`를 쓰고 싶을 때만 한 번 설치하세요. AI 설정에 저장된 실행 경로도 새로 등록합니다.

**Windows 명령 프롬프트**

```cmd
npm.cmd install --global --ignore-scripts ./installer.tgz
nmail-mcp.cmd check
nmail-mcp.cmd start --lang ko
```

**Mac · Linux**

```sh
npm install --global --ignore-scripts ./installer.tgz
nmail-mcp check
nmail-mcp start --lang ko
```

- `check`는 연습 메일함 조회만 확인합니다. AI 연결은 별도로 확인하세요.
- 권한 오류가 나면 2단계로 실행하세요. 명령을 찾지 못하면 창을 다시 열고 Windows는 `where nmail-mcp.cmd`, Mac과 Linux는 `command -v nmail-mcp`로 경로를 확인하세요.
- 실제 메일은 [네이버 설정](NAVER.md)을 마치고 메일 프로그램의 **네이버 메일 연결**에서 등록하세요. **AI 에이전트 연결하기**를 고른 뒤 **연결한 내 계정 사용**을 선택합니다. 대기 요청은 **내 네이버 메일 열기**를 선택한 뒤 **승인 대기 및 되돌리기**에서 검토합니다.

## 4. 설정과 전역 설치 제거

Windows 명령 프롬프트에서는 아래 명령의 `nmail-mcp`를 `nmail-mcp.cmd`로, `npm`을 `npm.cmd`로 입력하세요.

- `nmail-mcp config --write`는 연습 메일용 도구 7개의 연결 설정을 출력합니다. 기존 설정에 `mcpServers` 아래 `naver-mail` 항목만 추가하세요.
- `nmail-mcp site`는 현재 폴더에 실제 화면을 담은 오프라인 설명서 `index.html`을 만듭니다. 빈 폴더에서 실행하세요. 기존 파일을 덮어쓰거나 인터넷에 게시하지 않습니다.

계정도 해제하려면 먼저 AI 연결을 닫고 메일 프로그램의 **이 컴퓨터에서 연결 해제**를 선택하고 삭제 항목을 확인한 뒤 해제를 확정하세요. [네이버 앱 비밀번호 해제](NAVER.md)도 별도로 진행합니다. 프로그램을 종료한 뒤 아래 명령으로 전역 설치만 제거하세요.

**Windows 명령 프롬프트**

```cmd
npm.cmd uninstall --global @chaeho95/naver-mail-mcp
```

**Mac · Linux**

```sh
npm uninstall --global @chaeho95/naver-mail-mcp
```

[시작 파일로 설치한 프로그램](START.ko.md), AI 설정, 계정 파일과 직접 만든 `index.html`은 별도로 관리하세요.

## 5. npm 공개 여부 확인하기

아래 [npm view](https://docs.npmjs.com/cli/v11/commands/npm-view/) 명령은 공개된 패키지 정보만 조회합니다. 설치하거나 실행하지 않습니다.

```sh
npm view @chaeho95/naver-mail-mcp name version homepage repository.url maintainers.name --registry=https://registry.npmjs.org/
```

`E404`가 나오면 해당 이름의 공개 패키지를 확인할 수 없습니다. 2단계의 파일 실행 방법을 쓰세요. 조회 결과가 있어도 공식 배포를 보장하지 않습니다.

**npm에 게시된 뒤에만 사용하세요.** MIT 라이선스와 npm 게시는 별개입니다. [저장소 README](../README.md)에서 공개 공지를 확인한 후 [npm 공식 사이트](https://www.npmjs.com/)에서 이름·버전·게시자·저장소를 대조하세요. 현재 이름으로 공개될 경우에만 패키지 페이지는 `https://www.npmjs.com/package/@chaeho95/naver-mail-mcp`입니다. 아래 예시는 실수로 실행되지 않도록 주석 처리했습니다. 공개가 확인되면 `VERSION`을 공지된 번호로 바꾸세요. 첫 줄은 설치 파일만 받고, 둘째 줄은 전역 설치합니다. 필요한 한 줄만 사용하세요.

```sh
# npm pack --ignore-scripts @chaeho95/naver-mail-mcp@VERSION
# npm install --global --ignore-scripts @chaeho95/naver-mail-mcp@VERSION
```
