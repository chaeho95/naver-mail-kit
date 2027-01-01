import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const { CI, HUSKY, NODE_ENV, npm_config_production, npm_config_only } = process.env;

async function prepare() {
  if (
    (CI && CI !== 'false' && CI !== '0') ||
    HUSKY === '0' ||
    NODE_ENV === 'production' ||
    npm_config_production === 'true' ||
    npm_config_only === 'production' ||
    !existsSync('.git')
  )
    return;

  const hooks = spawnSync('git', ['config', '--get', 'core.hooksPath'], { encoding: 'utf8' });
  if (hooks.status === 0) {
    if (hooks.stdout.trim() !== '.husky/_') {
      throw new Error('기존 core.hooksPath 설정을 보존했습니다. 훅 경로를 먼저 확인하세요.');
    }
  } else if (hooks.status === 1) {
    const dir = spawnSync('git', ['rev-parse', '--git-path', 'hooks'], { encoding: 'utf8' });
    if (dir.status !== 0) throw new Error('Git 훅 경로를 확인할 수 없습니다.');
    const path = resolve(dir.stdout.trim());
    if (existsSync(path) && readdirSync(path).some((file) => !file.endsWith('.sample'))) {
      throw new Error('기존 Git 훅을 보존했습니다. 훅 설치 전에 충돌을 확인하세요.');
    }
  } else {
    throw new Error('Git 설정을 읽을 수 없습니다.');
  }

  const { default: husky } = await import('husky');
  if (husky()) throw new Error('Husky 설치에 실패했습니다. 저장소 권한을 확인하세요.');
}

try {
  await prepare();
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Git 훅을 준비할 수 없습니다.');
  process.exitCode = 1;
}
