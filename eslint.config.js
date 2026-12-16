// 코드 규칙 검사 (docs/FOUNDATION.md 2, ADR-002). 모양(들여쓰기, 따옴표)은 검사하지 않는다.
// 의존 방향과 feature 공개 API는 일관성 검사(npm run consistency)가 막는다.
import js from '@eslint/js'
import vue from 'eslint-plugin-vue'
import globals from 'globals'

const DATE_RULES = [
  {
    selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
    message: 'Date.now() 대신 serverNow()를 써요 (@/shared/lib/server-time). 순수 함수는 now를 인자로 받아요.',
  },
  {
    selector: "NewExpression[callee.name='Date'][arguments.length=0]",
    message: 'new Date() 대신 serverNow()를 써요 (@/shared/lib/server-time). 순수 함수는 now를 인자로 받아요.',
  },
]
const ENV = "MemberExpression[object.type='MetaProperty'][property.name='env']"
const ENV_MESSAGE = 'import.meta.env 대신 getEnv()를 써요 (@/shared/config/env).'
const ENV_RULE = { selector: ENV, message: ENV_MESSAGE }
// main.js는 가짜 응답과 개발용 화면을 빌드에서 빼려고 import.meta.env.DEV만 직접 쓴다.
const ENV_RULE_EXCEPT_DEV = { selector: `:not(MemberExpression[property.name='DEV']) > ${ENV}`, message: ENV_MESSAGE }

export default [
  // scripts/는 하네스 영역이다. 지금 걸리는 두 곳을 하네스 PR에서 고친 뒤 여기서 뺀다.
  { ignores: ['dist/', 'node_modules/', 'scripts/'] },
  js.configs.recommended,
  ...vue.configs['flat/essential'],
  {
    files: ['src/**/*.{js,vue}'],
    languageOptions: { globals: globals.browser },
    rules: {
      'no-restricted-syntax': ['error', ...DATE_RULES, ENV_RULE],
    },
  },
  {
    files: ['src/**/*.vue'],
    rules: {
      'vue/require-prop-types': 'error',
      'vue/require-default-prop': 'error',
      'vue/require-explicit-emits': 'error',
      'vue/no-v-html': 'error',
      // shared/ui와 app의 컴포넌트는 Button, App처럼 한 단어 이름을 쓴다 (docs/ARCHITECTURE.md 1절).
      'vue/multi-word-component-names': 'off',
    },
  },
  {
    files: ['src/features/*/components/**/*.vue'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: ['@tanstack/vue-query', 'pinia'].map((name) => ({
            name,
            message: '표시 컴포넌트는 props로 받아요. composable이나 페이지에서 쓰세요.',
          })),
          patterns: [
            {
              regex: '\\.(api|queries)(\\.js)?$',
              message: '표시 컴포넌트는 props로 받아요. composable이나 페이지에서 불러 주세요.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/shared/lib/server-time.js'],
    rules: { 'no-restricted-syntax': ['error', ENV_RULE] },
  },
  {
    files: ['src/shared/config/env.js'],
    rules: { 'no-restricted-syntax': ['error', ...DATE_RULES] },
  },
  {
    files: ['src/app/main.js'],
    rules: { 'no-restricted-syntax': ['error', ...DATE_RULES, ENV_RULE_EXCEPT_DEV] },
  },
  {
    files: ['src/**/*.test.js'],
    rules: { 'no-restricted-syntax': 'off', 'vue/one-component-per-file': 'off' },
  },
  {
    files: ['*.js'],
    languageOptions: { globals: globals.node },
  },
]
