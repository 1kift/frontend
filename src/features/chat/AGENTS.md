# features/chat: 이벤트 중 전체 채팅

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 고칠 수 있는 파일 | `src/features/chat/`, `src/mocks/handlers/chat.js` (채팅은 event 파트의 `EventListPage.vue`가 배치한다), 그리고 `src/app/router/routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | 홈에서 실시간으로 주고받는다 (ADR-021). 2026-12-20에 로컬 채팅 서버로 읽기 전용 접속, 최근 내역, 로그인해서 보내고 받기, 끊긴 뒤 다시 연결, 서버의 거절(`VALIDATION_ERROR`), 로그인 만료를 확인했다. 실제 서버의 도배 제재(`CHAT_RATE_LIMITED`)와 숨김·가림은 가짜 서버 테스트로만 확인했다 |
| 쓰는 곳 | `pages/EventListPage.vue` (`/`), admin의 채팅 관리(`useChatSanctions`), `preview/index.html`(예시), `preview/account.html`(로그인 계정). 미리보기 실행 방법은 `README.md` 참고 |
| 쓰는 백엔드 API | 채팅 서버의 STOMP `/ws/chat`과 `GET /api/v1/chats`, `GET /api/v1/admin/chats/sanctions`, `GET /api/v1/admin/chats/sanctions/{id}/evidence` (`docs/API.md` "채팅"). auth의 `useQuietMeQuery`, `getAccessToken` |
| 가짜 응답 | `src/mocks/handlers/chat.js`(가짜 STOMP 서버). 테스트는 `broadcastChat`, `disconnectChats`, `connectedChatUsers`로 다른 사람의 채팅과 끊김을 흉내 낸다. 최근 내역과 제재 목록은 `src/mocks/handlers/admin.js`에 있다 |

## 공개하는 것 (`index.js`)
| 이름 | 하는 일 |
|---|---|
| `ChatLayout` | 페이지 내용(기본 슬롯) 옆에 채팅을 둔다. 슬롯 `chat="{ dismissible, close }"`에 `ChatPanel`을 넣는다. emits `toggle`(채팅이 보이는지. 처음에도 한 번 알린다) |
| `ChatPanel` | 대화: props `messages`, `modelValue`, `connecting`, `loginMessage`, `chatErrorMessage`, `dismissible` / emits `update:modelValue`, `submit`, `login`, `close`. 관리자의 제재 목록: props `isAdmin`, `sanctionedUsers`, `hasNext`, `loading`, `errorMessage` / emits `select`(제재 ID 또는 null), `loadMore`, `retry` |
| `useChatRoom({ enabled })` | 전체 채팅방. `{ messages, draft, send, connecting, loginMessage, errorMessage }`. `enabled`(채팅이 보이는지)일 때만 연결한다. `errorMessage`는 패널의 `chatErrorMessage`에 넘긴다 |
| `useChatSanctions()` | 로그인한 회원의 권한을 확인한다. `isAdmin`, `sanctionedUsers`, `hasNext`, `loading`, `errorMessage`와 `select`, `loadMore`, `retry`를 패널에 연결한다 |

## 주의할 점
- `ADMIN`만 제재 목록과 원문을 요청한다. 서버도 두 API의 권한을 확인한다. 원문은 선택한 제재의 `chatId`와 일치할 때만 글자로 표시한다.
- 토큰 없이 연결하면 읽기 전용이다. 토큰이 잘못됐거나 만료됐으면 채팅 서버는 **응답도 종료도 하지 않는다** (`docs/API.md` 협의 16). 연결하지 못하면 `useQuietMeQuery`로 확인한다. 토큰을 교체하면 새 액세스 토큰으로 연결하고 작성 중인 글을 유지한다. 갱신할 수 없으면 읽기 전용으로 돌아간다.
- 홈에서는 로그인이 만료돼도 로그인 화면으로 보내지 않는다. 그래서 `useMeQuery`가 아니라 `useQuietMeQuery`를 쓴다. 만료됐는지는 채팅이 따로 기억하지 않고 auth의 `loginExpired`를 본다 (공통 헤더와 같은 값).
- 보내는 값은 `{ content }`(1~255자)뿐이다. 닉네임은 서버가 찾는다. 보낸 메시지를 화면에 미리 넣지 않고, 서버를 거쳐 돌아온 것만 보여 준다.
- 보내기 실패는 `/user/queue/errors`로 온다. 어느 메시지의 실패인지는 알려 주지 않는다. 서버가 받지 않은 것이 확실한 코드(`model/chat.model.js`)일 때만 쓰던 글을 되돌린다. 자동으로 다시 보내지 않는다.
- WebSocket 주소는 `getEnv().chatWsUrl`로만 읽는다. 비워 두면 화면과 같은 주소의 `/ws/chat`이다. `ws://127.0.0.1:8081/ws/chat`을 직접 적으면 채팅 서버가 403으로 막는다 (협의 10).
- `@stomp/stompjs`는 이 폴더 안에서만 import한다. 메시지는 `v-html`로 그리지 않는다 (ADR-006, XSS).
- 로컬에서 채팅 서버를 켜려면 Redis(6379)가 필요하다.
