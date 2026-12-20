# features/chat: 이벤트 중 전체 채팅

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 고칠 수 있는 파일 | `src/features/chat/`, `src/mocks/handlers/chat.js` (채팅 패널은 event 파트의 `EventDetailPage.vue`가 배치한다), 그리고 `src/app/router/routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | 일반 채팅과 관리자 전용 제재 목록·원문 조회를 분리했다. 이벤트 상세 배치와 STOMP 송수신은 아직이다. |
| 쓰는 곳 | `preview/index.html`(예시), `preview/account.html`(로그인 계정). 실행 방법은 `README.md` 참고 |
| 쓰는 백엔드 API | auth의 `useMeQuery`, 채팅 서버의 `GET /api/v1/admin/chats/sanctions`와 `GET /api/v1/admin/chats/sanctions/{id}/evidence` (`docs/API.md` "채팅 관리자 API") |
| 가짜 응답 | `composables/useChatSanctions.test.js`의 테스트별 MSW 핸들러. 독립 예시 화면은 서버를 호출하지 않는다. |

## 공개하는 것 (`index.js`)
| 이름 | 하는 일 |
|---|---|
| `ChatPanel` | props `messages`, `modelValue`, `dismissible`, `isAdmin`, `sanctionedUsers`, `hasNext`, `loading`, `errorMessage`. emits `update:modelValue`, `submit`, `close`, `select`(제재 ID 또는 null), `loadMore`, `retry` |
| `useChatSanctions()` | 로그인한 회원의 권한을 확인한다. `isAdmin`, `sanctionedUsers`, `hasNext`, `loading`, `errorMessage`와 `select`, `loadMore`, `retry`를 패널에 연결한다. |

## 주의할 점
- `ADMIN`만 목록과 원문을 요청한다. 서버도 두 API의 권한을 확인한다. 원문은 선택한 제재의 `chatId`와 일치할 때만 글자로 표시한다.
- 연결할 때 CONNECT 헤더에 `Authorization: Bearer <accessToken>`이 필요하다. 로그인한 사용자만 채팅할 수 있다.
- 보내는 값은 `{ content }`(1~255자)뿐이다. 닉네임은 서버가 토큰에서 꺼낸다.
- 접속 중에 토큰이 만료되면 보낼 때마다 `/user/queue/errors`로 `TOKEN_EXPIRED`가 온다. 에러 형식 `{ code, message }`는 `features/chat/api`에서 `ApiError`로 바꾼다 (`docs/ARCHITECTURE.md` 8절).
- WebSocket 주소는 `getEnv().chatWsUrl`로만 읽는다. 채팅 내역과 관리자 REST는 8081이다. 기본 Vite 프록시는 8080만 가리키므로 채팅 경로 분리는 공용 PR이 필요하다.
- `@stomp/stompjs`는 이 폴더 안에서만 import한다. 메시지는 `v-html`로 그리지 않는다 (ADR-006, XSS).
- 로컬에서 채팅 서버를 켜려면 Redis(6379)가 필요하다.
