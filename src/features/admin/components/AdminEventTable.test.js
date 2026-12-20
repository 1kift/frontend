// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AdminEventTable from './AdminEventTable.vue'

const at = (time) => Date.parse(`2026-12-04T${time}:00+09:00`)
const NOW = at('12:10')
const eventOf = (eventId, open, close) => ({ eventId, price: 1000, openAt: at(open), closeAt: at(close) })
const CLOSED = eventOf('closed', '10:00', '11:00')
const OPEN = eventOf('open', '12:00', '12:30')
const SCHEDULED = eventOf('scheduled', '15:00', '15:30')

const render = (props = {}) => mount(AdminEventTable, { props: { items: [CLOSED, OPEN, SCHEDULED], now: NOW, ...props } })
const rows = (wrapper) =>
  wrapper.findAll('tbody tr').map((row) => ({
    phase: row.get('td').text(),
    buttons: row.findAll('button').map((button) => button.text()),
  }))

describe('AdminEventTable', () => {
  it('시작 전 이벤트만 수정하고 삭제할 수 있다', () => {
    expect(rows(render())).toEqual([
      { phase: '마감', buttons: ['상세'] },
      { phase: '진행 중', buttons: ['상세'] },
      { phase: '예정', buttons: ['상세', '수정', '삭제'] },
    ])
  })

  it('시작 시각이 되면 수정과 삭제가 사라진다', async () => {
    const wrapper = render({ items: [SCHEDULED] })
    await wrapper.setProps({ now: SCHEDULED.openAt })
    expect(rows(wrapper)).toEqual([{ phase: '진행 중', buttons: ['상세'] }])
  })

  it('기간과 가격을 보여 주고, 어느 이벤트의 행동인지 알린다', async () => {
    const wrapper = render({ items: [SCHEDULED] })
    expect(wrapper.findAll('td').map((cell) => cell.text())).toEqual(
      expect.arrayContaining(['2026년 12월 4일 15:00', '2026년 12월 4일 15:30', '1,000원']),
    )
    await wrapper.get('button[aria-label="2026년 12월 4일 15:00 이벤트 상세"]').trigger('click')
    await wrapper.get('button[aria-label="2026년 12월 4일 15:00 이벤트 수정"]').trigger('click')
    await wrapper.get('button[aria-label="2026년 12월 4일 15:00 이벤트 삭제"]').trigger('click')
    expect(wrapper.emitted('select')).toEqual([[SCHEDULED]])
    expect(wrapper.emitted('edit')).toEqual([[SCHEDULED]])
    expect(wrapper.emitted('remove')).toEqual([[SCHEDULED]])
  })
})
