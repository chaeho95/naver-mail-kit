# Release checklist / 배포 전 검토표

**0.3.0-preview.6** is a preview. The project is unpublished on npm. Both the source and installer package manifests keep `private: true` to prevent an accidental npm release.

**0.3.0-preview.6**은 미리보기이며 npm에 게시하지 않았습니다. 실수로 npm에 게시하지 않도록 소스와 설치 파일의 패키지 설정은 모두 `private: true`를 유지합니다.

## Build and verify / 빌드와 검증

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm audit --prod
pnpm run starter
```

- Use Node.js from .nvmrc, the pinned pnpm, Git, npm, OpenSSL 3, tar, zip and unzip. Local builds write the installer to the repository root and the starter ZIP to its parent directory. GitHub Actions places both files in the repository root. The npm archive contains the compiled app, guides and demo. It excludes Git hooks and development dependencies.
- .nvmrc에 명시된 Node.js와 저장소의 pnpm, Git, npm, OpenSSL 3, tar, zip, unzip이 필요합니다. 로컬에서는 설치 파일이 저장소 루트에, 시작용 ZIP이 상위 폴더에 생깁니다. GitHub Actions에서는 둘 다 저장소 루트에 생성됩니다. 설치 파일에는 빌드한 앱, 문서, 연습 화면만 담고 개발용 훅과 개발 의존성은 제외합니다.

The ChatGPT Desktop local plugin is unsupported on Windows. The [starter ZIP](https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/NaverMail-Start-0.3.0-preview.6.zip) includes two local plugin archives under `plugins/`. On a Mac with standard Homebrew paths, open **How to install the ChatGPT Desktop plugin** in each mailbox. Verify the practice and personal files at the indicated paths without an extra download. Check practice before personal mail. Confirm the owner, scopes, callback and exact audience on any external OAuth connection. Do not upload private credentials with plugin or starter files.

Windows에서는 ChatGPT Desktop 로컬 플러그인을 지원하지 않습니다. [시작용 ZIP](https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/NaverMail-Start-0.3.0-preview.6.zip)의 `plugins/`에 담긴 두 가지 로컬 플러그인은 연습판부터 확인하세요. Mac 기본 경로에 Homebrew로 설치한 뒤 각 메일함에서 **ChatGPT Desktop 플러그인 연결 방법**을 고르세요. 화면에 나온 경로의 파일을 추가 다운로드 없이 열 수 있는지 확인하세요. 외부 OAuth를 사용하면 소유자와 권한, 콜백 주소, 대상 API 주소를 확인합니다. 플러그인이나 시작 파일에 개인 인증 정보를 포함하지 마세요.

Verify [preapproval](ADVANCED.md#review) with practice data. Test missing rules, exact matches, mode isolation, the 15-minute duplicate check and manual Vercel review.

연습용 데이터로 [사전 허용](ADVANCED.ko.md#review)을 검사합니다. 규칙 없음, 정확히 일치, 연습과 실계정 분리, 15분 중복 판정, Vercel 수동 승인을 확인하세요.

## Before publishing the package / 패키지 공개 전

1. Check history, logs, artifacts and screenshots for personal data. Verify dependency licenses. Preserve the MIT copyright and license in the package, plugins and guide. Verify the npm scope and publishing rights. Keep publishing disabled until the owner authorizes a release.
2. Test the starter ZIP and local npm archive on fresh macOS, Linux and Windows accounts. Use Windows x64 with [Node.js](https://nodejs.org/en/download) 26 LTS (26.15.1+) and 24 LTS (24.24.0+) installers, npm, local NTFS and Windows PowerShell 5.1. With no WSL, check `start.cmd`, `npm.cmd exec`, global installation, restart, local permissions, **Test the local MCP server**, and **Show local MCP settings for Antigravity app, Claude Desktop and others**. Track real-device and automated checks separately in [verification](../VERIFICATION.md). Check the real IMAP and SMTP behavior with a controlled mailbox, Antigravity, and each HTTPS path. Remove credentials before sharing logs.
3. For a future public build, prepare a separate distribution manifest with its approved license and public access setting. Keep `private: true` in the root package manifest. Check the generated tarball with npm in dry-run mode. Inspect all items and verify the package owner. Do not publish the source directory.
4. Once published, update both READMEs with the verified npm package name, version, installation command and permanent release links. Check that the registry renders the Korean README, English link and images. A release should work without a GitHub account.

### 한국어

1. Git 이력, 로그, 설치 파일과 화면에 개인정보가 없는지 검사합니다. 패키지, 플러그인, 가이드에 MIT 문구와 저작권 표시를 유지하고 의존성의 라이선스, npm 이름과 게시 권한을 확인합니다. 공개 승인이 있어야 게시합니다.
2. Mac, Linux, Windows의 새 사용자 계정에서 시작용 ZIP과 npm 설치 파일을 검증합니다. Windows x64는 [Node.js](https://nodejs.org/en/download) 26 LTS(26.15.1 이상)와 24 LTS(24.24.0 이상) 설치 파일과 npm, 로컬 NTFS, Windows PowerShell 5.1을 준비합니다. WSL 없이 `start.cmd`, `npm.cmd exec`, 전역 설치, 재시작, 파일 권한, **이 컴퓨터에서 연결 검사**, **Antigravity 앱, Claude Desktop 등 로컬 MCP 설정 보기**를 확인합니다. [검증 기록](../VERIFICATION.md)에 자동 시험과 실제 기기 시험 결과를 구분합니다. 별도 시험 계정의 메일 조회와 발송, Antigravity, 두 HTTPS 경로를 실측하고 로그에서 개인정보를 제거합니다.
3. 공개용 빌드에서만 배포용 패키지 설정에 확정한 라이선스와 공개 범위를 지정합니다. 개발 루트의 게시 방지는 유지합니다. 생성된 설치 파일로 npm 모의 게시를 진행해 파일과 소유자를 확인합니다. 소스 폴더를 직접 게시하지 않습니다.
4. 실제 게시 후 두 README의 설치 명령, 버전과 고정 다운로드 링크를 갱신합니다. npm에서 한국어 첫 화면, 영어 링크, 이미지를 확인하고 GitHub 계정 없이도 첫 실행이 되는지 점검합니다.

[npm package settings](https://docs.npmjs.com/cli/v11/configuring-npm/package-json) · [npm publishing options](https://docs.npmjs.com/cli/v11/commands/npm-publish)

## Project guide on GitHub Pages / 프로젝트 안내 사이트

**소스와 안내 사이트는 [하나의 저장소](../README.md)에서 관리합니다.** GitHub Pages에는 `public/index.html` 한 개만 배포합니다. 안내 사이트는 MCP 서버 주소를 제공하지 않습니다. 설치 파일 배포, npm 게시와 개인 Vercel 배포는 별도입니다.

1. **공개 전 검사** · 저장소를 공개하면 소스와 Git 이력도 공개됩니다. 이력, 기존 워크플로 로그, 산출물, 문서와 화면에 실제 메일, 개인 주소, 비밀번호, 인증 키, 검토 코드, 로컬 경로가 없는지 확인하세요. 각 캡처의 공개 이용 조건과 출처도 점검합니다.
2. **안내 파일 검증** · 의존성을 설치한 뒤 `pnpm run site`와 `node --test test/docs.check.mjs`를 실행합니다. `public/index.html`을 열어 두 언어와 그림, 링크를 확인합니다. 비공개일 때도 **Actions → Pages → Run workflow → main → Run workflow**로 빌드와 검증을 할 수 있습니다. 이때 파일을 업로드하거나 사이트에 게시하지 않습니다.
3. **첫 배포** · 저장소가 공개된 뒤 **Settings → Pages → Build and deployment → Source → GitHub Actions**를 선택합니다. 공개 전환만으로 워크플로가 실행되지는 않습니다. 위와 같이 `main`에서 **Pages**를 수동 실행하고 `build`와 `deploy`가 모두 성공했는지 확인하세요.
4. **이후 업데이트** · 공개 상태에서 `main`에 변경 사항을 올리거나 **Pages**를 수동 실행하면 `.github/workflows/pages.yml`이 안내를 다시 만들고 검사합니다. 검사를 통과한 `index.html`만 별도 폴더에서 배포합니다. 로그아웃한 창에서 배포 결과의 사이트 주소로 한국어와 영어 페이지를 열어 확인하세요.

**The [project repository](../README.en.md) holds both the source and the guide.** Pages serves only `public/index.html`. The guide provides no MCP endpoint. Installer releases, npm publishing and personal Vercel deployments are separate.

1. **Review before going public.** Making the repository public also exposes its source and Git history. Check history, workflow logs, artifacts, documentation and screenshots for real mail, personal addresses, passwords, keys, review codes and local paths. Verify screenshot permissions and credits.
2. **Verify the guide.** After installing dependencies, run `pnpm run site` and `node --test test/docs.check.mjs`. Open `public/index.html` and check both languages, images and links. In a private repository, use **Actions → Pages → Run workflow → main → Run workflow** to build and test manually. The upload and deployment steps stay disabled.
3. **Deploy for the first time.** Once the repository is public, select **Settings → Pages → Build and deployment → Source → GitHub Actions**. Changing visibility alone does not trigger the workflow. Run **Pages** manually on `main` as above and confirm that both `build` and `deploy` succeed.
4. **Publish updates.** While the repository is public, a push to `main` or a manual run on `main` rebuilds and tests the guide. The workflow stages only the verified `index.html` in a separate directory for deployment. Check both languages at the deployment URL in a signed-out window.

[GitHub Pages workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) · [Publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
