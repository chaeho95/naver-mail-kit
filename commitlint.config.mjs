import { validateAttribution, validateMessage } from './scripts/commit-rules.mjs';

export default {
  extends: ['@commitlint/config-conventional'],
  defaultIgnores: false,
  plugins: [
    {
      rules: {
        /** @param {{raw: string}} commit */
        'project-message': (commit) => validateMessage(commit.raw),
        /** @param {{raw: string}} commit */
        'no-generated-attribution': (commit) => validateAttribution(commit.raw),
      },
    },
  ],
  rules: {
    'project-message': [2, 'always'],
    'no-generated-attribution': [2, 'always'],
    'scope-empty': [2, 'never'],
    'subject-case': [0],
    'subject-full-stop': [2, 'never', '.'],
    'header-max-length': [2, 'always', 100],
    'body-max-line-length': [0],
    'footer-max-line-length': [0],
  },
};
