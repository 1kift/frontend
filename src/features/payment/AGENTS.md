# features/payment: PortOne 결제

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 담당자 | 미정 (`docs/HARNESS.md` 5절 분담 표) |
| 고칠 수 있는 파일 | `src/features/payment/`, `src/pages/CheckoutPage.vue`, `src/pages/PaymentResultPage.vue`, `src/mocks/handlers/payment.js`, 그리고 `src/app/router/routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | 결제 준비, 결제창 열기, 결제 결과(서버 확인)가 있다. 실제 백엔드로 결제창이 열리는 것까지 확인했다 |
| 쓰는 곳 | `pages/CheckoutPage.vue`, `pages/PaymentResultPage.vue` |
| 쓰는 백엔드 API | `POST /api/v1/payments { orderNo }` → 결제 준비 정보 + `buyer`, `POST /api/v1/payments/complete { paymentId }` → `{ paymentId, orderNo, status: READY\|PAID\|FAILED\|CANCELLED }` (지금 백엔드 그대로, 협의 6·14) |
| 가짜 응답 | `src/mocks/handlers/payment.js`. 결제 준비는 `orderNo`가 `expired`면 409. 결제 확인은 아무 paymentId나 PAID이고, `MOCK_PAYMENT_ID` 값으로 READY·CANCELLED·404·502를 볼 수 있다. 결과 화면은 `/payments/result?paymentId=<값>`으로 바로 연다 (가짜 상점 값으로는 PortOne 결제창이 열리지 않는다) |

## 공개하는 것 (`index.js`)
| 이름 | 하는 일 |
|---|---|
| `usePreparedPaymentQuery(orderNo)` | 결제 준비 정보(상품명, 금액, PortOne 값). 자동 재시도하지 않는다 |
| `usePaymentWindow()` | `{ opening, errorMessage, open(prepared, { redirectUrl }) }`. 여는 중에는 다시 열지 않는다 |
| `preparePaymentErrorMessage(error)` | 결제 준비 실패 → 화면 문구 |
| `PaymentPayButton` | 결제 버튼. props `totalAmount`, `loading`, `disabled` / emits `submit` |
| `PaymentSummary` | 최종 결제 금액. props `totalAmount`, `payMethod` |
| `usePaymentResult(query)`, `PAYMENT_RESULT_PHASE` | 결제 결과 화면. `{ phase, errorMessage, orderNo, retry }`. 단계 `confirming` / `paid` / `retryable` / `refunded` / `notFound` / `unknown` |
| `PaymentResult` | 결제 결과 카드. props `phase`, `orderNo`, `errorMessage` / emits `retry` / 슬롯 `actions`(페이지의 링크) |

## 주의할 점
- PortOne SDK는 이 폴더 안에서만 import한다 (`docs/ARCHITECTURE.md` 7절).
- PortOne 채널이 KG이니시스라서 구매자 이름·휴대폰·이메일이 없으면 결제창이 열리지 않는다. 결제 준비 응답의 `buyer: { name, phone, email }`를 PortOne `customer: { fullName, phoneNumber, email }`로 바꿔 넘기고, 화면에 보여 주거나 저장하지 않는다 (API 협의 14, 백엔드 작업 중).
- PortOne에는 `POST /payments` 응답 값을 그대로 넘긴다. `storeId`, `channelKey`, 금액을 코드나 env에 쓰지 않는다 (AGENTS.md CRITICAL). `currency`는 `"KRW"` 그대로다 (SDK 0.2.x).
- 결제 준비는 POST지만 같은 주문이면 같은 결과(멱등)라서 화면에 들어올 때 한 번 부른다. 자동 재시도는 하지 않는다.
- 결제창이 성공을 돌려줘도 서버 확인 전에는 "결제 완료"라고 쓰지 않는다 (`docs/PRD.md` 문제 5). 완료는 `/payments/complete`가 `PAID`라고 할 때만이다.
- 결제 결과 주소에 PortOne이 붙이는 `code`·`message`는 읽지 않는다. 주소는 누구나 바꿀 수 있어서, 문구는 단계마다 코드로 정한다.
- 결제 확인도 자동 재시도하지 않는다. 사람이 "다시 확인"을 누를 때만 다시 묻는다. 확인하지 못했을 때 다시 결제하라고 하지 않는다 (이미 결제됐을 수 있다).
- 결제 시간(1분)이 지난 뒤에 결제가 끝나거나 금액이 주문과 다르면, 백엔드가 PortOne에서 환불하고 `CANCELLED`를 준다. 화면은 `refunded` 단계로 "결제가 취소됐어요"와 환불 안내를 보여 주고, 다시 결제하라고 하지 않는다.
- 결제 확인 응답에는 결제 마감 시각이 없다. 그래서 결과 화면은 만료를 판단하지 않고, "다시 결제하기"로 돌아간 체크아웃의 결제 준비가 409로 알린다.
- 서버가 PortOne 조회에 실패하면 502(`INTERNAL_ERROR`)다. "확인하지 못했어요"와 "다시 확인"을 보여 준다.
- 체크아웃의 남은 결제 시간은 order의 `useOrderCheckoutQuery`가 준 `expiresAt`을 쓴다. 응답이 없을 때만 주소의 `?expiresAt=`을 쓴다 (ADR-013). 이 조회가 실패해도 결제는 막지 않는다: 만료는 결제 준비의 409가 알린다.
- 체크아웃은 결제창이 성공을 돌려주면 결과 화면으로 `replace`하고, 넘어가기 전까지 결제 버튼을 잠근다.
- 모바일에서는 결제창이 `redirectUrl`로 이동해서 `open()`이 끝나지 않을 수 있다. 결과는 결제 결과 페이지에서 받는다.
- 액세스 토큰이 10분이면 만료된다 (협의 8). 결제 중 401이 오면 다시 로그인 안내.
