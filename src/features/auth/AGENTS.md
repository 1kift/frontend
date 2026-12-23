# features/auth: 회원가입, 로그인, 내 정보

> 이 폴더에서 일할 때 먼저 읽는 안내다. 팀 규칙은 루트 `AGENTS.md`가 우선한다. 공개하는 것, 쓰는 백엔드 API, 상태가 바뀌면 같은 PR에서 이 파일도 고친다.

| 항목 | 내용 |
|---|---|
| 고칠 수 있는 파일 | `src/features/auth/`, `src/pages/LoginPage.vue`, `src/pages/SignupPage.vue`, `src/mocks/handlers/auth.js`, 그리고 `src/app/router/routes.js`·`src/mocks/handlers/index.js`에서 이 파트를 등록하는 줄. **기능 PR에서는 이 밖의 파일을 고치지 않는다** (AGENTS.md CRITICAL) |
| 상태 | 로그인, 회원가입, 로그인 가드, 토큰 교체와 서버 로그아웃이 있다. 2026-12-22에 백엔드 #48의 재발급·동시 요청·로그아웃을 MSW로 검증했다. 로컬 Spring 서버에서만 액세스 토큰 수명을 1분으로 줄여 두 탭이 재발급 한 번으로 내 정보를 조회하는지, 새로고침 후 로그인이 유지되는지, 로그아웃하면 다른 탭도 로그아웃되고 DB에서 리프레시 토큰이 삭제되는지 확인했다. 가입·중복 검사·만료 응답은 갱신 도입 전에 확인했다. 다른 feature가 복사해서 시작할 **견본**이다 (`docs/FOUNDATION.md` 8) |
| 쓰는 곳 | `pages/LoginPage.vue`, `pages/SignupPage.vue`, 공통 헤더(`src/app/AppHeader.vue`의 로그인 상태와 로그아웃), 라우터의 로그인 필요 화면(`meta.requiresAuth`), chat(STOMP 연결 토큰) |
| 쓰는 백엔드 API | `POST /api/v1/auth/signup`, `POST /api/v1/auth/login`, `POST /api/v1/auth/reissue`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/check/{email,nickname,phone}`, `GET /api/v1/users/me`. 내 정보 수정·탈퇴·비밀번호 확인 API는 화면이 없어서 아직 계약에 없다 |
| 가짜 응답 | `src/mocks/handlers/auth.js`. 시드 계정 `user1@gmail.com` / `asdf1234`로 로그인된다. 가입한 계정은 새로고침하면 사라진다 |

## 공개하는 것 (`index.js`)
| 이름 | 하는 일 |
|---|---|
| `useAuth()` | `{ session, isLoggedIn, loginExpired, logout }`. `session`은 로그인·로그아웃·만료마다 바뀌는 캐시 구분용 번호다. 만료되면 `isLoggedIn`은 `false`, `loginExpired`는 `true`가 된다 |
| `useMeQuery()` | 내 정보 `{ email, name, nickname, phone, role }`. 로그인했을 때만 부른다 |
| `useQuietMeQuery()` | 같은 내 정보. 로그인이 만료되면 로그아웃 상태로 바꾸고, 로그인이 필요한 화면에서만 로그인 화면으로 보낸다. 로그인 없이도 보는 화면에서 쓴다 (공통 헤더의 관리자 메뉴, 채팅) |
| `getAccessToken()` | chat의 STOMP CONNECT 헤더 전용. 로그인하지 않았으면 `null` |
| `installAuth({ router })` | 앱 시작 때 한 번. 토큰 provider, 401 처리, 로그인 가드, 다른 탭과 로그인 상태 맞추기 |
| `useLogin()` | `{ login({ email, password }), loggingIn, errorMessage }`. 성공 뒤에도 `loggingIn`은 `true`로 남는다 |
| `toSafeRedirect(value)` | 주소의 `?redirect=` 값 → 우리 사이트 경로. 바깥 주소면 `/` |
| `AuthLoginForm` | 로그인 폼. props `loading`, `errorMessage` / emits `submit` |
| `useSignupForm()` | `{ form, fieldErrors, submit, submitting, errorMessage }`. 규칙 검사, 중복 검사, 가입. 성공 뒤에도 `submitting`은 `true`로 남는다 |
| `AuthSignupForm` | 회원가입 폼. props `modelValue`, `fieldErrors`, `loading`, `errorMessage` / emits `update:modelValue`, `submit` |

## 주의할 점
- 토큰은 Pinia + localStorage에 둔다 (ADR-006). 새 탭도 로그인된 채로 열리고, 한 탭에서 로그인·로그아웃하면 `storage` 이벤트로 다른 탭도 바뀐다 (`installAuth`, `syncToken`). 이때 로그인이 필요한 화면은 로그인 화면으로 보내고, 결제 화면(`meta.logoOnly`)은 그대로 둔다. `shared/api/http.js`에 `setAuthTokenProvider`, `setUnauthorizedHandler`로 연결한다. 다른 feature가 토큰을 직접 읽지 않게 한다. 예외는 `http.js`를 지나지 않는 chat의 STOMP 연결 하나다 (`getAccessToken()`).
- 로그인·재발급·로그아웃은 `auth: false`로 보낸다. `http.js`는 인증 요청의 실패로 다시 갱신하거나 다른 탭의 로그인을 지우지 않는다. 로그아웃은 로컬에서 즉시 끝내고 최신 리프레시 토큰의 회수를 요청한다.
- `useQuietMeQuery`의 `handleUnauthorized: false`는 갱신을 시도하고 최종 401에서만 로그인 상태를 바꾼다. 쿼리 키는 `useMeQuery`와 나눠 둔다.
- 화면을 켜 둔 채 가만히 있으면 서버에 묻는 요청이 없어 만료를 알 수 없다. 그래서 `useQuietMeQuery`가 토큰에 적힌 만료 시각(`exp`) 1초 뒤에 한 번 더 묻는다 (`expiryCheckDelay`). 만료됐다고 화면이 정하지 않고 서버의 401로만 판단한다. 결제 화면(`meta.logoOnly`)에는 이 조회가 없어서 결제 중에 로그인 화면으로 보내지 않는다.
- 중복 검사는 입력 중 안내일 뿐이다. 검사가 실패해도 가입을 막지 않고, 가입할 때 서버가 돌려주는 `DUPLICATE_*`로 판단한다.
- 가입 응답에는 토큰이 없다. 가입하면 `/login?joined=1`로 보내 직접 로그인하게 한다.
- 로그인 뒤 돌아갈 `?redirect=` 값은 누구나 바꿀 수 있다. 우리 사이트 경로만 받는다 (`toSafeRedirect`).
- 로그인 필터와 재발급 API가 `data: { accessToken, refreshToken }`을 준다. 액세스는 10분, 리프레시는 최초 로그인부터 60분이다. 이름·닉네임·권한은 `GET /users/me`로 받는다.
- `401 TOKEN_EXPIRED`는 같은 로그인에서 한 번의 갱신을 공유한다. 두 토큰을 함께 교체하고 GET만 한 번 다시 보낸다. 변경 요청은 만료까지 5초 이하면 보내기 전에 갱신한다. 이미 보낸 POST는 반복하지 않는다.
- `kift.auth`에 로그인 구분자와 두 토큰을 함께 쓴다. 재발급은 `session`을 바꾸지 않는다. 이전 버전의 `kift.accessToken`만 남아 있다면 만료 시 한 번 다시 로그인해야 한다.
- 개발 서버에 HTTP와 IP 주소로 접속하면 `crypto.randomUUID()`를 쓸 수 없어 `crypto.getRandomValues()`로 로그인 구분자를 만든다. 이 값은 로그인마다 달라지고 토큰 재발급 때는 유지된다.
- 입력 검증 규칙은 `docs/API.md` "회원가입 검증 규칙"과 똑같이 맞춘다. 비밀번호는 조합을 강제하지 않는다.
- 내 정보 수정·탈퇴는 현재 비밀번호가 필요하다. 틀리면 `INVALID_PASSWORD`(400).
- 견본이므로 `docs/ARCHITECTURE.md` 2절 템플릿의 모든 파일을 실제로 채운다.
