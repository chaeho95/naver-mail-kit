**한국어** | [English](./README.en.md) | [웹 연결 가이드](https://chaeho95.github.io/naver-mail-mcp/#ko/overview) | [도움말](https://chaeho95.github.io/naver-mail-mcp/#ko/help)

[![Naver Mail MCP](docs/assets/mail.svg)](https://chaeho95.github.io/naver-mail-mcp/#ko/overview)

[![MIT](https://img.shields.io/badge/license-MIT-116b59)](LICENSE)
[![Version 0.3.0-preview.6](https://img.shields.io/badge/version-0.3.0--preview.6-116b59)](https://github.com/chaeho95/naver-mail-mcp/releases/tag/v0.3.0-preview.6)
[![Verify](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml)
[![Pages](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/pages.yml/badge.svg?branch=main)](https://chaeho95.github.io/naver-mail-mcp/#ko/overview)

**ChatGPT, Claude, Gemini에서 내 네이버 메일을 정리하세요.**

> 받은메일함의 최근 10통을 제목만 보고 업무, 배송, 광고로 나눠 줘. 애매한 건 따로 보여 주고 아직 옮기지 마.

이 프로젝트는 **공용 MCP 서버나 접속 주소를 제공하지 않습니다**. 내 Vercel 계정에 개인 서버를 만들면 HTTPS 주소가 생깁니다. GitHub Pages는 안내 전용입니다.

## 1. 내 AI에서 연결 메뉴 확인

| 사용하는 AI                                                          | 먼저 찾을 메뉴                                           |
| -------------------------------------------------------------------- | -------------------------------------------------------- |
| [ChatGPT](https://chaeho95.github.io/naver-mail-mcp/#ko/chatgpt-web) | Plugins → Add custom MCP server                          |
| [Claude](https://chaeho95.github.io/naver-mail-mcp/#ko/claude-web)   | Connectors → Add custom connector                        |
| [Gemini](https://chaeho95.github.io/naver-mail-mcp/#ko/gemini-web)   | Connected Apps → Custom apps. 한국 계정은 이용 제한 가능 |

## 2. 내 서버 만들기

1. [Vercel에 배포하기](https://chaeho95.github.io/naver-mail-mcp/#ko/vercel)에서 시작하세요. 저장소로 Upstash for Redis의 Free 플랜을 연결합니다.
2. [네이버 메일 연결하기](https://chaeho95.github.io/naver-mail-mcp/#ko/naver)를 따라 이메일을 확인하고 패스키를 만드세요.
3. **내 AI 연결**에서 **MCP 주소 복사**를 누르세요. 위 표에서 AI를 골라 주소를 넣고 [권한을 선택](https://chaeho95.github.io/naver-mail-mcp/#ko/oauth)하세요.

## 3. 연결 확인 후 정리하기

[폴더만 조회](https://chaeho95.github.io/naver-mail-mcp/#ko/practice)해서 먼저 연결을 확인하세요. 실제 메일 정보가 AI에 전달될 수 있습니다. 이동, 읽음 변경, 발송은 선택 권한을 켠 뒤 **[내 웹페이지에서 15분 안에 승인](https://chaeho95.github.io/naver-mail-mcp/#ko/approval)**해야 실행됩니다.

설치를 마치면 본인 네이버 주소로 확인 메일을 보냅니다. 반복된 인증 실패나 OAuth 인증 정보 재사용이 감지되면 경보를 보냅니다.

[비용과 보안](https://chaeho95.github.io/naver-mail-mcp/#ko/security) | [연결 해제와 복구](https://chaeho95.github.io/naver-mail-mcp/#ko/help) | [검증 범위](VERIFICATION.md)

개인 비상업용은 무료 한도 안에서 시작할 수 있습니다. AI 요금은 별도입니다. 이 안내는 GitHub의 최신 웹 버전 기준입니다. 이전 릴리스에는 자체 로그인이 없습니다.
