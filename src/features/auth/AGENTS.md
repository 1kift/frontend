# features/auth: 회원가입, 로그인, 내 정보

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 담당자 | 미정 (`docs/HARNESS.md` 5절 분담 표) |
| 고칠 수 있는 파일 | `src/features/auth/`, `src/pages/LoginPage.vue`, `src/pages/SignupPage.vue`, `src/mocks/handlers/auth.js`, 그리고 `src/app/router/routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | 시작 전. 다른 feature가 복사해서 시작할 **견본**이다 (`docs/FOUNDATION.md` 8) |
| 쓰는 곳 | `pages/LoginPage.vue`, `pages/SignupPage.vue`, 라우터의 로그인 필요 화면(`meta.requiresAuth`) |
| 쓰는 백엔드 API | `POST /auth/signup`, `POST /auth/login`, `GET /auth/check/{email,nickname,phone}`, `GET·PUT·DELETE /users/me`, `POST /users/me/password/verify` |
| 가짜 응답 | 없음. 만들 때 `src/mocks/handlers/auth.js` |

## 주의할 점
- 토큰은 Pinia + sessionStorage에 둔다 (ADR-006). `shared/api/http.js`에 `setAuthTokenProvider`, `setUnauthorizedHandler`로 연결한다. 다른 feature가 토큰을 직접 읽지 않게 한다.
- 액세스 토큰은 10분이면 만료되고 refresh가 없다 (협의 8). 만료되면 다시 로그인하도록 안내한다.
- 로그인은 컨트롤러가 아니라 서버 필터가 처리한다. 응답은 `data: { accessToken }` 하나다. 이름·닉네임·권한은 `GET /users/me`로 받는다.
- 입력 검증 규칙은 `docs/API.md` "회원가입 검증 규칙"과 똑같이 맞춘다. 비밀번호는 조합을 강제하지 않는다.
- 내 정보 수정·탈퇴는 현재 비밀번호가 필요하다. 틀리면 `INVALID_PASSWORD`(400).
- 견본이므로 `docs/ARCHITECTURE.md` 2절 템플릿의 모든 파일을 실제로 채운다.
