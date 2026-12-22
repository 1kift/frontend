// auth 파트의 가짜 응답. 백엔드와 같은 모양과 에러 코드를 쓴다 (docs/API.md "인증", "회원가입 검증 규칙").
// 가입한 계정은 메모리에만 있다. 새로고침하면 시드 계정만 남는다.
// 토큰은 JWT가 아닌 가짜 문자열이고 만료되지 않는다.
import { http, HttpResponse } from 'msw'

const TOKEN_PREFIX = 'mock-token-'
const activeRefresh = new Map()

function issueTokens(email) {
  const accessToken = TOKEN_PREFIX + encodeURIComponent(email) + ':' + crypto.randomUUID()
  const refreshToken = 'mock-refresh-' + crypto.randomUUID()
  activeRefresh.set(refreshToken, email)
  return HttpResponse.json({ success: true, data: { accessToken, refreshToken } })
}

// 로컬 백엔드의 시드 계정과 이메일·비밀번호가 같다. 이름, 닉네임, 휴대폰은 지어낸 값이다.
const users = [
  {
    email: 'user1@gmail.com',
    password: 'asdf1234',
    name: '홍길동',
    nickname: '길동',
    phone: '01000000001',
    role: 'USER',
    createdAt: '2026-12-04T12:00:00',
  },
]

const FIELD_RULES = {
  email: (v) => v.length <= 255 && /^[^\s@]+@[^\s@]+$/.test(v),
  password: (v) => /^[\x21-\x7E]{8,20}$/.test(v),
  name: (v) => v.trim() !== '' && v.length <= 10,
  nickname: (v) => v.trim() !== '' && v.length <= 20,
  phone: (v) => /^010\d{8}$/.test(v),
}

const DUPLICATE_CODE = { email: 'DUPLICATE_EMAIL', nickname: 'DUPLICATE_NICKNAME', phone: 'DUPLICATE_PHONE' }

const isTaken = (field, value) => users.some((user) => user[field] === value)

function errorResponse(status, code, message, errors = []) {
  return HttpResponse.json({ success: false, error: { code, message, errors } }, { status })
}

export const authHandlers = [
  // 회원가입
  http.post('*/api/v1/auth/signup', async ({ request }) => {
    const body = await request.json()
    const errors = Object.entries(FIELD_RULES)
      .filter(([field, isValid]) => typeof body[field] !== 'string' || !isValid(body[field]))
      .map(([field]) => ({ field, reason: '형식이 올바르지 않습니다.' }))
    if (errors.length > 0) return errorResponse(400, 'INVALID_INPUT', '입력값이 올바르지 않습니다.', errors)

    const duplicated = Object.keys(DUPLICATE_CODE).find((field) => isTaken(field, body[field]))
    if (duplicated) return errorResponse(409, DUPLICATE_CODE[duplicated], '이미 사용 중입니다.')

    const { email, password, name, nickname, phone } = body
    users.push({ email, password, name, nickname, phone, role: 'USER', createdAt: '2026-12-04T12:00:00' })
    return HttpResponse.json(
      { success: true, data: users.length, message: '회원가입이 완료되었습니다.' },
      { status: 201 },
    )
  }),

  // 로그인
  http.post('*/api/v1/auth/login', async ({ request }) => {
    const { email, password } = await request.json()
    const user = users.find((u) => u.email === email && u.password === password)
    if (!user) return errorResponse(401, 'LOGIN_FAILED', '이메일 또는 비밀번호가 올바르지 않습니다.')
    return issueTokens(email)
  }),

  http.post('*/api/v1/auth/reissue', async ({ request }) => {
    const { refreshToken } = await request.json()
    const email = activeRefresh.get(refreshToken)
    if (!email) return errorResponse(401, 'INVALID_REFRESH_TOKEN', '유효하지 않거나 만료된 Refresh Token입니다.')
    activeRefresh.delete(refreshToken)
    return issueTokens(email)
  }),

  http.post('*/api/v1/auth/logout', async ({ request }) => {
    const { refreshToken } = await request.json()
    activeRefresh.delete(refreshToken)
    return HttpResponse.json({ success: true })
  }),

  // 중복 검사 (email, nickname, phone)
  ...Object.keys(DUPLICATE_CODE).map((field) =>
    http.get(`*/api/v1/auth/check/${field}`, ({ request }) => {
      const value = new URL(request.url).searchParams.get('value')
      return HttpResponse.json({ success: true, data: { available: !isTaken(field, value) } })
    }),
  ),

  // 내 정보
  http.get('*/api/v1/users/me', ({ request }) => {
    const authorization = request.headers.get('Authorization')
    if (!authorization) return errorResponse(401, 'UNAUTHORIZED', '로그인이 필요합니다.')
    const [identity] = authorization.split(':')
    const user = users.find((u) => identity === `Bearer ${TOKEN_PREFIX}${encodeURIComponent(u.email)}`)
    if (!user) return errorResponse(401, 'INVALID_TOKEN', '유효하지 않은 토큰입니다.')
    const { email, name, nickname, phone, role, createdAt } = user
    return HttpResponse.json({ success: true, data: { email, name, nickname, phone, role, createdAt } })
  }),
]
