import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'apk/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
