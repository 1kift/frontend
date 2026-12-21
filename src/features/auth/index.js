// auth: 회원가입, 로그인, 액세스 토큰 보관, 로그인 필요 화면 가드. 다른 feature가 복사해서 시작할 견본 구현
// 바깥에 공개할 것만 여기서 export한다 (docs/ARCHITECTURE.md 3-4).

// ── 다른 feature와 페이지가 쓰는 것
//
// useAuth() → { session, isLoggedIn, loginExpired, logout }
//   session: ComputedRef<number>  로그인·로그아웃·만료마다 바뀌는 캐시 구분용 번호. 토큰은 포함하지 않는다.
//   isLoggedIn: ComputedRef<boolean>  토큰을 갖고 있는지. 서버가 401로 만료를 알려 주면 false가 된다.
//   loginExpired: ComputedRef<boolean>  로그아웃한 것이 아니라 만료돼서 isLoggedIn이 false가 됐는지 (안내 문구용)
//   logout(): void  토큰을 지운다. 내 정보도 더는 보이지 않는다. 서버 로그아웃 API는 없다. 화면 이동은 페이지가 한다.
//
// useMeQuery() → vue-query 결과. data: { email, name, nickname, phone, role: 'USER' | 'ADMIN' }
//   GET /api/v1/users/me. 로그인했을 때만 부른다.
//
// useQuietMeQuery() → useMeQuery와 같은 결과
//   로그인이 만료되면(401) 로그아웃 상태로만 바꾼다 (loginExpired). 지금 화면이 로그인이 필요한 화면이면
//   installAuth가 로그인 화면으로 보내고, 아니면 그대로 머문다. 토큰의 만료 시각이 지나면 스스로 한 번 더 확인한다.
//   로그인 없이도 보는 화면(홈)에서, 없어도 되는 정보를 얻을 때만 쓴다 (공통 헤더의 관리자 메뉴, 채팅).
//
// getAccessToken(): string | null
//   채팅의 STOMP CONNECT 헤더 전용 (shared/api/http.js를 지나지 않는 유일한 연결).
//   REST 요청에는 쓰지 않는다: http.js가 알아서 싣는다. 값을 저장하지 말고 연결할 때마다 부른다.
export { useMeQuery, useQuietMeQuery } from './api/auth.queries'
export { useAuth } from './composables/useAuth'
export { getAccessToken } from './model/auth.store'

// ── 앱 조립(src/app/)이 쓰는 것
//
// installAuth({ router }): void  pinia를 등록한 뒤, router를 app에 등록하기 전에 한 번 부른다.
//   - http.js에 토큰 provider와 401 처리를 등록한다. 개발용 토큰(ADR-015)을 대신한다.
//   - meta.requiresAuth 화면에 로그인 없이 들어오면 /login?redirect=<원래 경로>로 보낸다.
//   - 401이면 토큰을 지우고 /login?redirect=<지금 경로>로 보낸다.
//     로그인 실패(LOGIN_FAILED)도 401이라서, 이미 로그인 화면이면 이동하지 않는다.
export { installAuth } from './model/auth.install'

// ── 로그인 화면 (pages/LoginPage.vue)
//
// useLogin() → { login, loggingIn, errorMessage }
//   login({ email, password }): Promise<boolean>  성공하면 토큰을 보관하고 true. 자동 재시도하지 않는다.
//   loggingIn: Ref<boolean>  요청 중이거나 성공한 뒤(이동 전)에 true. errorMessage: Ref<string | null>
//
// toSafeRedirect(value): string
//   주소의 ?redirect= 값 → 로그인 뒤 갈 우리 사이트 경로. 없거나 바깥 주소(//, https: 등)면 '/'.
//
// AuthLoginForm
//   props: loading (Boolean, default false), errorMessage (String, default null)
//   emits: ['submit'] ({ email, password }). 요청 중에는 보내지 않는다.
export { default as AuthLoginForm } from './components/AuthLoginForm.vue'
export { useLogin } from './composables/useLogin'
export { toSafeRedirect } from './model/auth.model'

// ── 회원가입 화면 (pages/SignupPage.vue)
//
// useSignupForm() → { form, fieldErrors, submit, submitting, errorMessage }
//   form: Ref<{ email, password, name, nickname, phone }>  모두 문자열
//   fieldErrors: Ref<Record<필드명, 문구>>  입력 규칙, 중복 검사, 서버 errors를 합친 것
//   submit(): Promise<boolean>  가입되면 true. 자동 로그인은 하지 않는다 (가입 응답에 토큰이 없다).
//   submitting: Ref<boolean>  요청 중이거나 성공한 뒤(이동 전)에 true
//   errorMessage: Ref<string | null>  필드에 붙일 수 없는 오류
//
// AuthSignupForm
//   props: modelValue (Object, required, form), fieldErrors (Object, default {}),
//          loading (Boolean, default false), errorMessage (String, default null)
//   emits: ['update:modelValue', 'submit']
export { default as AuthSignupForm } from './components/AuthSignupForm.vue'
export { useSignupForm } from './composables/useSignupForm'
