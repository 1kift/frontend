import { describe, expect, it } from 'vitest'
import { ApiError, CLIENT_ERROR_CODE } from '@/shared/api/errors'
import {
  adminActionErrorMessage,
  adminEventErrorMessage,
  adminEventFieldErrors,
  adminEventLoadErrorMessage,
  adminLoadErrorMessage,
  chatErrorMessage,
  emptyEventForm,
  emptyMemberSearch,
  emptyProductForm,
  emptyProductSearch,
  formatChatTime,
  formatEventTime,
  formatJoinDate,
  formatPhone,
  MEMBER_FILTER,
  memberEmptyMessage,
  parseCount,
  PRODUCT_FILTER,
  productErrorMessage,
  productFieldErrors,
  productLoadErrorMessage,
  SANCTION_NOT_APPLIED,
  SANCTION_TYPE,
  sanctionErrorMessage,
  sanctionNotice,
  toEventForm,
  toEventRequest,
  toMemberFilters,
  toProductFilters,
  toProductForm,
  toProductRequest,
  validateEvent,
  validateProduct,
} from './admin.model'

const errorOf = (code, status = 409, fieldErrors = {}) => new ApiError({ code, status, fieldErrors })

describe('parseCount', () => {
  it.each([
    ['1000', 1000],
    [' 1,000 ', 1000],
    ['0', 0],
    ['', null],
    ['-1', null],
    ['1.5', null],
    ['1e3', null],
    ['천원', null],
  ])('"%s" → %s', (text, value) => {
    expect(parseCount(text)).toBe(value)
  })
})

describe('오류 문구', () => {
  it('불러오지 못한 이유에 맞게 다음에 할 일을 알려 준다', () => {
    expect(adminLoadErrorMessage(errorOf('FORBIDDEN', 403))).toContain('관리자 계정으로')
    expect(adminLoadErrorMessage(errorOf(CLIENT_ERROR_CODE.NETWORK_ERROR, 0))).toBe('네트워크 연결을 확인해 주세요.')
    expect(adminLoadErrorMessage(errorOf('INTERNAL_ERROR', 500))).toBe('불러오지 못했어요. 잠시 후 다시 시도해 주세요.')
  })

  it('변경 결과를 모르면 실패했다고 하지 않고 목록을 확인하게 한다', () => {
    for (const code of [CLIENT_ERROR_CODE.TIMEOUT, CLIENT_ERROR_CODE.INVALID_RESPONSE]) {
      expect(adminActionErrorMessage(errorOf(code, 0))).toBe(
        '반영됐는지 확인하지 못했어요. 목록을 먼저 확인해 주세요.',
      )
    }
  })

  it('화면마다 정한 문구를 먼저 쓴다', () => {
    expect(adminActionErrorMessage(errorOf('SOME_CODE'), { SOME_CODE: '이미 끝났어요.' })).toBe('이미 끝났어요.')
    expect(adminActionErrorMessage(errorOf('OTHER'), { SOME_CODE: '이미 끝났어요.' })).toBe(
      '처리하지 못했어요. 잠시 후 다시 시도해 주세요.',
    )
    expect(productErrorMessage(errorOf('PRODUCT_NOT_FOUND', 404))).toContain('없는 상품')
  })

  it('상품을 불러오다 시간이 지나면 저장 결과를 확인하라고 하지 않는다', () => {
    expect(productLoadErrorMessage(errorOf('PRODUCT_NOT_FOUND', 404))).toContain('없는 상품')
    expect(productLoadErrorMessage(errorOf(CLIENT_ERROR_CODE.TIMEOUT, 0))).toContain('불러오지 못했어요')
  })
})

describe('상품 검색', () => {
  it('처음에는 삭제하지 않은 상품을 모두 보고, 검색어의 앞뒤 공백은 없앤다', () => {
    expect(toProductFilters(emptyProductSearch())).toEqual({ keyword: '', includeDeleted: false })
    expect(toProductFilters({ keyword: ' 커피 ', filter: PRODUCT_FILTER.ALL })).toEqual({
      keyword: '커피',
      includeDeleted: true,
    })
  })
})

describe('상품 폼', () => {
  const product = { code: 'COFFEE-01', name: '아메리카노', price: 4500, stock: 100, deleted: false }

  it('상품을 입력 칸의 글자로 바꾸고, 다시 보낼 값으로 바꾼다', () => {
    const form = toProductForm(product)
    expect(form).toEqual({ code: 'COFFEE-01', name: '아메리카노', price: '4500', stock: '100' })
    expect(toProductRequest(form)).toEqual({ code: 'COFFEE-01', name: '아메리카노', price: 4500, stock: 100 })
  })

  it('앞뒤 공백을 없애고 코드는 대문자로 바꾼다', () => {
    const request = toProductRequest({ code: ' coffee-01 ', name: ' 아메리카노 ', price: '4,500', stock: '1' })
    expect(request).toEqual({ code: 'COFFEE-01', name: '아메리카노', price: 4500, stock: 1 })
    expect(validateProduct(request)).toEqual({})
  })

  it('빈 폼은 모든 칸에 이유를 준다', () => {
    expect(Object.keys(validateProduct(toProductRequest(emptyProductForm())))).toEqual(['code', 'name', 'price', 'stock'])
  })

  it.each([
    ['code', 'A'.repeat(21)],
    ['code', 'COFFEE_01'],
    ['name', '가'.repeat(21)],
    ['price', -1],
    ['stock', 2_147_483_648], // 백엔드 int를 넘는다
  ])('백엔드 규칙과 같게 %s를 확인한다 (%s)', (field, value) => {
    expect(Object.keys(validateProduct({ ...toProductRequest(toProductForm(product)), [field]: value }))).toEqual([field])
  })

  it('0원과 재고 0개는 등록할 수 있다', () => {
    expect(validateProduct({ code: 'A', name: '가', price: 0, stock: 0 })).toEqual({})
  })

  it('서버가 거절한 이유를 칸에 붙인다', () => {
    expect(Object.keys(productFieldErrors(errorOf('DUPLICATE_PRODUCT_CODE')))).toEqual(['code'])
    expect(Object.keys(productFieldErrors(errorOf('INVALID_INPUT', 400, { name: 'x', unknown: 'y' })))).toEqual(['name'])
    expect(productFieldErrors(errorOf('INTERNAL_ERROR', 500))).toEqual({})
  })
})

describe('이벤트 폼', () => {
  const event = {
    eventId: 'e1',
    productCode: 'COFFEE-01',
    productName: '아메리카노',
    price: 1000,
    totalStock: 10,
    remainingStock: 10,
    openAt: Date.parse('2026-12-04T12:00:00+09:00'),
    closeAt: Date.parse('2026-12-05T00:30:00+09:00'),
  }
  const request = toEventRequest(toEventForm(event))

  it('시각은 기기의 시간대와 관계없이 한국 시각으로 보여 주고 읽는다', () => {
    expect(toEventForm(event)).toEqual({
      productCode: 'COFFEE-01',
      price: '1000',
      stock: '10',
      openAt: '2026-12-04T12:00',
      closeAt: '2026-12-05T00:30',
    })
    expect(request).toEqual({
      productCode: 'COFFEE-01',
      price: 1000,
      stock: 10,
      openAt: event.openAt,
      closeAt: event.closeAt,
    })
    expect(validateEvent(request)).toEqual({})
  })

  it('초까지 정한 시각은 수정해도 초를 잃지 않는다', () => {
    const openAt = event.openAt + 30_000
    const form = toEventForm({ ...event, openAt })
    expect(form.openAt).toBe('2026-12-04T12:00:30')
    expect(toEventRequest(form).openAt).toBe(openAt)
  })

  it('새 이벤트의 가격은 1,000원에서 시작하고, 나머지 빈 칸에는 이유를 준다', () => {
    const empty = toEventRequest(emptyEventForm())
    expect(empty.price).toBe(1000)
    expect(Object.keys(validateEvent(empty))).toEqual(['productCode', 'stock', 'openAt', 'closeAt'])
  })

  it.each([
    ['price', { price: null }],
    ['stock', { stock: 0 }],
    ['closeAt', { closeAt: event.openAt }],
    ['closeAt', { closeAt: event.openAt - 60_000 }],
  ])('백엔드 규칙과 같게 %s를 확인한다 (%o)', (field, changed) => {
    expect(Object.keys(validateEvent({ ...request, ...changed }))).toEqual([field])
  })

  it('시작 시각이 비어 있으면 종료 시각은 탓하지 않는다', () => {
    expect(Object.keys(validateEvent({ ...request, openAt: null }))).toEqual(['openAt'])
  })

  it.each([
    ['INSUFFICIENT_PRODUCT_STOCK', 'stock'],
    ['INVALID_EVENT_PERIOD', 'closeAt'],
    ['PRODUCT_NOT_FOUND', 'productCode'],
  ])('서버가 거절한 이유(%s)를 %s 칸에 붙인다', (code, field) => {
    expect(Object.keys(adminEventFieldErrors(errorOf(code)))).toEqual([field])
  })

  it('칸에 붙일 수 없는 실패는 이유를 알려 준다', () => {
    expect(adminEventFieldErrors(errorOf('EVENT_ALREADY_STARTED'))).toEqual({})
    expect(adminEventErrorMessage(errorOf('EVENT_ALREADY_STARTED'))).toContain('이미 시작한 이벤트')
    expect(adminEventLoadErrorMessage(errorOf('EVENT_NOT_FOUND', 404))).toContain('없는 이벤트')
  })

  it('연도를 잘못 넣은 것을 알아볼 수 있게 한국 시각의 연도까지 쓴다', () => {
    expect(formatEventTime(event.openAt)).toBe('2026년 12월 4일 12:00')
    expect(formatEventTime(Date.parse('2027-01-01T00:00:00+09:00'))).toBe('2027년 1월 1일 00:00')
  })
})

describe('회원 검색', () => {
  it('처음에는 모든 회원을 보고, 이름의 앞뒤 공백은 없앤다', () => {
    expect(toMemberFilters(emptyMemberSearch())).toEqual({ name: '', withdrawn: null })
    expect(toMemberFilters({ keyword: ' 홍길동 ', filter: MEMBER_FILTER.ACTIVE })).toEqual({
      name: '홍길동',
      withdrawn: false,
    })
    expect(toMemberFilters({ keyword: '', filter: MEMBER_FILTER.WITHDRAWN })).toEqual({ name: '', withdrawn: true })
  })

  it('조건에 맞게 무엇이 없는지 알려 준다', () => {
    expect(memberEmptyMessage({ name: '홍길동', withdrawn: true })).toBe('찾는 회원이 없어요.')
    expect(memberEmptyMessage({ name: '', withdrawn: true })).toBe('탈퇴한 회원이 없어요.')
    expect(memberEmptyMessage({ name: '', withdrawn: null })).toBe('아직 가입한 회원이 없어요.')
  })
})

describe('회원 표기', () => {
  it('휴대폰 번호는 끊어서 쓰고, 모양이 다르면 그대로 둔다', () => {
    expect(formatPhone('01012345678')).toBe('010-1234-5678')
    expect(formatPhone('0212345678')).toBe('0212345678')
  })

  it('날짜는 한국 시각의 연도까지 쓴다', () => {
    expect(formatJoinDate(Date.parse('2026-12-04T12:00:00+09:00'))).toBe('2026년 12월 4일')
    expect(formatJoinDate(Date.parse('2027-01-01T00:00:00+09:00'))).toBe('2027년 1월 1일')
  })
})

describe('채팅', () => {
  it('최근 24시간의 채팅이라 날짜와 시각만 쓴다', () => {
    expect(formatChatTime(Date.parse('2026-12-04T09:05:00+09:00'))).toBe('12월 4일 09:05')
  })

  it('요청한 것이 아니라 서버가 실제로 건 제재를 알린다', () => {
    const { WARNING, BAN } = SANCTION_TYPE
    expect(sanctionNotice('길동', WARNING, WARNING)).toBe('길동 님에게 경고했어요.')
    expect(sanctionNotice('길동', BAN, BAN)).toBe('길동 님을 정지했어요.')
    expect(sanctionNotice('길동', WARNING, BAN)).toBe('길동 님의 경고가 쌓여서 정지됐어요.')
    expect(sanctionNotice('길동', WARNING, null)).toBe('길동 님에게 경고했어요.')
  })

  it('같은 코드라도 채팅을 제재할 때와 제재를 풀 때의 이유를 다르게 쓴다', () => {
    expect(chatErrorMessage(errorOf('NOT_FOUND', 404))).toContain('이미 숨겼거나')
    expect(chatErrorMessage(errorOf('CONFLICT'))).toContain('이미 정지된 회원')
    expect(chatErrorMessage({ code: SANCTION_NOT_APPLIED })).toContain('다른 채팅')
    expect(sanctionErrorMessage(errorOf('NOT_FOUND', 404))).toContain('없는 제재')
    expect(sanctionErrorMessage(errorOf('CONFLICT'))).toContain('이미 끝난 제재')
  })
})
