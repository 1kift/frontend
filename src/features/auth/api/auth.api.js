// 회원 API (docs/API.md "인증")
import { request } from '@/shared/api/http'
import { loginSchema, userSchema } from './auth.schema'

/** 로그인. 이메일이나 비밀번호가 틀리면 401 LOGIN_FAILED. */
export function login({ email, password }) {
  return request('/api/v1/auth/login', loginSchema, { method: 'POST', body: { email, password } })
}

/** 내 정보. 로그인이 필요하다. */
export function getMe({ signal } = {}) {
  return request('/api/v1/users/me', userSchema, { signal })
}
