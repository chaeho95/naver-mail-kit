**한국어** | [English](./README.en.md) | [사용 가이드](https://chaeho95.github.io/naver-mail-mcp/#ko/overview) | [설치](https://chaeho95.github.io/naver-mail-mcp/#ko/install) | [문제 해결](https://chaeho95.github.io/naver-mail-mcp/#ko/help)

[![Naver Mail MCP](docs/assets/mail.svg)](https://chaeho95.github.io/naver-mail-mcp/#ko/overview)

[![Version 0.3.0-preview.6](https://img.shields.io/badge/version-0.3.0--preview.6-116b59)](https://github.com/chaeho95/naver-mail-mcp/blob/main/package.json)
[![Node.js ≥24.24.0 < 25](https://img.shields.io/badge/Node.js-%3E%3D24.24.0%20%3C25-397643)](https://chaeho95.github.io/naver-mail-mcp/#ko/install)
[![Verify](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml)
[![Pages](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/pages.yml/badge.svg?branch=main)](https://chaeho95.github.io/naver-mail-mcp/#ko/overview)

**쓰고 있는 AI에 네이버 메일을 연결하세요.** 쌓인 메일을 분류하고, 선택한 메일을 읽거나 옮기고, 읽음 상태를 바꾸거나 새 메일을 보낼 수 있습니다.

> 최근 메일 30통을 제목만 보고 업무, 배송, 광고로 나눠 줘. 애매한 건 따로 보여 주고 아직 옮기지 마.

## 1. [내 AI 선택하기](https://chaeho95.github.io/naver-mail-mcp/#ko/connect)

| AI          | 내 컴퓨터에서 연결                                                                                                                            | 웹에서 연결                                                               |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| ChatGPT     | [Desktop 플러그인 (Windows 제외)](https://chaeho95.github.io/naver-mail-mcp/#ko/chatgpt-desktop)                                              | [웹 플러그인](https://chaeho95.github.io/naver-mail-mcp/#ko/chatgpt-web)  |
| Claude      | [Desktop 설정](https://chaeho95.github.io/naver-mail-mcp/#ko/claude-desktop)                                                                  | [커스텀 커넥터](https://chaeho95.github.io/naver-mail-mcp/#ko/claude-web) |
| Gemini      | —                                                                                                                                             | [맞춤 커넥터](https://chaeho95.github.io/naver-mail-mcp/#ko/gemini-web)   |
| Antigravity | [앱](https://chaeho95.github.io/naver-mail-mcp/#ko/antigravity-app) 또는 [CLI](https://chaeho95.github.io/naver-mail-mcp/#ko/antigravity-cli) | —                                                                         |

**공용 MCP 서버나 접속 주소를 제공하지 않습니다.** 로컬 앱은 자기 PC에서 실행합니다. [웹 연결](https://chaeho95.github.io/naver-mail-mcp/#ko/web)에는 본인 [Vercel 주소](https://chaeho95.github.io/naver-mail-mcp/#ko/vercel) 또는 [공인 IP와 HTTPS](https://chaeho95.github.io/naver-mail-mcp/#ko/ip)가 필요합니다. GitHub Pages는 설명서입니다.

## 2. 처음 연결하기

1. [시작 파일 받기](https://chaeho95.github.io/naver-mail-mcp/#ko/install) → [Windows](https://chaeho95.github.io/naver-mail-mcp/#ko/windows) · [Mac](https://chaeho95.github.io/naver-mail-mcp/#ko/mac) · [Linux](https://chaeho95.github.io/naver-mail-mcp/#ko/linux) · [npm](https://chaeho95.github.io/naver-mail-mcp/#ko/npm) 중 하나를 따라 하세요. npm 배포 전이라 시작 파일의 `installer.tgz`를 사용합니다.
2. 로컬 앱은 **홈 6 → 1**에서 연결하세요. [AI 대화창에서 확인](https://chaeho95.github.io/naver-mail-mcp/#ko/verify)할 때 `list_folders` 결과에 `demo`와 `INBOX`가 보이면 성공입니다.
3. [분류](https://chaeho95.github.io/naver-mail-mcp/#ko/practice)와 [이동·발송](https://chaeho95.github.io/naver-mail-mcp/#ko/approve)을 연습한 뒤 [홈 2에서 네이버 계정 등록](https://chaeho95.github.io/naver-mail-mcp/#ko/naver) → **홈 3 → 메일함 5**에서 실제 계정으로 다시 연결하세요.

## 3. AI가 처리할 범위 정하기

기본은 **15분 안에 메일함 3에서 직접 승인**입니다. [홈 8](https://chaeho95.github.io/naver-mail-mcp/#ko/review)에서 허용한 이동 경로, 읽음 변경 폴더, 받는 주소와 정확히 일치하고 AI가 `autoApprove: true`로 요청하면 바로 실행합니다. Vercel은 직접 승인만 지원합니다.

[설치 문서](docs/START.ko.md) · [암호화와 재시작](https://chaeho95.github.io/naver-mail-mcp/#ko/local-storage) · [권한과 운영](docs/ADVANCED.ko.md) · [검증 범위](VERIFICATION.md)
