# 검증 범위 / Verification scope

[한국어 연결 안내](docs/CONNECT.ko.md) · [English setup](docs/CONNECT.md) · [Verify](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml) · [Windows](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/windows.yml)

## 내 AI에서 직접 확인하기

1. **홈 7**은 내 컴퓨터에서 연습용 MCP 서버를 실행해 도구 7개와 받은메일함을 검사합니다.
2. **홈 6 → 1**에서 사용할 AI를 연결하고 대화창에 “`list_folders`로 mode와 폴더 이름만 보여 줘”라고 요청하세요. 실제 도구 호출 결과에서 `demo`와 `INBOX`를 확인하세요.
3. [연습 순서](docs/CONNECT.ko.md#practice)에 따라 제목 분류와 이동을 확인하세요. **홈 8**의 자동 승인은 선택 사항입니다. 연습과 실계정의 허용 범위는 구분됩니다.

## Check your AI connection

1. **Home 7** checks seven tools and the practice inbox on the local MCP server.
2. Connect your AI with **Home 6 → 1**. Ask it to call `list_folders` and show only the mode and folder names. Check the actual tool result for `demo` and `INBOX`.
3. Follow the [practice steps](docs/CONNECT.md#practice) to sort by subject and try a move. **Home 8** is optional. Practice and live mail have separate approval rules.

## 자동 검사 / Automated checks

각 커밋의 실행 결과는 위 GitHub Actions에서 확인하세요. Check the linked workflow runs for the exact commit you plan to use.

| 범위 / Scope              | 확인 항목 / What is checked                                                                                                                                                                                                             |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Verify · Ubuntu           | 로컬 MCP 클라이언트와 서버, 모의 메일, 승인과 재시작, 패키지, 플러그인. Local MCP client and server, simulated mail, approvals, restart, packaging and plugin tests.                                                                    |
| Windows · windows-2025    | Windows Node.js와 npm으로 시작용 패키지 설치, 연습 메일과 파일 권한 확인. Native Windows installation, practice mail and file permissions.                                                                                              |
| 별도 확인 / Manual checks | 개인 기기의 설치와 AI 앱 로그인, 실제 네이버 IMAP/SMTP, 공인 IP 인증서 발급, Vercel과 OAuth 연결. Device setup, AI app sign-in, live Naver IMAP/SMTP, public IP certificate issuance, Vercel and OAuth sign-in require separate checks. |

**개발자용 재현 명령 / Developer commands** · Linux, Node.js `.nvmrc`, pnpm `package.json`

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm run starter
```

실제 계정이나 비밀값을 테스트에 사용하지 마세요. Use synthetic data only. Keep credentials out of tests and logs.
