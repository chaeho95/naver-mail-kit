# 네이버 메일 연결 가이드 / Naver Mail connection guide

[한국어 AI 연결 안내](CONNECT.ko.md) · [Connect your AI in English](CONNECT.md)

**내 컴퓨터에서 MCP를 실행하고 연결한 AI에 메일을 요청하세요.** 번호 메뉴는 첫 연결과 승인 설정에 씁니다. 시작용 ZIP이나 `.tgz`를 이미 받았다면 소스 코드를 따로 받을 필요가 없습니다. Windows에서는 Node.js와 npm 설치 후 시작용 ZIP 안의 `start.cmd`를 두 번 클릭하세요. ChatGPT Desktop 로컬 플러그인은 Windows에서 지원하지 않으며, 지원 환경에서는 시작용 ZIP이 필요합니다. 웹 AI에는 본인이 운영하는 MCP 서버 주소를 입력하세요.

**Run MCP on your computer and make mail requests in your AI chat.** Use the numbered menu for setup and approvals. If you have a starter ZIP or `.tgz`, you can skip the source download. On Windows, install Node.js with npm and double-click `start.cmd` in the extracted starter ZIP. The ChatGPT Desktop local plugin requires the starter ZIP and is unsupported on Windows. For a web AI, enter the address of your own MCP server.

| 단계 / Step | 한국어                                                                                                                        | English                                                                                                                 |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 1           | [사용할 AI 선택](../README.md) · [Gemini 웹, Antigravity 앱·CLI, ChatGPT, Claude의 연결 방식](CONNECT.ko.md)                  | [Choose an AI](../README.en.md) · [Check Gemini Web, Antigravity app and CLI, ChatGPT or Claude](CONNECT.md)            |
| 2           | [시작용 ZIP으로 실행](START.ko.md) · [`.tgz`를 npm으로 실행](NPM.ko.md) · [Windows에서 Node.js와 npm으로 시작](WINDOWS.ko.md) | [Use the starter ZIP](START.md) · [Run a `.tgz` with npm](NPM.md) · [Use Node.js and npm on Windows](WINDOWS.md)        |
| 3           | [원격 연결이 필요하면 Vercel 또는 공인 IP로 HTTPS 서버 준비](HOSTING.ko.md)                                                   | [For remote access, host an HTTPS server on Vercel or a public IP](HOSTING.md)                                          |
| 4           | [홈 7에서 검사하고 홈 6 → 1에서 연습 메일 연결](CONNECT.ko.md) · [연습용 질문](CONNECT.ko.md#practice)                        | [Check with Home 7, then connect practice mail with Home 6 → 1](CONNECT.md) · [Try sample prompts](CONNECT.md#practice) |
| 5           | [네이버 앱 비밀번호 준비 후 홈 2 → 1에서 본인 계정 연결](NAVER.md)                                                            | [Create a Naver app password and link your account under Home 2 → 1](NAVER.en.md)                                       |
| 6           | [홈 3 → 메일함 5에서 AI를 다시 연결하고 메일함 3에서 직접 승인](START.ko.md)                                                  | [Reconnect your AI under Home 3 → mailbox 5 and review requests in mailbox 3](START.md)                                 |
| 7           | [기본은 직접 승인, 선택 사항은 홈 8에서 작업별 사전 허용](ADVANCED.ko.md#review)                                              | [Review by default or preapprove selected actions under Home 8](ADVANCED.md#review)                                     |

## 추가 안내 / More help

| 한국어                                                                                    | English                                                                                                 |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| [명령어와 문제 해결](ADVANCED.ko.md) · [암호화와 보관 범위](ADVANCED.ko.md#local-storage) | [Commands and troubleshooting](ADVANCED.md) · [Encryption and local storage](ADVANCED.md#local-storage) |
| [검증 범위](../VERIFICATION.md) · [배포 전 검토표](RELEASE.md)                            | [Verification scope](../VERIFICATION.md) · [Release checklist](RELEASE.md)                              |
