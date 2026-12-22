import { describe, expect, it } from 'vitest'
import { ApiError, CLIENT_ERROR_CODE } from '@/shared/api/errors'
import {
  expiryCheckDelay,
  loginErrorMessage,
  needsRenewal,
  signupErrorMessage,
  signupFieldErrors,
  toSafeRedirect,
  toSignupRequest,
  validateSignup,
} from './auth.model'

const SIGNUP = {
  email: 'new@example.com',
  password: 'asdf1234',
  name: '홍길동',
  nickname: '길동',
  phone: '01012345678',
}

describe('expiryCheckDelay (로그인이 만료됐는지 서버에 물어볼 때까지)', () => {
  const NOW = 1_766_200_000_000
  // JWT는 base64url이라 +와 / 대신 -와 _를 쓰고 =를 뺀다. 닉네임에 한글이 있어도 읽어야 한다.
  const jwt = (payload) => {
    const bytes = new TextEncoder().encode(JSON.stringify(payload))
    const body = btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
    return `header.${body}.signature`
  }

  it('토큰에 적힌 만료 시각 1초 뒤에 묻는다', () => {
    expect(expiryCheckDelay(jwt({ nickname: '다람쥐???>>>', exp: NOW / 1000 + 600 }), NOW)).toBe(601_000)
  })

  it('변경 요청은 토큰이 만료됐거나 5초 이하로 남았을 때 먼저 갱신한다', () => {
    expect(needsRenewal(jwt({ exp: NOW / 1000 + 6 }), NOW)).toBe(false)
    expect(needsRenewal(jwt({ exp: NOW / 1000 + 5 }), NOW)).toBe(true)
    expect(needsRenewal(jwt({ exp: NOW / 1000 - 1 }), NOW)).toBe(true)
    expect(needsRenewal('mock', NOW)).toBe(false)
  })

  it('시각이 지났는데도 서버가 받아 주면 1분마다 다시 묻는다 (기기 시계가 빠를 때)', () => {
    expect(expiryCheckDelay(jwt({ exp: NOW / 1000 }), NOW)).toBe(60_000)
    expect(expiryCheckDelay(jwt({ exp: NOW / 1000 - 300 }), NOW)).toBe(60_000)
  })

  it('만료 시각을 읽을 수 없으면 묻지 않는다', () => {
    for (const token of [null, '', 'mock-token-user1%40gmail.com', jwt({}), jwt({ exp: 'soon' })]) {
      expect(expiryCheckDelay(token, NOW)).toBe(false)
    }
  })
})

describe('toSignupRequest (입력 → 보낼 값)', () => {
  it('앞뒤 공백과 휴대폰 하이픈을 없앤다. 비밀번호는 건드리지 않는다', () => {
    expect(
      toSignupRequest({
        email: ' new@example.com ',
        password: ' asdf1234',
        name: ' 홍길동 ',
        nickname: '길동 ',
        phone: '010-1234-5678',
      }),
    ).toEqual({ ...SIGNUP, password: ' asdf1234' })
  })
})

describe('validateSignup (docs/API.md "회원가입 검증 규칙")', () => {
  it('규칙에 맞으면 오류가 없다', () => {
    expect(validateSignup(SIGNUP)).toEqual({})
  })

  it('비어 있으면 모든 필드에 문구를 준다', () => {
    const empty = { email: '', password: '', name: '', nickname: '', phone: '' }
    expect(Object.keys(validateSignup(empty))).toEqual(['email', 'password', 'name', 'nickname', 'phone'])
  })

  it.each([
    ['email', ['a@b.co', `${'a'.repeat(249)}@b.com`], ['abc', 'a@', 'a b@c.com', `${'a'.repeat(250)}@b.com`]],
    ['password', ['12345678', 'a'.repeat(20), '!@#$%^&*'], ['1234567', 'a'.repeat(21), 'asdf 1234', '비밀번호1234']],
    ['name', ['가'.repeat(10)], ['가'.repeat(11)]],
    ['nickname', ['가'.repeat(20)], ['가'.repeat(21)]],
    ['phone', ['01012345678'], ['0101234567', '01112345678', '010123456789']],
  ])('%s의 경계값', (field, valid, invalid) => {
    for (const value of valid) expect(validateSignup({ ...SIGNUP, [field]: value })).toEqual({})
    for (const value of invalid) expect(Object.keys(validateSignup({ ...SIGNUP, [field]: value }))).toEqual([field])
  })
})

describe('가입 실패 → 화면 문구', () => {
  const apiError = (status, code, fieldErrors) => new ApiError({ status, code, fieldErrors })

  it('중복은 그 필드의 오류다', () => {
    expect(signupFieldErrors(apiError(409, 'DUPLICATE_EMAIL'))).toEqual({ email: '이미 사용 중인 이메일이에요.' })
    expect(signupFieldErrors(apiError(409, 'DUPLICATE_NICKNAME'))).toEqual({
      nickname: '이미 사용 중인 닉네임이에요.',
    })
    expect(signupFieldErrors(apiError(409, 'DUPLICATE_PHONE'))).toEqual({
      phone: '이미 사용 중인 휴대폰 번호예요.',
    })
  })

  it('서버 검증 실패는 아는 필드만, 서버 문구 대신 우리 문구로 보여 준다', () => {
    const errors = signupFieldErrors(apiError(400, 'INVALID_INPUT', { phone: '올바르지 않습니다.', unknown: 'x' }))
    expect(errors).toEqual({ phone: validateSignup({ ...SIGNUP, phone: '1' }).phone })
  })

  it('필드에 붙일 수 없는 오류는 전체 문구로 알린다', () => {
    expect(signupFieldErrors(apiError(409, 'DUPLICATE_USER'))).toEqual({})
    expect(signupErrorMessage(apiError(409, 'DUPLICATE_USER'))).toBe('이미 가입한 정보예요. 로그인해 주세요.')
    expect(signupErrorMessage(apiError(0, CLIENT_ERROR_CODE.NETWORK_ERROR))).toBe('네트워크 연결을 확인해 주세요.')
    expect(signupErrorMessage(apiError(500, 'INTERNAL_ERROR'))).toBe(
      '가입하지 못했어요. 잠시 후 다시 시도해 주세요.',
    )
  })

  it('시간 초과나 응답 모양 오류는 가입됐을 수도 있다고 알린다', () => {
    for (const code of [CLIENT_ERROR_CODE.TIMEOUT, CLIENT_ERROR_CODE.INVALID_RESPONSE]) {
      expect(signupErrorMessage(apiError(0, code))).toBe('가입 결과를 확인하지 못했어요. 먼저 로그인해 보세요.')
    }
  })
})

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
