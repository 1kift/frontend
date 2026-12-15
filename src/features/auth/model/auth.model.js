// auth의 상수와 순수 함수 (docs/ARCHITECTURE.md 2절). 회원가입 검증 규칙은 회원가입 PR에서 여기에 둔다.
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

/** 로그인 실패 → 화면 문구. 이메일과 비밀번호 중 무엇이 틀렸는지는 서버도 알려 주지 않는다. */
export function loginErrorMessage(error) {
  if (error?.code === 'LOGIN_FAILED') return '이메일 또는 비밀번호가 맞지 않아요. 다시 확인해 주세요.'
  if (error?.code === CLIENT_ERROR_CODE.NETWORK_ERROR) return '네트워크 연결을 확인해 주세요.'
  if (error?.status === 400) return '이메일과 비밀번호를 다시 입력해 주세요.'
  return '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.'
}
