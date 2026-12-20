# features/admin: 관리자 화면 (상품, 이벤트, 회원, 채팅)

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 고칠 수 있는 파일 | `src/features/admin/`, `src/pages/AdminProductsPage.vue`, `src/pages/AdminEventsPage.vue`, `src/pages/AdminMembersPage.vue`, `src/pages/AdminChatsPage.vue`, `src/mocks/handlers/admin.js`, 그리고 `src/app/router/routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | ADR-020의 네 화면(상품, 이벤트, 회원, 채팅)이 모두 있다. 2026-12-20에 로컬 백엔드로 상품의 검색·등록·수정·삭제·복구, 이벤트의 상세·등록·수정·삭제, 회원의 목록·검색, 채팅의 숨김·경고·정지·원문·해제를 화면에서 확인했다. 시작했거나 마감한 이벤트, 탈퇴한 회원, 경고가 쌓여 정지되는 것, 더 보기는 테스트로만 확인했다 |
| 쓰는 곳 | `AdminProductsPage`(`/admin/products`), `AdminEventsPage`(`/admin/events`), `AdminMembersPage`(`/admin/members`), `AdminChatsPage`(`/admin/chats`). 범위와 경로는 ADR-020 |
| 쓰는 백엔드 API | 상품 `/api/v1/products/**`, 이벤트 `POST /api/v1/events`와 `GET·PUT·DELETE /api/v1/events/{eventId}`, 회원 `GET /api/v1/users`, 채팅 서버(8081)의 `GET /api/v1/chats`와 `/api/v1/admin/chats/**`. 요청과 응답은 `docs/API.md` "상품·이벤트 관리", "채팅 관리자 API" |
| 가짜 응답 | `src/mocks/handlers/admin.js`. 상품, 회원, 채팅, 제재는 메모리에 있어서 바꾸면 목록에도 반영되고 새로고침하면 처음으로 돌아간다. 이벤트 목록은 event 파트의 가짜 응답이라서 등록·수정·삭제해도 목록은 그대로다. 로그인 가짜 응답(auth 파트)에 관리자 계정이 없어서, 가짜 응답만으로는 관리자 화면에 들어갈 수 없다 |

## 공개하는 것 (`index.js`)
| 이름 | 하는 일 |
|---|---|
| `useAdminAccess()` | 관리자인지 확인한다. `{ isAdmin, loading, errorMessage, retry }`. 관리자 API를 부르는 쪽에 `isAdmin`을 `enabled`로 넘긴다 |
| `AdminGuard` | 관리자일 때만 관리자 메뉴와 기본 슬롯을 보여 준다. 아니면 안내와 홈으로 가는 버튼만 보여 준다. props `isAdmin`, `loading`, `errorMessage` / emits `retry` |
| `useAdminProducts({ enabled })` | 상품 관리 화면의 검색, 목록, 등록·수정 폼, 삭제 확인 창, 복구 |
| `AdminProductSearch` | 상품 검색 칸. `v-model`은 `{ keyword, filter }` / emits `submit` |
| `AdminProductForm` | 상품 등록·수정 폼. `v-model`은 `{ code, name, price, stock }`(모두 글자) / emits `submit`, `close`, `retry` |
| `AdminProductTable` | 상품 목록 표 / emits `edit`, `remove`, `restore`(상품을 넘긴다), `loadMore`, `retry` |
| `useAdminEvents({ enabled })` | 이벤트 관리 화면의 목록, 상세, 등록·수정 폼과 상품 선택지, 삭제 확인 창 |
| `AdminEventTable` | 이벤트 목록 표. 시작 전 이벤트에만 수정과 삭제가 있다 / emits `select`, `edit`, `remove`(이벤트를 넘긴다), `loadMore`, `retry` |
| `AdminEventDetail` | 이벤트 상세 카드. 목록에 없는 상품 이름과 수량을 보여 준다 / emits `close`, `retry` |
| `AdminEventForm` | 이벤트 등록·수정 폼. `v-model`은 `{ productCode, price, stock, openAt, closeAt }`(모두 글자, 시각은 한국 시각) / emits `submit`, `close`, `retry` |
| `formatEventTime(epochMs)` | 연도까지 쓴 시각. `2026년 12월 4일 12:00` |
| `useAdminMembers({ enabled })` | 회원 관리 화면의 이름 검색, 탈퇴 여부로 거르기, 목록. 조회만 한다 |
| `AdminMemberSearch` | 회원 검색 칸. `v-model`은 `{ keyword, filter }` / emits `submit` |
| `AdminMemberTable` | 회원 목록 표 / emits `loadMore`, `retry` |
| `useAdminChats({ enabled })` | 채팅 관리 화면의 최근 채팅, 제재 목록과 원문, 새로고침, 숨김·경고·정지·해제 확인 창 |
| `SANCTION_TYPE` | 제재 종류 `WARNING`, `BAN` |
| `AdminChatTable` | 최근 채팅 표 / emits `hide`, `warn`, `ban`(채팅을 넘긴다), `retry` |
| `AdminSanctionDialog` | 경고·정지 확인 창. `v-model`은 고른 이유 / emits `submit`, `close` |
| `AdminSanctionTable` | 제재 중인 회원 표 / emits `select`(원문 여닫기), `revoke`(제재를 넘긴다), `loadMore`, `retry` |

## 화면들이 함께 쓰는 것 (공개하지 않는다)
| 이름 | 하는 일 |
|---|---|
| `useAdminList`, `AdminList` | 목록 하나의 불러오는 중, 빈 상태, 오류, 더 보기와 표 |
| `AdminSearchForm` | 목록 위의 검색 줄. 검색어는 찾기를 눌러야, 보기 조건은 고르면 바로 적용한다 |
| `AdminPanel` | 표 위에 여는 카드의 틀. 열고 닫을 때 포커스를 옮기고, 불러오는 중과 실패를 보여 준다 |
| `useAdminEditor`, `AdminEditorForm` | 등록·수정 폼. 수정할 값을 다시 조회해 한 번만 채운다 |
| `useAdminConfirm` | `shared/ui/Dialog`로 묻고 실행하는 행동 (삭제, 숨김, 제재 해제) |
| `adminLoadErrorMessage`, `adminActionErrorMessage` | 불러오기 실패와 변경 실패의 문구. 변경의 시간 초과는 실패라고 쓰지 않는다 |

## 주의할 점
- 권한은 서버가 판단한다 (`FORBIDDEN`). 화면의 확인은 안내일 뿐이지만, 관리자인 것을 확인하기 전에는 관리자 API를 부르지 않는다. 모든 조회 훅이 `enabled`를 받는다.
- 회원 목록에는 이름, 이메일, 휴대폰 번호가 있다. 관리자 조회는 모두 화면을 떠나면 캐시에서 바로 버린다 (`gcTime: 0`). 로그로 남기거나 주소에 넣지 않는다.
- 등록·수정·삭제는 자동으로 다시 보내지 않는다 (AGENTS.md CRITICAL). 응답 모양이 달라도 실패로 보지 않는다: 이미 반영됐으므로, 오류로 보이면 다시 눌러 이벤트가 두 번 생긴다.
- 시간 초과나 네트워크 오류는 서버에 반영됐는지 알 수 없다. 그래서 변경은 성공과 실패 모두 목록을 다시 불러온다.
- 상품 수정은 재고를 보낸 값으로 덮어쓴다. 이벤트를 만들거나 지우면 상품 재고가 바뀌므로 수정 폼을 열 때 `useAdminProductQuery`로 다시 조회한다 (`docs/API.md`).
- 이벤트 시각은 밖에서는 epoch ms이고, 보낼 때만 `admin.api.js`가 타임존 없는 한국 시각으로 바꾼다.
- 이벤트 목록과 단계 계산은 event의 `useEventListQuery`, `getEventPhase`를, 제재 목록과 원문은 chat의 `useChatSanctions`를 쓴다. 다른 파트의 쿼리 키를 직접 무효화하지 않고, 바꾼 뒤 페이지가 그 훅의 `refetch`나 `retry`를 부른다.
- `AdminMenu`는 라우트가 등록된 화면만 보여 준다. 화면 PR이 어떤 순서로 머지돼도 깨지지 않게 하기 위해서다.
- 관리자가 쓴 채팅에는 경고와 정지를 할 수 없다 (서버가 `FORBIDDEN`). 이미 정지된 회원의 다른 채팅을 제재하면 `CONFLICT`다.
- 같은 채팅을 같은 종류로 다시 제재하면 서버는 새로 만들지 않고 예전 제재를 돌려준다. 정지를 푼 뒤 같은 채팅으로 다시 정지하면 성공으로 오지만 정지되지 않는다. 경고·정지 결과의 `active`가 `false`면 "제재했어요"라고 쓰지 않는다.
- 같은 날 세 번째 경고는 서버가 정지로 바꾼다. 안내는 보낸 것이 아니라 결과의 `type`으로 쓴다.
- 최근 채팅은 새로 쓴 채팅이 저절로 들어오지 않는다. 누르려던 줄이 밀리지 않게 `새로고침`을 눌렀을 때 다시 불러온다.
- 채팅 API는 개발 서버의 프록시가 8081로 보내야 부를 수 있다 (`vite.config.js`, `docs/FOUNDATION.md` 9절 1번).
