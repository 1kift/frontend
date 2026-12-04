# features/event: 이벤트 목록·상세와 카운트다운

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 담당자 | 미정 (`docs/HARNESS.md` 5절 분담 표) |
| 고칠 수 있는 파일 | `src/features/event/`, `src/pages/EventListPage.vue`, `src/pages/EventDetailPage.vue`, `src/mocks/handlers/event.js`, 그리고 `src/app/router/routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | 시작 전 (`index.js` 자리만 있다) |
| 쓰는 곳 | `pages/EventListPage.vue` (`/`), `pages/EventDetailPage.vue` (`/events/:eventId`) |
| 쓰는 백엔드 API | `GET /api/v1/events`, `GET /api/v1/events/upcoming` (둘 다 로그인 없이). `docs/API.md` "이벤트" |
| 가짜 응답 | 없음. 만들 때 `src/mocks/handlers/event.js` |

## 주의할 점
- 공개 응답은 `{ eventId, price, openAt, closeAt, status }`뿐이다. 상품 이름과 남은 수량이 없고, 사용자용 상세 API도 없다 (`GET /events/{eventId}`는 관리자 전용). 이것을 화면에 보여 줄지는 아직 안 정했다 (`docs/PRD.md` 미정, 협의 13). 가짜 값을 지어내지 말고 계약 PR에서 사람과 정한다.
- `status`는 언제나 `OPEN`이다. 예정·진행 중·마감은 `openAt`/`closeAt`과 `shared/lib/server-time`의 시각으로 `model`의 순수 함수에서 계산해 **표시만** 한다 (ADR-014). 품절은 알 수 없다.
- 시각은 타임존 없는 문자열(`2026-12-04T12:00:00`)이다. schema 안에서 한국 시간(+09:00)으로 보고 epoch ms로 바꾼다 (협의 5).
- 서버 시각 API가 없어서 `serverNow()`는 지금 기기 시각과 같다 (협의 4). 그래도 반드시 `serverNow()`/`useServerNow()`를 쓴다. API가 생기면 한 곳만 고치면 된다.
- 메인 화면에는 `/upcoming` 한 건이 맞다. 목록 `/events`는 끝난 이벤트도 포함하고 시작 시각이 빠른 순이다.
- 카운트다운은 `role="timer"`를 쓰고 `aria-live`는 쓰지 않는다 (`DESIGN.md` "Kift 컴포넌트").
