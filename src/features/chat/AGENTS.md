# features/chat: 이벤트 중 전체 채팅

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 담당자 | 미정 (`docs/HARNESS.md` 5절 분담 표) |
| 고칠 수 있는 파일 | `src/features/chat/`, `src/mocks/handlers/chat.js` (채팅 패널은 event 파트의 `EventDetailPage.vue`가 배치한다), 그리고 `src/app/router/routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | 시작 전 (`index.js` 자리만 있다) |
| 쓰는 곳 | 이벤트 상세 화면 옆(모바일은 아래쪽 시트) |
| 쓰는 백엔드 API | STOMP `/ws/chat`, `GET /api/v1/chats` (채팅 서버 8081). `docs/API.md` "채팅" |
| 가짜 응답 | 없음 |

## 주의할 점
- 연결할 때 CONNECT 헤더에 `Authorization: Bearer <accessToken>`이 필요하다. 로그인한 사용자만 채팅할 수 있다.
- 보내는 값은 `{ content }`(1~255자)뿐이다. 닉네임은 서버가 토큰에서 꺼낸다.
- 접속 중에 토큰이 만료되면 보낼 때마다 `/user/queue/errors`로 `TOKEN_EXPIRED`가 온다. 에러 형식 `{ code, message }`는 `features/chat/api`에서 `ApiError`로 바꾼다 (`docs/ARCHITECTURE.md` 8절).
- WebSocket 주소는 `getEnv().chatWsUrl`로만 읽는다. 채팅 내역 REST(`GET /api/v1/chats`)는 8081 서버라서 지금 `apiBaseUrl`(8080)로는 닿지 않는다. 주소 설정을 추가하는 `feature-shared-*` PR이 먼저 필요하다.
- `@stomp/stompjs`는 이 폴더 안에서만 import한다. 메시지는 `v-html`로 그리지 않는다 (ADR-006, XSS).
- 로컬에서 채팅 서버를 켜려면 Redis(6379)가 필요하다.
