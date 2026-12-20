# 공통 기반 작업

> 하네스가 아니라 **할 일 목록**이다. 다 끝나면 이 파일을 지우고 `docs/HARNESS.md` 1절과 `AGENTS.md` 문서 지도에서도 뺀다.
> 이유: 버튼, 카드, API 클라이언트, 서버 시각이 각자 따로 만들어지면 화면 모양과 데이터 형태가 갈라진다. 그래서 feature 담당자는 이것들을 feature 안에 만들지 않고, 아래에 정해진 이름과 시그니처로 기반 PR을 기다리거나 요청한다 (`docs/HARNESS.md` 5절). 기반 담당 한 사람이 `feature-shared-*` PR로 올리고, 8(견본 `features/auth`)은 auth 담당자의 첫 작업으로 한다.
>
> **진행 상황**: 1, 3, 4, 5, 7, 8은 끝났다. 2는 ESLint가 들어왔고 Prettier, lefthook 등이 남았다. 6은 `Badge`, `Dialog`, `Table`, `SelectField`가 남았다. 9(관리자 화면 준비)는 시작 전이다.

읽을 문서: `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/ADR.md`, `docs/API.md`, `DESIGN.md`. 항목마다 PR을 따로 올려도 되고, 각 항목 끝의 확인 명령이 통과해야 머지한다.

## 1. 프로젝트 뼈대 (완료)
- 대화형 생성기(`npm create vite` 등)는 하네스 파일을 덮어쓸 수 있으니 쓰지 말고 파일을 직접 만든다.

## 2. 규칙 강제 장치 (도구와 무관한 최종 방어선)
- 끝난 것: ESLint 9 (`npm run lint`, `lint:fix`). `ci.yml`이 PR마다 실행한다. 규칙과 예외는 `eslint.config.js`가 원본이다: 정의 안 된 변수, 안 쓰는 변수와 import, props·emits 계약, `Date.now()`·인자 없는 `new Date()`, `import.meta.env`, `components/`의 import, `v-html`.
- import 경계(의존 방향, feature 간에는 `index.js`만)는 ESLint가 아니라 일관성 검사(`npm run consistency`, `docs/HARNESS.md` 8절)가 CI에서 막는다. ESLint로 옮기려면 고른 도구(`eslint-plugin-boundaries` 또는 `import/no-restricted-paths`)를 ADR-003에 한 줄 추가한다.

남은 것:
- `scripts/`를 lint 대상에 넣는다. `eslint.config.js`의 `ignores`에서 `scripts/`를 빼고 `scripts/**`에 Node 전역 변수(`globals.node`)를 준다. 일반 공용 파일이라 `harness`가 아닌 팀원이 한다.
- 일관성 검사와 ESLint가 함께 보는 규칙(props·emits, 시각, env, `components/`의 import, `v-html`)을 일관성 검사에서 지운다. 지우기 전에 ESLint가 같은 범위를 막는지 확인한다.
- Prettier: `semi: false`, `singleQuote: true`, `printWidth: 100`, `trailingComma: "all"`. `eslint-config-prettier`, `format`, `format:check`를 함께 넣고 `ci.yml`에 `format:check`를 추가한다.
- lefthook: pre-commit(스테이징 파일 eslint, prettier --check), commit-msg(`scripts/check-commit-msg.mjs`: `^\[(feat|fix|refactor|docs|test|chore)\] .+`, `Merge `/`Revert `는 통과). AI 도구 사용 여부와 관계없이 커밋할 때 실행한다.
- 확인: `npm run lint && npm run format:check`, 잘못된 커밋 메시지가 거부되는지 확인.

## 3. 디자인 토큰 (완료)
- `gen-tokens.mjs`가 Tailwind 기본 색·글자 크기·모서리를 비워서(`--color-*`, `--text-*`, `--radius-*: initial`) `bg-red-500`, `text-xs`, `rounded-2xl` 같은 클래스는 만들어지지 않는다. Tailwind가 막지 못하는 대괄호 임의값, 색 값, `style` 속성은 `scripts/check-design-usage.mjs`(`design:check`)가 막는다.
- 글자 토큰은 `font-<이름> text-<이름>` 두 클래스로 쓴다 (글꼴 / 크기·줄 간격·자간·굵기). 글꼴 뒤에는 한글 글꼴이 붙는다.
- `@google/design.md`는 스펙이 alpha라 버전을 고정한다 (지금 `0.4.0`, ADR-005).

## 4. 테스트 환경 (완료)
- `test`는 `vitest run`이다. 감시 모드(`vitest`)를 쓰면 종료 훅과 CI가 끝나지 않는다. 감시 모드는 `test:watch`.
- MSW 3부터 옵션 이름이 `onUnhandledFrame`이다 (`vitest.setup.js`). 옛 이름 `onUnhandledRequest`는 무시되어 처리 안 된 요청이 실제 네트워크로 나간다.

## 5. 공용 API·시간·표기 (완료)
- 있는 것: `shared/api/`(`http.js`, `envelope.js`, `errors.js`), `shared/lib/`(`server-time.js`, `format.js`, `retry.js`). 시그니처는 코드와 테스트가 원본이고, `npm run consistency:context`로 목록을 볼 수 있다.

## 6. 디자인 시스템 컴포넌트 (`shared/ui`)
- DESIGN.md "Kift 컴포넌트"와 front matter `components`에 정의된 공통 컴포넌트를 만든다.
- 있는 것: `Button`, `TextField`, `Spinner`, `ErrorNotice`, `Card`, `EmptyState`. props와 emits는 코드가 원본이고, `npm run consistency:context`로 볼 수 있다.
- 남은 것 (관리자 화면에서 쓴다. 모양은 DESIGN.md "Kift 컴포넌트"):
  - `Badge`: 글자는 기본 슬롯.
  - `Dialog`: props `open`, `title`, `confirmText`, `loading`, `errorMessage` / emits `submit`, `close`. 본문은 기본 슬롯.
  - `Table`: props `caption`, `columns`, `rows`. 칸 모양은 열 이름의 슬롯으로 바꾼다.
  - `SelectField`: props `modelValue`, `label`, `options`, `hint`, `errorMessage` / emits `update:modelValue`. `TextField`와 같은 모양.
- 결제 화면(`features/payment`와 그 페이지)은 아직 버튼, 스피너, 오류 안내를 직접 그린다 (`npm run consistency`의 "shared/ui 사용" 경고). payment 담당자가 있는 컴포넌트로 바꾼다.
- props와 emits 이름은 ARCHITECTURE.md 3-3 공통 이름을 쓴다. 토큰 클래스만 사용한다.
- 각 컴포넌트에 렌더·상태·접근성(포커스, `aria-*`) 테스트.
- 확인: `AGENTS.md` "명령어"의 끝내기 전 명령

## 7. 앱 셸 (완료)
- 있는 것: `app/providers/`(vue-query `retry`는 조회 2회, 변경 0회. 조회 재시도 간격은 `shared/lib/retry.js`의 지수 백오프 + 지터), `app/router/routes.js`(로그인이 필요한 라우트에 `meta.requiresAuth`), `App.vue`(공통 헤더 `AppHeader.vue`와 화면. 헤더 기준은 DESIGN.md "공통 헤더", 화면 폭과 여백은 페이지가 정한다), 로그인 가드(미로그인 시 `/login?redirect=`, auth의 `installAuth`), `ci.yml`(`lint` → `test` → `design:check` → `consistency` → `build`).

## 8. 기준 구현: `features/auth` (완료)
- 다른 담당자가 **복사해서 시작할 견본**이다. ARCHITECTURE.md 2절 템플릿의 모든 파일이 있고, `pages/LoginPage.vue`와 `pages/SignupPage.vue`가 컨테이너 역할의 견본이다. 공개하는 것과 실제 백엔드로 확인한 범위는 `src/features/auth/AGENTS.md`에 있다.

## 9. 관리자 화면 준비 (ADR-020)
범위와 페이지 이름은 ADR-020, 모양은 DESIGN.md "Kift 컴포넌트"에 있다. 아래 순서로 PR을 나눈다.
1. 공용 PR: 6의 남은 컴포넌트. 그리고 `vite.config.js` 프록시에서 `/api/v1/admin/chats`와 `/api/v1/chats`를 8081(server-chat)로 보낸다. 지금은 `/api` 전체가 8080으로 가서 채팅 관리 API를 부를 수 없다.
2. admin 계약 PR(`feature-admin-contract`): 기능 폴더, 네 화면의 schema·api·queries, 가짜 응답. 공용 PR을 기다리지 않고 시작할 수 있다.
3. admin 화면 PR: 화면마다 하나씩 (`feature-admin-products`, `feature-admin-events`, `feature-admin-members`, `feature-admin-chats`).
4. 공용 PR: `AppHeader.vue`에 관리자에게만 보이는 `관리자` 메뉴. 연결할 `/admin/products` 라우트가 있어야 하므로 상품 관리 화면 다음에 한다.
- 배포한 화면에서 8080과 8081을 어떻게 나눠 부를지는 정하지 않았다. 배포 전에 백엔드와 정한다.

## 끝난 뒤
- 이 파일을 지우고, `docs/HARNESS.md` 1절과 `AGENTS.md` 문서 지도에서 뺀다. `scripts/consistency/docs.mjs`의 필수 문서 목록(`REQUIRED_FILES`)에서도 뺀다.
