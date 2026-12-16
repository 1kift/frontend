# features/product: 내 상품

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 고칠 수 있는 파일 | `src/features/product/`, `src/pages/MyProductsPage.vue`, `src/mocks/handlers/product.js`, 그리고 `src/app/router/routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | `pages/MyProductsPage.vue`가 order의 주문 내역을 보여 준다. 이 폴더의 코드는 아직 없다: 구매한 기프티콘(쿠폰 번호 등)을 주는 백엔드 API와 엔티티가 없다 (협의 7). 2026-12-16에 실제 백엔드(`98ce1db`)에 붙여 화면에서 주문 내역, `더 보기`, `결제하기` → 체크아웃 이동을 확인했다 |
| 쓰는 곳 | 없음 (`index.js`가 공개하는 것이 없다) |
| 쓰는 백엔드 API | 없음. 페이지의 주문 내역은 order의 `useOrderListQuery`가 부른다 |
| 가짜 응답 | 없음. 주문 내역은 `src/mocks/handlers/order.js` |

## 주의할 점
- 백엔드 API가 생기기 전에는 응답 모양을 추측해서 schema나 가짜 응답을 만들지 않는다. 필요한 모양을 `docs/API.md` 협의 7에 제안으로 적고 백엔드와 정한다.
- 상품은 결제가 서버에서 확인된 주문으로만 생긴다 (협의 6). 결제창 결과만 보고 상품을 보여 주지 않는다.
