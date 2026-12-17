# features/product: 내 상품

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 고칠 수 있는 파일 | `src/features/product/`, `src/pages/MyProductsPage.vue`, `src/mocks/handlers/product.js`, 그리고 `src/app/router/routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | `pages/MyProductsPage.vue`가 order의 주문 내역과 기프티콘 전달 안내를 보여 준다. 이 폴더의 코드는 없다: 기프티콘은 관리자가 문자로 직접 보내서 화면에 보여 줄 것이 없다. 2026-12-16에 실제 백엔드(`98ce1db`)에 붙여 화면에서 주문 내역, `더 보기`, `결제하기` → 체크아웃 이동을 확인했다 |
| 쓰는 곳 | 없음 (`index.js`가 공개하는 것이 없다) |
| 쓰는 백엔드 API | 없음. 페이지의 주문 내역은 order의 `useOrderListQuery`가 부른다 |
| 가짜 응답 | 없음. 주문 내역은 `src/mocks/handlers/order.js` |

## 주의할 점
- 기프티콘은 관리자가 회원가입 때 받은 휴대폰 번호로 문자를 보내 전달한다 (2026-12-17 product 담당자 결정). 그래서 구매한 기프티콘을 주는 API(`docs/API.md` 협의 7)는 쓰지 않고, 쿠폰 번호를 화면에 보여 주지 않는다.
- 문자를 보냈는지 알려 주는 API가 없다. 화면에서 `보냈어요`처럼 단정하지 않는다.
