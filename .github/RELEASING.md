# Release checklist / 배포 전 검토표

GitHub 저장소는 `chaeho95/naver-mail-kit`, npm 패키지는 `naver-mail-kit`입니다. 설치 후 `nmail-mcp`와 `naver-mail-kit` 명령을 모두 확인하세요.

소스 루트는 `private: true`를 유지합니다. 배포할 파일은 별도의 공개용 설정으로 만드는 `naver-mail-kit-0.4.3.tgz`입니다. 이 버전에는 `latest` 태그를 사용합니다. 검증 후에도 프로젝트 폴더 전체를 게시하지 마세요.

The GitHub repository and npm package share the name `naver-mail-kit`. Check both the `nmail-mcp` and `naver-mail-kit` commands after installation. The source manifest keeps `private: true`. Only the verified distribution archive is eligible for the public npm registry under the `latest` tag. Use the same bytes for every check and the actual publish.

## Build and verify / 빌드와 검증

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm audit --prod
pnpm run verify:archive
npm publish ./naver-mail-kit-0.4.3.tgz --dry-run --ignore-scripts --access public --tag latest
```

- Use the pinned Node.js and pnpm versions, Git, npm, OpenSSL 3, tar, zip and unzip. Publish only the verified npm archive as `naver-mail-kit.tgz` with `SHA256SUMS` on GitHub Releases. Keep the legacy launcher bundle internal to compatibility tests. The archive includes the compiled app, guides, license and plugins without development dependencies.
- 저장소에 지정된 Node.js와 pnpm, Git, npm, OpenSSL 3, tar, zip, unzip이 필요합니다. GitHub Releases에는 검증을 통과한 패키지를 `naver-mail-kit.tgz`로 올리고 `SHA256SUMS`를 함께 제공합니다. 기존 실행 도구 묶음은 호환성 검사에만 사용합니다. 패키지에는 앱, 안내서, 라이선스와 플러그인이 들어갑니다.

Check both local ChatGPT plugins in the Linux npm package and standard macOS Homebrew installation. Verify the practice plugin first using the path displayed in the menu. Windows does not support this local plugin. Check OAuth callback, audience, scopes and owner. Keep credentials out of all artifacts.

Linux의 npm 설치본과 Mac 기본 경로의 Homebrew 설치본에서 ChatGPT 로컬 플러그인 두 개를 확인합니다. 프로그램이 안내하는 경로에서 연습용을 먼저 검사합니다. Windows에서는 이 플러그인을 지원하지 않습니다. 외부 OAuth의 소유자와 권한, 콜백, 대상 API를 확인하고 인증 정보가 배포 파일에 들어가지 않도록 합니다.

Verify preapproval with practice data. Test missing rules, exact matches, mode isolation, the 15-minute duplicate check and both manual review and scoped automation on Vercel.

연습용 데이터로 사전 허용을 검사합니다. 규칙 없음, 정확히 일치, 연습과 실계정 분리, 15분 중복 판정, Vercel 본인 승인과 연결별 자동 승인을 확인하세요.

## npm 정식 배포 / Publish to npm

1. `main`의 Verify가 통과하면 GitHub Actions에서 **Publish release**를 열고 같은 커밋의 `main`을 선택합니다. 배포 대상은 한 번에 하나씩 선택합니다. `github`는 GitHub 릴리스만 만들고 `npm`은 npm에 `latest`로 게시합니다.
2. npm의 Trusted Publisher는 `chaeho95/naver-mail-kit`, `release.yml`, 환경 `npm`에 연결합니다. GitHub에서 이 환경의 배포 브랜치를 `main` 하나로 제한합니다. 직접 게시만 추가로 허용하고 별도 태그 변경 권한은 끕니다. 개인 계정은 2단계 인증을 사용합니다.
3. 게시할 파일과 Verify의 SHA-256을 비교합니다. npm 게시 후 아래 명령으로 SHA-512 무결성 값과 설치 버전을 확인합니다. 개인 토큰을 저장소나 워크플로에 넣지 마세요.

Run **Publish release** manually on the verified `main` commit. Select `github` for GitHub Releases or `npm` for the public npm registry. The npm job uses OIDC and the `npm` environment restricted to the `main` branch. Bind the publisher to `chaeho95/naver-mail-kit` and `release.yml` with direct publishing enabled and separate dist-tag management disabled. Compare the Verify digest to the local archive and check registry integrity after publishing.

```sh
npm view naver-mail-kit@latest version dist.integrity
npx naver-mail-kit@0.4.3 check
```

[npm package settings](https://docs.npmjs.com/cli/v11/configuring-npm/package-json) · [npm publishing options](https://docs.npmjs.com/cli/v11/commands/npm-publish)

## 자동 검사와 수동 배포 / CI and releases

- `ci.yml`은 PR과 main의 코드 검사, 빌드, 패키지 구성을 한 번씩 검증합니다. 원본 main에서만 배포 파일을 14일 동안 보관합니다. 가이드 원본이나 버전, 의존성 파일이 바뀌면 패키지의 `index.html`을 게시된 파일과 비교합니다. 파일이 달라졌거나 첫 게시일 때만 Pages를 배포합니다. main에서 Verify를 수동 실행해도 같은 파일은 다시 게시하지 않습니다.
- `release.yml`은 검증한 커밋과 배포 파일이 같은지 확인합니다. 실패하거나 파일이 만료되면 Verify를 다시 실행하세요. 이미 게시한 태그나 npm 버전을 덮어쓰지 마세요.
- 로컬 설치와 플러그인 검사가 필요하면 `pnpm run starter`를 실행하세요. Windows와 macOS에서 직접 확인할 항목은 [검증 범위](../VERIFICATION.md)에 있습니다.
- Verify builds once and checks the package without installing it. The original main branch retains the archive for 14 days. Changes to the guide inputs trigger a comparison with the published `index.html`. Only new or changed HTML is deployed. Rerun Verify on main to repeat the comparison or replace expired artifacts.
- Release is manual and checks the commit and archive digest. Preserve published versions. For local installation and plugin checks, use `pnpm run starter` and the [verification guide](../VERIFICATION.md).
