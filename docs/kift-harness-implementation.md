# Kift 프론트엔드 하네스 · 기능 개발 순서

## 1. 코딩 전에 결정할 것

| 결정 | 합의할 내용 |
|---|---|
| 담당과 범위 | 담당 파트·페이지·수정 파일 목록. 기능 PR은 `develop`에서 `feature-<파트>-<작업>`으로 분기. 공용 변경은 `feature-shared-<작업>` PR로 분리. |
| 사용자 동작 | 진입 조건 → 사용자 입력 → 성공 결과. 요청 중·빈 결과·실패·재시도·만료 때의 화면과 허용할 동작. |
| API 계약 | 메서드·경로·권한, 요청 필드, 응답 필드와 필수·null 여부, 에러 코드. 미정인 요구사항이나 실제 API와의 차이는 담당자와 합의. |
| 값의 형식 | 화면에서 쓸 ID는 문자열, 금액은 원 단위 정수, 시각은 epoch ms. 숫자 ID를 요구하는 기존 API 등 예외는 해당 API 계약에서 확인. |
| 파트 간 계약 | 다른 파트가 사용할 함수·컴포넌트 이름, 인자·반환값, props·emits, 계약을 검토할 담당자. |
| 상태의 기준 | 금액·재고·구매 가능 여부는 서버 응답. 서버 데이터는 Vue Query, 전역 클라이언트 상태는 Pinia, 화면 안의 입력·로딩 상태는 ref 또는 composable. |
| 재사용 | 기존 공용 HTTP 클라이언트·시계·포맷 함수·UI 확인. 새 공용 컴포넌트·토큰·라이브러리가 필요하면 공용 변경 범위와 담당을 먼저 결정. |

## 2. 코드를 쓰기 전에 읽을 파일

| 순서 | 파일 | 여기서 확인할 것 |
|---|---|---|
| 1 | [루트 AGENTS.md](../AGENTS.md) → `src/features/<파트>/AGENTS.md` → [HARNESS.md 5절](HARNESS.md) | 공통 규칙 → 기능 상태·수정 가능한 파일·공개 API → 담당자. 주문 타이머는 주문 파트, 이를 배치하는 체크아웃 페이지는 결제 파트. [주문 파트 예시](../src/features/order/AGENTS.md) |
| 2 | [PRD.md](PRD.md) → [API.md](API.md) | 사용자 흐름과 미정 사항 → 백엔드 기준 커밋, 엔드포인트, 요청·응답·오류, 협의 중인 항목. |
| 3 | [ARCHITECTURE.md 2~3절](ARCHITECTURE.md) → [new-feature 절차](../.agents/skills/new-feature/SKILL.md) | 폴더·파일 이름, 데이터·컴포넌트 계약, 계약 PR과 구현 PR 순서. 기술 선택을 바꿀 때는 [ADR.md](ADR.md) 확인. |
| 4 | [주문 구현](../src/features/order) · [결제 구현](../src/features/payment) · [공용 코드](../src/shared) | 비슷한 모델·API·화면 및 기존 export. 세션 시작 지도가 없으면 `npm run consistency:context`로 공개 함수·props·emits·사용 페이지 확인. |
| 5 | UI 작업 시 [DESIGN.md](../DESIGN.md) → [tokens.css](../src/styles/tokens.css) | 버튼 상태·글꼴·간격·문구 → 사용할 토큰 클래스. 필요한 공용 기능이 아직 없으면 [FOUNDATION.md](FOUNDATION.md)에서 진행 상태 확인. |

## 3. 구현 순서

**계약 PR → 소비하는 파트의 리뷰 → 구현 PR.** 아래 `api/`부터 `components/`까지는 `src/features/<파트>/` 기준.

| 순서 | 작성할 파일 | 구현할 내용 |
|---|---|---|
| 1. 응답 계약 | `api/<파트>.schema.test.js` → `api/<파트>.schema.js` | 실제 응답·누락값·오류 사례부터 정의. Zod로 응답을 검증하고 시각·금액·ID를 화면용 형식으로 변환. |
| 2. 공개 계약 | `index.js`, 파트 `AGENTS.md` | 외부에 공개할 상수·함수·컴포넌트와 시그니처 기록. 다른 파트는 `@/features/<파트>`로 사용. |
| 3. 가짜 응답 | `src/mocks/handlers/<파트>.js`, 핸들러 `index.js` | API 문서와 같은 성공 응답 및 실패 응답을 하나 이상 작성·등록. 1~3을 계약 PR로 검토. |
| 4. 계산·판정 | `model/<파트>.model.test.js` → `model/<파트>.model.js` | 입력·출력과 경곗값을 테스트한 뒤 순수 함수 구현. 시간 계산에는 `now`를 인자로 전달. |
| 5. API 호출 | `api/<파트>.api.js` → `api/<파트>.queries.js` | [공용 request](../src/shared/api/http.js)에 경로·스키마·옵션 전달. queries에서 쿼리 키·캐시·무효화·재시도 관리. 주문·결제 POST는 자동 재시도 금지. |
| 6. 화면 동작 | `composables/use<Name>.test.js` → `composables/use<Name>.js` | 모델·쿼리·반응형 상태 조합. 요청 중 재진입 방지, 성공 후 이동 시점, 실패 시 잠금 해제와 오류 문구 처리. |
| 7. 표시 | `components/<Feature><Name>.vue` | props는 `type`과 `required` 또는 `default` 선언. 사용자 행동은 `defineEmits`로 전달. 예시 계약은 `loading` 입력과 `submit` 출력. |
| 8. 페이지 연결 | `src/pages/<Name>Page.vue`, 해당 라우트 등록 줄 | 페이지가 라우트 값과 공개 기능을 조합하고 props·이벤트 연결. 의존 방향은 `app → pages → features → shared`. |
| 9. 화면·PR 확인 | [검증 명령](../package.json) · [리뷰 절차](../.agents/skills/review/SKILL.md) · [PR 템플릿](../.github/pull_request_template.md) | `npm run consistency -- --changed`로 파트 범위 확인. `npm run test`, `npm run design:check`, `npm run consistency`, `npm run build` 실행. UI는 MSW로 데스크톱·모바일·오류 상태 확인. |

### 주문 버튼에 적용한 실제 코드

| 판단 | 소스에서 확인할 동작 |
|---|---|
| 같은 구매를 두 번 누르면? | 버튼의 `:disabled="!open \|\| loading"` → `purchase()`의 `purchasing` 재진입 검사 → mutation의 `retry: 0`. 성공 후 페이지 이동까지 잠금 유지, 실패 시 해제. [버튼](../src/features/order/components/OrderPurchaseButton.vue) · [composable](../src/features/order/composables/useOrderPurchase.js) · [mutation](../src/features/order/api/order.queries.js) |
| 주문 응답에 마감 시각이 없으면? | 응답의 유효한 `expiredAt`을 epoch ms의 `expiresAt`으로 변환. 없거나 형식이 잘못되면 `null`. 화면은 요청 직전 `serverNow() + 60초`를 대체값으로 사용. 최종 결제 가능 여부는 서버 응답 기준. [스키마](../src/features/order/api/order.schema.js) · [모델](../src/features/order/model/order.model.js) |
| 마감 정각에는? | 페이지의 `useServerNow()` → 타이머의 `now` prop → `Math.max(0, expiresAt - now)`. 마감 1ms 전·정각·1ms 후의 결과는 각각 1·0·0ms. 서버 오프셋 초기값은 0. [체크아웃](../src/pages/CheckoutPage.vue) · [타이머](../src/features/order/components/OrderPaymentTimer.vue) · [공용 시계](../src/shared/lib/server-time.js) |
| 버튼에 유효한 글자 토큰을 썼는데 경고가 나면? | `button-primary` 지정 토큰은 `label-numeric`. 결제 결과 페이지의 `label-badge`와 대조. `design:check`는 생성 CSS와 임의값을, `consistency`는 컴포넌트별 토큰 선택을 확인. [디자인 기준](../DESIGN.md) · [결제 결과 페이지](../src/pages/PaymentResultPage.vue) · [규칙](../scripts/consistency/rules.mjs) |

### 작업 중 하네스가 확인하는 시점

| 시점 | 보는 대상 | 결과 |
|---|---|---|
| `SessionStart` · 30초 | 현재 브랜치·기능 안내·공개 export·라우트·디자인 정의 | 재사용할 함수, 컴포넌트 props·emits, 담당 범위를 AI에 전달. [컨텍스트 생성기](../scripts/consistency/context.mjs) |
| `PreToolUse` · 10초 | 두 도구의 Bash 명령 문자열 | 빈 명령·강제 푸시·강제 삭제 등 금지 패턴은 실행 전 `deny`. [명령 검사](../scripts/hooks/block-dangerous.mjs) |
| `PostToolUse` · 30초 | Claude의 Edit/Write 파일 경로, Codex의 패치 추가·수정·이동·삭제 경로. 내용은 편집 후 디스크에서 읽음 | 오류는 수정 요청, 경고는 추가 정보. 경로가 없으면 미커밋 목록 사용. 같은 세션·파일의 파트 경고는 한 번만 전달. [경로 수집과 판정](../scripts/hooks/consistency.mjs) |
| `Stop` · 300초 | 스테이징·미스테이징·새 파일·삭제 경로 | 일관성 재검사. `src/` 변경과 의존성이 있으면 등록된 `lint`·`test` 실행. 현재 등록된 것은 `test`. 실패하면 한 차례 수정 요청. [종료 검사](../scripts/hooks/verify.mjs) |
| 커밋 | `git diff --cached`로 확인한 인덱스 | 편집 후 다시 담아야 수정본이 커밋에 포함됨. Lefthook의 `pre-commit`(ESLint·Prettier), `commit-msg`(`[타입] 설명`)는 도입 예정. [계획](FOUNDATION.md) · [스테이징 모의 실험](kift-harness.html) |
| PR | GitHub Actions가 체크아웃한 코드 | 코드 CI는 테스트·디자인·전체 일관성·빌드. 하네스 CI는 디자인 문서·필수 파일·스킬 이름·링크·파트 안내 검사. 파트 경계 경고와 제목은 현재 코드 CI의 차단 항목에서 제외. [코드 CI](../.github/workflows/ci.yml) · [하네스 CI](../.github/workflows/harness.yml) |

<details>
<summary>하네스 자체를 수정할 때 확인할 파일</summary>

| 변경 대상 | 파일과 확인 사항 |
|---|---|
| 두 AI 도구의 연결 | [Claude 설정](../.claude/settings.json)과 [Codex 설정](../.codex/hooks.json) → [공용 run.mjs](../scripts/hooks/run.mjs). `hook_event_name`으로 분기. Codex CLI는 `/hooks`에서 프로젝트 훅 신뢰 상태 확인. |
| 판정 규칙 | [project.mjs](../scripts/consistency/project.mjs)가 코드·라우트·디자인 수집 → [parse.mjs](../scripts/consistency/parse.mjs)가 소스 구조 추출 → [rules.mjs](../scripts/consistency/rules.mjs)가 판정. 오류는 CLI 종료 코드 1, 경고는 리뷰 대상. 변경 시 [위반·허용 사례](../scripts/consistency/rules.test.js)도 갱신. |
| 검사 범위 | [CLI](../scripts/check-consistency.mjs)의 전체 검사는 전체 소스, `--changed`는 develop 공통 조상 이후 변경과 미커밋 파일 및 파트 경계. 삭제 경로는 Stop에서 별도로 포함. |
| 디자인 기준 | [디자인 원본](../DESIGN.md) → [CSS 생성기](../scripts/gen-tokens.mjs) → [토큰 CSS](../src/styles/tokens.css). 새 기준은 원본에서 수정. [사용처 검사](../scripts/check-design-usage.mjs)는 대괄호 임의값·직접 색상·인라인 스타일 탐지. |
| 작업 절차 | [new-feature](../.agents/skills/new-feature/SKILL.md)는 계약·구현, [review](../.agents/skills/review/SKILL.md)는 코드 리뷰, [sync-api](../.agents/skills/sync-api/SKILL.md)는 백엔드 계약 차이, [design-sync](../.agents/skills/design-sync/SKILL.md)는 Stitch 토큰 변경을 담당. 원본은 `.agents/skills/`, Claude는 `.claude/skills` 링크로 사용. |
| 변경 이력 | 팀 컨텍스트·파트 범위(`d5fb4af`, `6599c42`, `418032d`) → 일관성 검사(`d44f4e8`) → Claude 훅(`c40704e`) → 공용 스킬(`c75887c`). 2026-12-13 작성 기준 두 도구의 공용 실행기는 미커밋 구현. [운영 가이드](HARNESS.md) · [리뷰 담당 경로](../.github/CODEOWNERS) |

</details>
