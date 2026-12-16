# 공통 기반 작업

> 하네스가 아니라 **할 일 목록**이다. 다 끝나면 이 파일을 지우고 `docs/HARNESS.md` 1절과 `AGENTS.md` 문서 지도에서도 뺀다.
> 이유: 버튼, 카드, API 클라이언트, 서버 시각이 각자 따로 만들어지면 화면 모양과 데이터 형태가 갈라진다. 그래서 feature 담당자는 이것들을 feature 안에 만들지 않고, 아래에 정해진 이름과 시그니처로 기반 PR을 기다리거나 요청한다 (`docs/HARNESS.md` 5절). 기반 담당 한 사람이 `feature-shared-*` PR로 올리고, 8(견본 `features/auth`)은 auth 담당자의 첫 작업으로 한다.
>
> **진행 상황**: 1, 3, 4는 끝났다. 5는 `retry.js`, 7은 아래 "남은 일"만 남았다. 2, 6, 8이 남았다.

읽을 문서: `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/ADR.md`, `docs/API.md`, `DESIGN.md`. 항목마다 PR을 따로 올려도 되고, 각 항목 끝의 확인 명령이 통과해야 머지한다.

## 1. 프로젝트 뼈대 (완료)
- 대화형 생성기(`npm create vite` 등)는 하네스 파일을 덮어쓸 수 있으니 쓰지 말고 파일을 직접 만든다.

## 2. 규칙 강제 장치 (도구와 무관한 최종 방어선)
- 지금은 일관성 검사(`npm run consistency`, `docs/HARNESS.md` 8절)가 아래 규칙 중 import 경계, props·emits 계약, `Date.now()`, `import.meta.env`, `components/`의 import, `v-html`을 CI에서 막는다. ESLint가 같은 규칙을 맡으면 일관성 검사에서 지운다.
- ESLint 9 flat config: `@eslint/js`(recommended: 정의 안 된 변수, 안 쓰는 import), `eslint-plugin-vue`, `eslint-config-prettier`.
  - props·emits 계약 (TypeScript 대신 이것으로 지킨다): `vue/require-prop-types`, `vue/require-default-prop`, `vue/require-explicit-emits`를 error로 (ARCHITECTURE.md 3-3).
  - import 경계 (`eslint-plugin-boundaries` 또는 `import/no-restricted-paths`, 고른 것을 ADR-003에 한 줄 추가): `ARCHITECTURE.md` 1절 의존 방향, feature 간에는 `index.js`만.
  - `Date.now()`, 인자 없는 `new Date()` 금지 (예외: `src/shared/lib/server-time.js`, 테스트).
  - `import.meta.env`는 `src/shared/config/env.js`에서만 (예외: `src/app/main.js`의 `import.meta.env.DEV`, 가짜 응답 코드를 빌드에서 빼기 위해).
  - `components/` 안에서 `@tanstack/vue-query`, `pinia`, `*.api.js` import 금지 (ARCHITECTURE.md 3-3: 표시 컴포넌트는 props/emits만).
  - `vue/no-v-html` error.
- Prettier: `semi: false`, `singleQuote: true`, `printWidth: 100`, `trailingComma: "all"`.
- lefthook: pre-commit(스테이징 파일 eslint, prettier --check), commit-msg(`scripts/check-commit-msg.mjs`: `^\[(feat|fix|refactor|docs|test|chore)\] .+`, `Merge `/`Revert `는 통과). AI 도구 사용 여부와 관계없이 커밋할 때 실행한다.
- scripts: `lint`, `lint:fix`, `format`, `format:check`. `ci.yml`에 `lint`, `format:check`를 추가한다.
- 확인: `npm run lint && npm run format:check`, 경계 위반 임시 파일로 lint가 실패하는지 확인 후 삭제, 잘못된 커밋 메시지가 거부되는지 확인.

## 3. 디자인 토큰 (완료)
- `gen-tokens.mjs`가 Tailwind 기본 색·글자 크기·모서리를 비워서(`--color-*`, `--text-*`, `--radius-*: initial`) `bg-red-500`, `text-xs`, `rounded-2xl` 같은 클래스는 만들어지지 않는다. Tailwind가 막지 못하는 대괄호 임의값, 색 값, `style` 속성은 `scripts/check-design-usage.mjs`(`design:check`)가 막는다.
- 글자 토큰은 `font-<이름> text-<이름>` 두 클래스로 쓴다 (글꼴 / 크기·줄 간격·자간·굵기). 글꼴 뒤에는 한글 글꼴이 붙는다.
- `@google/design.md`는 스펙이 alpha라 버전을 고정한다 (지금 `0.4.0`, ADR-005).

## 4. 테스트 환경 (완료)
- `test`는 `vitest run`이다. 감시 모드(`vitest`)를 쓰면 종료 훅과 CI가 끝나지 않는다. 감시 모드는 `test:watch`.
- MSW 3부터 옵션 이름이 `onUnhandledFrame`이다 (`vitest.setup.js`). 옛 이름 `onUnhandledRequest`는 무시되어 처리 안 된 요청이 실제 네트워크로 나간다.

## 5. 공용 API·시간·표기 (`retry.js` 빼고 완료)
- 있는 것: `shared/api/`(`http.js`, `envelope.js`, `errors.js`), `shared/lib/`(`server-time.js`, `format.js`). 시그니처는 코드와 테스트가 원본이고, `npm run consistency:context`로 목록을 볼 수 있다.
- 남은 것: `shared/lib/retry.js`: GET 전용 지수 백오프 + 지터. 테스트를 먼저 쓴다.
- 확인: `npm run test`

## 6. 디자인 시스템 컴포넌트 (`shared/ui`)
- DESIGN.md "Kift 컴포넌트"와 front matter `components`에 정의된 공통 컴포넌트를 만든다. 최소: `Button`(variant, size, `loading`, `disabled`), `Card`, `Badge`, `TextField`(`modelValue`, `errorMessage`), `Dialog`, `Spinner`, `EmptyState`, `ErrorNotice`(`errorMessage`, `retry` emit).
- 먼저 할 것: `Button`, `Spinner`, `ErrorNotice`. 지금 `features/order`·`features/payment`의 버튼이 같은 모양을 따로 그리고 있다 (`npm run consistency`의 shared/ui 후보 경고). 만들면 두 파트 담당자에게 알려 바꾸게 한다.
- props와 emits 이름은 ARCHITECTURE.md 3-3 공통 이름을 쓴다. 토큰 클래스만 사용한다.
- 각 컴포넌트에 렌더·상태·접근성(포커스, `aria-*`) 테스트.
- 확인: `AGENTS.md` "명령어"의 끝내기 전 명령

## 7. 앱 셸
- 끝난 것: `app/providers/`(vue-query `retry`는 조회 2회, 변경 0회), `app/router/routes.js`(로그인이 필요한 라우트에 `meta.requiresAuth`), `App.vue`(공통 헤더 `AppHeader.vue`와 화면. 헤더 기준은 DESIGN.md "공통 헤더", 화면 폭과 여백은 페이지가 정한다), `ci.yml`(`test` → `design:check` → `consistency` → `build`).
- 남은 일:
  - vue-query 조회 재시도 간격을 `shared/lib/retry.js`(지수 백오프 + 지터)로 연결.
  - 로그인 가드(미로그인 시 `/login?redirect=`)는 8에서 `useAuthStore`와 함께 만든다.
- 확인: `AGENTS.md` "명령어"의 끝내기 전 명령

## 8. 기준 구현: `features/auth`
다른 담당자가 **복사해서 시작할 견본**이다. ARCHITECTURE.md 2절 템플릿의 모든 파일을 실제로 채운다. 백엔드에 이미 있는 API(회원가입, 로그인, 중복 검사)를 쓴다.
- `api/auth.schema.js`, `api/auth.api.js`, `api/auth.queries.js`(`useLoginMutation`, `useSignupMutation`, `useAvailabilityQuery`)
- `model/auth.model.js`: `decodeAccessToken(token)`, 회원가입 검증 규칙(`docs/API.md` 표와 같게)
- `model/auth.store.js`: Pinia `useAuthStore` (토큰은 sessionStorage에 복사, ADR-006)
- `composables/useSignupForm.js`: 입력, 중복 검사, 필드 에러
- `components/AuthLoginForm.vue`, `components/AuthSignupForm.vue`: props/emits만
- `index.js`, `src/mocks/handlers/auth.js`, 각 파일 옆 테스트
- `pages/LoginPage.vue`, `pages/SignupPage.vue`: 컨테이너 역할의 견본
- 확인: `AGENTS.md` "명령어"의 끝내기 전 명령 + 로컬 백엔드를 켜고 시드 계정(`user1@gmail.com`)으로 로그인 확인
- 머지할 때 개발용 토큰을 지운다: `src/app/main.js`의 `kift.dev.accessToken` 연결을 auth의 토큰 provider로 바꾼다 (ADR-015).

## 끝난 뒤
- `AGENTS.md` "명령어"의 "`lint`는 공통 기반 작업에서 추가된다" 안내를 지운다.
- 이 파일을 지우고, `docs/HARNESS.md` 1절과 `AGENTS.md` 문서 지도에서 뺀다. `scripts/consistency/docs.mjs`의 필수 문서 목록(`REQUIRED_FILES`)에서도 뺀다.
