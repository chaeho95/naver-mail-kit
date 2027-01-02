**한국어** | [English](./README.en.md) | [연결 가이드](https://chaeho95.github.io/naver-mail-kit/#ko/overview) | [도움말](https://chaeho95.github.io/naver-mail-kit/#ko/help)

[![Naver Mail Kit](docs/assets/mail.svg)](https://chaeho95.github.io/naver-mail-kit/#ko/overview)

[![MIT](https://img.shields.io/badge/license-MIT-116b59)](LICENSE)
[![Version 0.4.5](https://img.shields.io/badge/version-0.4.5-116b59)](https://github.com/chaeho95/naver-mail-kit/releases/tag/v0.4.5)
[![npm](https://img.shields.io/badge/npm-naver--mail--kit-CB3837)](https://www.npmjs.com/package/naver-mail-kit)
[![Verify](https://github.com/chaeho95/naver-mail-kit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chaeho95/naver-mail-kit/actions/workflows/ci.yml)
[![Pages](https://img.shields.io/badge/guide-GitHub%20Pages-116b59)](https://chaeho95.github.io/naver-mail-kit/#ko/overview)

**ChatGPT, Claude, Gemini에서 내 네이버 메일을 정리하세요.**

> 받은메일함에서 배송 안내만 기존 '배송' 폴더로 옮길 계획을 만들어 줘. 다른 폴더는 건드리지 말고 내 승인을 기다려 줘.

네이버 메일과 AI를 이어 주는 1인용 서버입니다. AI에 메일을 찾거나 분류해 달라고 요청하면 됩니다. 기본 설정에서는 내가 승인해야 메일을 옮기거나 보냅니다. AI가 다른 서비스를 쓸 때 사용하는 MCP라는 규격으로 연결합니다.

매일 하는 메일 확인은 ChatGPT의 dot, Claude Duet, Gemini의 태스크에 [자동으로 맡겨 보세요](https://chaeho95.github.io/naver-mail-kit/#ko/automate). 정해 둔 시간에 메일을 확인하고 답장이 필요한 메일을 알려 줍니다.

서버는 본인 계정에 직접 만듭니다. 이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다.

> **배포 전 [비용과 한도](https://chaeho95.github.io/naver-mail-kit/#ko/security)를 확인하세요.** 코드는 무료입니다. 서버, 데이터베이스, AI 이용료는 본인이 고른 요금제와 사용량에 따라 따로 청구될 수 있습니다.

## 어디에서 사용하시나요?

| 사용 환경                                     | 시작 방법                                                                                |
| --------------------------------------------- | ---------------------------------------------------------------------------------------- |
| ChatGPT, Claude, Gemini                       | 본인 Vercel 계정에 서버를 만듭니다. [내 AI에 연결하기](#내-ai에-연결하기)를 따라 하세요. |
| 내 컴퓨터에서 MCP 서버를 실행하는 AI 프로그램 | npm으로 설치합니다. [내 컴퓨터에서만 쓰기](#내-컴퓨터에서만-쓰기)로 넘어가세요.          |

## 내 AI에 연결하기

### 1. 내 AI에서 쓸 수 있는지 확인하세요

서버를 만들기 전에 내 계정에 연결 메뉴가 있는지 보세요. AI 이름을 누르면 연결 방법이 열립니다. 등록은 컴퓨터 브라우저에서 한 번만 하면 됩니다. 그다음부터는 같은 계정으로 로그인한 웹과 앱에서 모두 쓸 수 있습니다.

| AI별 안내                                                            | 확인할 메뉴                                                     |
| -------------------------------------------------------------------- | --------------------------------------------------------------- |
| [ChatGPT](https://chaeho95.github.io/naver-mail-kit/#ko/chatgpt-web) | 플러그인에서 '추가'를 누르면 나오는 '사용자 지정 MCP 서버 추가' |
| [Claude](https://chaeho95.github.io/naver-mail-kit/#ko/claude-web)   | 플러그인에서 '추가'를 누르면 나오는 '커스텀 커넥터 추가'        |
| [Gemini](https://chaeho95.github.io/naver-mail-kit/#ko/gemini-web)   | 맞춤설정의 '커넥터'에 있는 '+ 맞춤'                             |

메뉴 이름은 2027년 1월 2일에 실제 화면과 각 회사의 도움말, [법제처의 연결 안내](https://open.law.go.kr/LSO/mcp/mcpConnectGuide.do)에서 확인했습니다.

### 2. 준비물을 챙기세요

- GitHub 계정과 Vercel 계정. 서버 프로그램을 보관하고 실행하는 곳입니다.
- 네이버 앱에 본인 아이디로 로그인한 스마트폰. 네이버 2단계 인증에 필요합니다.
- 비밀번호를 암호화해 보관하는 앱. 암호화 키와 복구 코드를 저장합니다.

### 3. 서버를 만들고 네이버 메일을 연결하세요

1. [Vercel에 서버를 만드세요](https://chaeho95.github.io/naver-mail-kit/#ko/vercel). 내 GitHub 계정에 **비공개 저장소**가 생깁니다. 이어서 로그인 정보를 암호화해 보관할 무료 데이터베이스(Upstash Redis)를 연결하세요.
2. 내 서버에서 '처음 설치해요'를 고르고 안내에 따라 '설치용 값 만들기'를 누르세요. 암호화 키와 설치 코드를 10분 안에 비밀번호 관리자에 보관하세요. 두 값을 Vercel의 환경 변수에 저장하고 다시 배포하세요.
3. [네이버 앱 비밀번호를 만들고 메일을 연결하세요](https://chaeho95.github.io/naver-mail-kit/#ko/naver). 이메일을 확인한 뒤 패스키를 등록하고 복구 코드를 보관하세요. 끝나면 Vercel에서 설치 코드(`NMAIL_SETUP_CODE`)만 삭제하고 다시 배포하세요. 암호화 키는 그대로 두세요.
4. 내 서버의 '내 AI 연결'에서 'MCP 주소 복사'를 누르세요. AI 연결 화면에는 이 주소만 붙여 넣고 [권한을 선택하세요](https://chaeho95.github.io/naver-mail-kit/#ko/oauth). 키나 비밀번호를 AI에 보내지 마세요.

### 4. 어떤 메일이 왔는지 물어보세요

AI에 '현재 메일함을 확인하고 어떤 메일이 왔는지 알려 줘'라고 [보내 보세요](https://chaeho95.github.io/naver-mail-kit/#ko/practice). 내 폴더 이름과 최근 메일이 보이면 연결된 것입니다.

메일을 옮기거나 읽음 상태를 바꾸거나 발송하려면 연결할 때 '이동, 읽음 변경, 발송 요청'을 선택하세요. 요청이 오면 [내 서버에서 15분 안에 승인](https://chaeho95.github.io/naver-mail-kit/#ko/approval)해야 실행됩니다. **처음에는 자동 승인을 꺼 두세요.**

### 5. 작은 폴더 하나로 먼저 정리해 보세요

1. 맨 위 예시에서 폴더 이름을 내 메일함에 맞게 바꿔 요청하세요. 받은메일함이 크다면 메일이 적은 폴더를 지정하세요. 정리할 폴더를 생략하면 이미 정리한 다른 폴더까지 포함될 수 있습니다.
2. 내 서버의 '전체 메일 정리'에서 메일 수, '정리할 원본 폴더'와 '분류별 이동 경로'를 확인하세요. 요청하지 않은 폴더가 보이면 '정리 계획 거절'을 누르세요.
3. 계획이 맞으면 화면에 표시된 기한까지 '일괄 승인하고 시작'을 누르세요. '정리 중'이 보이면 대화를 닫아도 됩니다. 멈추려면 내 서버에서 '정리 중지'를 누르세요.

서버는 제목과 지정한 발신자 조건으로 분류합니다. 제목에 인증번호가 있거나 로그인, 결제, 병원처럼 민감한 주제이면 옮기지 않습니다. 120자 이상이거나 여러 분류에 해당할 때도 그대로 둡니다. **본문에 민감한 정보가 있는지는 검사하지 않습니다.** 이미 옮긴 메일은 이 화면에서 되돌릴 수 없습니다.

### 6. 매일 하는 메일 확인을 자동으로 맡기세요

ChatGPT의 dot, Claude Duet, Gemini의 태스크는 정해 둔 시간에 스스로 일을 시작합니다. 먼저 어떤 메일이 왔는지 물어봐 내 서버를 쓸 수 있는지 확인한 뒤 이렇게 보내세요.

> 매일 아침 8시에 네이버 메일 받은메일함의 최근 30통을 제목만 보고 확인해 줘. 안 읽은 메일 중 답장이 필요해 보이는 것만 알려 줘. 메일을 옮기거나 보내지 마.

- 메일을 확인하고 알려 주는 일은 내 서버의 승인 없이 실행됩니다.
- 메일을 옮기거나 보내는 일은 예약해도 15분 안에 승인해야 합니다. 자동 승인을 켜면 정한 범위 안에서 바로 실행되지만 한 번에 최대 24시간까지만 유지됩니다.
- dot과 Claude Duet은 요청하지 않아도 연결된 앱을 살펴볼 수 있습니다. 메일 내용이 그 회사로 전달되는 것을 원하지 않으면 쓰지 마세요.

AI별 순서와 주의할 점은 [메일 관리 자동화](https://chaeho95.github.io/naver-mail-kit/#ko/automate)에 있습니다.

## 내 컴퓨터에서만 쓰기

[Node.js](https://nodejs.org/en/download)의 LTS 버전을 설치하세요. 24.24.0 이상인 24.x 또는 26.15.1 이상인 26.x가 필요하며, 이미 설치했다면 `node --version`으로 확인합니다. Windows는 '명령 프롬프트', Mac은 '터미널'을 열고 아래 두 줄을 한 줄씩 실행하세요.

```sh
npm install --global naver-mail-kit
nmail-mcp start
```

'한국어'를 고르고 '이 컴퓨터에서 연결 검사'를 실행하세요. 검사를 통과하면 'AI 에이전트 연결하기'에서 '연습 메일로 연결'을 선택해 계정 없이 먼저 시험해 보세요. 실제 메일은 '네이버 메일 연결'에서 설정합니다.

이 서버는 내 컴퓨터에서만 동작합니다. 대화를 닫은 뒤에도 계속되는 전체 정리는 Vercel에 만든 서버에서만 지원합니다. 설치할 때 권한 오류(`EACCES`)가 나오면 [npm의 해결 방법](https://docs.npmjs.com/resolving-eacces-permissions-errors-when-installing-packages-globally)을 따르세요.

## 비용은 얼마나 드나요?

Vercel Hobby와 Upstash Redis Free는 무료 플랜입니다. 이 두 가지만 쓰고 결제 수단을 등록하지 않았다면, 한도를 넘었을 때 요금이 청구되는 대신 서버가 멈추거나 요청이 거부됩니다. 유료 플랜이나 추가 기능을 고르거나 결제 수단을 등록하면 요금이 생길 수 있습니다. AI 구독료는 별도입니다.

| 한 달 예상 사용량 | 5,000통 정리 | 20,000통 정리 | 무료 제공량 |
| ----------------- | -----------: | ------------: | ----------: |
| Vercel CPU 시간   |       약 9분 |       약 34분 |       4시간 |
| Redis 명령        |  약 13,000회 |   약 50,000회 |   500,000회 |

모의 시험에 여유를 더해 계산한 예시입니다. 실제 청구량은 측정하지 않았습니다. 폴더 수, 재시도, 같은 계정의 다른 프로젝트에 따라 달라지며 무료 사용이나 처리 완료를 보장하지 않습니다. 요금과 한도는 2027년 1월 2일에 확인했습니다.

- Vercel Hobby는 개인 또는 비상업용으로만 쓸 수 있습니다.
- Upstash는 약 30일 동안 요청이 없는 무료 데이터베이스를 삭제합니다. 한 달에 한 번 이상 내 서버에 로그인하세요.
- 내 서버의 '이달의 Redis 사용량'은 80%부터 경고를 보여 주지만 실제 청구액을 제한하지 않습니다.

**실수로 유료 플랜이나 추가 기능을 선택한 경우에도 외부 서비스 이용료는 원칙적으로 본인이 부담합니다.** [계산 방법과 요금이 생기는 경우](https://chaeho95.github.io/naver-mail-kit/#ko/security)를 확인하세요.

## 메일 내용은 어디로 가나요?

조회 권한을 허용하면 AI가 폴더 이름과 메일 수, 제목, 읽음 상태, 본문 일부를 승인 없이 반복해서 조회할 수 있습니다. 조회한 내용은 그 AI 회사로 전달됩니다. 이 프로젝트의 개발자에게 데이터를 보내는 기능은 없습니다.

내 서버는 앱 비밀번호와 연결 정보를 암호화해 내 데이터베이스에 저장합니다. 받은 메일의 본문과 첨부파일은 저장하지 않습니다. 인증 메일이나 금융 정보는 AI에 읽어 달라고 하지 마세요.

로그아웃해도 AI 연결과 승인한 정리는 유지됩니다. 조회까지 막으려면 [연결을 해제하세요](https://chaeho95.github.io/naver-mail-kit/#ko/help). 새 AI가 연결되거나 인증이 반복해서 실패하면 본인 네이버 주소로 알림 발송을 시도합니다.

[비용과 보안 자세히 보기](https://chaeho95.github.io/naver-mail-kit/#ko/security) | [연결 해제와 복구](https://chaeho95.github.io/naver-mail-kit/#ko/help) | [코드 구조와 검증 범위](VERIFICATION.md)

이 프로젝트는 네이버에서 제공하는 공식 앱이 아닙니다. 코드는 [MIT 라이선스](LICENSE)입니다.
