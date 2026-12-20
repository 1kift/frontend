// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AdminMemberTable from './AdminMemberTable.vue'

const HONG = {
  email: 'hong@example.com',
  name: '홍길동',
  nickname: '길동',
  phone: '01012345678',
  role: 'USER',
  withdrawn: false,
  joinedAt: Date.parse('2026-12-04T12:00:00+09:00'),
  withdrawnAt: null,
}
const ADMIN = { ...HONG, email: 'admin@example.com', name: '관리자', role: 'ADMIN' }
const LEFT = {
  ...HONG,
  email: 'left@example.com',
  name: '김탈퇴',
  withdrawn: true,
  withdrawnAt: Date.parse('2026-12-10T12:00:00+09:00'),
}

const cells = (items) =>
  mount(AdminMemberTable, { props: { items, emptyMessage: '회원이 없어요.' } })
    .findAll('tbody tr')
    .map((row) => row.findAll('td').map((cell) => cell.text()))

describe('AdminMemberTable', () => {
  it('회원 정보와 가입한 날을 보여 주고, 활동 중인 회원에는 배지를 붙이지 않는다', () => {
    expect(cells([HONG])).toEqual([
      ['홍길동', '길동', 'hong@example.com', '010-1234-5678', '회원', '2026년 12월 4일', ''],
    ])
  })

  it('관리자와 탈퇴한 회원을 구분한다', () => {
    const [admin, left] = cells([ADMIN, LEFT])
    expect(admin[4]).toBe('관리자')
    expect(left[0]).toMatch(/^김탈퇴\s*탈퇴$/)
    expect(left[6]).toBe('2026년 12월 10일')
  })

  it('조회만 한다', () => {
    const wrapper = mount(AdminMemberTable, { props: { items: [HONG], emptyMessage: '' } })
    expect(wrapper.findAll('button')).toHaveLength(0)
  })
})
