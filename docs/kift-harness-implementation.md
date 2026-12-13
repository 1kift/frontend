# Kift 프론트엔드 하네스 · 기능 개발 순서

사람이 읽는 예시다. 규칙과 절차는 원본을 따른다: 읽을 문서는 [AGENTS.md](../AGENTS.md) 문서 지도, 구현 순서는 [new-feature 스킬](../.agents/skills/new-feature/SKILL.md), 훅과 CI가 언제 무엇을 보는지는 [HARNESS.md](HARNESS.md) 6절. 여기에는 그 원본에 없는 것만 둔다: 코딩 전에 사람끼리 정할 것과, 주문 버튼에 실제로 적용한 코드.

## 1. 코딩 전에 결정할 것

| 결정 | 합의할 내용 |
|---|---|
| 담당과 범위 | 담당 파트·페이지·수정 파일 목록 ([AGENTS.md](../AGENTS.md) "작업 분담"). 공용 변경이 필요하면 별도 PR과 그 담당을 먼저 정한다. |
| 사용자 동작 | 진입 조건 → 사용자 입력 → 성공 결과. 요청 중·빈 결과·실패·재시도·만료 때의 화면과 허용할 동작. |
| API 계약 | 메서드·경로·권한, 요청 필드, 응답 필드와 필수·null 여부, 에러 코드. 미정인 요구사항이나 실제 API와의 차이는 담당자와 합의. |
| 값의 형식 | [ARCHITECTURE.md](ARCHITECTURE.md) 3-1의 도메인 타입. 숫자 ID를 요구하는 기존 API 등 예외는 해당 API 계약에서 확인. |
| 파트 간 계약 | 다른 파트가 사용할 함수·컴포넌트 이름, 인자·반환값, props·emits, 계약을 검토할 담당자. |
| 상태의 기준 | 금액·재고·구매 가능 여부는 서버 응답. 서버 데이터는 Vue Query, 전역 클라이언트 상태는 Pinia, 화면 안의 입력·로딩 상태는 ref 또는 composable. |
| 재사용 | 기존 공용 HTTP 클라이언트·시계·포맷 함수·UI 확인 (`npm run consistency:context`). 새 공용 컴포넌트·토큰·라이브러리가 필요하면 공용 변경 범위와 담당을 먼저 결정. |

정한 것은 대화에만 두지 않고 [ADR.md](ADR.md)나 기능 폴더 `AGENTS.md`에, 정하지 못한 것은 [PRD.md](PRD.md) "미정"에 적는다 (ADR-012).

## 2. 주문 버튼에 적용한 실제 코드

계약 PR → 소비하는 파트의 리뷰 → 구현 PR 순서로 만든 주문 버튼에서, 판단이 필요했던 곳과 그 답이 있는 코드다.

| 판단 | 소스에서 확인할 동작 |
|---|---|
| 같은 구매를 두 번 누르면? | 버튼의 `:disabled="!open \|\| loading"` → `purchase()`의 `purchasing` 재진입 검사 → mutation의 `retry: 0`. 성공 후 페이지 이동까지 잠금 유지, 실패 시 해제. [버튼](../src/features/order/components/OrderPurchaseButton.vue) · [composable](../src/features/order/composables/useOrderPurchase.js) · [mutation](../src/features/order/api/order.queries.js) |
| 주문 응답에 마감 시각이 없으면? | 응답의 유효한 `expiredAt`을 epoch ms의 `expiresAt`으로 변환. 없거나 형식이 잘못되면 `null`. 화면은 요청 직전 `serverNow() + 60초`를 대체값으로 사용. 최종 결제 가능 여부는 서버 응답 기준. [스키마](../src/features/order/api/order.schema.js) · [모델](../src/features/order/model/order.model.js) |
| 마감 정각에는? | 페이지의 `useServerNow()` → 타이머의 `now` prop → `Math.max(0, expiresAt - now)`. 마감 1ms 전·정각·1ms 후의 결과는 각각 1·0·0ms. 서버 오프셋 초기값은 0. [체크아웃](../src/pages/CheckoutPage.vue) · [타이머](../src/features/order/components/OrderPaymentTimer.vue) · [공용 시계](../src/shared/lib/server-time.js) |
| 버튼에 유효한 글자 토큰을 썼는데 경고가 나면? | `button-primary` 지정 토큰은 `label-numeric`. 결제 결과 페이지의 `label-badge`와 대조. `design:check`는 생성 CSS와 임의값을, `consistency`는 컴포넌트별 토큰 선택을 확인. [디자인 기준](../DESIGN.md) · [결제 결과 페이지](../src/pages/PaymentResultPage.vue) · [규칙](../scripts/consistency/rules.mjs) |

커밋 단계의 스테이징을 직접 실험해 보려면 [HTML 가이드](kift-harness.html)를 연다. Lefthook(`pre-commit`, `commit-msg`)은 도입 예정이다 ([FOUNDATION.md](FOUNDATION.md) 2).
