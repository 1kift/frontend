# features/payment: PortOne 결제

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 담당자 | 미정 (`docs/HARNESS.md` 5절 분담 표) |
| 고칠 수 있는 파일 | `src/features/payment/`, `src/pages/CheckoutPage.vue`, `src/pages/PaymentResultPage.vue`, `src/mocks/handlers/payment.js`, 그리고 `src/app/router/routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | 주문 조회, 기존 결제 확인, 결제 준비, 결제창 열기, 결제 결과(서버 확인)가 있다. 결제창을 닫을 때의 PG 오류(`FAILURE_TYPE_PG`)도 결과 화면에서 서버로 보낸다. 기존 결제창 열기는 실제 백엔드로 확인했다. 주문 조회, 재결제, 결제창 닫힘 흐름은 MSW와 모의 결제창으로 검증했다. 미결제를 바로 실패로 바꾸는 처리(`READY` → `FAILED`)에는 백엔드 변경이 필요하다 |
| 쓰는 곳 | `pages/CheckoutPage.vue`, `pages/PaymentResultPage.vue` |
| 쓰는 백엔드 API | order의 `useOrderCheckoutQuery`로 `GET /api/v1/orders/{orderNo}/checkout` 조회, `POST /api/v1/payments { orderNo }` → 결제 준비 정보 + `buyer`, `POST /api/v1/payments/complete { paymentId, code? }` → `{ paymentId, orderNo, status: READY\|PAID\|FAILED\|CANCELLED }` (협의 6·14). 선택 필드 `code`는 백엔드와 함께 반영해야 한다 (협의 17) |
| 가짜 응답 | `src/mocks/handlers/payment.js`. 결제 준비는 `orderNo`가 `expired`면 409. 결제 확인은 기본 PAID, PG 오류가 오면 FAILED를 준다. `MOCK_PAYMENT_ID`로 READY·CANCELLED·404·502를 볼 수 있다. 결과 화면은 `/payments/result?paymentId=<값>`으로 바로 연다 (가짜 상점 값으로는 PortOne 결제창이 열리지 않는다) |

## 공개하는 것 (`index.js`)
| 이름 | 하는 일 |
|---|---|
| `useCheckoutPayment(orderNo)` | 체크아웃 화면의 `{ now, expiresAt, prepared, paying, stoppedMessage, errorMessage, canRetry, retry, pay }`. `retry()`는 주문부터 다시 확인한다. `pay(redirectUrl)`은 결과 화면에 넘길 `{ paymentId, code? }` 또는 `null`을 돌려준다 |
| `usePreparedPaymentQuery(orderNo)` | 결제 준비 정보(상품명, 금액, PortOne 값). 자동 재시도하지 않는다 |
| `usePaymentWindow()` | `{ opening, errorMessage, open(prepared, { redirectUrl }) }`. 성공 또는 PG 오류이면 `open`은 `{ paymentId, code }`를 돌려준다. 결제 번호가 다르거나 응답이 없으면 `null`이다 |
| `preparePaymentErrorMessage(error)` | 결제 준비 실패 → 화면 문구 |
| `PaymentPayButton` | 결제 버튼. props `totalAmount`, `loading`, `disabled` / emits `submit` |
| `PaymentSummary` | 최종 결제 금액. props `totalAmount`, `payMethod` |
| `usePaymentResult(query, windowResult?)`, `PAYMENT_RESULT_PHASE` | 결제 결과 화면. `{ phase, errorMessage, orderNo, retry }`. 단계 `confirming` / `paid` / `retryable` / `refunded` / `notFound` / `unknown` |
| `PaymentResult` | 결제 결과 카드. props `phase`, `orderNo`, `errorMessage` / emits `retry` / 슬롯 `actions`(페이지의 링크) |

## 주의할 점
- PortOne SDK는 이 폴더 안에서만 import한다 (`docs/ARCHITECTURE.md` 7절).
- PortOne 채널이 KG이니시스라서 구매자 이름·휴대폰·이메일이 없으면 결제창이 열리지 않는다. 결제 준비 응답의 `buyer: { name, phone, email }`를 PortOne `customer: { fullName, phoneNumber, email }`로 바꿔 넘기고, 화면에 보여 주거나 저장하지 않는다 (API 협의 14, 백엔드 작업 중).
- PortOne에는 `POST /payments` 응답 값을 그대로 넘긴다. `storeId`, `channelKey`, 금액을 코드나 env에 쓰지 않는다 (AGENTS.md CRITICAL). `currency`는 `"KRW"` 그대로다 (SDK 0.2.x).
- 체크아웃 진입과 "다시 확인" 때 주문부터 조회한다. `payable`인 결제 대기 주문만 진행한다. 마감 시각은 주문 조회의 `expiredAt`과 `serverTime`으로 보정한 값을 쓴다. 주소의 `expiresAt`은 판단에 쓰지 않는다.
- `pendingPaymentId`가 있으면 먼저 서버에 확인한다. 같은 주문과 결제 번호에 대해 `READY` 또는 `FAILED`를 확인했을 때만 다시 준비한다. 결제창에는 항상 새로 받은 준비 응답을 쓴다.
- 결제 준비·확인 캐시는 로그인 세션별로 구분하고 화면을 떠나면 버린다. `FAILED` 뒤에는 새 번호를 받아야 해서 이전 준비 정보를 다시 쓰지 않는다. 두 POST 모두 자동으로 재시도하지 않는다.
- 결제창이 응답 없이 끝나거나, 응답의 결제 번호가 준비한 번호와 다르거나, `FAILURE_TYPE_PG`가 아닌 오류(`FAILURE_TYPE_SDK` 등)면 결과 화면으로 가지 않고 체크아웃에서 "다시 확인"을 안내한다.
- 결제창이 성공을 돌려줘도 서버 확인 전에는 "결제 완료"라고 쓰지 않는다 (`docs/PRD.md` 문제 5). 완료는 `/payments/complete`가 `PAID`라고 할 때만이다.
- 결제 결과 주소에 PortOne이 붙이는 `code`·`message`는 읽지 않는다. 주소는 누구나 바꿀 수 있어서, 문구는 단계마다 코드로 정한다.
- 결제 확인도 자동 재시도하지 않는다. 사람이 "다시 확인"을 누를 때만 다시 묻는다. 확인하지 못했을 때 다시 결제하라고 하지 않는다 (이미 결제됐을 수 있다).
- 결제 시간(1분)이 지난 뒤에 결제가 끝나거나 금액이 주문과 다르면, 백엔드가 PortOne에서 환불하고 `CANCELLED`를 준다. 화면은 `refunded` 단계로 "결제가 취소됐어요"와 환불 안내를 보여 주고, 다시 결제하라고 하지 않는다.
- 결과 화면의 "다시 결제하기"는 체크아웃에서 마감 시각을 새로 조회한다. 조회 후 결제 준비가 409로 거절되면 내 상품에서 확인하도록 안내한다.
- 서버가 PortOne 조회에 실패하면 502(`INTERNAL_ERROR`)다. "확인하지 못했어요"와 "다시 확인"을 보여 준다.
- 로컬 백엔드(IntelliJ `ApiApplication`)에 환경 변수 `PORTONE_API_SECRET`이 없어도 서버는 켜지지만, 결제 확인·환불이 모두 502로 실패하고 주문이 `PAID`가 되지 않는다 (DB도 되돌려진다). localhost에는 웹훅이 오지 않아서 로컬에서는 `/payments/complete`가 결제를 반영하는 유일한 길이다. 2026-12-21에 실행 중인 서버에 이 값이 없는 것을 확인했다.
- 주문 조회가 401·404가 아닌 오류로 계속 실패하면 결제로 넘어가지 않고 "다시 확인"을 안내한다 (ADR-022). 결제 가능 여부와 이전 결제를 모른 채 결제창을 열지 않는다.
- 체크아웃은 결제창이 성공 또는 `FAILURE_TYPE_PG`를 돌려주면 결과 화면으로 `replace`하고, 넘어가기 전까지 결제 버튼을 잠근다. 결제 번호가 일치할 때만 라우터의 history state로 받은 오류 코드를 서버에 전달한다.
- `FAILURE_TYPE_PG`는 창을 닫을 때도 온다 (`message: "사용자가 결제를 취소하였습니다."`). 서버는 PortOne에서 미결제를 확인한 경우에만 이 신호로 `READY`를 `FAILED`로 바꾼다. 주문은 그대로 둔다. 지금 백엔드(`77d0461`)는 `code`를 읽지 않아 `READY`로 남고, 다시 결제하면 같은 번호로 연다.
- 모바일에서는 결제창이 `redirectUrl`로 이동해서 `open()`이 끝나지 않을 수 있다. 결과는 결제 결과 페이지에서 받는다.
- 액세스 토큰이 10분이면 만료된다 (협의 8). 결제 중 401이 오면 다시 로그인 안내.
