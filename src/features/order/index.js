// order: 구매 버튼의 주문 생성, 주문 만료(생성 후 1분)
// 바깥에 공개할 것만 여기서 export한다 (docs/ARCHITECTURE.md 3-4).
export { CHECKOUT_PHASE, getCheckoutPhase, getExpiresAt, parseExpiresAt } from './model/order.model'
export { default as OrderSummary } from './components/OrderSummary.vue'
export { default as OrderPaymentTimer } from './components/OrderPaymentTimer.vue'

// ── 결제 전 확인. 체크아웃 페이지(payment 파트)가 쓴다.
//
// useOrderCheckoutQuery(orderNo) → vue-query 결과. GET /api/v1/orders/{orderNo}/checkout
//   data: { orderNo: string, productName: string | null, totalAmount: number, status: ORDER_STATUS 값,
//           payable: boolean, expiresAt: number, pendingPaymentId: string | null }
//   expiresAt은 useServerNow()·serverNow()와 비교하는 epoch ms다. getCheckoutPhase와 OrderPaymentTimer에 그대로 넘긴다.
//   만료되거나 이미 결제된 주문도 data로 온다. 결제 버튼은 payable이 true일 때만 보여 준다.
//   pendingPaymentId가 있으면 결제하기 전에 결제 확인(/payments/complete)부터 한다 (이미 결제됐을 수 있다).
//
// orderCheckoutErrorMessage(error) → 불러오지 못했을 때의 화면 문구
export { ORDER_STATUS, orderCheckoutErrorMessage } from './model/order.model'
export { useOrderCheckoutQuery } from './api/order.queries'

// ── 내 주문 목록. 내 상품 페이지(product 파트)가 쓴다.
//
// useOrderListQuery() → vue-query 무한 조회 결과. GET /api/v1/orders (로그인 필요, 최신순)
//   data: { orderNo: string, productName: string | null, quantity: number, totalAmount: number,
//           status: ORDER_STATUS 값, payable: boolean, orderedAt: number }[]
//   결제할 수 있는 주문이 있는 동안 10초마다 다시 불러오고, 화면을 떠나면 캐시에 남기지 않는다.
//
// OrderList
//   props: orders (Array, required, 위 data)
//   emits: ['select'] (결제하기를 누른 주문의 orderNo). 체크아웃으로 이동하는 것은 페이지가 한다.
//
// orderListErrorMessage(error) → 불러오지 못했을 때의 화면 문구
export { orderListErrorMessage } from './model/order.model'
export { useOrderListQuery } from './api/order.queries'
export { default as OrderList } from './components/OrderList.vue'

// ── 구매(주문 만들기). 홈(event 파트)은 아래 세 가지만 쓴다.
//
// OrderPurchaseButton (DESIGN.md "구매 버튼")
//   props: phase (String, required, event의 EVENT_PHASE 값), openAt (Number, required, 오픈 시각 epoch ms),
//          price (Number, required, 원 단위, 서버 값 그대로), loading (Boolean, default false)
//   emits: ['submit'] (오픈이고 요청 중이 아닐 때만)
//
// useOrderPurchase() → { purchase, purchasing, errorMessage }
//   purchase({ eventId: string }): Promise<{ orderNo: string, expiresAt: number | null } | null>
//     POST /api/v1/orders { eventId }. eventId는 이벤트 API가 주는 UUID 그대로다.
//     결제를 기다리는 주문이 이미 있으면 새로 만든 것처럼 그 주문을 돌려준다. 남은 시간을 확인하지 못했을 때만 expiresAt이 null이다.
//     실패하면 null을 돌려주고 errorMessage에 화면 문구를 둔다.
//     자동 재시도하지 않는다. 요청 중이거나 이미 성공했으면 다시 보내지 않는다 (AGENTS.md CRITICAL).
//     expiresAt은 주문 응답의 expiredAt, 오프셋이 없으면(지금 백엔드) 요청 직전 serverNow() + 1분이다.
//   purchasing: Ref<boolean>  요청 중이거나 성공한 뒤(이동 전)에 true. 구매 버튼의 loading에 넘긴다.
//   errorMessage: Ref<string | null>
//   outOfStock: Ref<boolean>  남은 수량이 없어서 실패했으면 true. 페이지가 수량을 다시 불러온다.
//   clearError(): errorMessage와 outOfStock을 지운다
//
// toCheckoutQuery(expiresAt: number | null) → { expiresAt: string } (null이면 {})
//   체크아웃 주소의 쿼리. parseExpiresAt의 반대. 페이지가 이렇게 이동한다:
//   router.push({ name: 'checkout', params: { orderNo }, query: toCheckoutQuery(expiresAt) })
export { toCheckoutQuery } from './model/order.model'
export { useOrderPurchase } from './composables/useOrderPurchase'
export { default as OrderPurchaseButton } from './components/OrderPurchaseButton.vue'
