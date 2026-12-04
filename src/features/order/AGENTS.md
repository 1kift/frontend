# features/order: 주문 만들기와 결제 마감 시간

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 담당자 | 미정 (`docs/HARNESS.md` 5절 분담 표) |
| 고칠 수 있는 파일 | `src/features/order/`, `src/mocks/handlers/order.js` (`CheckoutPage.vue`는 payment 파트의 페이지다), 그리고 `src/app/router/routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | 결제 화면에 쓰는 부분만 있다. 주문 만들기(구매 버튼)는 시작 전 (백엔드 협의 3) |
| 쓰는 곳 | `pages/CheckoutPage.vue` |
| 쓰는 백엔드 API | `POST /api/v1/orders` (아직 호출하지 않음) |
| 가짜 응답 | 없음. 주문 API를 쓰기 시작하면 `src/mocks/handlers/order.js` |

## 공개하는 것 (`index.js`)
| 이름 | 하는 일 |
|---|---|
| `getExpiresAt(orderedAt)` | 주문 시각(서버 기준 epoch ms) + 1분 = 결제 마감 시각 |
| `parseExpiresAt(value)` | 체크아웃 주소의 `?expiresAt=` 값 → epoch ms. 없거나 숫자가 아니면 `null` |
| `getCheckoutPhase({ expiresAt, now, paying })`, `CHECKOUT_PHASE` | 결제 화면 단계 `ready` / `paying` / `expired` |
| `OrderSummary` | 주문 내용 카드. props `orderName`, `totalAmount` |
| `OrderPaymentTimer` | 남은 결제 시간 캡슐. props `expiresAt`(모르면 `null`), `now` |

## 주의할 점
- 결제 마감 시각은 백엔드가 아직 주지 않아서, 주문을 만든 화면이 계산해 주소로 넘긴다 (ADR-013, 협의 12). 진짜 만료 판단은 서버다: 결제 준비가 409면 만료다.
- 구매 버튼은 order의 컴포넌트로 만들고, 이벤트 상세 페이지가 event와 조합한다. 상태와 문구는 `DESIGN.md` "Kift 컴포넌트"의 구매 버튼을 따른다.
- 주문 요청은 자동 재시도하지 않고, 요청 중에는 구매 버튼을 막는다 (AGENTS.md CRITICAL).
- 백엔드 주문 API는 숫자 `eventId`·`productId`를 요구하지만 공개 API에는 그런 값이 없다. 값을 추측해서 맞추지 말고 협의 3이 풀릴 때까지 기다린다.
- 서버가 오픈 시각, 재고, 중복 주문을 아직 검사하지 않는다 (협의 9). 화면에서 막는 것은 편의일 뿐 판단이 아니다.
