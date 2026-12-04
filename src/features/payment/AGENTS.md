# features/payment: PortOne 결제

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 담당자 | 미정 (`docs/HARNESS.md` 5절 분담 표) |
| 고칠 수 있는 파일 | `src/features/payment/`, `src/pages/CheckoutPage.vue`, `src/pages/PaymentResultPage.vue`, `src/mocks/handlers/payment.js`, 그리고 `src/app/router/routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | 결제 준비와 결제창 열기는 구현됐다. 결제 결과 확인은 시작 전 (백엔드 협의 6) |
| 쓰는 곳 | `pages/CheckoutPage.vue`. 결제 결과 `pages/PaymentResultPage.vue`는 시작 전 |
| 쓰는 백엔드 API | `POST /api/v1/payments` |
| 가짜 응답 | `src/mocks/handlers/payment.js` (`orderNo`가 `expired`면 409) |

## 공개하는 것 (`index.js`)
| 이름 | 하는 일 |
|---|---|
| `usePreparedPaymentQuery(orderNo)` | 결제 준비 정보(상품명, 금액, PortOne 값). 자동 재시도하지 않는다 |
| `usePaymentWindow()` | `{ opening, errorMessage, open(prepared, { redirectUrl }) }`. 여는 중에는 다시 열지 않는다 |
| `preparePaymentErrorMessage(error)` | 결제 준비 실패 → 화면 문구 |
| `PaymentPayButton` | 결제 버튼. props `totalAmount`, `loading`, `disabled` / emits `submit` |
| `PaymentSummary` | 최종 결제 금액. props `totalAmount`, `payMethod` |

## 주의할 점
- PortOne SDK는 이 폴더 안에서만 import한다 (`docs/ARCHITECTURE.md` 7절).
- PortOne에는 `POST /payments` 응답 값을 그대로 넘긴다. `storeId`, `channelKey`, 금액을 코드나 env에 쓰지 않는다 (AGENTS.md CRITICAL). `currency`는 `"KRW"` 그대로다 (SDK 0.2.x).
- 결제 준비는 POST지만 같은 주문이면 같은 결과(멱등)라서 화면에 들어올 때 한 번 부른다. 자동 재시도는 하지 않는다.
- 결제창이 성공을 돌려줘도 서버 확인 전에는 "결제 완료"라고 쓰지 않는다 (`docs/PRD.md` 문제 5). 확인 API가 아직 없다 (협의 6).
- 모바일에서는 결제창이 `redirectUrl`로 이동해서 `open()`이 끝나지 않을 수 있다. 결과는 결제 결과 페이지에서 받는다.
- 액세스 토큰이 10분이면 만료된다 (협의 8). 결제 중 401이 오면 다시 로그인 안내.
