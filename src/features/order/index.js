// order: 구매 버튼의 주문 생성, 주문 만료(생성 후 1분)
// 바깥에 공개할 것만 여기서 export한다 (docs/ARCHITECTURE.md 3-4).
export { CHECKOUT_PHASE, getCheckoutPhase, getExpiresAt, parseExpiresAt } from './model/order.model'
export { default as OrderSummary } from './components/OrderSummary.vue'
export { default as OrderPaymentTimer } from './components/OrderPaymentTimer.vue'

// ── 구매(주문 만들기). 이벤트 상세 페이지(event 파트)는 아래 네 가지만 쓴다.
//
// PURCHASE_PHASE: { SCHEDULED: 'scheduled', OPEN: 'open', SOLD_OUT: 'soldOut', CLOSED: 'closed' }
//   구매 버튼의 이벤트 단계. event의 EVENT_PHASE(docs/ARCHITECTURE.md 3-1)와 같은 값이다.
//   event가 EVENT_PHASE를 내보내면 그것으로 바꾸고 이 상수는 지운다.
//
// OrderPurchaseButton (DESIGN.md "구매 버튼")
//   props: phase (String, required, PURCHASE_PHASE 값), openAt (Number, required, 오픈 시각 epoch ms),
//          price (Number, required, 원 단위, 서버 값 그대로), loading (Boolean, default false)
//   emits: ['submit'] (오픈이고 요청 중이 아닐 때만)
//
// useOrderPurchase() → { purchase, purchasing, errorMessage }
//   purchase({ eventId: string }): Promise<{ orderNo: string, expiresAt: number } | null>
//     POST /api/v1/orders { eventId }. eventId는 이벤트 API가 주는 UUID 그대로다.
//     실패하면 null을 돌려주고 errorMessage에 화면 문구를 둔다.
//     자동 재시도하지 않는다. 요청 중이거나 이미 성공했으면 다시 보내지 않는다 (AGENTS.md CRITICAL).
//     expiresAt은 주문 응답의 expiredAt, 오프셋이 없으면(지금 백엔드) 요청 직전 serverNow() + 1분이다.
//   purchasing: Ref<boolean>  요청 중이거나 성공한 뒤(이동 전)에 true. 구매 버튼의 loading에 넘긴다.
//   errorMessage: Ref<string | null>
//
// toCheckoutQuery(expiresAt: number) → { expiresAt: string }
//   체크아웃 주소의 쿼리. parseExpiresAt의 반대. 페이지가 이렇게 이동한다:
//   router.push({ name: 'checkout', params: { orderNo }, query: toCheckoutQuery(expiresAt) })
export { PURCHASE_PHASE, toCheckoutQuery } from './model/order.model'
export { useOrderPurchase } from './composables/useOrderPurchase'
export { default as OrderPurchaseButton } from './components/OrderPurchaseButton.vue'
