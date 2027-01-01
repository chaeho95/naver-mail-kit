import { dirname, relative, resolve, sep } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const layers = ['app', 'views', 'widgets', 'features', 'entities', 'shared'];
const extensions = { src: 'ts', web: 'js' };

function moduleInfo(file) {
  const [tree, layer, slice, ...rest] = file.split('/');
  if (file === 'src/cli.ts' || file === 'web/app.js' || tree === 'api')
    return { tree: tree === 'api' ? 'src' : tree, layer: 'app' };
  if (!Object.hasOwn(extensions, tree) || !layers.includes(layer) || !slice) return;
  if (layer === 'shared' || layer === 'app') return { tree, layer };
  if (!rest.length) return;
  return { tree, layer, slice, publicEntry: rest.join('/') === 'index.' + extensions[tree] };
}

const projectPath = (path) => relative(root, path).split(sep).join('/');

function violation(file, source) {
  const from = moduleInfo(file);
  if (!from) return 'location';
  if (typeof source !== 'string' || !source || /[\\?#%]/u.test(source)) return 'unknown';
  const alias = source.startsWith('@/');
  if (!alias && !source.startsWith('.')) {
    if (from.tree === 'web' || source.startsWith('/') || source.startsWith('file:'))
      return 'runtime';
    return;
  }

  // Only the serverless entry points consume emitted JS. Check the same source layer.
  let target = projectPath(
    alias ? resolve(root, 'src', source.slice(2)) : resolve(root, dirname(file), source),
  );
  if (file.startsWith('api/')) {
    if (target === 'scripts/sort-queue.mjs') return;
    if (!target.startsWith('dist/')) return 'runtime';
    target = target.replace(/^dist\//u, 'src/').replace(/\.js$/u, '.ts');
  }
  if (from.tree === 'src' && (target === 'starter/windows-access.mjs' || target === 'package.json'))
    return;
  const to = moduleInfo(target);
  if (!to || to.tree !== from.tree || target.startsWith('api/')) return 'runtime';
  if (layers.indexOf(to.layer) < layers.indexOf(from.layer)) return 'upward';
  if (to.layer === from.layer) {
    if (to.slice !== from.slice) return 'peer';
    if (to.publicEntry) return 'self';
  } else if (to.slice && !to.publicEntry) return 'private';
}

export const boundaries = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      location: '코드를 역할에 맞는 계층과 슬라이스에 두세요.',
      runtime: '브라우저, 서버, 배포 진입점의 경계를 확인하세요.',
      unknown: '모듈 경로는 고정된 문자열로 지정하세요.',
      upward: '상위 계층을 가져올 수 없습니다.',
      peer: '같은 계층의 다른 슬라이스는 상위 계층에서 조합하세요.',
      private: '다른 슬라이스의 공개 index 진입점을 사용하세요.',
      self: '슬라이스 내부에서는 구현 파일을 직접 참조하세요.',
    },
  },
  create(context) {
    const file = projectPath(context.filename);
    function check(node) {
      if (!node) return;
      const source =
        node.type === 'TemplateLiteral' && node.expressions.length === 0
          ? node.quasis[0].value.cooked
          : node.type === 'Literal'
            ? node.value
            : undefined;
      const messageId = violation(file, source);
      if (messageId) context.report({ node, messageId });
    }
    return {
      Program(node) {
        if (!moduleInfo(file)) context.report({ node, messageId: 'location' });
      },
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      TSImportType: (node) =>
        check(node.source ?? node.parameter?.literal ?? node.argument?.literal),
      TSExternalModuleReference: (node) => check(node.expression),
      CallExpression(node) {
        if (node.callee.type === 'Identifier' && node.callee.name === 'require')
          check(node.arguments[0]);
      },
    };
  },
};
