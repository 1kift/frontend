# Architecture Decision Records

상태 표기: **제안**(PR 리뷰 중) → **확정**(머지됨) → **대체됨**(새 ADR로 교체, 번호 표기).
새 결정은 아래에 번호를 이어 붙인다. 확정된 ADR은 내용을 고치지 않고 새 ADR로 대체한다.

## 철학
화면만 맡는 얇은 프론트. 판단의 기준은 서버다. 의존성은 꼭 필요한 것만 두고, 팀원 누가 어떤 AI 도구를 쓰든 같은 결과가 나오도록 규칙은 문서보다 lint·CI로 강제한다.

---

### ADR-001: Vue 3 + Vite SPA
**상태**: 제안
**결정**: Vue 3(Composition API, `<script setup>`)와 Vite로 SPA를 만든다. 언어는 JavaScript다 (ADR-002). Nuxt는 쓰지 않는다.
**이유**: 백엔드(Spring)가 따로 있어 프론트 서버가 필요 없다. 이벤트 화면은 로그인과 실시간 상태가 중심이라 SSR 이득이 적다. 정적 파일 배포만으로 끝난다.
**트레이드오프**: SEO와 첫 화면 렌더링 속도에서 SSR보다 불리하다. 토큰을 httpOnly 쿠키로 감싸는 BFF를 둘 수 없어 토큰을 브라우저에 둔다 (ADR-006).

### ADR-002: JavaScript로 쓰고, 주고받는 값은 zod·props 검사·ESLint로 지킨다
**상태**: 제안
**결정**: TypeScript를 쓰지 않고 JavaScript로 쓴다. 백엔드 응답은 `features/*/api`에서 zod 스키마로 검증한 뒤에만 사용한다. 컴포넌트 props는 `type`과 `required`(또는 `default`)를 적은 객체 문법으로 선언하고, ESLint(`vue/require-prop-types` 등)로 빠뜨리지 않게 한다.
**이유**: 팀이 TypeScript에 익숙하지 않다. 백엔드에 OpenAPI 문서가 없어서, 어차피 응답 모양은 zod 스키마가 계약 문서 역할을 한다.
**트레이드오프**: 잘못된 값을 넘겨도 실행하기 전에는 알 수 없다 (TypeScript라면 코드를 돌리기 전에 잡는다). 대신 개발 중 Vue props 경고, zod 검증 실패, 테스트로 잡는다. 편집기 자동완성이 약하다. 계약 오류가 잦아지면 TypeScript 도입을 다시 검토한다.

### ADR-003: 기능 단위 폴더 구조 (app → pages → features → shared)
**상태**: 제안
**결정**: `docs/ARCHITECTURE.md`의 4계층 구조를 쓰고, 의존 방향과 feature 공개 API(`index.js`)를 ESLint로 강제한다.
**이유**: 팀원 여럿과 AI 도구가 동시에 작업해도 파일 위치가 갈리지 않는다. 기능을 지울 때 폴더 하나만 지우면 된다.
**트레이드오프**: 작은 기능에도 폴더가 여러 개 생긴다. 비어 있는 하위 폴더는 만들지 않는다.

### ADR-004: 서버 상태는 @tanstack/vue-query, 클라이언트 상태는 Pinia
**상태**: 제안
**결정**: API 데이터 캐시·재요청·폴링은 vue-query, 로그인 정보와 서버 시각 오프셋 같은 전역 클라이언트 상태만 Pinia에 둔다.
**이유**: 남은 수량 폴링, 오픈 순간 재조회, 중복 요청 제거를 직접 구현하지 않아도 된다.
**트레이드오프**: 라이브러리가 하나 늘고, 팀원이 두 도구의 경계를 알아야 한다.

### ADR-005: 스타일은 Tailwind CSS v4, 토큰은 DESIGN.md에서 생성한다
**상태**: 제안
**결정**: 디자인 원본은 Google Stitch 프로젝트이고, 저장소의 기준은 Stitch 형식의 `DESIGN.md`(`@google/design.md` 스펙)다. `npx @google/design.md export --format css-tailwind DESIGN.md`로 `src/styles/tokens.css`를 생성해 Tailwind v4 `@theme`로 쓴다. CI에서 재생성 결과가 커밋본과 같은지 검사한다.
**이유**: 사람, 디자인 도구, AI가 같은 파일 하나를 본다. 색과 간격 값을 코드에 직접 쓰지 않게 막을 수 있다.
**트레이드오프**: DESIGN.md 스펙이 alpha라 형식이 바뀔 수 있다. CLI 버전을 고정해서 쓴다.

### ADR-006: 액세스 토큰은 Pinia + sessionStorage에 둔다
**상태**: 제안 (백엔드 refresh 도입 시 재검토)
**결정**: 로그인 응답의 `accessToken`을 Pinia store에 두고, 새로고침 대비로 sessionStorage에 복사한다. 만료(10분)되면 다시 로그인한다.
**이유**: 백엔드가 쿠키를 쓰지 않고(CORS credentials 미허용) refresh API도 없다.
**트레이드오프**: XSS에 노출되면 토큰이 탈취될 수 있다. `v-html` 금지, 외부 스크립트 최소화로 위험을 줄인다. 결제 도중 토큰이 만료되면 흐름이 끊긴다 (협의 필요).

### ADR-007: HTTP는 axios 대신 fetch 래퍼를 쓴다
**상태**: 제안
**결정**: `shared/api/http.js`에 얇은 fetch 래퍼를 둔다.
**이유**: 필요한 기능(base URL, 토큰, envelope 풀기, 타임아웃)이 적다. MSW와 바로 맞물린다.
**트레이드오프**: 업로드 진행률 같은 기능이 필요해지면 직접 구현해야 한다.

### ADR-008: 테스트는 Vitest + Vue Test Utils + MSW
**상태**: 제안
**결정**: Vitest(기본 node, 컴포넌트는 jsdom), Vue Test Utils, 네트워크는 MSW로 대체한다. 같은 MSW 핸들러를 개발 서버에서도 쓸 수 있다(`VITE_API_MOCKING=true`, `msw/vite` 플러그인). 백엔드 API가 없거나 꺼져 있어도 화면을 만들 수 있다.
**이유**: 백엔드 없이 CI가 돌아야 한다. MSW는 fetch를 바꾸지 않고 네트워크 단에서 가로채서 실제 코드 경로를 그대로 탄다.
**트레이드오프**: 백엔드 응답이 바뀌면 MSW 핸들러도 같이 바꿔야 한다. 핸들러는 `docs/API.md`와 함께 관리한다.

### ADR-009: 팀 규칙의 단일 원본은 AGENTS.md
**상태**: 제안
**결정**: 도구 공통 규칙은 `AGENTS.md`에만 쓴다. `CLAUDE.md`는 `@AGENTS.md`를 import하고 Claude 전용 설정만 덧붙인다. 다른 도구는 AGENTS.md를 직접 읽게 한다.
**이유**: 팀원마다 AI 도구가 다르다(Claude Code, Codex 등). 규칙이 여러 파일에 복사되면 반드시 어긋난다.
**트레이드오프**: 도구별 고급 기능(Claude hooks 등)은 도구마다 따로 설정해야 한다. 그래서 최종 강제는 도구와 무관한 git hook과 CI가 맡는다.

### ADR-010: git 규칙을 백엔드 저장소와 통일한다
**상태**: 제안
**결정**: 커밋 `[feat|fix|refactor|docs|test|chore] 한국어 설명`, 브랜치 `feature-*`/`fix-*`, PR은 `develop`으로, 배포는 `main`.
**이유**: 같은 팀이 두 저장소를 오간다. 규칙이 하나면 헷갈리지 않는다.
**트레이드오프**: Conventional Commits 기반 도구(자동 changelog 등)를 그대로 쓸 수 없다. 공통 기반 작업(`docs/FOUNDATION.md`)에서 commit-msg 훅으로 형식만 검사한다.
