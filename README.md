**한국어** | [English](./README.en.md) | [웹 연결 가이드](https://chaeho95.github.io/naver-mail-kit/#ko/overview) | [도움말](https://chaeho95.github.io/naver-mail-kit/#ko/help)

[![Naver Mail MCP](docs/assets/mail.svg)](https://chaeho95.github.io/naver-mail-kit/#ko/overview)

[![MIT](https://img.shields.io/badge/license-MIT-116b59)](LICENSE)
[![Version 0.4.1](https://img.shields.io/badge/version-0.4.1-116b59)](https://github.com/chaeho95/naver-mail-kit/releases/tag/v0.4.1)
[![npm](https://img.shields.io/badge/npm-naver--mail--kit-CB3837)](https://www.npmjs.com/package/naver-mail-kit)
[![Verify](https://github.com/chaeho95/naver-mail-kit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chaeho95/naver-mail-kit/actions/workflows/ci.yml)
[![Pages](https://img.shields.io/badge/guide-GitHub%20Pages-116b59)](https://chaeho95.github.io/naver-mail-kit/#ko/overview)

**ChatGPT, Claude, Gemini에서 내 네이버 메일을 정리하세요.**

> 지금까지 받은 메일을 한 번에 정리하고 싶어. 기존 업무, 배송, 광고 폴더에 맞는 메일만 옮기는 계획을 만들어 줘. 애매한 건 그대로 두고 내 승인을 기다려 줘.

본인 Vercel 계정에 서버를 만들면 AI에 연결할 HTTPS 주소가 생깁니다. 이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다. GitHub Pages에는 사용 방법만 안내합니다.

> **배포 전 [비용과 한도](https://chaeho95.github.io/naver-mail-kit/#ko/security)를 확인하세요.** 이 코드는 MIT 라이선스로 무료로 사용할 수 있습니다. 서버, 저장소, AI 이용료는 본인이 선택한 서비스의 요금제와 사용량에 따라 별도로 발생할 수 있습니다.

## 어디에서 사용하시나요?

| 사용 환경                            | 시작 방법                                                                                                                          |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| ChatGPT, Claude, Gemini 웹           | 아래에서 AI를 고른 뒤 본인 Vercel에 배포하세요.                                                                                    |
| 내 컴퓨터에서 MCP 서버를 실행하는 AI | [Node.js](https://nodejs.org/en/download) 24.24.0 이상인 24.x 또는 26.15.1 이상인 26.x를 설치하고 아래 두 줄을 한 줄씩 실행하세요. |

```sh
npm install --global naver-mail-kit
nmail-mcp start
```

‘한국어’를 고르고 ‘이 컴퓨터에서 연결 검사’를 실행하세요. ‘AI 에이전트 연결하기’에서 ‘연습 메일로 연결’을 선택하면 계정 없이 먼저 확인할 수 있습니다. 실제 메일은 ‘네이버 메일 연결’에서 설정하세요. npm으로 실행하면 이 컴퓨터에서만 동작합니다. 대화를 닫은 뒤에도 계속되는 전체 정리는 웹 연결에서 지원합니다.

## 1. 사용 중인 AI를 고르세요

아래에서 AI 이름을 누르면 연결 방법이 열립니다. 서버를 만들기 전에 내 계정에 해당 메뉴가 있는지 먼저 확인하세요.

| AI별 안내                                                            | 어디에서 찾나요?                                                              |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [ChatGPT](https://chaeho95.github.io/naver-mail-kit/#ko/chatgpt-web) | Plugins에서 `+`를 누르면 ‘Add custom MCP server’가 보입니다.                  |
| [Claude](https://chaeho95.github.io/naver-mail-kit/#ko/claude-web)   | Connectors에서 ‘+ Add’를 누르면 ‘Add custom connector’가 보입니다.            |
| [Gemini](https://chaeho95.github.io/naver-mail-kit/#ko/gemini-web)   | 연결된 앱에서 ‘Custom apps’를 찾으세요. 한국에서는 연결이 제한될 수 있습니다. |

## 2. 네이버 메일을 연결하세요

1. [Vercel에 서버를 만드세요](https://chaeho95.github.io/naver-mail-kit/#ko/vercel). 본인 GitHub 계정에 **비공개 저장소**를 만들고 ‘Private’ 표시를 확인하세요. 암호화 키와 설치 코드는 Vercel의 ‘Production’ 환경 변수에만 등록하세요.
2. [네이버 앱 비밀번호를 만들고 메일을 연결하세요](https://chaeho95.github.io/naver-mail-kit/#ko/naver). 이메일 인증과 패스키 등록을 마치면 설치 확인 메일을 보냅니다.
3. 내 서버의 ‘내 AI 연결’ 화면에서 ‘MCP 주소 복사’를 누르세요. 위에서 고른 AI에 주소를 붙여 넣고 [허용할 권한을 선택하세요](https://chaeho95.github.io/naver-mail-kit/#ko/oauth).

## 3. 메일함 목록부터 확인해 보세요

처음에는 AI에 [메일함 목록만 요청하세요](https://chaeho95.github.io/naver-mail-kit/#ko/practice). 결과에 `naver`와 `INBOX`가 보이면 연결된 것입니다.

AI가 읽은 제목이나 본문은 해당 AI 서비스에 전달됩니다. 메일 이동, 읽음 변경, 발송은 요청 권한을 켜야 합니다. 기본으로 [내 서버에서 15분 안에 직접 승인](https://chaeho95.github.io/naver-mail-kit/#ko/approval)합니다. 인증 실패가 반복되거나 이미 사용한 OAuth 인증 정보가 다시 들어오면 본인 네이버 주소로 경보를 보냅니다.

## 4. 한 번 승인하고 대화를 닫으세요

1. AI 연결에서 변경 요청을 허용한 뒤 위 예시의 폴더 이름을 내 메일함에 맞춰 요청하세요.
2. 내 서버의 ‘전체 메일 정리’에서 메일 수와 분류 기준, 이동할 폴더를 확인하고 15분 안에 ‘일괄 승인하고 시작’을 누르세요.
3. ‘정리 중’이 보이면 대화와 브라우저를 닫아도 됩니다. [진행 상황 확인](https://chaeho95.github.io/naver-mail-kit/#ko/practice)은 내 서버에서 할 수 있습니다. 정리가 끝나면 본인 네이버 주소로 결과를 보냅니다.

자동 승인을 켤 필요가 없습니다. 이번에 승인한 메일 이동만 실행합니다. 새로 도착한 메일, 민감하거나 분류가 모호한 메일, 휴지통 같은 특수 폴더는 그대로 둡니다.

## 메일 정리 비용은 어떻게 되나요?

**월 5,000통에서 20,000통은 모의 시험을 바탕으로 한 예상 범위입니다. 이보다 적게 처리해도 비용이 발생하거나 정리가 중단될 수 있습니다.** 무료 사용이나 처리 완료를 보장하지 않습니다.

개인 비상업용으로 Vercel Hobby와 Upstash Redis Free를 전용으로 쓰고, 한도가 충분한 상태에서 한 폴더를 100통씩 처리한다고 가정했습니다. 유료 요금제와 추가 기능, 재시도, 다른 프로젝트의 사용량에 따라 결과가 달라집니다. 먼저 작은 폴더로 시험하고 각 서비스의 요금제와 사용량을 확인하세요.

**실수로 유료 플랜이나 추가 기능을 선택한 경우에도 외부 서비스 이용료는 원칙적으로 본인이 부담합니다.** 법령상 책임이 있는 경우를 제외하고 프로젝트 관리자는 이 비용을 대신 부담하지 않습니다. 결제 취소나 환불은 요금을 청구한 서비스에 문의하세요.

[비용이 발생하는 경우와 보안 알림](https://chaeho95.github.io/naver-mail-kit/#ko/security) | [연결 해제와 복구](https://chaeho95.github.io/naver-mail-kit/#ko/help) | [검증 범위](VERIFICATION.md)

이 프로젝트는 네이버에서 제공하는 공식 앱이 아닙니다.
