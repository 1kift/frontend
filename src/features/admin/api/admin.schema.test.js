import { describe, expect, it } from 'vitest'
import {
  adminChatsSchema,
  adminEventSchema,
  adminMemberPageSchema,
  adminProductPageSchema,
  adminProductSchema,
  changeResultSchema,
  sanctionResultSchema,
} from './admin.schema'

const product = {
  code: 'COFFEE-01',
  name: '아메리카노',
  price: 5000,
  stock: 90,
  deleted: false,
  createdAt: '2026-12-01T09:00:00',
  updatedAt: '2026-12-02T09:00:00.123456',
}
const event = {
  eventId: '11111111-1111-4111-8111-111111111111',
  productCode: 'COFFEE-01',
  productName: '아메리카노',
  price: 1000,
  totalStock: 10,
  remainingStock: 7,
  openAt: '2026-12-04T12:00:00',
  closeAt: '2026-12-04T12:30:00',
  status: 'OPEN',
}
const member = {
  email: 'a@b.co',
  name: '홍길동',
  nickname: '길동',
  phone: '01000000001',
  role: 'USER',
  deleted: false,
  createdAt: '2026-12-04T12:00:00.123456',
  deletedAt: null,
}

describe('상품', () => {
  it('화면에 쓰는 값만 내보낸다', () => {
    expect(adminProductSchema.parse(product)).toEqual({
      code: 'COFFEE-01',
      name: '아메리카노',
      price: 5000,
      stock: 90,
      deleted: false,
    })
  })

  it('페이지 응답을 { items, page, hasNext }로 바꾼다', () => {
    const response = { content: [product], page: 1, size: 20, totalElements: 21, totalPages: 2, hasNext: false }
    expect(adminProductPageSchema.parse(response)).toEqual({
      items: [expect.objectContaining({ code: 'COFFEE-01' })],
      page: 1,
      hasNext: false,
    })
  })
})

describe('이벤트', () => {
  it('타임존 없는 시각을 한국 시간으로 읽어 epoch ms로 바꾸고, 언제나 OPEN인 status는 버린다', () => {
    expect(adminEventSchema.parse(event)).toEqual({
      eventId: '11111111-1111-4111-8111-111111111111',
      productCode: 'COFFEE-01',
      productName: '아메리카노',
      price: 1000,
      totalStock: 10,
      remainingStock: 7,
      openAt: Date.parse('2026-12-04T12:00:00+09:00'),
      closeAt: Date.parse('2026-12-04T12:30:00+09:00'),
    })
  })
})

describe('회원', () => {
  const parse = (value) => adminMemberPageSchema.parse({ content: [value], page: 0, hasNext: false }).items[0]

  it('활성 회원은 탈퇴 시각이 null이다', () => {
    expect(parse(member)).toEqual({
      email: 'a@b.co',
      name: '홍길동',
      nickname: '길동',
      phone: '01000000001',
      role: 'USER',
      withdrawn: false,
      joinedAt: Date.parse('2026-12-04T12:00:00.123+09:00'),
      withdrawnAt: null,
    })
  })

  it('탈퇴 회원은 탈퇴 시각을 함께 준다', () => {
    expect(parse({ ...member, deleted: true, deletedAt: '2026-12-05T12:00:00' })).toMatchObject({
      withdrawn: true,
      withdrawnAt: Date.parse('2026-12-05T12:00:00+09:00'),
    })
  })
})

describe('최근 채팅', () => {
  it('채팅 배열의 시각을 epoch ms로 바꾼다', () => {
    const chat = { chatId: 'c1', nickname: '길동', content: '안녕하세요', createdAt: '2026-12-04T12:00:00', role: 'ADMIN' }
    expect(adminChatsSchema.parse([chat])).toEqual([
      {
        chatId: 'c1',
        nickname: '길동',
        content: '안녕하세요',
        role: 'ADMIN',
        sentAt: Date.parse('2026-12-04T12:00:00+09:00'),
      },
    ])
  })
})

describe('제재 결과', () => {
  it('제재가 실제로 걸려 있는지와 종류를 알려 준다. 경고를 보내도 경고가 쌓였으면 정지로 온다', () => {
    const parse = (value) => sanctionResultSchema.parse(value)
    expect(parse({ id: 1, sanctionType: 'BAN', active: false })).toEqual({ active: false, type: 'BAN' })
    expect(parse({ id: 1, sanctionType: 'WARNING', active: true })).toEqual({ active: true, type: 'WARNING' })
  })

  it('모양이 달라도 이미 반영됐으므로 실패시키지 않는다', () => {
    expect(sanctionResultSchema.parse({ id: 1, active: true })).toEqual({ active: true, type: null })
    expect(sanctionResultSchema.parse(undefined)).toEqual({ active: true, type: null })
  })
})

describe('등록·수정·삭제 결과', () => {
  it('이미 반영됐으므로 응답 모양이 달라도 실패시키지 않는다', () => {
    for (const value of [undefined, null, product, { unexpected: true }]) {
      expect(changeResultSchema.parse(value)).toBeNull()
    }
  })
})
