// admin의 상수와 순수 함수 (docs/ARCHITECTURE.md 2절)
import { CLIENT_ERROR_CODE } from '@/shared/api/errors'
import { formatClock, formatDate } from '@/shared/lib/format'

// ── 오류 문구. 서버 문구(message)가 아니라 code로 정한다.

const COMMON_MESSAGES = {
  FORBIDDEN: '관리자 권한이 없어요. 관리자 계정으로 다시 로그인해 주세요.',
  [CLIENT_ERROR_CODE.NETWORK_ERROR]: '네트워크 연결을 확인해 주세요.',
}

/** 불러오지 못했을 때의 화면 문구. messages: 화면마다 정한 code → 문구 */
export function adminLoadErrorMessage(error, messages = {}) {
  return messages[error?.code] ?? COMMON_MESSAGES[error?.code] ?? '불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
}

const UNKNOWN_RESULT = '반영됐는지 확인하지 못했어요. 목록을 먼저 확인해 주세요.'
const ACTION_MESSAGES = {
  ...COMMON_MESSAGES,
  // 서버에는 반영됐을 수 있다. 실패했다고 하면 다시 눌러 두 번 등록된다.
  [CLIENT_ERROR_CODE.TIMEOUT]: UNKNOWN_RESULT,
  [CLIENT_ERROR_CODE.INVALID_RESPONSE]: UNKNOWN_RESULT,
}

/** 등록·수정·삭제 같은 변경이 실패했을 때의 화면 문구. messages: 화면마다 정한 code → 문구 */
export function adminActionErrorMessage(error, messages = {}) {
  return messages[error?.code] ?? ACTION_MESSAGES[error?.code] ?? '처리하지 못했어요. 잠시 후 다시 시도해 주세요.'
}

// ── 폼

const MAX_INT = 2_147_483_647 // 백엔드 int

/** 숫자 입력 칸의 글자 → 0 이상 정수. 쉼표는 없애고, 숫자가 아니면 null */
export function parseCount(text) {
  const digits = text.replace(/[\s,]/g, '')
  return /^\d+$/.test(digits) ? Number(digits) : null
}

const isCount = (value, min = 0) => Number.isInteger(value) && value >= min && value <= MAX_INT

/** 규칙에 맞지 않는 필드별 문구. 모두 맞으면 빈 객체 */
function validate(rules, request) {
  return Object.fromEntries(
    Object.entries(rules)
      .filter(([field, rule]) => !rule.isValid(request[field]))
      .map(([field, rule]) => [field, rule.message]),
  )
}

/** 서버의 INVALID_INPUT 중 폼에 있는 필드 → 필드별 문구 */
function rejectedFields(rules, error) {
  return Object.fromEntries(
    Object.entries(rules)
      .filter(([field]) => error?.fieldErrors?.[field])
      .map(([field, rule]) => [field, rule.message]),
  )
}

// ── 상품

/** 상품 목록에서 무엇을 볼지 */
export const PRODUCT_FILTER = Object.freeze({ ACTIVE: 'active', ALL: 'all' })

/** 검색 칸의 값 */
export function emptyProductSearch() {
  return { keyword: '', filter: PRODUCT_FILTER.ACTIVE }
}

/** 검색 칸의 값 → 목록 조회 조건 */
export function toProductFilters({ keyword, filter }) {
  return { keyword: keyword.trim(), includeDeleted: filter === PRODUCT_FILTER.ALL }
}

// 백엔드 ProductFieldRules와 같게 맞춘다 (docs/API.md "상품·이벤트 관리"). 순서는 화면의 입력 순서다.
const PRODUCT_RULES = {
  code: {
    isValid: (v) => /^[A-Z0-9-]{1,20}$/.test(v),
    message: '영문, 숫자, 하이픈(-)으로 20자까지 넣어 주세요.',
  },
  name: { isValid: (v) => v !== '' && v.length <= 20, message: '상품 이름을 20자까지 넣어 주세요.' },
  price: { isValid: (v) => isCount(v), message: '정가를 0 이상의 숫자로 넣어 주세요.' },
  stock: { isValid: (v) => isCount(v), message: '재고를 0 이상의 숫자로 넣어 주세요.' },
}

export function emptyProductForm() {
  return { code: '', name: '', price: '', stock: '' }
}

/** 상품 → 입력 칸의 글자 */
export function toProductForm({ code, name, price, stock }) {
  return { code, name, price: String(price), stock: String(stock) }
}

/** 입력한 글자 → 서버에 보낼 값. 숫자가 아니면 null이고 validateProduct가 걸러 낸다. */
export function toProductRequest(form) {
  return {
    code: form.code.trim().toUpperCase(),
    name: form.name.trim(),
    price: parseCount(form.price),
    stock: parseCount(form.stock),
  }
}

export function validateProduct(request) {
  return validate(PRODUCT_RULES, request)
}

/** 상품 저장 실패 중 칸에 붙일 수 있는 것 → 필드별 문구. 없으면 빈 객체 */
export function productFieldErrors(error) {
  if (error?.code === 'DUPLICATE_PRODUCT_CODE') {
    return { code: '이미 쓰고 있는 코드예요. 삭제한 상품의 코드도 다시 쓸 수 없어요.' }
  }
  return rejectedFields(PRODUCT_RULES, error)
}

const PRODUCT_MESSAGES = {
  PRODUCT_NOT_FOUND: '이미 삭제됐거나 없는 상품이에요. 목록을 확인해 주세요.',
  PRODUCT_NOT_DELETED: '이미 복구된 상품이에요. 목록을 확인해 주세요.',
}

/** 수정할 상품을 불러오지 못함 → 화면 문구 */
export function productLoadErrorMessage(error) {
  return adminLoadErrorMessage(error, PRODUCT_MESSAGES)
}

/** 상품 등록·수정·삭제·복구 실패 → 화면 문구 */
export function productErrorMessage(error) {
  return adminActionErrorMessage(error, PRODUCT_MESSAGES)
}

// ── 채팅

/** 제재 종류 (백엔드 SanctionType) */
export const SANCTION_TYPE = Object.freeze({ WARNING: 'WARNING', BAN: 'BAN' })

export const SANCTION_TYPE_LABEL = Object.freeze({ WARNING: '경고', BAN: '정지' })

/** 제재 이유 (백엔드 SanctionReason) → 화면 문구. 순서는 고르는 순서다. */
export const SANCTION_REASON_LABEL = Object.freeze({
  SPAM: '도배',
  ABUSE: '욕설·비방',
  ADVERTISEMENT: '광고',
  PRIVACY: '개인정보 노출',
  OTHER: '기타',
})

/** epoch ms → "12월 4일 12:00" */
export function formatChatTime(epochMs) {
  return `${formatDate(epochMs)} ${formatClock(epochMs)}`
}

/** 제재한 뒤의 안내. appliedType: 서버가 실제로 건 제재. 모르면 null */
export function sanctionNotice(nickname, requestedType, appliedType) {
  if (requestedType === SANCTION_TYPE.BAN) return `${nickname} 님을 정지했어요.`
  if (appliedType === SANCTION_TYPE.BAN) return `${nickname} 님의 경고가 쌓여서 정지됐어요.`
  return `${nickname} 님에게 경고했어요.`
}

/** 서버가 성공이라고 했지만 제재가 걸려 있지 않음 (admin.schema.js의 sanctionResultSchema) */
export const SANCTION_NOT_APPLIED = 'SANCTION_NOT_APPLIED'

const CHAT_MESSAGES = {
  NOT_FOUND: '이미 숨겼거나 보관 기간이 지난 채팅이에요. 목록을 확인해 주세요.',
  CONFLICT: '이미 정지된 회원이에요. 제재 목록을 확인해 주세요.',
  [SANCTION_NOT_APPLIED]: '이 채팅으로 한 제재는 이미 끝나서 다시 걸 수 없어요. 이 회원의 다른 채팅으로 제재해 주세요.',
}

const SANCTION_MESSAGES = {
  NOT_FOUND: '없는 제재예요. 제재 목록을 확인해 주세요.',
  CONFLICT: '이미 끝난 제재예요. 제재 목록을 확인해 주세요.',
}

/** 채팅 숨김, 경고, 정지 실패 → 화면 문구 */
export function chatErrorMessage(error) {
  return adminActionErrorMessage(error, CHAT_MESSAGES)
}

/** 제재 해제 실패 → 화면 문구 */
export function sanctionErrorMessage(error) {
  return adminActionErrorMessage(error, SANCTION_MESSAGES)
}
