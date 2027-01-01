**한국어** | [English](./README.en.md) | [웹 연결 가이드](https://chaeho95.github.io/naver-mail-kit/#ko/overview) | [도움말](https://chaeho95.github.io/naver-mail-kit/#ko/help)

[![Naver Mail MCP](docs/assets/mail.svg)](https://chaeho95.github.io/naver-mail-kit/#ko/overview)

[![MIT](https://img.shields.io/badge/license-MIT-116b59)](LICENSE)
[![Version 0.4.3](https://img.shields.io/badge/version-0.4.3-116b59)](https://github.com/chaeho95/naver-mail-kit/releases/tag/v0.4.3)
[![npm](https://img.shields.io/badge/npm-naver--mail--kit-CB3837)](https://www.npmjs.com/package/naver-mail-kit)
[![Verify](https://github.com/chaeho95/naver-mail-kit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chaeho95/naver-mail-kit/actions/workflows/ci.yml)
[![Pages](https://img.shields.io/badge/guide-GitHub%20Pages-116b59)](https://chaeho95.github.io/naver-mail-kit/#ko/overview)

**ChatGPT, Claude, Gemini에서 내 네이버 메일을 정리하세요.**

> 받은메일함(INBOX)에서 배송 안내만 기존 ‘배송’ 폴더로 옮길 계획을 만들어 줘. 다른 폴더는 건드리지 말고 내 승인을 기다려 줘.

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

1. [Vercel에 서버를 만드세요](https://chaeho95.github.io/naver-mail-kit/#ko/vercel). 내 GitHub 계정에 **비공개 저장소**를 만들고 ‘Private’ 표시를 확인하세요. Vercel에서 이 서버 전용 Upstash Redis를 연결하세요.
2. 내 서버에서 처음 한 번만 ‘설치용 값 만들기’를 누르세요. 이 탭에서 만든 암호화 키와 설치 코드를 10분 안에 비밀번호 관리자에 보관하세요. 프로젝트 설정을 변경할 권한이 있는 계정으로 Vercel에 로그인한 뒤 두 값을 ‘Production’ 환경 변수에만 ‘Secret’으로 등록하고 다시 배포하세요. 버튼을 누르는 것만으로는 서버 설정이 바뀌지 않습니다.
3. [네이버 앱 비밀번호를 만들고 메일을 연결하세요](https://chaeho95.github.io/naver-mail-kit/#ko/naver). 이메일 인증 후 패스키를 등록하고 복구 코드를 보관하세요. Vercel에서 설치 코드(`NMAIL_SETUP_CODE`)만 삭제하고 다시 배포하세요. 암호화 키는 그대로 두세요.
4. 내 서버의 ‘내 AI 연결’에서 ‘MCP 주소 복사’를 누르세요. AI 연결 화면에는 이 주소만 붙여 넣고 [권한을 선택하세요](https://chaeho95.github.io/naver-mail-kit/#ko/oauth). 키나 비밀번호를 AI에 보내지 마세요.

**조회 권한을 허용하면** AI가 폴더 이름과 메일 수, 제목, 읽음 상태, 본문 일부를 반복해서 조회할 수 있습니다. 내 서버는 메일을 읽을 때마다 승인을 받지 않습니다. 조회한 정보는 해당 AI 서비스에 전달됩니다.

## 3. 메일함 목록부터 확인해 보세요

AI에 [메일함 목록만 요청하세요](https://chaeho95.github.io/naver-mail-kit/#ko/practice). 결과에 `naver`와 `INBOX`가 보이면 연결된 것입니다.

메일을 옮기거나 읽음 상태를 바꾸거나 발송하려면 연결할 때 ‘이동, 읽음 변경, 발송 요청’을 선택하세요. 기본 설정에서는 [내 서버에서 15분 안에 직접 승인](https://chaeho95.github.io/naver-mail-kit/#ko/approval)해야 실행됩니다. **처음에는 자동 승인을 꺼 두세요.**

## 4. 작은 폴더 하나로 먼저 정리해 보세요

1. 맨 위 예시의 폴더 이름을 내 메일함에 맞춰 요청하세요. 받은메일함이 크다면 메일이 적은 폴더 하나를 지정하세요. 정리할 폴더를 생략하면 이미 정리한 다른 폴더까지 포함될 수 있습니다.
2. 내 서버의 ‘전체 메일 정리’에서 메일 수, ‘정리할 원본 폴더’와 ‘분류별 이동 경로’를 확인하세요. 요청하지 않은 폴더가 보이면 ‘정리 계획 거절’을 누르세요.
3. 계획이 맞으면 화면에 표시된 기한까지 ‘일괄 승인하고 시작’을 누르세요. ‘정리 중’이 보이면 대화를 닫아도 됩니다. [진행 상황 확인](https://chaeho95.github.io/naver-mail-kit/#ko/practice)과 ‘정리 중지’는 내 서버에서 할 수 있습니다. 이미 옮긴 메일은 이 화면에서 되돌릴 수 없습니다.

서버는 제목과 지정한 발신자 조건으로 분류합니다. 제목이 가려졌거나 여러 분류에 해당하면 옮기지 않습니다. **본문에 민감한 정보가 있는지는 검사하지 않습니다.**

로그아웃해도 AI 연결과 승인한 정리는 유지됩니다. 조회까지 막으려면 [연결을 해제하세요](https://chaeho95.github.io/naver-mail-kit/#ko/help).

서버는 본인 네이버 주소로 설치 확인, 보안 경보와 정리 결과 발송을 시도합니다. 한도나 장애로 메일이 오지 않으면 내 서버에서 ‘보안 알림’과 ‘진행 상황 확인’을 살펴보세요.

## 메일 정리 비용은 어떻게 되나요?

**월 5,000통과 20,000통은 모의 시험을 바탕으로 사용량을 계산한 두 가지 예시입니다.** 이보다 적게 처리해도 비용이 발생하거나 정리가 중단될 수 있습니다. 무료 사용이나 처리 완료를 보장하지 않습니다.

개인 비상업용으로 Vercel Hobby와 Upstash Redis Free를 이 서버에만 쓰고, 한도가 충분한 상태에서 한 폴더를 100통씩 처리한다고 가정했습니다. 폴더 수, 재시도, 다른 프로젝트의 사용량에 따라 결과가 달라집니다. 작은 폴더 하나를 정리하기 전후에 Vercel과 Upstash에서 각각 사용량을 확인하세요.

내 서버에서 ‘이달의 저장소 사용량’을 새로고침하면 전체 정리 중지 기준의 80%부터 경고가 표시됩니다. [사전 경고와 일시 중지 기준](https://chaeho95.github.io/naver-mail-kit/#ko/security)은 실제 청구액을 제한하지 않습니다.

**실수로 유료 플랜이나 추가 기능을 선택한 경우에도 외부 서비스 이용료는 원칙적으로 본인이 부담합니다.**

[비용이 발생하는 경우와 보안 알림](https://chaeho95.github.io/naver-mail-kit/#ko/security) | [연결 해제와 복구](https://chaeho95.github.io/naver-mail-kit/#ko/help) | [코드 구조와 검증 범위](VERIFICATION.md)

이 프로젝트는 네이버에서 제공하는 공식 앱이 아닙니다.
