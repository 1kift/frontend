// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AdminChatTable from './AdminChatTable.vue'

const CHAT = {
  chatId: 'c1',
  nickname: '길동',
  content: '<b>안녕</b>하세요',
  role: 'USER',
  sentAt: Date.parse('2026-12-04T12:03:00+09:00'),
}
const ADMIN_CHAT = { ...CHAT, chatId: 'c2', nickname: '운영자', role: 'ADMIN' }
const rows = (wrapper) => wrapper.findAll('tbody tr')
const texts = (row, selector) => row.findAll(selector).map((item) => item.text())

describe('AdminChatTable', () => {
  it('채팅 내용은 글자 그대로 보여 준다', () => {
    const wrapper = mount(AdminChatTable, { props: { items: [CHAT] } })
    expect(texts(rows(wrapper)[0], 'td').slice(0, 3)).toEqual(['12월 4일 12:03', '길동', '<b>안녕</b>하세요'])
  })

  it('관리자가 쓴 채팅은 숨길 수만 있다', () => {
    const [user, admin] = rows(mount(AdminChatTable, { props: { items: [CHAT, ADMIN_CHAT] } }))
    expect(texts(user, 'button')).toEqual(['숨기기', '경고', '정지'])
    expect(texts(admin, 'button')).toEqual(['숨기기'])
    expect(admin.text()).toContain('운영자 (관리자)')
  })

  it('같은 사람이 이어서 쓴 채팅도 구분되게, 어느 채팅에 하는 행동인지 알린다', async () => {
    const chat = { ...CHAT, content: '첫 번째 채팅' }
    const wrapper = mount(AdminChatTable, { props: { items: [chat, { ...chat, chatId: 'c3', content: '가'.repeat(21) }] } })
    for (const action of ['숨기기', '경고', '정지']) {
      await wrapper.get(`button[aria-label="길동: 첫 번째 채팅 ${action}"]`).trigger('click')
    }
    expect(wrapper.emitted('hide')).toEqual([[chat]])
    expect(wrapper.emitted('warn')).toEqual([[chat]])
    expect(wrapper.emitted('ban')).toEqual([[chat]])
    expect(wrapper.find(`button[aria-label="길동: ${'가'.repeat(20)}… 숨기기"]`).exists()).toBe(true)
  })
})
