#!/bin/bash
umask 077
# A non-interactive WSL shell may not load the user's Node installation.
if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
  if [[ -s "$HOME/.nvm/nvm.sh" ]]; then
    . "$HOME/.nvm/nvm.sh"
  fi
fi
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
if ! command -v npm >/dev/null || ! node -e '
  var version = process.versions.node.split(".");
  process.exit(version[0] === "24" && Number(version[1]) >= 24 && !version[2].includes("-") ? 0 : 1);
' 2>/dev/null; then
  printf '%s\n' \
    'Node.js 24와 npm이 필요합니다. 24.24.0 이상의 24 버전을 사용하세요.' \
    'Node.js 24 and npm are required. Use version 24.24.0 or later in the 24 series.' \
    'https://nodejs.org/dist/latest-v24.x/' \
    'Mac은 .pkg를 열어 설치하세요. Linux는 배포판의 소프트웨어 관리자를 이용하세요.' \
    'On Mac, open the .pkg installer. On Linux, use your distribution’s package manager.' \
    '설치 후 터미널을 닫고 다시 시작해 주세요.' \
    'After installing, close the terminal and open the launcher again.' >&2
  exit 1
fi
if [[ ${1:-} == --source && -f "$here/../scripts/start-source.mjs" && ! -f "$here/installer.tgz" ]]; then
  exec node "$here/../scripts/start-source.mjs"
fi
if [[ ! -f "$here/install.mjs" || ! -f "$here/installer.tgz" ]]; then
  printf '%s\n' 'ZIP 파일 전체를 새 폴더에 풀어 주세요.' 'Extract the entire ZIP into a new folder.' >&2
  exit 1
fi
command_path=$(node "$here/install.mjs" '__INSTALLER_SHA256__')
exec "$command_path" start
