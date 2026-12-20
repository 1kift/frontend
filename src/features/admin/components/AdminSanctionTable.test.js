// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AdminSanctionTable from './AdminSanctionTable.vue'

const BAN = { id: '7', chatId: 'c1', nickname: '길동', type: 'BAN', reason: 'ABUSE', opened: false }
const WARNING = { ...BAN, id: '8', nickname: '도배왕', type: 'WARNING', reason: 'SPAM' }
const render = (items) => mount(AdminSanctionTable, { props: { items } })
const cells = (wrapper) => wrapper.findAll('tbody tr').map((row) => row.findAll('td').map((cell) => cell.text()))

describe('AdminSanctionTable', () => {
  it('제재 종류와 이유를 우리말로 보여 준다', () => {
    expect(cells(render([BAN, WARNING])).map((row) => row.slice(0, 3))).toEqual([
      ['길동', '정지', '욕설·비방'],
      ['도배왕', '경고', '도배'],
    ])
  })

  it('원문을 열면 글자 그대로 보여 주고, 불러오는 중과 실패를 알린다', async () => {
    const wrapper = render([BAN])
    const toggle = () => wrapper.get('button[aria-expanded]')
    expect([toggle().text(), toggle().attributes('aria-expanded')]).toEqual(['원문 보기', 'false'])
    await wrapper.setProps({ items: [{ ...BAN, opened: true, loading: true }] })
    expect([toggle().text(), toggle().attributes('aria-expanded')]).toEqual(['원문 닫기', 'true'])
    expect(wrapper.get('[role="status"]').text()).toBe('원문을 불러오는 중이에요.')
    await wrapper.setProps({ items: [{ ...BAN, opened: true, loading: false, content: '<i>원문</i>' }] })
    expect(wrapper.text()).toContain('<i>원문</i>')
    await wrapper.setProps({ items: [{ ...BAN, opened: true, loading: false, errorMessage: '못 불러왔어요.' }] })
    expect(wrapper.get('[role="alert"]').text()).toBe('못 불러왔어요.')
  })

  it('어느 제재에 하는 행동인지 알린다', async () => {
    const wrapper = render([BAN])
    await wrapper.get('button[aria-label="길동 정지 원문 보기"]').trigger('click')
    await wrapper.get('button[aria-label="길동 정지 해제"]').trigger('click')
    expect(wrapper.emitted('select')).toEqual([[BAN]])
    expect(wrapper.emitted('revoke')).toEqual([[BAN]])
  })
})
