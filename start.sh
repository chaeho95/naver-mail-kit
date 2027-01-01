#!/bin/bash
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
if [[ ! -f "$here/starter/start.sh" || ! -f "$here/scripts/start-source.mjs" ]]; then
  printf '%s\n' 'ZIP 전체를 새 폴더에 풀어 주세요.' 'Extract the entire source ZIP into a new folder.' >&2
  exit 1
fi
exec /bin/bash "$here/starter/start.sh" --source
