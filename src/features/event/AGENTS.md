# features/event: 홈의 다음 이벤트와 이벤트 목록, 이벤트 상세

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 고칠 수 있는 파일 | `src/features/event/`, `src/pages/EventListPage.vue`, `src/pages/EventDetailPage.vue`, `src/mocks/handlers/event.js`, 그리고 `src/app/router/routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | 홈(다음 이벤트, 카운트다운, 구매 버튼, 전체 목록, 필독 안내)과 로그인한 회원용 상세 화면이 있다. 상세 화면은 가짜 응답으로만 확인했고 실제 백엔드로는 확인하지 않았다. 2026-12-16에 실제 백엔드(`98ce1db`)로 `/upcoming`(있을 때, 없을 때)과 목록의 응답, 홈에 진행 중·예정 이벤트가 나오는 것과 구매를 확인했다. 열리는 순간과 마감 뒤 다음 이벤트로 바뀌는 것, 목록이 20건을 넘을 때는 확인하지 않았다 |
| 쓰는 곳 | `pages/EventListPage.vue` (`/`), `pages/EventDetailPage.vue` (`/events/:eventId`) |
| 쓰는 백엔드 API | `GET /api/v1/events`, `GET /api/v1/events/upcoming` (둘 다 로그인 없이), `GET /api/v1/events/{eventId}/result` (로그인 필요). `docs/API.md` "이벤트" |
| 가짜 응답 | `src/mocks/handlers/event.js`. 끝난 이벤트, 앱을 열고 30초 뒤 열리는 이벤트, 2시간 뒤 열리는 이벤트가 있다 (`MOCK_EVENTS`). 30초 뒤 열리는 이벤트는 오픈 1~2분에 모두 결제 중, 마감 5분 전부터 품절이다 |

## 공개하는 것 (`index.js`)
| 이름 | 하는 일 |
|---|---|
| `EVENT_PHASE` | 이벤트 단계 `scheduled` / `open` / `allReserved`(남은 수량은 없지만 결제가 다 끝나지 않음) / `soldOut`(모두 결제 완료) / `closed` |
| `getEventPhase(event, now)` | `openAt`·`closeAt`과 서버 기준 시각 → 단계 (표시용). 이벤트에 수량과 당첨자가 있을 때만 `allReserved`와 `soldOut`을 준다 (ADR-022) |
| `eventErrorMessage(error)` | 불러오기 실패 → 화면 문구 |
| `useUpcomingEventQuery()` | 진행 중이거나 다음에 열릴 이벤트 한 건. 없으면 `data`가 `null` |
| `useEventListQuery()` | 전체 이벤트 목록 (무한 조회). `data`는 이벤트 배열 |
| `useUpcomingEvent({ loggedIn })` | 홈 위쪽 이벤트. `{ event, phase, productName, now, loading, errorMessage, retry, refreshStock }`. `productName`과 수량은 로그인했을 때만 불러오고, 모르면 `productName`은 `null`이다. 수량은 진행 중에 10~15초마다 다시 불러오고, 품절이 확정되면 멈춘다. `refreshStock()`은 바로 다시 불러온다. 단계는 1초마다 바뀌고, 마감되면 5~10초 뒤부터 다음 이벤트가 올 때까지 다시 불러온다 |
| `EventFeature` | 이벤트 한 건 카드. props `event`, `phase`, `now`, `productName`(오픈부터 마감까지 제목. 없으면 단계마다 정해진 문구) / 슬롯 `action`(페이지가 order의 구매 버튼을 넣는다) |
| `EventList` | 전체 이벤트 목록. props `events`, `now`. 한 줄을 누르면 상세(`event-detail`)로 간다 |
| `EventNotice` | 구매 전 안내(필독). props 없이 정해진 문구를 보여 준다. 홈의 전체 이벤트 목록 아래에 둔다 |
| `useEventDetail(eventId)` | 상세 화면의 이벤트. `{ event, phase, now, loading, notFound, errorMessage, retry }`. 결과 응답에 목록의 시각을 합친다. 오픈부터 마감 2분 뒤까지 10~15초마다 수량과 당첨자를 다시 불러온다 |
| `EventDetail` | 이벤트 상세. props `event`, `phase`, `now`. 오픈 전은 전체 수량, 진행 중은 남은 수량까지, 마감 뒤는 당첨자를 보여 준다 |

## 주의할 점
- 공개 응답은 `{ eventId, price, openAt, closeAt, status }`뿐이라, 로그인하지 않으면 홈에 상품 이름을 보여 주지 않는다. 남은 수량은 홈에 보여 주지 않는다. 가짜 값을 지어내지 않는다.
- 상품 이름, 수량, 당첨자는 로그인한 회원에게 상세 화면에서 보여 준다 (2026-12-17 event 담당자 결정. 로그인하지 않으면 상세를 볼 수 없다). 상품 이름만 홈의 진행 중 이벤트 제목에도 쓴다 (2026-12-21 결정, ADR-019). 이때 결과 응답의 401은 로그인 화면으로 보내지 않는다 (`handleUnauthorized: false`). `GET /events/{eventId}`는 관리자 전용이라 쓰지 않는다.
- 결과 응답(`/result`)에는 오픈·마감 시각이 없다. 그래서 `getEventSchedule`이 목록을 앞에서부터 찾는다. 이벤트가 쌓이면 요청이 늘어나므로, 응답에 `openAt`·`closeAt`이 생기면 이 함수를 지운다.
- 구매는 홈에서 바로 한다 (`docs/PRD.md` 사용자 흐름). 상세 화면에는 구매 버튼이 없다.
- 홈에서 신규 구매는 브라우저 표시 영역이 가로 1,025px, 세로 700px 이상일 때만 보여 준다. 오픈 전부터 작은 창에는 버튼 대신 필요한 크기를 안내한다. 창이 작아져도 카운트다운과 재고 상태는 유지한다. 이 제한은 프론트엔드 표시 조건이며 기존 주문과 결제에는 적용하지 않는다.
- 오픈하면 `EventPurchasePosition`이 대기 버튼을 제거하고 새 구매 버튼을 만든다. 채팅·메뉴를 포함한 화면 전체에서 가로·세로 비율을 한 번 뽑는다. 홈을 보고 있는 동안 같은 이벤트는 재입고되거나 창을 줄였다 키워도 같은 비율로 배치한다. 주문 요청과 중복 클릭 방지는 order가 맡는다.
- 홈(`EventListPage.vue`)은 chat의 `ChatLayout` 안에 이벤트 내용을 넣는다 (ADR-021). 넓은 화면에서는 12칸 중 8칸만 쓴다.
- `status`는 언제나 `OPEN`이다. 예정·진행 중·마감은 `openAt`/`closeAt`과 `shared/lib/server-time`의 시각으로 `model`의 순수 함수에서 계산해 **표시만** 한다 (ADR-014). 결제 대기와 품절은 로그인한 회원의 결과 응답으로만 알 수 있다 (ADR-022). 로그인하지 않은 홈과 전체 이벤트 목록에서는 `진행 중`으로 보인다.
- 시각은 타임존 없는 문자열(`2026-12-04T12:00:00`)이다. schema 안에서 한국 시간(+09:00)으로 보고 epoch ms로 바꾼다 (협의 5).
- 서버 시각 API가 없어서 `serverNow()`는 지금 기기 시각과 같다 (협의 4). 그래도 반드시 `serverNow()`/`useServerNow()`를 쓴다. API가 생기면 한 곳만 고치면 된다.
- 메인 화면에는 `/upcoming` 한 건이 맞다. 목록 `/events`는 끝난 이벤트도 포함하고 시작 시각이 빠른 순이다.
- 카운트다운은 `role="timer"`를 쓰고 `aria-live`는 쓰지 않는다 (`DESIGN.md` "Kift 컴포넌트").
