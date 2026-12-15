import { describe, expect, it } from 'vitest'
import { ApiError, CLIENT_ERROR_CODE } from '@/shared/api/errors'
import { loginErrorMessage, toSafeRedirect } from './auth.model'

describe('toSafeRedirect (주소의 ?redirect= 값)', () => {
  it('우리 사이트 경로는 쿼리와 해시까지 그대로 쓴다', () => {
    expect(toSafeRedirect('/me/products')).toBe('/me/products')
    expect(toSafeRedirect('/checkout/order-1?expiresAt=123#pay')).toBe('/checkout/order-1?expiresAt=123#pay')
  })

  it('값이 여러 개면 첫 번째를 쓴다', () => {
    expect(toSafeRedirect(['/me/products', '/events/1'])).toBe('/me/products')
  })

  it('없거나 경로가 아니면 첫 화면으로 보낸다', () => {
    for (const value of [undefined, null, '', [], 'me/products']) expect(toSafeRedirect(value)).toBe('/')
  })

  it.each(['https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', '/..//evil.example', 'javascript:alert(1)'])(
    '바깥으로 나가는 값(%j)은 쓰지 않는다',
    (value) => {
      expect(toSafeRedirect(value)).toBe('/')
    },
  )
})

describe('loginErrorMessage (로그인 실패 → 화면 문구)', () => {
  it('이메일과 비밀번호 중 무엇이 틀렸는지 알려 주지 않는다', () => {
    const error = new ApiError({ code: 'LOGIN_FAILED', status: 401 })
    expect(loginErrorMessage(error)).toBe('이메일 또는 비밀번호가 맞지 않아요. 다시 확인해 주세요.')
  })

  it('요청 형식 오류, 네트워크 오류, 그 밖의 오류를 나눈다', () => {
    expect(loginErrorMessage(new ApiError({ code: 'INVALID_LOGIN_REQUEST', status: 400 }))).toBe(
      '이메일과 비밀번호를 다시 입력해 주세요.',
    )
    expect(loginErrorMessage(new ApiError({ code: CLIENT_ERROR_CODE.NETWORK_ERROR, status: 0 }))).toBe(
      '네트워크 연결을 확인해 주세요.',
    )
    expect(loginErrorMessage(new ApiError({ code: 'INTERNAL_ERROR', status: 500 }))).toBe(
      '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.',
    )
  })
})
