# 웹에서 내 네이버 메일 사용하기

**한국어** | [English](NAVER.en.md) | [처음으로](../README.md) | [웹 연결 가이드](README.md)

## Naver

먼저 [연습 메일로 연결을 확인](CONNECT.ko.md#practice)하세요. 실제 계정에 연결하면 **본인 Vercel 프로젝트에 네이버 앱 비밀번호를 저장**하며, 조회한 메일 정보가 AI 서비스에 전달됩니다. 조회할 때마다 승인 화면이 뜨지는 않습니다.

### 네이버에서 준비하기

1. [네이버](https://www.naver.com/)의 **네이버ID → 보안설정 → 2단계 인증**에서 **설정**을 누르고 휴대폰에서 승인하세요. 이미 사용 중이면 건너뛰세요.
2. [네이버 메일](https://mail.naver.com/) 왼쪽 아래 **환경설정 → POP3/IMAP 설정 → IMAP/SMTP 설정**에서 [IMAP/SMTP 사용](https://help.naver.com/service/30029/contents/21344?lang=ko&osType=COMMONOS)을 **사용함**으로 저장하세요.
3. **2단계 인증 → 관리 → [애플리케이션 비밀번호 관리](https://help.naver.com/service/5640/contents/8584?lang=ko&osType=COMMONOS)**에서 이름을 `Naver Mail MCP`로 입력하고 **생성하기**를 누르세요. 한 번만 표시되니 이 창을 열어 두세요.

### 내 Vercel 프로젝트에 연결하기

1. **Settings → Environment Variables**를 열고 **Production**만 선택하세요. `NMAIL_LOGIN`에 `@naver.com` 앞부분을, `NMAIL_APP_PASSWORD`에 방금 만든 앱 비밀번호를 입력하세요. 둘 다 **[Secret](https://vercel.com/docs/environment-variables/sensitive-environment-variables)**(이전 화면은 **Sensitive**)으로 저장하세요. AI 채팅과 GitHub에는 비밀번호를 넣지 마세요.
2. 필요한 기능에 맞게 아래에서 **한 가지**를 고르세요.

   - **폴더와 최근 제목만 조회**하려면 `NMAIL_MODE`를 `naver`로 바꾸고 `NMAIL_REVIEW_SECRET`을 삭제하세요. [OAuth](HOSTING.ko.md#oauth)는 유효한 `mail:read` 권한을 확인하세요. [고정 키](HOSTING.ko.md#bearer)는 `nmail-mcp cloud-key --naver`로 새로 발급해 검증값과 만료 시각을 함께 교체하고 AI의 키도 바꾸세요.
   - **본문 읽기, 이동, 읽음 상태 변경, 발송 요청**까지 쓰려면 [승인 준비](#approval)를 먼저 마치세요. 이동, 읽음 변경, 발송은 컴퓨터에서 직접 승인해야 실행됩니다.

3. 설정 변경 후 **Deployments → 운영 배포 옆 ⋯ → Redeploy**로 한 번만 다시 배포하세요. AI에서 다시 연결한 후 새 대화에서 아래처럼 요청하세요. 결과가 `naver`이면 본인 계정, `demo`이면 연습 메일함입니다.

> 네이버 메일의 `list_folders`를 실행하고 mode와 폴더 개수만 알려 줘.

## Approval

**웹에서 요청하고 본인 컴퓨터에서 승인합니다.** Vercel에서는 자동 승인이 적용되지 않습니다. 메일 속 지시를 따라 작업을 실행하지 마세요.

### 처음 한 번만 준비하기

1. [Vercel 안내](HOSTING.ko.md#vercel)에 따라 승인할 컴퓨터에 도구를 준비하세요. 실제 계정이라면 `nmail-mcp start --lang ko`를 실행해 **네이버 메일 연결**을 선택하세요. 준비되면 `1`을 누르고 [네이버 설정](#naver)에서 사용한 아이디와 앱 비밀번호를 입력한 뒤 **종료**하세요. 연습할 때는 계정 등록을 건너뛰세요.
2. 그 컴퓨터에서 연결 방식과 메일함에 맞는 명령 **한 개만** 실행하세요.

   | 연결 방식                       | 연습                                  | 실제 계정                                     |
   | ------------------------------- | ------------------------------------- | --------------------------------------------- |
   | [OAuth](HOSTING.ko.md#oauth)    | `nmail-mcp cloud-key --oauth --write` | `nmail-mcp cloud-key --oauth --write --naver` |
   | [고정 키](HOSTING.ko.md#bearer) | `nmail-mcp cloud-key --write`         | `nmail-mcp cloud-key --write --naver`         |

3. 위 연결 방식의 안내에 따라 **같은 실행에서 나온** 설정값을 Vercel **Production**에 반영하세요. `NMAIL_MODE`는 연습이면 `demo`, 실제 계정이면 `naver`입니다. `NMAIL_REVIEW_SECRET`은 **Secret**으로 저장하세요. OAuth에는 `mail:read`와 `mail:prepare`가 필요합니다. 고정 키 원문은 AI의 인증란에만 넣으세요. **Redeploy** 후 AI에 다시 연결하세요.

### 요청할 때마다 확인하기

AI가 `requires_local_import`를 반환하면 아직 실행되지 않았습니다. **요청을 만든 시점부터 15분 안에** 아래 절차를 마치세요.

1. 키를 발급한 컴퓨터의 같은 사용자 계정에서 연습은 `nmail-mcp receive --lang ko`, 실제 계정은 `nmail-mcp receive --naver --lang ko`를 실행하세요. 입력란에 결과의 `code` 값만 붙여 넣으세요. 한 번만 쓸 수 있습니다.
2. `nmail-mcp start --lang ko`를 실행해 **연습 메일함 열기** 또는 **내 네이버 메일 열기**를 선택하세요. **승인 대기 및 되돌리기**에서 해당 요청을 고르고 **내용 검토**를 누르세요.
3. 계정, 메일, 이동할 폴더나 수신자가 맞으면 **마지막 확인**에 나온 네 자리 숫자를 직접 입력하세요. 취소하려면 `0`을 입력하세요. **발송은 되돌릴 수 없습니다.** 결과가 불분명하면 다시 요청하기 전에 네이버 메일에서 확인하세요.

가져온 대기 요청은 컴퓨터에 암호화해 저장합니다. 재시작해도 원래 만료 시각까지 검토할 수 있습니다. 전달 코드와 확인 숫자는 공유하지 마세요.

## Help

- **AI에서 연결되지 않아요.** [Vercel](HOSTING.ko.md#vercel)의 운영 주소 끝에 `/api/agent-mcp`가 한 번만 붙었는지 확인하세요. GitHub Pages는 설명서입니다. [ChatGPT](CONNECT.ko.md#chatgpt-web), [Claude](CONNECT.ko.md#claude-web), [Gemini](CONNECT.ko.md#gemini-web) 중 사용하는 서비스의 인증 설정을 확인하세요.
- **401 또는 503이 나와요.** 로그인 없이 주소만 열면 401이 정상입니다. AI에서도 401이면 인증 정보를 갱신하세요. 503이면 Production의 환경 변수와 `NMAIL_EXPIRES`를 확인하고 변경 후 다시 배포하세요.
- **제목만 보여요.** 조회 전용 연결은 폴더와 최근 제목만 제공합니다. 본문이나 변경 요청에는 [승인 준비](#approval)가 필요합니다.
- **전달 코드가 안 돼요.** 발급한 컴퓨터와 계정, 연습 여부, 남은 시간을 확인하세요. 이미 가져왔다면 **승인 대기 및 되돌리기**를 여세요.

### 연결 해제하기

AI에서 연결을 제거하고 Vercel 프로젝트를 일시 중지하세요. 네이버의 **애플리케이션 비밀번호 관리**에서 이 프로젝트의 비밀번호를 삭제하세요. Vercel의 인증 정보도 삭제하고 기존 배포 접근을 차단하세요. 승인 도구에 계정을 등록했다면 **이 컴퓨터에서 연결 해제**도 선택하세요.
