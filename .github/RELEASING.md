# Release checklist / 배포 전 검토표

GitHub 저장소는 `chaeho95/naver-mail-kit`, npm 패키지는 `naver-mail-kit`입니다. 설치 후 `nmail-mcp`와 `naver-mail-kit` 명령을 모두 확인하세요.

소스 루트는 `private: true`를 유지합니다. 배포할 파일은 별도의 공개용 설정으로 만드는 `naver-mail-kit-0.4.0-preview.2.tgz`입니다. 이 버전에는 `preview` 태그를 사용합니다. 검증 후에도 프로젝트 폴더 전체를 게시하지 마세요.

The GitHub repository and npm package share the name `naver-mail-kit`. Check both the `nmail-mcp` and `naver-mail-kit` commands after installation. The source manifest keeps `private: true`. Only the verified distribution archive is eligible for the public npm registry under the `preview` tag. Use the same bytes for every check and the actual publish.

## Build and verify / 빌드와 검증

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm audit --prod
pnpm run starter
npm publish ./naver-mail-kit-0.4.0-preview.2.tgz --dry-run --ignore-scripts --access public --tag preview
```

- Use the pinned Node.js and pnpm versions, Git, npm, OpenSSL 3, tar, zip and unzip. Publish only the verified npm archive as `naver-mail-kit.tgz` with `SHA256SUMS` on GitHub Releases. Keep the legacy launcher bundle internal to compatibility tests. The archive includes the compiled app, guides, license and plugins without development dependencies.
- 저장소에 지정된 Node.js와 pnpm, Git, npm, OpenSSL 3, tar, zip, unzip이 필요합니다. GitHub Releases에는 검증을 통과한 패키지를 `naver-mail-kit.tgz`로 올리고 `SHA256SUMS`를 함께 제공합니다. 기존 실행 도구 묶음은 호환성 검사에만 사용합니다. 패키지에는 앱, 안내서, 라이선스와 플러그인이 들어갑니다.

Check both local ChatGPT plugins in the Linux npm package and standard macOS Homebrew installation. Verify the practice plugin first using the path displayed in the menu. Windows does not support this local plugin. Check OAuth callback, audience, scopes and owner. Keep credentials out of all artifacts.

Linux의 npm 설치본과 Mac 기본 경로의 Homebrew 설치본에서 ChatGPT 로컬 플러그인 두 개를 확인합니다. 프로그램이 안내하는 경로에서 연습용을 먼저 검사합니다. Windows에서는 이 플러그인을 지원하지 않습니다. 외부 OAuth의 소유자와 권한, 콜백, 대상 API를 확인하고 인증 정보가 배포 파일에 들어가지 않도록 합니다.

Verify preapproval with practice data. Test missing rules, exact matches, mode isolation, the 15-minute duplicate check and both manual review and scoped automation on Vercel.

연습용 데이터로 사전 허용을 검사합니다. 규칙 없음, 정확히 일치, 연습과 실계정 분리, 15분 중복 판정, Vercel 본인 승인과 연결별 자동 승인을 확인하세요.

## npm 미리보기 게시 / Publish the npm preview

GitHub Actions에서 같은 커밋의 Verify, Windows, macOS Homebrew, Pages 결과를 확인하세요. 검증한 파일의 SHA-512 무결성 값과 게시 결과를 대조하세요. 게시 권한이 있는 계정으로 본인 인증 후 아래 명령을 실행합니다. npm 비밀번호나 토큰을 저장소, 명령 인자, 이슈 또는 로그에 남기지 마세요.

Check the same commit in Verify, Windows, macOS Homebrew and Pages. Verify the publisher identity, registry and package contents. After authentication, publish only the tested archive. Match the registry integrity value to the local SHA-512 digest, then repeat a clean install.

```sh
npm whoami --registry=https://registry.npmjs.org/
npm publish ./naver-mail-kit-0.4.0-preview.2.tgz --ignore-scripts --access public --tag preview --registry=https://registry.npmjs.org/
npm view naver-mail-kit@preview version dist.integrity
npx naver-mail-kit@0.4.0-preview.2 check
```

[npm package settings](https://docs.npmjs.com/cli/v11/configuring-npm/package-json) · [npm publishing options](https://docs.npmjs.com/cli/v11/commands/npm-publish)

## Project guide on GitHub Pages / 프로젝트 안내 사이트

**소스와 안내 사이트는 [하나의 저장소](../README.md)에서 관리합니다.** GitHub Pages에는 `public/index.html` 한 개만 배포합니다. 안내 사이트는 MCP 서버 주소를 제공하지 않습니다. 설치 파일 배포, npm 게시와 개인 Vercel 배포는 별도입니다.

1. **공개 전 검사** · 저장소를 공개하면 소스와 Git 이력도 공개됩니다. 이력, 기존 워크플로 로그, 산출물, 문서와 화면에 실제 메일, 개인 주소, 비밀번호, 인증 키, 검토 코드, 로컬 경로가 없는지 확인하세요. 각 캡처의 공개 이용 조건과 출처도 점검합니다.
2. **안내 파일 검증** · 의존성을 설치한 뒤 `pnpm run site`와 `node --test test/docs.check.mjs`를 실행합니다. `public/index.html`을 열어 두 언어의 웹 연결 단계와 링크를 확인합니다. 비공개일 때도 **Actions → Pages → Run workflow → main → Run workflow**로 빌드와 검증을 할 수 있습니다. 이때 파일을 업로드하거나 사이트에 게시하지 않습니다.
3. **첫 배포** · 저장소가 공개된 뒤 **Settings → Pages → Build and deployment → Source → GitHub Actions**를 선택합니다. 공개 전환만으로 워크플로가 실행되지는 않습니다. 위와 같이 `main`에서 **Pages**를 수동 실행하고 `build`와 `deploy`가 모두 성공했는지 확인하세요.
4. **이후 업데이트** · 공개 상태에서 `main`에 변경 사항을 올리거나 **Pages**를 수동 실행하면 `.github/workflows/pages.yml`이 안내를 다시 만들고 검사합니다. 검사를 통과한 `index.html`만 별도 폴더에서 배포합니다. 로그아웃한 창에서 배포 결과의 사이트 주소로 한국어와 영어 페이지를 열어 확인하세요.

**The [project repository](../README.en.md) holds both the source and the guide.** Pages serves only `public/index.html`. The guide provides no MCP endpoint. Installer releases, npm publishing and personal Vercel deployments are separate.

1. **Review before going public.** Making the repository public also exposes its source and Git history. Check history, workflow logs, artifacts, documentation and screenshots for real mail, personal addresses, passwords, keys, review codes and local paths. Verify screenshot permissions and credits.
2. **Verify the guide.** After installing dependencies, run `pnpm run site` and `node --test test/docs.check.mjs`. Open `public/index.html` and check web instructions and links in both languages. In a private repository, use **Actions → Pages → Run workflow → main → Run workflow** to build and test manually. The upload and deployment steps stay disabled.
3. **Deploy for the first time.** Once the repository is public, select **Settings → Pages → Build and deployment → Source → GitHub Actions**. Changing visibility alone does not trigger the workflow. Run **Pages** manually on `main` as above and confirm that both `build` and `deploy` succeed.
4. **Publish updates.** While the repository is public, a push to `main` or a manual run on `main` rebuilds and tests the guide. The workflow stages only the verified `index.html` in a separate directory for deployment. Check both languages at the deployment URL in a signed-out window.

[GitHub Pages workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) · [Publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
