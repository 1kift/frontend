# 공통 기반 작업

> 1(프로젝트 뼈대)은 분담 전에 끝냈다. **나머지는 분담과 함께 진행한다.** 기반 담당 한 사람이 `feature-shared-*` PR로 올리고, 8(견본 `features/auth`)은 auth 담당자의 첫 작업으로 한다.
> 이유: 버튼, 카드, API 클라이언트, 서버 시각이 각자 따로 만들어지면 화면 모양과 데이터 형태가 갈라진다. 그래서 feature 담당자는 이것들을 feature 안에 만들지 않고, 아래에 정해진 이름과 시그니처로 기반 PR을 기다리거나 요청한다 (`docs/HARNESS.md` 5절).
>
> **진행 상황**: 1, 3, 4, 7의 폴더·라우트·provider는 끝냈다(`feature-shared-harness`, `feature-shared-design`, `feature-shared-foundation`). 5는 `retry.js`만 남았다. 2, 6, 7의 나머지, 8이 남았다.

읽을 문서: `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/ADR.md`, `docs/API.md`, `DESIGN.md`.
우선순위: feature의 API 코드가 기대는 2(lint·CI) → 4(테스트·MSW) → 5(`shared/api`, `shared/lib`)를 먼저 한다. 3(토큰)과 6(`shared/ui`)은 DESIGN.md가 들어온 뒤에 한다. 항목마다 PR을 따로 올려도 되고, 각 항목 끝의 확인 명령이 통과해야 머지한다.

## 1. 프로젝트 뼈대 (완료)
- Vue 3 + Vite, JavaScript(TypeScript 쓰지 않음, ADR-002), 별칭 `@/*` → `src/*`(`vite.config.js`, 편집기용 `jsconfig.json`). 대화형 생성기(`npm create vite` 등)는 하네스 파일을 덮어쓸 수 있으니 쓰지 말고 파일을 직접 만든다.
- 의존성: `vue`, `vue-router`, `pinia`, `@tanstack/vue-query`, `zod`. 개발: `vite`, `@vitejs/plugin-vue`.
- `package.json`: `"engines": { "node": ">=26" }`, scripts `dev`, `build`(`vite build`), `preview`.
- `.nvmrc`(`26`), `index.html`(`lang="ko"`, viewport), `vite.config.js`(`/api` → `http://localhost:8080` 프록시).
- `src/shared/config/env.js`: `getEnv(): { apiBaseUrl; chatWsUrl }` (`VITE_API_BASE_URL` 기본 `""`, `VITE_CHAT_WS_URL` 기본 `ws://127.0.0.1:8081/ws/chat`). `.env.example`에 두 값과 한국어 주석.
- `.vscode/extensions.json`: EditorConfig, ESLint, Vue Official 권장.
- 확인: `npm install && npm run build`

## 2. 규칙 강제 장치 (도구와 무관한 최종 방어선)
- ESLint 9 flat config: `@eslint/js`(recommended: 정의 안 된 변수, 안 쓰는 import), `eslint-plugin-vue`, `eslint-config-prettier`.
  - props·emits 계약 (TypeScript 대신 이것으로 지킨다): `vue/require-prop-types`, `vue/require-default-prop`, `vue/require-explicit-emits`를 error로 (ARCHITECTURE.md 3-3).
  - import 경계 (`eslint-plugin-boundaries` 또는 `import/no-restricted-paths`, 고른 것을 ADR-003에 한 줄 추가): `ARCHITECTURE.md` 1절 의존 방향, feature 간에는 `index.js`만.
  - `Date.now()`, 인자 없는 `new Date()` 금지 (예외: `src/shared/lib/server-time.js`, 테스트).
  - `import.meta.env`는 `src/shared/config/env.js`에서만 (예외: `src/app/main.js`의 `import.meta.env.DEV`, 가짜 응답 코드를 빌드에서 빼기 위해).
  - `components/` 안에서 `@tanstack/vue-query`, `pinia`, `*.api.js` import 금지 (ARCHITECTURE.md 3-3: 표시 컴포넌트는 props/emits만).
  - `vue/no-v-html` error.
- Prettier: `semi: false`, `singleQuote: true`, `printWidth: 100`, `trailingComma: "all"`.
- lefthook: pre-commit(스테이징 파일 eslint, prettier --check), commit-msg(`scripts/check-commit-msg.mjs`: `^\[(feat|fix|refactor|docs|test|chore)\] .+`, `Merge `/`Revert `는 통과).
- scripts: `lint`, `lint:fix`, `format`, `format:check`.
- 확인: `npm run lint && npm run format:check`, 경계 위반 임시 파일로 lint가 실패하는지 확인 후 삭제, 잘못된 커밋 메시지가 거부되는지 확인.

## 3. 디자인 토큰 (완료)
- `tailwindcss`, `@tailwindcss/vite` (v4, `tailwind.config.js` 만들지 않음). `@google/design.md`를 devDependency로 **버전 고정** (현재 `0.4.0`).
- scripts: `design:lint`, `design:tokens`(`scripts/gen-tokens.mjs`: export `css-tailwind` → `src/styles/tokens.css`, 맨 위에 "자동 생성, 수정 금지" 주석), `design:check`(재생성 결과와 커밋본 비교, 다르면 실패).
- `src/styles/main.css`: Tailwind + tokens + 빛나는 그림자 + 바탕색·포커스 표시. `gen-tokens.mjs`가 Tailwind 기본 색·글자 크기·모서리를 비워서(`--color-*`, `--text-*`, `--radius-*: initial`) `bg-red-500`, `text-xs`, `rounded-2xl` 같은 클래스는 만들어지지 않는다.
- `scripts/check-design-usage.mjs`(`design:check`에 포함): Tailwind가 막지 못하는 대괄호 임의값(`text-[13px]`, `bg-[#ff0000]`), 색 값, `style` 속성을 `src/`에서 찾아 실패시킨다.
- 글자 토큰은 `font-<이름> text-<이름>` 두 클래스로 쓴다 (글꼴 / 크기·줄 간격·자간·굵기). 글꼴 뒤에는 한글 글꼴이 붙는다.
- 확인: `npm run design:lint && npm run design:tokens && npm run design:check && npm run build`

## 4. 테스트 환경 (완료)
- `vitest`, `@vue/test-utils`, `jsdom`, `msw`. 기본 환경 node, 컴포넌트 테스트는 `// @vitest-environment jsdom`. `globals: false`.
- scripts `test`는 `vitest run`(감시 모드를 쓰면 Claude Stop hook과 CI가 끝나지 않는다), `test:watch`는 `vitest`.
- `src/mocks/server.js`, `src/mocks/handlers/index.js`(feature별 핸들러를 모음), `vitest.setup.js`(`onUnhandledFrame: 'error'`). MSW 3부터 옵션 이름이 `onUnhandledFrame`이다. 옛 이름 `onUnhandledRequest`는 무시되어 처리 안 된 요청이 실제 네트워크로 나간다.
- 개발 서버 가짜 응답: `vite.config.js`의 `msw()` 플러그인, `src/mocks/browser.js`, `VITE_API_MOCKING=true`일 때 `src/app/main.js`가 켠다. 빌드 결과물에는 들어가지 않는다.
- 확인: `npm run test` (백엔드를 끈 상태에서)

## 5. 공용 API·시간·표기 (테스트 먼저, `retry.js` 빼고 완료)
- `shared/api/envelope.js`: envelope 스키마, `pageSchema(item)` → `{ items, page, hasNext }` 변환.
- `shared/api/errors.js`: `ApiError { code, status, message, fieldErrors }`, `isApiError`. 네트워크 실패 `NETWORK_ERROR`, 타임아웃 `TIMEOUT`, 형식 불일치 `INVALID_RESPONSE`.
- `shared/api/http.js`: `request(path, dataSchema, options)`, `setAuthTokenProvider`, `setUnauthorizedHandler`. 자동 재시도 없음.
- `shared/lib/server-time.js`: `setServerOffset`, `serverNow`, `computeOffset`, `useServerNow()`(1초마다 바뀌는 서버 기준 현재 시각). 서버 시각 API 전까지 오프셋 0.
- `shared/lib/format.js`: `formatKrw`(`1,000원`), `formatCount`(`3개`), `formatClock`(Asia/Seoul `12:00`), `formatRemaining`(`1:05`, `1:02:05`). DESIGN.md Voice & Content와 다르면 DESIGN.md를 따른다.
- `shared/lib/retry.js`: GET 전용 지수 백오프 + 지터.
- 확인: `npm run test && npm run lint`

## 6. 디자인 시스템 컴포넌트 (`shared/ui`)
- DESIGN.md Components에 정의된 공통 컴포넌트를 만든다. 최소: `Button`(variant, size, `loading`, `disabled`), `Card`, `Badge`, `TextField`(`modelValue`, `errorMessage`), `Dialog`, `Spinner`, `EmptyState`, `ErrorNotice`(`errorMessage`, `retry` emit).
- props와 emits 이름은 ARCHITECTURE.md 3-3 공통 이름을 쓴다. 토큰 클래스만 사용한다.
- 각 컴포넌트에 렌더·상태·접근성(포커스, `aria-*`) 테스트.
- 확인: `npm run test && npm run lint && npm run design:check`

## 7. 앱 셸
- 완료:
  - `app/providers/`: Pinia, vue-query(`retry`는 조회 2회, 변경 0회).
  - `app/router/routes.js`: `/`, `/events/:eventId`, `/checkout/:orderNo`, `/payments/result`, `/me/products`, `/login`, `/signup`, 404. 로그인이 필요한 라우트에 `meta.requiresAuth`.
  - `pages/`: 제목만 있는 자리표시자. feature 6개(`auth`, `event`, `order`, `payment`, `product`, `chat`)는 `index.js`(빈 export와 맡을 일 주석)만.
  - `.github/workflows/ci.yml`: `npm ci` → `build`.
- 남은 일:
  - vue-query 조회 재시도 간격을 `shared/lib/retry.js`(지수 백오프 + 지터)로 연결.
  - `App.vue`: DESIGN.md Layout을 따른 셸.
  - `ci.yml`에 `lint`, `format:check`, `test`, `design:check` 추가.
  - 로그인 가드(미로그인 시 `/login?redirect=`)는 8에서 `useAuthStore`와 함께 만든다.
- 확인: CI와 같은 명령 전체.

## 8. 기준 구현: `features/auth`
다른 담당자가 **복사해서 시작할 견본**이다. ARCHITECTURE.md 2절 템플릿의 모든 파일을 실제로 채운다. 백엔드에 이미 있는 API(회원가입, 로그인, 중복 검사)를 쓴다.
- `api/auth.schema.js`, `api/auth.api.js`, `api/auth.queries.js`(`useLoginMutation`, `useSignupMutation`, `useAvailabilityQuery`)
- `model/auth.model.js`: `decodeAccessToken(token)`, 회원가입 검증 규칙(`docs/API.md` 표와 같게)
- `model/auth.store.js`: Pinia `useAuthStore` (토큰은 sessionStorage에 복사, ADR-006)
- `composables/useSignupForm.js`: 입력, 중복 검사, 필드 에러
- `components/AuthLoginForm.vue`, `components/AuthSignupForm.vue`: props/emits만
- `index.js`, `src/mocks/handlers/auth.js`, 각 파일 옆 테스트
- `pages/LoginPage.vue`, `pages/SignupPage.vue`: 컨테이너 역할의 견본
- 확인: CI 명령 전체 + 로컬 백엔드를 켜고 시드 계정(`user1@gmail.com`)으로 로그인 확인
- 머지할 때 개발용 토큰을 지운다: `src/app/main.js`의 `kift.dev.accessToken` 연결을 auth의 토큰 provider로 바꾼다 (ADR-015).

## 끝난 뒤
- `AGENTS.md` 명령어 절의 "공통 기반 작업 전에는 동작하지 않는다" 안내를 지운다.
- 이 문서 맨 위에 "완료 (PR 번호)"를 적는다.
