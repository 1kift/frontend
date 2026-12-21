# features/order: 주문 만들기와 결제 마감 시간

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 고칠 수 있는 파일 | `src/features/order/`, `src/mocks/handlers/order.js`, 그리고 `src/app/router/routes.js`·`dev-routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. 이 파트의 페이지는 아직 없다 (체크아웃은 payment, 홈은 event 파트의 페이지다). **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | 결제 화면에 쓰는 부분, 구매 버튼·주문 만들기, 결제 전 확인 조회가 있다. 결제 전 확인은 아직 쓰는 화면이 없다: `CheckoutPage.vue`(payment 파트)에 연결해야 한다. 주문 요청은 이벤트 API의 UUID `eventId`를 보낸다 (백엔드 #35, #36). 2026-12-16에 실제 백엔드(`98ce1db`) API를 직접 불러 응답을 확인했다: 주문 성공, 오픈 전, 품절, 로그인 안 함, 결제 전 확인(결제 대기, 만료, 없는 주문), 만료 뒤 재고 복구, 내 주문 목록(빈 목록, 11건의 페이지 나누기, 결제 대기 → 만료, 다른 계정, 로그인 안 함). 화면에서는 홈 구매 → 체크아웃 → 내 상품 → `결제하기` → 체크아웃으로 이어지는 흐름을 눌러서 확인했다. 503과 실제 결제가 필요한 `PAID`·`REFUNDED`는 확인하지 않았다. 2026-12-20에 로컬 백엔드로 중복 주문을 홈에서 눌러 확인했다: 결제를 기다리는 주문으로 돌아가기(남은 시간 유지), 기한이 막 지난 주문의 안내, 정리된 뒤 새 주문. 이미 결제한 이벤트(`PAID`)는 가짜 응답으로만 확인했다 |
| 쓰는 곳 | `pages/CheckoutPage.vue`(payment 파트), `pages/EventListPage.vue`(event 파트의 홈, 구매 버튼), `pages/MyProductsPage.vue`(product 파트, 내 주문 목록) |
| 쓰는 백엔드 API | `POST /api/v1/orders { eventId: UUID }` → `{ orderNo, status, totalPrice, expiredAt }`. 이 중 `orderNo`와 `expiredAt`만 읽는다. 이미 주문한 이벤트면 409 `ALREADY_ORDERED`와 기존 주문이 오고, `ApiError`의 `data`에 `{ orderNo, status, payable }`로 담는다. `GET /api/v1/orders?page=&size=10` → 내 주문 목록 (`expiredAt`은 `serverTime`이 없어서 내보내지 않는다). `GET /api/v1/orders/{orderNo}/checkout` → `OrderCheckout` (`docs/API.md` "주문"). 이 응답의 `orderedAt`, `unitPrice`, `quantity`, `buyer`는 쓰는 화면이 없어서 내보내지 않는다 |
| 가짜 응답 | `src/mocks/handlers/order.js`. 아무 UUID나 주문이 만들어지고, `MOCK_EVENT_ID` 값으로 없는 이벤트·판매 시간 아님·품절·요청 몰림·이미 결제함·기한이 지났지만 정리 전을 볼 수 있다. 같은 이벤트에 1분 안에 또 주문하면 409 `ALREADY_ORDERED`라서, 테스트에서 새 주문이 필요하면 `crypto.randomUUID()`를 쓴다. UUID가 아니면 400. 결제 전 확인은 아무 주문 번호나 처음 만들거나 조회한 때부터 1분 동안 결제할 수 있고, `MOCK_ORDER_NO` 값으로 만료·결제 완료·환불·결제창을 연 적 있음·없는 주문을 볼 수 있다. 내 주문 목록에는 이번에 만들거나 조회한 주문과 만료·결제 완료·환불 주문이 하나씩 있다 |

## 공개하는 것 (`index.js`)
| 이름 | 하는 일 |
|---|---|
| `getExpiresAt(orderedAt)` | 주문 시각(서버 기준 epoch ms) + 1분 = 결제 마감 시각 |
| `parseExpiresAt(value)` | 체크아웃 주소의 `?expiresAt=` 값 → epoch ms. 없거나 숫자가 아니면 `null` |
| `getCheckoutPhase({ expiresAt, now, paying })`, `CHECKOUT_PHASE` | 결제 화면 단계 `ready` / `paying` / `expired` |
| `OrderSummary` | 주문 내용 카드. props `orderName`, `totalAmount` |
| `OrderPaymentTimer` | 남은 결제 시간 캡슐. props `expiresAt`(모르면 `null`), `now` |
| `useOrderCheckoutQuery(orderNo)` | 결제 전 확인 조회. `data`는 `{ orderNo, productName, totalAmount, status, payable, expiresAt, pendingPaymentId }`. 401·404는 다시 부르지 않는다 |
| `ORDER_STATUS` | 서버가 계산한 주문 상태 `AWAITING_PAYMENT` / `PAID` / `EXPIRED` / `REFUNDED` |
| `orderCheckoutErrorMessage(error)` | 결제 전 확인 실패 → 화면 문구 |
| `useOrderListQuery()` | 내 주문 목록 (무한 조회, 최신순). `data`는 `{ orderNo, productName, quantity, totalAmount, status, payable, orderedAt }` 배열. 결제할 수 있는 주문이 있는 동안 10초마다 다시 불러온다 |
| `OrderList` | 내 주문 목록. props `orders` / emits `select`(결제하기를 누른 주문의 `orderNo`) |
| `orderListErrorMessage(error)` | 내 주문 목록 실패 → 화면 문구 |
| `OrderPurchaseButton` | 구매 버튼. props `phase`(event의 `EVENT_PHASE` 값), `openAt`, `price`, `loading` / emits `submit` (오픈이고 요청 중이 아닐 때만) |
| `useOrderPurchase()` | `{ purchase({ eventId }), purchasing, errorMessage }`. `eventId`는 이벤트 API의 UUID 문자열이다. `purchase`는 `{ orderNo, expiresAt }` 또는 실패 시 `null`. 결제를 기다리는 주문이 이미 있으면 그 주문을 돌려준다(남은 시간을 확인하지 못하면 `expiresAt`이 `null`). 성공 뒤에도 `purchasing`은 `true`로 남는다 |
| `toCheckoutQuery(expiresAt)` | 체크아웃 주소 쿼리 `{ expiresAt }`. `null`이면 빈 쿼리. 페이지가 `router.push({ name: 'checkout', params: { orderNo }, query })`로 이동한다 |

## 주의할 점
- 주문 API는 이벤트 API(`/events`, `/events/upcoming`)가 주는 UUID `eventId`만 받는다. 상품과 금액은 서버가 정하므로 보내지 않는다.
- 결제 마감 시각은 주문 응답의 `expiredAt`을 쓰고, 없거나 오프셋이 없으면(지금 백엔드) 요청 직전 `serverNow() + 1분`을 쓴다 (ADR-013, 협의 12). 응답의 `expiredAt` 모양이 이상해도 실패로 보이게 하지 않는다: 주문은 이미 만들어졌고 1분이 지나가는데, 오류로 보이면 결제하러 가지 못한다. 진짜 만료 판단은 서버다: 결제 준비가 409면 만료다.
- 결제 전 확인의 `expiresAt`은 서버가 같이 준 `expiredAt - serverTime`(남은 시간)을 `serverNow()` 기준으로 옮긴 값이다. 그래서 서버 타임존(협의 5)이나 기기 시계(협의 4)가 틀려도 남은 시간이 맞는다. 응답의 절대 시각을 그대로 쓰지 않는다.
- 결제 버튼은 `payable`이 `true`일 때만 보여 준다. `payable`은 조회한 순간의 값이라서, 화면을 켜 둔 채 시간이 지나는 것은 `getCheckoutPhase`로 함께 본다. `pendingPaymentId`가 있으면 결제하기 전에 결제 확인(`/payments/complete`)부터 한다.
- 로그아웃해도 vue-query 캐시는 비워지지 않는다. 내 주문 목록은 `gcTime: 0`으로 화면을 떠날 때 버려서, 같은 탭에서 다음에 로그인한 사람에게 보이지 않게 한다.
- 구매 버튼은 order의 컴포넌트로 만들고, 홈(`EventListPage.vue`)이 event와 조합한다. 단계 상수는 event의 `EVENT_PHASE`를 쓴다 (order가 event를 import한다. 반대로는 하지 않는다). 상태와 문구는 `DESIGN.md` "Kift 컴포넌트"의 구매 버튼을 따른다.
- 주문 요청은 자동 재시도하지 않고, 요청 중에는 구매 버튼을 막는다 (AGENTS.md CRITICAL).
- 품절(`OUT_OF_STOCK`)은 끝이 아닐 수 있다. 결제하지 않은 주문이 만료되면 서버가 재고를 되돌린다 (`docs/API.md` "주문"). 그래서 구매 버튼은 `모두 결제 중이에요`와 `모두 팔렸어요`를 나눈다 (ADR-022).
- `useOrderPurchase`와 컴포넌트는 router를 쓰지 않는다. 체크아웃으로 이동하는 것은 페이지가 한다.
- 오픈 시각, 재고, 중복 주문은 서버가 검사한다 (`EVENT_NOT_OPEN`, `OUT_OF_STOCK`, `ALREADY_ORDERED`). 화면에서 막는 것은 편의일 뿐 판단이 아니다.
- 한 계정은 한 이벤트에 유효한 주문을 하나만 가질 수 있다. 결제 화면에서 뒤로 나온 사람이 다시 구매를 누르면 `ALREADY_ORDERED`가 오는데, 기존 주문이 `payable`이면 오류가 아니라 그 주문의 결제로 보낸다. 이때 마감 시각에 새로 1분을 주지 않고 결제 전 확인으로 남은 시간을 알아낸다. 이어 갈 수 없으면(`PAID`, `EXPIRED`, 정보 없음) 문구로 안내한다.
