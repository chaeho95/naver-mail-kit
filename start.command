#!/bin/bash
# Finder opens this launcher in Terminal, often with the home folder as its working directory.
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P) || exit 1
if [[ -f "$here/start.sh" ]]; then
  /bin/bash "$here/start.sh"
  status=$?
else
  printf '%s\n' 'ZIP 파일 전체를 새 폴더에 풀고 다시 열어 주세요.' 'Extract the entire ZIP into a new folder and open it again.' >&2
  status=1
fi
if [[ $status -ne 0 && -t 0 ]]; then
  read -r -p '닫으려면 Return 키를 누르세요. Press Return to close. ' _
fi
exit "$status"
