**한국어** | [English](./README.en.md) | [웹 연결 가이드](https://chaeho95.github.io/naver-mail-mcp/#ko/overview) | [도움말](https://chaeho95.github.io/naver-mail-mcp/#ko/help)

[![Naver Mail MCP](docs/assets/mail.svg)](https://chaeho95.github.io/naver-mail-mcp/#ko/overview)

[![MIT](https://img.shields.io/badge/license-MIT-116b59)](LICENSE)
[![Version 0.3.0-preview.6](https://img.shields.io/badge/version-0.3.0--preview.6-116b59)](https://github.com/chaeho95/naver-mail-mcp/releases/tag/v0.3.0-preview.6)
[![Verify](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml)
[![Pages](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/pages.yml/badge.svg?branch=main)](https://chaeho95.github.io/naver-mail-mcp/#ko/overview)

**ChatGPT, Claude, Gemini에서 내 네이버 메일을 정리하세요.**

> 지금까지 받은 메일을 한 번에 정리하고 싶어. 기존 업무, 배송, 광고 폴더에 맞는 메일만 옮기는 계획을 만들어 줘. 애매한 건 그대로 두고 내 승인을 기다려 줘.

본인 Vercel 계정에 서버를 만들면 AI에 연결할 HTTPS 주소가 생깁니다. 이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다. GitHub Pages에는 사용 방법만 안내합니다.

## 1. 사용 중인 AI를 고르세요

아래에서 AI 이름을 누르면 연결 방법이 열립니다. 서버를 만들기 전에 내 계정에 해당 메뉴가 있는지 먼저 확인하세요.

| AI별 안내                                                            | 어디에서 찾나요?                                                              |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [ChatGPT](https://chaeho95.github.io/naver-mail-mcp/#ko/chatgpt-web) | Plugins에서 `+`를 누르면 ‘Add custom MCP server’가 보입니다.                  |
| [Claude](https://chaeho95.github.io/naver-mail-mcp/#ko/claude-web)   | Connectors에서 ‘+ Add’를 누르면 ‘Add custom connector’가 보입니다.            |
| [Gemini](https://chaeho95.github.io/naver-mail-mcp/#ko/gemini-web)   | 연결된 앱에서 ‘Custom apps’를 찾으세요. 한국에서는 연결이 제한될 수 있습니다. |

## 2. 네이버 메일을 연결하세요

1. [Vercel에 서버를 만드세요](https://chaeho95.github.io/naver-mail-mcp/#ko/vercel). ‘Git Scope’에서 본인 GitHub 계정을 선택하면 Vercel이 코드를 복사해 줍니다. 설정 저장에는 Upstash for Redis의 Free 플랜을 선택하세요.
2. [네이버 앱 비밀번호를 만들고 메일을 연결하세요](https://chaeho95.github.io/naver-mail-mcp/#ko/naver). 이메일 인증과 패스키 등록을 마치면 설치 확인 메일을 보냅니다.
3. 내 서버의 ‘내 AI 연결’ 화면에서 ‘MCP 주소 복사’를 누르세요. 위에서 고른 AI에 주소를 붙여 넣고 [허용할 권한을 선택하세요](https://chaeho95.github.io/naver-mail-mcp/#ko/oauth).

## 3. 메일함 목록부터 확인해 보세요

처음에는 AI에 [메일함 목록만 요청하세요](https://chaeho95.github.io/naver-mail-mcp/#ko/practice). 결과에 `naver`와 `INBOX`가 보이면 연결된 것입니다.

AI가 읽은 제목이나 본문은 해당 AI 서비스에 전달됩니다. 메일 이동, 읽음 변경, 발송은 요청 권한을 켜야 합니다. 기본으로 [내 서버에서 15분 안에 직접 승인](https://chaeho95.github.io/naver-mail-mcp/#ko/approval)합니다. 인증 실패가 반복되거나 이미 사용한 OAuth 인증 정보가 다시 들어오면 본인 네이버 주소로 경보를 보냅니다.

## 4. 한 번 승인하고 대화를 닫으세요

1. AI 연결에서 변경 요청을 허용한 뒤 위 예시의 폴더 이름을 내 메일함에 맞춰 요청하세요.
2. 내 서버의 ‘전체 메일 정리’에서 메일 수와 분류 기준, 이동할 폴더를 확인하고 15분 안에 ‘일괄 승인하고 시작’을 누르세요.
3. ‘정리 중’이 보이면 대화와 브라우저를 닫아도 됩니다. [진행 상황 확인](https://chaeho95.github.io/naver-mail-mcp/#ko/practice)은 내 서버에서 할 수 있습니다. 정리가 끝나면 본인 네이버 주소로 결과를 보냅니다.

자동 승인을 켤 필요가 없습니다. 이번에 승인한 메일 이동만 실행합니다. 새로 도착한 메일, 민감하거나 분류가 모호한 메일, 휴지통 같은 특수 폴더는 그대로 둡니다.

## 무료로 얼마나 정리할 수 있나요?

**여유를 둔 예상 범위는 한 달에 5,000통에서 20,000통입니다.** Vercel Hobby와 Upstash Redis Free를 개인용으로 따로 쓰고, 남은 한도가 충분한 상태에서 한 폴더를 100통씩 처리하는 조건입니다. 무료 사용이 보장되는 수량은 아닙니다. AI 이용료는 별도입니다.

[무료 한도와 보안 알림](https://chaeho95.github.io/naver-mail-mcp/#ko/security) | [연결 해제와 복구](https://chaeho95.github.io/naver-mail-mcp/#ko/help) | [검증 범위](VERIFICATION.md)

이 안내는 GitHub의 최신 웹 버전 기준입니다. 이전 릴리스에는 자체 로그인 기능이 없습니다.
