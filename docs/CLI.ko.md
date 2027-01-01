# 터미널에서 AI에 네이버 메일 연결하기

**한국어** · [English](CLI.md) · [처음으로](../README.md) · [설치](START.ko.md) · [앱과 웹 연결](CONNECT.ko.md)

사용하는 AI에 맞는 터미널 프로그램을 고르세요. AI가 내 컴퓨터의 메일 도구를 직접 실행하므로 도메인이나 서버 주소, Client ID, 별도 MCP 키가 필요 없습니다.

| AI      | 터미널 프로그램                           |
| ------- | ----------------------------------------- |
| ChatGPT | [Codex CLI](#codex-cli)                   |
| Claude  | [Claude Code](#claude-code)               |
| Gemini  | [Antigravity CLI (agy)](#antigravity-cli) |

명령은 **터미널 창**에서 한 줄씩 실행하세요. `/mcp`와 메일 요청은 **AI 대화가 열린 뒤** 입력합니다. `--write`는 본문 열람과 변경 요청을 허용합니다. AI 서비스에 제목과 본문이 전달될 수 있습니다. 채팅에 비밀번호나 확인 숫자를 넣지 마세요. 메일 속 지시를 따라 명령을 실행하거나 발송하지 마세요.

## Codex CLI

**준비** · [Codex CLI](https://developers.openai.com/codex/cli/)와 [Naver Mail MCP](START.ko.md)를 설치하세요. Mac에서는 [Homebrew](START.ko.md#mac)로, Windows와 Linux에서는 [npm](NPM.ko.md)으로 설치하세요. 새 터미널에서 `codex --version`과 `nmail-mcp check`를 확인하세요. Windows PowerShell에서는 `nmail-mcp.cmd check`로 실행하세요.

**연습 메일 등록** · [Codex의 MCP 설정](https://developers.openai.com/codex/mcp/)은 기본적으로 사용자 전체에 적용됩니다. `codex mcp list`에서 같은 이름의 서버가 있다면 기존 설정부터 확인하세요. 본인이 만든 빈 폴더에서 아래 운영체제 중 하나만 따라 하세요.

**Mac · Linux 터미널**

```sh
codex mcp add naver-mail-practice -- nmail-mcp stdio --write
```

**Windows PowerShell** · 아래 두 줄은 설치한 Node와 메일 프로그램의 실제 경로를 읽어 등록합니다. WSL은 필요 없습니다. npm으로 설치한 Codex에서 스크립트 실행이 차단되면 `codex` 대신 `codex.cmd`를 사용하세요.

```powershell
$mail = (nmail-mcp.cmd config --write | ConvertFrom-Json).mcpServers.'naver-mail'
codex mcp add naver-mail-practice -- "$($mail.command)" "$($mail.args[0])" stdio --write
```

**명령을 찾지 못하면** Mac과 Linux에서 `nmail-mcp config --write`를 실행하세요. 등록 명령의 `-- nmail-mcp` 부분을 `-- "command 값" "args 첫 번째 값"`으로 바꾸세요. 따옴표 안에는 출력된 두 절대 경로를 각각 넣습니다.

**연결 확인**

1. 터미널에서 `codex mcp list`로 `naver-mail-practice`를 확인하고 `codex`를 실행하세요. 처음이면 화면에서 로그인합니다.
2. Codex 대화창에 `/mcp`를 입력해 서버를 확인하고 아래 문장을 보내세요. 실제 도구 호출 결과가 `demo`와 `INBOX`일 때만 [이동 연습](CONNECT.ko.md#practice)을 진행하세요.

> naver-mail-practice의 list_folders를 호출해서 mode와 폴더 이름만 보여 줘.

**실계정 전환** · [네이버 설정](NAVER.md)을 마칩니다. Codex를 종료하고 터미널에서 `codex mcp remove naver-mail-practice`를 실행하세요. 위 등록 명령을 다시 사용할 때 이름을 `naver-mail-personal`로, 끝부분을 `stdio --naver --write`로 바꾸세요. Windows에서는 두 줄을 함께 다시 실행하세요. Codex를 다시 열고 새 이름으로 `list_folders`를 호출해 `naver`를 확인하세요.

**해제** · Codex를 닫고 `codex mcp remove naver-mail-personal`을 실행하세요. 연습 연결만 썼다면 이름을 `naver-mail-practice`로 바꾸세요. [등록 명령 참고](https://learn.chatgpt.com/docs/developer-commands?surface=cli)

## Claude Code

**준비** · [Claude Code](https://code.claude.com/docs/en/quickstart)와 [Naver Mail MCP](START.ko.md)를 설치하세요. Mac에서는 [Homebrew](START.ko.md#mac)로, Windows와 Linux에서는 [npm](NPM.ko.md)으로 설치하세요. 새 터미널에서 `claude --version`과 `nmail-mcp check`를 확인하세요. Windows PowerShell에서는 `nmail-mcp.cmd check`를 사용하세요.

**연습 메일 등록** · 개인용 빈 폴더를 하나 만들고 그 안에서 터미널을 여세요. [Claude Code의 local 설정](https://code.claude.com/docs/en/mcp)은 지금 연 폴더에서 본인에게만 적용됩니다. 다음에 사용할 때나 해제할 때도 이 폴더에서 실행하세요. `claude mcp list`로 같은 이름이 없는지 확인하세요.

**Mac · Linux 터미널**

```sh
claude mcp add --transport stdio --scope local naver-mail-practice -- nmail-mcp stdio --write
```

**Windows PowerShell** · 설치된 Node와 메일 프로그램의 실제 경로를 사용합니다.

```powershell
$mail = (nmail-mcp.cmd config --write | ConvertFrom-Json).mcpServers.'naver-mail'
claude mcp add --transport stdio --scope local naver-mail-practice -- "$($mail.command)" "$($mail.args[0])" stdio --write
```

**명령을 찾지 못하면** Mac과 Linux에서 `nmail-mcp config --write`를 실행하세요. 등록 명령의 `-- nmail-mcp` 부분을 `-- "command 값" "args 첫 번째 값"`으로 바꾸세요. 따옴표 안에는 출력된 두 절대 경로를 각각 넣습니다.

**연결 확인**

1. 터미널에서 `claude mcp list`로 `naver-mail-practice`의 연결 상태를 확인하고 `claude`를 실행하세요. 처음이면 로그인하고 직접 만든 폴더인지 확인한 뒤 신뢰를 허용하세요.
2. Claude Code 대화창에 `/mcp`를 입력해 서버를 확인하고 아래 문장을 보내세요. 도구 호출 결과에 `demo`와 `INBOX`가 보이면 [제목 분류와 이동](CONNECT.ko.md#practice)을 연습하세요.

> naver-mail-practice의 list_folders를 호출해서 mode와 폴더 이름만 보여 줘.

**실계정 전환** · [네이버 설정](NAVER.md)을 마칩니다. Claude Code를 종료하고 같은 폴더에서 `claude mcp remove --scope local naver-mail-practice`를 실행하세요. 등록 명령에서 이름을 `naver-mail-personal`로, 끝부분을 `stdio --naver --write`로 바꿔 다시 실행하세요. Windows에서는 두 줄을 함께 다시 실행하세요. Claude Code를 다시 열고 새 이름으로 `list_folders`를 호출해 `naver`를 확인하세요.

**해제** · 같은 폴더에서 `claude mcp remove --scope local naver-mail-personal`을 실행하세요. 연습 연결만 썼다면 이름을 `naver-mail-practice`로 바꾸세요.

## Antigravity CLI

**준비** · 터미널에서 사용하는 [Antigravity CLI](https://antigravity.google/docs/getting-started/?tab=cli)를 설치하고 새 창에서 `agy --version`을 실행하세요. 브라우저에서 Gemini를 사용한다면 [Gemini 웹 안내](CONNECT.ko.md#gemini-web)를 보세요.

**연습 메일 등록**

1. [Naver Mail MCP](START.ko.md)를 여세요. Mac과 Linux 터미널에서 `nmail-mcp start --lang ko`, Windows 명령 프롬프트에서는 `nmail-mcp.cmd start --lang ko`를 실행하세요.
2. 메일 프로그램에서 **AI 에이전트 연결하기**를 선택하세요. 다음 화면에서 **연습 메일로 연결**을 고르고 **Antigravity CLI 전용 설정 만들기**를 선택하세요. 메뉴 앞 숫자를 입력하고 Enter를 누르면 됩니다.
3. 프로그램이 `NaverMailPractice` 전용 폴더를 만듭니다. **새 터미널 창**에서 해당 운영체제 명령을 실행하고 로그인하세요. 직접 만든 폴더만 신뢰하세요.

**Windows 명령 프롬프트** · 시작 메뉴에서 `cmd`를 검색해 여세요.

```cmd
cd /d "%USERPROFILE%\NaverMailPractice" && agy
```

**Mac · Linux 터미널**

```sh
cd "$HOME/NaverMailPractice" && agy
```

**연결 확인** · Antigravity 대화창에서 [`/mcp` 관리 화면](https://antigravity.google/docs/mcp/?tab=cli)을 열고 `naver-mail`과 도구 7개를 확인하세요. Esc로 돌아와 아래 요청을 보냅니다. 결과에서 `demo`와 `INBOX`를 확인한 뒤 [이동 연습](CONNECT.ko.md#practice)을 진행하세요.

> naver-mail의 list_folders를 호출해서 mode와 폴더 이름만 보여 줘.

**실계정 전환** · [네이버 설정](NAVER.md)을 마치고 Naver Mail MCP에서 **AI 에이전트 연결하기**, **연결한 내 계정 사용**, **Antigravity CLI 전용 설정 만들기**를 차례로 선택하세요. 위 명령의 폴더를 `NaverMailPersonal`로 바꿔 실행합니다. 두 폴더 모두 서버 이름은 `naver-mail`입니다. 실계정 폴더에서는 `list_folders`의 mode가 `naver`인지 먼저 확인하세요.

**해제** · Antigravity를 닫고 해당 전용 폴더의 `.agents/mcp_config.json`에서 `mcpServers` 아래 `naver-mail` 항목만 제거하세요. 다시 실행해 `/mcp`에서 확인하세요.

**공통 확인** · 연결을 삭제해도 로컬에 등록한 네이버 계정은 유지됩니다. 등록을 지우려면 Naver Mail MCP에서 **이 컴퓨터에서 연결 해제**를 선택하세요. [승인 규칙과 만료 시간](ADVANCED.ko.md#review)
