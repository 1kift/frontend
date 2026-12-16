# features/event: 홈의 다음 이벤트와 이벤트 목록

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 고칠 수 있는 파일 | `src/features/event/`, `src/pages/EventListPage.vue`, `src/pages/EventDetailPage.vue`, `src/mocks/handlers/event.js`, 그리고 `src/app/router/routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | 홈(다음 이벤트, 카운트다운, 구매 버튼, 전체 목록)이 있다. 상세 화면은 자리표시자다. 2026-12-16에 실제 백엔드(`98ce1db`)로 `/upcoming`(있을 때, 없을 때)과 목록의 응답, 홈에 진행 중·예정 이벤트가 나오는 것과 구매를 확인했다. 열리는 순간과 마감 뒤 다음 이벤트로 바뀌는 것, 목록이 20건을 넘을 때는 확인하지 않았다 |
| 쓰는 곳 | `pages/EventListPage.vue` (`/`). `pages/EventDetailPage.vue` (`/events/:eventId`)는 아직 쓰지 않는다 |
| 쓰는 백엔드 API | `GET /api/v1/events`, `GET /api/v1/events/upcoming` (둘 다 로그인 없이). `docs/API.md` "이벤트" |
| 가짜 응답 | `src/mocks/handlers/event.js`. 끝난 이벤트, 앱을 열고 30초 뒤 열리는 이벤트, 2시간 뒤 열리는 이벤트가 있다 (`MOCK_EVENTS`) |

## 공개하는 것 (`index.js`)
| 이름 | 하는 일 |
|---|---|
| `EVENT_PHASE` | 이벤트 단계 `scheduled` / `open` / `soldOut` / `closed` |
| `getEventPhase(event, now)` | `openAt`·`closeAt`과 서버 기준 시각 → 단계 (표시용, `soldOut`은 주지 않는다) |
| `eventErrorMessage(error)` | 불러오기 실패 → 화면 문구 |
| `useUpcomingEventQuery()` | 진행 중이거나 다음에 열릴 이벤트 한 건. 없으면 `data`가 `null` |
| `useEventListQuery()` | 전체 이벤트 목록 (무한 조회). `data`는 이벤트 배열 |
| `useUpcomingEvent()` | 홈 위쪽 이벤트. `{ event, phase, now, loading, errorMessage, retry }`. 단계는 1초마다 바뀌고, 마감되면 5~10초 뒤부터 다음 이벤트가 올 때까지 다시 불러온다 |
| `EventFeature` | 이벤트 한 건 카드. props `event`, `phase`, `now` / 슬롯 `action`(페이지가 order의 구매 버튼을 넣는다) |
| `EventList` | 전체 이벤트 목록. props `events`, `now` |

## 주의할 점
- 공개 응답은 `{ eventId, price, openAt, closeAt, status }`뿐이다. 상품 이름과 남은 수량은 **지금은 보여 주지 않기로 했다** (`docs/PRD.md` 미정의 기본값, 협의 13). 가짜 값을 지어내지 않는다.
- 구매는 홈에서 바로 한다 (`docs/PRD.md` 사용자 흐름). 상세 화면은 홈보다 더 보여 줄 값이 없어서, 보여 줄 내용과 사용자용 상세 API가 정해질 때까지 자리표시자로 둔다. `GET /events/{eventId}`는 관리자 전용이라 쓰지 않는다.
- `status`는 언제나 `OPEN`이다. 예정·진행 중·마감은 `openAt`/`closeAt`과 `shared/lib/server-time`의 시각으로 `model`의 순수 함수에서 계산해 **표시만** 한다 (ADR-014). 품절은 알 수 없다.
- 시각은 타임존 없는 문자열(`2026-12-04T12:00:00`)이다. schema 안에서 한국 시간(+09:00)으로 보고 epoch ms로 바꾼다 (협의 5).
- 서버 시각 API가 없어서 `serverNow()`는 지금 기기 시각과 같다 (협의 4). 그래도 반드시 `serverNow()`/`useServerNow()`를 쓴다. API가 생기면 한 곳만 고치면 된다.
- 메인 화면에는 `/upcoming` 한 건이 맞다. 목록 `/events`는 끝난 이벤트도 포함하고 시작 시각이 빠른 순이다.
- 카운트다운은 `role="timer"`를 쓰고 `aria-live`는 쓰지 않는다 (`DESIGN.md` "Kift 컴포넌트").
