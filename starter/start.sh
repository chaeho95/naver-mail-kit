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
if [[ ! -f "$here/install.mjs" ]]; then
  printf '%s\n' '설치 파일이 없습니다. 시작 파일을 다시 받아 주세요.' 'Missing installer. Download the starter again.' >&2
  exit 1
fi
if ! command -v npm >/dev/null || ! node "$here/install.mjs" --check-runtime 2>/dev/null; then
  printf '%s\n' \
    'Node.js와 npm을 설치하세요. 26.x는 26.15.1부터, 24.x는 24.24.0부터 지원합니다.' \
    'Install Node.js with npm. Use 26.15.1 or later 26.x, or 24.24.0 or later 24.x.' \
    'https://nodejs.org/en/download' \
    'Mac은 .pkg를 열어 설치하세요. Linux는 배포판의 소프트웨어 관리자를 이용하세요.' \
    'On Mac, open the .pkg installer. On Linux, use your distribution’s package manager.' \
    '설치 후 터미널을 닫고 다시 시작해 주세요.' \
    'After installing, close the terminal and open the launcher again.' >&2
  exit 1
fi
if [[ ${1:-} == --source && -f "$here/../scripts/start-source.mjs" && ! -f "$here/installer.tgz" ]]; then
  exec node "$here/../scripts/start-source.mjs"
fi
if [[ ! -f "$here/installer.tgz" ]]; then
  printf '%s\n' 'ZIP 파일 전체를 새 폴더에 풀어 주세요.' 'Extract the entire ZIP into a new folder.' >&2
  exit 1
fi
command_path=$(node "$here/install.mjs" '__INSTALLER_SHA256__')
exec "$command_path" start
