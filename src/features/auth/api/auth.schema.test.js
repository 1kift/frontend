import { describe, expect, it } from 'vitest'
import { request } from '@/shared/api/http'
import { login, logout, reissue } from './auth.api'
import { availabilitySchema, loginSchema, signupResultSchema, userSchema } from './auth.schema'

const rawUser = {
  email: 'user1@gmail.com',
  name: '홍길동',
  nickname: '길동',
  phone: '01000000001',
  role: 'USER',
  createdAt: '2026-12-04T12:00:00',
}

describe('loginSchema (POST /auth/login 응답)', () => {
  it('두 토큰만 받는다', () => {
    const tokens = { accessToken: 'token', refreshToken: 'refresh' }
    expect(loginSchema.parse({ ...tokens, extra: true })).toEqual(tokens)
  })

  it('토큰이 없거나 비어 있으면 거부한다', () => {
    expect(loginSchema.safeParse({}).success).toBe(false)
    expect(loginSchema.safeParse({ accessToken: '', refreshToken: 'r' }).success).toBe(false)
    expect(loginSchema.safeParse({ accessToken: 'a' }).success).toBe(false)
    expect(loginSchema.safeParse({ accessToken: 'a', refreshToken: ' ' }).success).toBe(false)
  })
})

describe('signupResultSchema (POST /auth/signup 응답)', () => {
  it('숫자 회원 ID를 밖으로 내보내지 않는다', () => {
    expect(signupResultSchema.parse(1)).toBeNull()
  })

  it('응답 모양이 달라도 실패하지 않는다 (가입은 이미 끝났다)', () => {
    expect(signupResultSchema.parse(undefined)).toBeNull()
    expect(signupResultSchema.parse({ id: 1 })).toBeNull()
  })
})

describe('availabilitySchema (GET /auth/check/* 응답)', () => {
  it('쓸 수 있는지를 불리언으로만 받는다', () => {
    expect(availabilitySchema.parse({ available: false })).toEqual({ available: false })
    expect(availabilitySchema.safeParse({ available: 'false' }).success).toBe(false)
    expect(availabilitySchema.safeParse({}).success).toBe(false)
  })
})

describe('userSchema (GET /users/me 응답 → 내 정보)', () => {
  it('화면에 쓰는 값만 내보낸다 (createdAt은 뺀다)', () => {
    expect(userSchema.parse(rawUser)).toEqual({
      email: 'user1@gmail.com',
      name: '홍길동',
      nickname: '길동',
      phone: '01000000001',
      role: 'USER',
    })
  })

  it('모르는 권한은 거부한다', () => {
    expect(userSchema.safeParse({ ...rawUser, role: 'OWNER' }).success).toBe(false)
  })
})

// 가짜 응답이 계약과 맞는지 실제 요청 경로(shared/api/http)로 확인한다.
describe('가짜 응답 (src/mocks/handlers/auth.js)', () => {
  const post = (path, schema, body) => request(`/api/v1/auth/${path}`, schema, { method: 'POST', body })
  const newUser = {
    email: 'new@example.com',
    password: 'asdf1234',
    name: '새회원',
    nickname: '새회원',
    phone: '01099999999',
  }

  it('시드 계정으로 로그인하면 토큰을 준다', async () => {
    const { accessToken } = await post('login', loginSchema, { email: 'user1@gmail.com', password: 'asdf1234' })
    expect(accessToken).not.toBe('')
  })

  it('로그인별로 재발급하고 사용한 토큰이나 로그아웃한 토큰은 다시 쓸 수 없다', async () => {
    const account = { email: 'user1@gmail.com', password: 'asdf1234' }
    const first = await login(account)
    const other = await login(account)
    const next = await reissue(first.refreshToken)
    expect(next.accessToken).not.toBe(first.accessToken)
    expect(next.refreshToken).not.toBe(first.refreshToken)
    const invalid = { status: 401, code: 'INVALID_REFRESH_TOKEN' }
    await expect(reissue(first.refreshToken)).rejects.toMatchObject(invalid)
    await logout(next.refreshToken)
    await expect(reissue(next.refreshToken)).rejects.toMatchObject(invalid)
    await expect(reissue(other.refreshToken)).resolves.toHaveProperty('accessToken')
  })

  it('비밀번호가 틀리면 401 LOGIN_FAILED', async () => {
    await expect(
      post('login', loginSchema, { email: 'user1@gmail.com', password: 'wrong123' }),
    ).rejects.toMatchObject({ status: 401, code: 'LOGIN_FAILED' })
  })

  it('가입한 계정으로 로그인할 수 있고, 다시 가입하면 409 DUPLICATE_EMAIL', async () => {
    await expect(post('signup', signupResultSchema, newUser)).resolves.toBeNull()
    const { email, password } = newUser
    await expect(post('login', loginSchema, { email, password })).resolves.toHaveProperty('accessToken')
    await expect(post('signup', signupResultSchema, newUser)).rejects.toMatchObject({
      status: 409,
      code: 'DUPLICATE_EMAIL',
    })
  })

  it('가입 값이 규칙에 맞지 않으면 400 INVALID_INPUT과 필드별 사유', async () => {
    const error = await post('signup', signupResultSchema, { ...newUser, password: 'short', phone: '010-1234-5678' }).catch(
      (e) => e,
    )
    expect(error).toMatchObject({ status: 400, code: 'INVALID_INPUT' })
    expect(Object.keys(error.fieldErrors)).toEqual(['password', 'phone'])
  })

  it('중복 검사는 이미 있는 값이면 available: false', async () => {
    const check = (field, value) =>
      request(`/api/v1/auth/check/${field}?value=${encodeURIComponent(value)}`, availabilitySchema)
    await expect(check('email', 'user1@gmail.com')).resolves.toEqual({ available: false })
    await expect(check('nickname', '아무도안쓰는이름')).resolves.toEqual({ available: true })
    await expect(check('phone', '01088888888')).resolves.toEqual({ available: true })
  })

  it('토큰 없이 내 정보를 부르면 401 UNAUTHORIZED', async () => {
    await expect(request('/api/v1/users/me', userSchema)).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' })
  })
})
