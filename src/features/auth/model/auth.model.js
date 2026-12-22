// auth의 상수와 순수 함수 (docs/ARCHITECTURE.md 2절)
import { CLIENT_ERROR_CODE } from '@/shared/api/errors'

/** 회원 권한. 백엔드 값 그대로다 (docs/API.md "인증") */
export const USER_ROLE = Object.freeze({ USER: 'USER', ADMIN: 'ADMIN' })

const HOME_PATH = '/'
const BASE_URL = 'http://kift.invalid' // 상대 경로를 풀기 위한 가짜 주소

/**
 * 주소의 ?redirect= 값 → 로그인 뒤 갈 우리 사이트 경로. 주소는 누구나 바꿀 수 있어서 바깥으로 나가는 값은 버린다.
 * 브라우저는 '/\evil.example'이나 탭이 섞인 값도 바깥 주소로 읽으므로, 문자열이 아니라 URL로 풀어서 확인한다.
 */
export function toSafeRedirect(value) {
  const raw = Array.isArray(value) ? value[0] : value
  if (typeof raw !== 'string' || !raw.startsWith('/') || !URL.canParse(raw, BASE_URL)) return HOME_PATH
  const url = new URL(raw, BASE_URL)
  if (url.origin !== BASE_URL || url.pathname.startsWith('//')) return HOME_PATH
  return url.pathname + url.search + url.hash
}

const EXPIRY_MARGIN_MS = 1000
const EXPIRY_RECHECK_MS = 60_000
const WRITE_MARGIN_MS = 5_000

/** 액세스 토큰(JWT)에 적힌 만료 시각 (epoch ms). 읽을 수 없으면 null */
function getTokenExpiresAt(token) {
  try {
    const { exp } = JSON.parse(atob(token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')))
    return Number.isFinite(exp) ? exp * 1000 : null
  } catch {
    return null
  }
}

/** 재전송할 수 없는 변경 요청 직전에만 쓰는 힌트. 실제 만료 여부는 서버가 판단한다. */
export function needsRenewal(token, now) {
  const expiresAt = getTokenExpiresAt(token)
  return expiresAt !== null && expiresAt <= now + WRITE_MARGIN_MS
}

/**
 * 로그인이 만료됐는지 서버에 물어볼 때까지 기다릴 시간(ms). 만료 시각을 읽을 수 없으면 false(묻지 않는다).
 * 만료됐다고 여기서 정하지 않는다: 기기 시계가 빠르면 아직 쓸 수 있는 토큰이다. 그때는 1분마다 다시 묻는다.
 */
export function expiryCheckDelay(token, now) {
  const expiresAt = getTokenExpiresAt(token)
  if (expiresAt === null) return false
  return expiresAt > now ? expiresAt - now + EXPIRY_MARGIN_MS : EXPIRY_RECHECK_MS
}

/** 로그인 실패 → 화면 문구. 이메일과 비밀번호 중 무엇이 틀렸는지는 서버도 알려 주지 않는다. */
export function loginErrorMessage(error) {
  if (error?.code === 'LOGIN_FAILED') return '이메일 또는 비밀번호가 맞지 않아요. 다시 확인해 주세요.'
  if (error?.code === CLIENT_ERROR_CODE.NETWORK_ERROR) return '네트워크 연결을 확인해 주세요.'
  if (error?.status === 400) return '이메일과 비밀번호를 다시 입력해 주세요.'
  return '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.'
}

// ── 회원가입

// 백엔드 UserFieldRules와 같게 맞춘다 (docs/API.md "회원가입 검증 규칙"). 순서는 화면의 입력 순서다.
const SIGNUP_RULES = {
  email: {
    isValid: (v) => v.length <= 255 && /^[^\s@]+@[^\s@]+$/.test(v),
    message: '이메일 주소를 확인해 주세요.',
  },
  password: {
    isValid: (v) => /^[\x21-\x7E]{8,20}$/.test(v),
    message: '영문, 숫자, 특수문자로 8~20자를 넣어 주세요.',
  },
  name: { isValid: (v) => v !== '' && v.length <= 10, message: '이름을 10자까지 넣어 주세요.' },
  nickname: { isValid: (v) => v !== '' && v.length <= 20, message: '닉네임을 20자까지 넣어 주세요.' },
  phone: { isValid: (v) => /^010\d{8}$/.test(v), message: '010으로 시작하는 번호 11자리를 넣어 주세요.' },
}

/** 중복 검사 API가 있는 필드 → 중복일 때 문구 */
export const DUPLICATE_MESSAGE = Object.freeze({
  email: '이미 사용 중인 이메일이에요.',
  nickname: '이미 사용 중인 닉네임이에요.',
  phone: '이미 사용 중인 휴대폰 번호예요.',
})

const DUPLICATE_FIELD = { DUPLICATE_EMAIL: 'email', DUPLICATE_NICKNAME: 'nickname', DUPLICATE_PHONE: 'phone' }

export function emptySignupForm() {
  return { email: '', password: '', name: '', nickname: '', phone: '' }
}

/** 입력한 값 → 서버에 보낼 값. 앞뒤 공백과 휴대폰의 하이픈은 없애고, 비밀번호는 그대로 둔다. */
export function toSignupRequest(form) {
  return {
    email: form.email.trim(),
    password: form.password,
    name: form.name.trim(),
    nickname: form.nickname.trim(),
    phone: form.phone.replace(/[\s-]/g, ''),
  }
}

/** 보낼 값(toSignupRequest) → 규칙에 맞지 않는 필드별 문구. 모두 맞으면 빈 객체 */
export function validateSignup(request) {
  return Object.fromEntries(
    Object.entries(SIGNUP_RULES)
      .filter(([field, rule]) => !rule.isValid(request[field]))
      .map(([field, rule]) => [field, rule.message]),
  )
}

/** 가입 실패 중 필드에 붙일 수 있는 것 → 필드별 문구. 없으면 빈 객체 */
export function signupFieldErrors(error) {
  const duplicated = DUPLICATE_FIELD[error?.code]
  if (duplicated) return { [duplicated]: DUPLICATE_MESSAGE[duplicated] }
  return Object.fromEntries(
    Object.entries(SIGNUP_RULES)
      .filter(([field]) => error?.fieldErrors?.[field])
      .map(([field, rule]) => [field, rule.message]),
  )
}

/**
 * 필드에 붙일 수 없는 가입 실패 → 화면 문구.
 * 시간 초과·응답 모양 오류는 서버에서 가입됐을 수 있으므로 "결과를 모른다"고 알린다.
 */
export function signupErrorMessage(error) {
  if (error?.code === 'DUPLICATE_USER') return '이미 가입한 정보예요. 로그인해 주세요.'
  if (error?.code === CLIENT_ERROR_CODE.NETWORK_ERROR) return '네트워크 연결을 확인해 주세요.'
  if (error?.code === CLIENT_ERROR_CODE.TIMEOUT || error?.code === CLIENT_ERROR_CODE.INVALID_RESPONSE) {
    return '가입 결과를 확인하지 못했어요. 먼저 로그인해 보세요.'
  }
  return '가입하지 못했어요. 잠시 후 다시 시도해 주세요.'
}
