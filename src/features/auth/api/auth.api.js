// 회원 API (docs/API.md "인증")
import { request } from '@/shared/api/http'
import { availabilitySchema, loginSchema, logoutSchema, signupResultSchema, userSchema } from './auth.schema'

function postAuth(path, schema, body) {
  return request('/api/v1/auth/' + path, schema, { method: 'POST', body, auth: false })
}

/** 로그인. 이메일이나 비밀번호가 틀리면 401 LOGIN_FAILED. */
export function login({ email, password }) {
  return postAuth('login', loginSchema, { email, password })
}

export function reissue(refreshToken) {
  return postAuth('reissue', loginSchema, { refreshToken })
}

export function logout(refreshToken) {
  return postAuth('logout', logoutSchema, { refreshToken })
}

/** 회원가입. 중복이면 409 DUPLICATE_*, 규칙에 맞지 않으면 400 INVALID_INPUT. */
export function signup({ email, password, name, nickname, phone }) {
  return postAuth('signup', signupResultSchema, { email, password, name, nickname, phone })
}

/** 중복 검사. @param {'email' | 'nickname' | 'phone'} field */
export function checkAvailability(field, value, { signal } = {}) {
  return request(`/api/v1/auth/check/${field}?${new URLSearchParams({ value })}`, availabilitySchema, { signal, auth: false })
}

/** 내 정보. 로그인이 필요하다. handleUnauthorized가 false면 401이어도 로그인 화면으로 보내지 않는다. */
export function getMe({ signal, handleUnauthorized } = {}) {
  return request('/api/v1/users/me', userSchema, { signal, handleUnauthorized })
}
