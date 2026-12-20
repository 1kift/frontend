// admin의 상수와 순수 함수 (docs/ARCHITECTURE.md 2절)
import { CLIENT_ERROR_CODE } from '@/shared/api/errors'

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

// ── 회원

/** 회원 목록에서 무엇을 볼지 */
export const MEMBER_FILTER = Object.freeze({ ALL: 'all', ACTIVE: 'active', WITHDRAWN: 'withdrawn' })

/** 검색 칸의 값 */
export function emptyMemberSearch() {
  return { keyword: '', filter: MEMBER_FILTER.ALL }
}

/** 검색 칸의 값 → 목록 조회 조건. withdrawn이 null이면 탈퇴 여부를 가리지 않는다. */
export function toMemberFilters({ keyword, filter }) {
  return { name: keyword.trim(), withdrawn: filter === MEMBER_FILTER.ALL ? null : filter === MEMBER_FILTER.WITHDRAWN }
}

/** 조회 조건 → 회원이 한 명도 없을 때의 문구 */
export function memberEmptyMessage({ name, withdrawn }) {
  if (name) return '찾는 회원이 없어요.'
  return withdrawn ? '탈퇴한 회원이 없어요.' : '아직 가입한 회원이 없어요.'
}

/** "01012345678" → "010-1234-5678". 모양이 다르면 그대로 둔다. */
export function formatPhone(phone) {
  return phone.replace(/^(\d{3})(\d{4})(\d{4})$/, '$1-$2-$3')
}

const seoulFullDate = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})

/** epoch ms → "2026년 12월 4일". 가입한 날은 몇 년 전일 수 있어서 연도까지 쓴다. */
export function formatJoinDate(epochMs) {
  return seoulFullDate.format(epochMs)
}
