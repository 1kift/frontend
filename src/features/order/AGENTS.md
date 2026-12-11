# features/order: 주문 만들기와 결제 마감 시간

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 담당자 | 미정 (`docs/HARNESS.md` 5절 분담 표) |
| 고칠 수 있는 파일 | `src/features/order/`, `src/pages/OrderDevPage.vue`(개발 모드 전용), `src/mocks/handlers/order.js` (`CheckoutPage.vue`는 payment 파트의 페이지다), 그리고 `src/app/router/routes.js`·`dev-routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | 결제 화면에 쓰는 부분은 있다. 주문 만들기(구매 버튼) 계약을 올렸다: 응답 스키마, `index.js` 계약 주석, 가짜 응답. 구현은 `feature-order-purchase` |
| 쓰는 곳 | `pages/CheckoutPage.vue`, 이벤트 상세 페이지(event 파트, 구매 버튼), 개발 모드 전용 `pages/OrderDevPage.vue`(`/dev/order`) |
| 쓰는 백엔드 API | `POST /api/v1/orders { eventId: UUID }` → `{ orderNo, expiredAt }`. 합의한 모양이고 백엔드는 작업 예정이다 (`docs/API.md` 협의 3, 12) |
| 가짜 응답 | `src/mocks/handlers/order.js`. 아무 eventId나 주문이 만들어진다. `MOCK_ORDER_EVENT_ID`의 값으로 `expiredAt` 없음, 404, 409를 볼 수 있다 |

## 공개하는 것 (`index.js`)
| 이름 | 하는 일 |
|---|---|
| `getExpiresAt(orderedAt)` | 주문 시각(서버 기준 epoch ms) + 1분 = 결제 마감 시각 |
| `parseExpiresAt(value)` | 체크아웃 주소의 `?expiresAt=` 값 → epoch ms. 없거나 숫자가 아니면 `null` |
| `getCheckoutPhase({ expiresAt, now, paying })`, `CHECKOUT_PHASE` | 결제 화면 단계 `ready` / `paying` / `expired` |
| `OrderSummary` | 주문 내용 카드. props `orderName`, `totalAmount` |
| `OrderPaymentTimer` | 남은 결제 시간 캡슐. props `expiresAt`(모르면 `null`), `now` |
| (계약) `PURCHASE_PHASE`, `OrderPurchaseButton`, `useOrderPurchase()`, `toCheckoutQuery(expiresAt)` | 구매 버튼과 주문 만들기. 모양은 `index.js` 주석에 있다. 이벤트 상세 페이지는 이것만 쓴다 |

## 주의할 점
- 결제 마감 시각은 주문 응답의 `expiredAt`을 쓰고, 없거나 오프셋이 없으면 요청 직전 `serverNow() + 1분`을 쓴다 (ADR-013, 협의 12). 응답의 `expiredAt` 모양이 이상해도 실패로 보이게 하지 않는다: 주문은 이미 만들어졌으니 다시 누르면 주문이 두 번 생긴다. 진짜 만료 판단은 서버다: 결제 준비가 409면 만료다.
- 구매 버튼은 order의 컴포넌트로 만들고, 이벤트 상세 페이지가 event와 조합한다. 상태와 문구는 `DESIGN.md` "Kift 컴포넌트"의 구매 버튼을 따른다.
- 주문 요청은 자동 재시도하지 않고, 요청 중에는 구매 버튼을 막는다 (AGENTS.md CRITICAL).
- 지금 백엔드 주문 API는 아직 숫자 `eventId`·`productId`를 받는다. 프론트는 합의한 `{ eventId: UUID }`로 만들고, 실제 백엔드로는 백엔드 작업 뒤에 확인한다. 숫자 ID를 추측해서 보내지 않는다.
- 구매 버튼의 단계 상수는 event의 `EVENT_PHASE`를 써야 하지만 아직 없어서, 같은 값의 `PURCHASE_PHASE`를 임시로 둔다. event 담당자에게 `EVENT_PHASE`를 내보내 달라고 요청한다.
- `useOrderPurchase`와 컴포넌트는 router를 쓰지 않는다. 체크아웃으로 이동하는 것은 페이지가 한다.
- 서버가 오픈 시각, 재고, 중복 주문을 아직 검사하지 않는다 (협의 9). 화면에서 막는 것은 편의일 뿐 판단이 아니다.
