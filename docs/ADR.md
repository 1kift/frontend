# Architecture Decision Records

상태 표기: **제안**(PR 리뷰 중) → **확정**(머지됨) → **대체됨**(새 ADR로 교체, 번호 표기).
새 결정은 아래에 번호를 이어 붙인다. 확정된 ADR은 내용을 고치지 않고 새 ADR로 대체한다.

## 철학
화면만 맡는 얇은 프론트. 판단의 기준은 서버다. 의존성은 꼭 필요한 것만 두고, 팀원 누가 어떤 AI 도구를 쓰든 같은 결과가 나오도록 규칙은 문서보다 lint·CI로 강제한다.

---

### ADR-001: Vue 3 + Vite SPA
**상태**: 확정
**결정**: Vue 3(Composition API, `<script setup>`)와 Vite로 SPA를 만든다. 언어는 JavaScript다 (ADR-002). Nuxt는 쓰지 않는다.
**이유**: 백엔드(Spring)가 따로 있어 프론트 서버가 필요 없다. 이벤트 화면은 로그인과 실시간 상태가 중심이라 SSR 이득이 적다. 정적 파일 배포만으로 끝난다.
**트레이드오프**: SEO와 첫 화면 렌더링 속도에서 SSR보다 불리하다. 토큰을 httpOnly 쿠키로 감싸는 BFF를 둘 수 없어 토큰을 브라우저에 둔다 (ADR-006).

### ADR-002: JavaScript로 쓰고, 주고받는 값은 zod·props 검사·ESLint로 지킨다
**상태**: 확정
**결정**: TypeScript를 쓰지 않고 JavaScript로 쓴다. 백엔드 응답은 `features/*/api`에서 zod 스키마로 검증한 뒤에만 사용한다. 컴포넌트 props는 `type`과 `required`(또는 `default`)를 적은 객체 문법으로 선언하고, ESLint(`vue/require-prop-types` 등)로 빠뜨리지 않게 한다.
**이유**: 팀이 TypeScript에 익숙하지 않다. 백엔드에 OpenAPI 문서가 없어서, 어차피 응답 모양은 zod 스키마가 계약 문서 역할을 한다.
**트레이드오프**: 잘못된 값을 넘겨도 실행하기 전에는 알 수 없다 (TypeScript라면 코드를 돌리기 전에 잡는다). 대신 개발 중 Vue props 경고, zod 검증 실패, 테스트로 잡는다. 편집기 자동완성이 약하다. 계약 오류가 잦아지면 TypeScript 도입을 다시 검토한다.

### ADR-003: 기능 단위 폴더 구조 (app → pages → features → shared)
**상태**: 확정
**결정**: `docs/ARCHITECTURE.md`의 4계층 구조를 쓰고, 의존 방향과 feature 공개 API(`index.js`)를 ESLint로 강제한다.
**이유**: 팀원 여럿과 AI 도구가 동시에 작업해도 파일 위치가 갈리지 않는다. 기능을 지울 때 폴더 하나만 지우면 된다.
**트레이드오프**: 작은 기능에도 폴더가 여러 개 생긴다. 비어 있는 하위 폴더는 만들지 않는다.

### ADR-004: 서버 상태는 @tanstack/vue-query, 클라이언트 상태는 Pinia
**상태**: 확정
**결정**: API 데이터 캐시·재요청·폴링은 vue-query, 로그인 정보와 서버 시각 오프셋 같은 전역 클라이언트 상태만 Pinia에 둔다.
**이유**: 남은 수량 폴링, 오픈 순간 재조회, 중복 요청 제거를 직접 구현하지 않아도 된다.
**트레이드오프**: 라이브러리가 하나 늘고, 팀원이 두 도구의 경계를 알아야 한다.

### ADR-005: 스타일은 Tailwind CSS v4, 토큰은 DESIGN.md에서 생성한다
**상태**: 확정 (디자인 원본을 Stitch로 둔 부분은 ADR-016이 대체)
**결정**: 디자인 원본은 Google Stitch 프로젝트이고, 저장소의 기준은 Stitch 형식의 `DESIGN.md`(`@google/design.md` 스펙)다. `npx @google/design.md export --format css-tailwind DESIGN.md`로 `src/styles/tokens.css`를 생성해 Tailwind v4 `@theme`로 쓴다. CI에서 재생성 결과가 커밋본과 같은지 검사한다.
**이유**: 사람, 디자인 도구, AI가 같은 파일 하나를 본다. 색과 간격 값을 코드에 직접 쓰지 않게 막을 수 있다.
**트레이드오프**: DESIGN.md 스펙이 alpha라 형식이 바뀔 수 있다. CLI 버전을 고정해서 쓴다.

### ADR-006: 액세스 토큰은 Pinia + sessionStorage에 둔다
**상태**: 확정 (백엔드 refresh 도입 시 재검토)
**결정**: 로그인 응답의 `accessToken`을 Pinia store에 두고, 새로고침 대비로 sessionStorage에 복사한다. 만료(10분)되면 다시 로그인한다.
**이유**: 백엔드가 쿠키를 쓰지 않고(CORS credentials 미허용) refresh API도 없다.
**트레이드오프**: XSS에 노출되면 토큰이 탈취될 수 있다. `v-html` 금지, 외부 스크립트 최소화로 위험을 줄인다. 결제 도중 토큰이 만료되면 흐름이 끊긴다 (협의 필요).

### ADR-007: HTTP는 axios 대신 fetch 래퍼를 쓴다
**상태**: 확정
**결정**: `shared/api/http.js`에 얇은 fetch 래퍼를 둔다.
**이유**: 필요한 기능(base URL, 토큰, envelope 풀기, 타임아웃)이 적다. MSW와 바로 맞물린다.
**트레이드오프**: 업로드 진행률 같은 기능이 필요해지면 직접 구현해야 한다.

### ADR-008: 테스트는 Vitest + Vue Test Utils + MSW
**상태**: 확정
**결정**: Vitest(기본 node, 컴포넌트는 jsdom), Vue Test Utils, 네트워크는 MSW로 대체한다. 같은 MSW 핸들러를 개발 서버에서도 쓸 수 있다(`VITE_API_MOCKING=true`, `msw/vite` 플러그인). 백엔드 API가 없거나 꺼져 있어도 화면을 만들 수 있다.
**이유**: 백엔드 없이 CI가 돌아야 한다. MSW는 fetch를 바꾸지 않고 네트워크 단에서 가로채서 실제 코드 경로를 그대로 탄다.
**트레이드오프**: 백엔드 응답이 바뀌면 MSW 핸들러도 같이 바꿔야 한다. 핸들러는 `docs/API.md`와 함께 관리한다.

### ADR-009: 팀 규칙의 단일 원본은 AGENTS.md
**상태**: 확정
**결정**: 도구 공통 규칙은 `AGENTS.md`에만 쓴다. `CLAUDE.md`는 `@AGENTS.md`를 import하고 Claude 전용 설정만 덧붙인다. 다른 도구는 AGENTS.md를 직접 읽게 한다.
**이유**: 팀원마다 AI 도구가 다르다(Claude Code, Codex 등). 규칙이 여러 파일에 복사되면 반드시 어긋난다.
**트레이드오프**: 도구별 고급 기능(Claude hooks 등)은 도구마다 따로 설정해야 한다. 그래서 최종 강제는 도구와 무관한 git hook과 CI가 맡는다.

### ADR-010: git 규칙을 백엔드 저장소와 통일한다
**상태**: 확정
**결정**: 커밋 `[feat|fix|refactor|docs|test|chore] 한국어 설명`, 브랜치 `feature-*`/`fix-*`, PR은 `develop`으로, 배포는 `main`.
**이유**: 같은 팀이 두 저장소를 오간다. 규칙이 하나면 헷갈리지 않는다.
**트레이드오프**: Conventional Commits 기반 도구(자동 changelog 등)를 그대로 쓸 수 없다. 공통 기반 작업(`docs/FOUNDATION.md`)에서 commit-msg 훅으로 형식만 검사한다.

### ADR-011: Stitch에서는 시각 디자인만 가져온다
**상태**: 확정 (반영 절차와 트레이드오프는 ADR-016이 대체)
**결정**: Stitch 프로젝트에서는 색, 글꼴, 글자 크기, 모서리, 간격, 그림자 같은 시각 요소만 `DESIGN.md`로 가져온다. 상품 컨셉(럭키박스 등), 화면 구성, 영어 문구는 가져오지 않는다. Stitch의 설명 글과 Stitch 화면 코드가 다르면 화면 코드(실제로 그려진 값)를 따른다. 글자 대비, 버튼 상태, 모서리를 어디에 쓰는지 같은 세부는 `DESIGN.md`의 Kift 절에서 정한다. 반영 절차는 design-sync 스킬(`.agents/skills/design-sync/SKILL.md`).
**이유**: Stitch 화면은 랜덤 상품(럭키박스) 컨셉이라 `docs/PRD.md`의 정해진 기프티콘 판매와 다르다. 설명 글은 화면을 요약한 글이라 실제 값과 어긋날 수 있다.
**트레이드오프**: Stitch에서 바꾼 것이 저장소에 자동으로 들어오지 않는다. 사람이 절차대로 옮겨야 한다.

### ADR-012: 결정은 ADR에, 아직 안 정한 것은 PRD "미정"에 적는다
**상태**: 확정
**결정**: 팀이나 사람이 정한 것은 이 문서에 ADR로, 아직 안 정한 것은 `docs/PRD.md`의 "미정"에, 기능 하나의 사정은 `src/features/<feature>/AGENTS.md`에 적는다. 대화나 개인 AI 메모리(Claude memory, 개인 도구 설정 등)에만 두지 않는다. "미정"에 있는 것은 AI가 추측해서 채우지 않고 사람에게 묻는다.
**이유**: 팀원마다 AI 도구가 다르고, 개인 메모리는 다른 사람의 AI가 볼 수 없다. 정해지지 않은 것을 AI마다 추측으로 채우면 화면과 계약이 갈라진다.
**트레이드오프**: 작은 결정도 문서 PR이 필요하다. 기능 폴더 안 `AGENTS.md`는 기능 PR에서 함께 고쳐도 된다.

### ADR-013: 결제 마감 시각을 체크아웃 주소로 넘긴다 (임시)
**상태**: 확정 (백엔드 협의 12가 풀리면 대체)
**결정**: 주문을 만든 화면이 `getExpiresAt(serverNow())`(서버 기준 시각 + 1분)를 계산해 `/checkout/:orderNo?expiresAt=<epoch ms>`로 넘긴다. 체크아웃 화면은 이 값으로 남은 시간을 보여 주고, 값이 없으면 "1분 안에 결제하지 않으면 주문이 취소돼요."만 보여 준다.
**이유**: 백엔드가 주문 만료 시각(`OrderEntity.expiredAt`)을 응답으로 주지 않는다.
**트레이드오프**: 주소의 값은 사용자가 바꿀 수 있어 표시용일 뿐이다. 진짜 만료 판단은 서버가 한다(결제 준비 409). 주문 요청이 오가는 시간만큼 서버의 실제 만료보다 조금 늦게 표시될 수 있다.

### ADR-014: 이벤트의 예정·진행 중·마감은 서버 기준 시각으로 표시만 계산한다 (임시)
**상태**: 확정 (백엔드 협의 2가 풀리면 대체)
**결정**: 백엔드 이벤트 `status`는 언제나 `OPEN`이라 화면 단계를 알 수 없다. 그래서 `features/event/model`의 순수 함수가 `openAt`/`closeAt`과 `now`(서버 기준 시각)로 예정·진행 중·마감을 계산해 표시한다. 구매할 수 있는지는 주문 API 응답으로 서버가 정한다.
**이유**: 카운트다운과 구매 버튼 활성화는 어차피 시각으로 그려야 한다. AGENTS.md CRITICAL의 "상태를 화면에서 계산해서 결정하지 않는다"는 지키되(최종 판단은 서버), 표시는 할 수 있게 경계를 정한다.
**트레이드오프**: 품절은 알 수 없다 (남은 수량이 공개 응답에 없다, 협의 13). 서버 시각 API가 생기기 전에는 기기 시계가 틀리면 표시도 틀린다 (협의 4).

### ADR-015: 로그인 기능 전 개발용 토큰과 개발용 화면 (임시)
**상태**: 확정 (auth 파트가 머지되면 대체하고 코드를 지운다)
**결정**: 개발 모드(`import.meta.env.DEV`)이고 가짜 응답이 꺼져 있을 때만, `src/app/main.js`가 `sessionStorage`의 `kift.dev.accessToken`을 요청에 싣는다. 토큰은 사람이 curl로 로그인해서 받아 브라우저 콘솔에 넣는다 (README "실제 백엔드로 확인하기"). 개발 모드에서만 쓰는 화면은 `src/app/router/dev-routes.js`에 등록하고, `main.js`가 개발 모드에서만 불러온다. 둘 다 `import.meta.env.DEV` 조건이라 배포 빌드에 들어가지 않는다.
**이유**: auth 파트(로그인 화면, 토큰 보관)가 아직 없어서, 로그인이 필요한 주문·결제 API를 실제 백엔드로 확인할 수 없다. 이벤트 상세(event 파트)가 없어도 구매 버튼을 눌러 볼 곳이 필요하다.
**트레이드오프**: `setAuthTokenProvider`에는 하나만 등록되므로 auth가 머지되면 이 코드를 반드시 지운다 (`docs/FOUNDATION.md` 8). 토큰은 10분이면 만료되어 다시 넣어야 한다. 토큰을 `VITE_` 변수나 파일에 두지 않는다.

### ADR-016: Stitch에서 더 가져오지 않는다. 디자인 원본은 저장소의 DESIGN.md 하나다
**상태**: 제안
**결정**: 2026-12-04에 Stitch에서 한 번 가져온 뒤로 Stitch에서 다시 가져오지 않는다. 디자인을 바꿀 때는 저장소의 `DESIGN.md`를 PR로 직접 고친다. 그래서 design-sync 스킬을 지운다. ADR-005의 "디자인 원본은 Google Stitch 프로젝트" 부분과 ADR-011의 반영 절차·트레이드오프를 대체한다. `DESIGN.md`에 남은 Stitch 원문(영어 설명, 럭키박스 컨셉)은 계속 참고용이고 그대로 만들지 않는다 (ADR-011의 나머지는 유지).
**이유**: 가져온 뒤 `DESIGN.md`는 저장소에서만 바뀌었고(`max-w-page`, Tailwind 연결), Stitch를 고치는 사람이 없다. 쓰지 않는 절차를 남겨 두면 AI가 Stitch 파일로 `DESIGN.md`를 덮어써 Kift가 추가한 `components`와 절을 지울 수 있다.
**트레이드오프**: Stitch에서 새로 디자인하더라도 저장소에 옮기는 절차가 없다. 다시 필요해지면 이 ADR을 대체하는 ADR을 먼저 연다.
