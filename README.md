**한국어** | [English](./README.en.md) | [웹 연결 가이드](https://chaeho95.github.io/naver-mail-mcp/#ko/overview) | [도움말](https://chaeho95.github.io/naver-mail-mcp/#ko/help)

[![Naver Mail MCP](docs/assets/mail.svg)](https://chaeho95.github.io/naver-mail-mcp/#ko/overview)

[![MIT](https://img.shields.io/badge/license-MIT-116b59)](LICENSE)
[![Version 0.3.0-preview.6](https://img.shields.io/badge/version-0.3.0--preview.6-116b59)](https://github.com/chaeho95/naver-mail-mcp/releases/tag/v0.3.0-preview.6)
[![Verify](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml)
[![Pages](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/pages.yml/badge.svg?branch=main)](https://chaeho95.github.io/naver-mail-mcp/#ko/overview)

**ChatGPT, Claude, Gemini에서 내 네이버 메일을 정리하세요.**

> 받은메일함에서 최근 메일 10통의 제목을 보고 업무, 배송, 광고로 나눠 줘. 애매한 건 따로 보여 주고 아직 옮기지 마.

본인 Vercel 계정에 서버를 만들면 AI에 연결할 HTTPS 주소가 생깁니다. 이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다. GitHub Pages에는 사용 방법만 안내합니다.

## 1. 사용 중인 AI를 고르세요

아래에서 AI 이름을 누르면 연결 방법이 열립니다. 서버를 만들기 전에 내 계정에 해당 메뉴가 있는지 먼저 확인하세요.

| AI별 안내                                                            | 어디에서 찾나요?                                                              |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [ChatGPT](https://chaeho95.github.io/naver-mail-mcp/#ko/chatgpt-web) | Plugins에서 `+`를 누르면 ‘Add custom MCP server’가 보입니다.                  |
| [Claude](https://chaeho95.github.io/naver-mail-mcp/#ko/claude-web)   | Connectors에서 ‘+ Add’를 누르면 ‘Add custom connector’가 보입니다.            |
| [Gemini](https://chaeho95.github.io/naver-mail-mcp/#ko/gemini-web)   | 연결된 앱에서 ‘Custom apps’를 찾으세요. 한국에서는 연결이 제한될 수 있습니다. |

## 2. 네이버 메일을 연결하세요

1. [Vercel에 서버를 만드세요](https://chaeho95.github.io/naver-mail-mcp/#ko/vercel). 설정을 저장할 때는 Upstash for Redis의 Free 플랜을 선택하세요.
2. [네이버 앱 비밀번호를 만들고 메일을 연결하세요](https://chaeho95.github.io/naver-mail-mcp/#ko/naver). 이메일 인증과 패스키 등록을 마치면 설치 확인 메일을 보냅니다.
3. 내 서버의 ‘내 AI 연결’ 화면에서 ‘MCP 주소 복사’를 누르세요. 위에서 고른 AI에 주소를 붙여 넣고 [허용할 권한을 선택하세요](https://chaeho95.github.io/naver-mail-mcp/#ko/oauth).

## 3. 메일함 목록부터 확인해 보세요

처음에는 AI에 [메일함 목록만 요청하세요](https://chaeho95.github.io/naver-mail-mcp/#ko/practice). 결과에 `naver`와 `INBOX`가 보이면 연결된 것입니다.

AI가 읽은 제목이나 본문은 해당 AI 서비스에 전달됩니다. 메일 이동, 읽음 변경, 발송은 요청 권한을 켜야 합니다. 기본으로 [내 서버에서 15분 안에 직접 승인](https://chaeho95.github.io/naver-mail-mcp/#ko/approval)합니다. 인증 실패가 반복되거나 이미 사용한 OAuth 인증 정보가 다시 들어오면 본인 네이버 주소로 경보를 보냅니다.

## 4. 쌓인 메일을 정리해 보세요

> 받은메일함에서 최근 100통을 본문은 열지 말고 분류해 줘. 분류 결과부터 보여 주고 애매한 메일은 따로 남겨 줘.

한 번에 최대 100통씩 [오래된 메일까지 정리](https://chaeho95.github.io/naver-mail-mcp/#ko/practice)할 수 있습니다. 중간에 멈췄다면 7일 안에 같은 AI 연결에서 마지막 목록을 다시 보여 달라고 하세요.

자동 승인은 처음에는 꺼져 있습니다. 필요한 AI에만 폴더나 수신자, 시간과 처리 건수를 지정하세요. 메일 정리만 맡길 때는 수신자를 비워 두면 발송은 계속 직접 확인할 수 있습니다.

## 비용은 얼마나 드나요?

개인 비상업용으로 Vercel Hobby는 함수 호출 100만 회, Upstash Redis Free는 월 명령 50만 회를 제공합니다. 모의 메일 10,100통을 한 폴더로 옮기며 100통씩 직접 승인했을 때 Redis 월 한도의 약 1.1%를 썼습니다. 분류 수와 다른 사용량에 따라 달라집니다. AI 이용료와 호출 제한은 별도입니다.

[무료 한도와 보안 알림](https://chaeho95.github.io/naver-mail-mcp/#ko/security) | [연결 해제와 복구](https://chaeho95.github.io/naver-mail-mcp/#ko/help) | [검증 범위](VERIFICATION.md)

이 안내는 GitHub의 최신 웹 버전 기준입니다. 이전 릴리스에는 자체 로그인 기능이 없습니다.
