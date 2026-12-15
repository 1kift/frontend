# features/auth: 회원가입, 로그인, 내 정보

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 고칠 수 있는 파일 | `src/features/auth/`, `src/pages/LoginPage.vue`, `src/pages/SignupPage.vue`, `src/mocks/handlers/auth.js`, 그리고 `src/app/router/routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | 로그인이 있다. 앱에 연결(`installAuth`)하는 공용 PR 전이라 요청에 토큰이 실리지 않고 로그인 가드도 동작하지 않는다. 회원가입은 계약만 있다. 다른 feature가 복사해서 시작할 **견본**이다 (`docs/FOUNDATION.md` 8) |
| 쓰는 곳 | `pages/LoginPage.vue`, `pages/SignupPage.vue`, 라우터의 로그인 필요 화면(`meta.requiresAuth`), chat(STOMP 연결 토큰) |
| 쓰는 백엔드 API | `POST /api/v1/auth/signup`, `POST /api/v1/auth/login`, `GET /api/v1/auth/check/{email,nickname,phone}`, `GET /api/v1/users/me`. 내 정보 수정·탈퇴·비밀번호 확인 API는 화면이 없어서 아직 계약에 없다 |
| 가짜 응답 | `src/mocks/handlers/auth.js`. 시드 계정 `user1@gmail.com` / `asdf1234`로 로그인된다. 가입한 계정은 새로고침하면 사라진다 |

## 공개하는 것 (`index.js`)
| 이름 | 하는 일 |
|---|---|
| `useAuth()` | `{ isLoggedIn, logout }` |
| `useMeQuery()` | 내 정보 `{ email, name, nickname, phone, role }`. 로그인했을 때만 부른다 |
| `getAccessToken()` | chat의 STOMP CONNECT 헤더 전용. 로그인하지 않았으면 `null` |
| `installAuth({ router })` | 앱 시작 때 한 번. 토큰 provider, 401 처리, 로그인 가드 |
| `useLogin()` | `{ login({ email, password }), loggingIn, errorMessage }`. 성공 뒤에도 `loggingIn`은 `true`로 남는다 |
| `toSafeRedirect(value)` | 주소의 `?redirect=` 값 → 우리 사이트 경로. 바깥 주소면 `/` |
| `AuthLoginForm` | 로그인 폼. props `loading`, `errorMessage` / emits `submit` |

## 공개할 것 (계약)
아직 export하지 않는다. 인자와 모양은 `index.js` 주석에 있다. 구현 PR에서 export할 때 위 표로 옮긴다.

| 이름 | 하는 일 |
|---|---|
| `useSignupForm()`, `AuthSignupForm` | 회원가입 화면 |

## 주의할 점
- 토큰은 Pinia + sessionStorage에 둔다 (ADR-006). `shared/api/http.js`에 `setAuthTokenProvider`, `setUnauthorizedHandler`로 연결한다. 다른 feature가 토큰을 직접 읽지 않게 한다. 예외는 `http.js`를 지나지 않는 chat의 STOMP 연결 하나다 (`getAccessToken()`).
- `http.js`는 모든 401에서 401 처리를 부른다. 로그인 실패(`LOGIN_FAILED`)도 401이므로, 로그인 화면에서는 다시 이동시키지 않는다.
- `installAuth`를 `src/app/main.js`에 연결하고 개발용 토큰(ADR-015)을 지우는 일은 공용 영역이라 별도 `feature-shared-*` PR로 한다.
- 로그인 뒤 돌아갈 `?redirect=` 값은 누구나 바꿀 수 있다. 우리 사이트 경로만 받는다 (`toSafeRedirect`).
- 액세스 토큰은 10분이면 만료되고 refresh가 없다 (협의 8). 만료되면 다시 로그인하도록 안내한다.
- 로그인은 컨트롤러가 아니라 서버 필터가 처리한다. 응답은 `data: { accessToken }` 하나다. 이름·닉네임·권한은 `GET /users/me`로 받는다.
- 입력 검증 규칙은 `docs/API.md` "회원가입 검증 규칙"과 똑같이 맞춘다. 비밀번호는 조합을 강제하지 않는다.
- 내 정보 수정·탈퇴는 현재 비밀번호가 필요하다. 틀리면 `INVALID_PASSWORD`(400).
- 견본이므로 `docs/ARCHITECTURE.md` 2절 템플릿의 모든 파일을 실제로 채운다.
