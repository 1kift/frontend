import { describe, expect, it } from 'vitest'
import { ApiError, CLIENT_ERROR_CODE } from '@/shared/api/errors'
import {
  adminActionErrorMessage,
  adminLoadErrorMessage,
  chatErrorMessage,
  emptyProductForm,
  emptyProductSearch,
  formatChatTime,
  parseCount,
  PRODUCT_FILTER,
  productErrorMessage,
  productFieldErrors,
  productLoadErrorMessage,
  SANCTION_NOT_APPLIED,
  SANCTION_TYPE,
  sanctionErrorMessage,
  sanctionNotice,
  toProductFilters,
  toProductForm,
  toProductRequest,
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
