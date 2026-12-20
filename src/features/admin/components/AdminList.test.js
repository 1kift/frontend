// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AdminList from './AdminList.vue'

const columns = [
  { key: 'code', label: '코드' },
  { key: 'name', label: '이름' },
]
const ITEMS = [{ code: 'A', name: '커피' }]

function render(props = {}) {
  return mount(AdminList, {
    props: { caption: '상품 목록', columns, rowKey: 'code', items: null, emptyMessage: '상품이 없어요.', ...props },
    slots: { name: '<template #name="{ row, value }">{{ row.code }}:{{ value }}</template>' },
  })
}
const buttonTexts = (wrapper) => wrapper.findAll('button').map((button) => button.text())

describe('AdminList', () => {
  it('처음 불러오는 중에는 없다고 하지 않는다', () => {
    const wrapper = render({ loading: true })
    expect(wrapper.get('[role="status"]').text()).toBe('목록을 불러오는 중이에요.')
    expect(wrapper.text()).not.toContain('상품이 없어요.')
    expect(wrapper.find('table').exists()).toBe(false)
  })

  it('표로 보여 주고, 칸의 모양은 바깥의 슬롯이 정한다', () => {
    const wrapper = render({ items: ITEMS })
    expect(wrapper.findAll('td').map((cell) => cell.text())).toEqual(['A', 'A:커피'])
    expect(wrapper.get('caption').text()).toBe('상품 목록')
    expect(buttonTexts(wrapper)).toEqual([])
  })

  it('비어 있으면 안내한다', () => {
    const wrapper = render({ items: [] })
    expect(wrapper.text()).toBe('상품이 없어요.')
  })

  it('다음 목록이 있으면 더 보기를 보여 주고, 불러오는 중에는 누를 수 없다', async () => {
    const wrapper = render({ items: ITEMS, hasNext: true })
    expect(buttonTexts(wrapper)).toEqual(['더 보기'])
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('loadMore')).toHaveLength(1)
    await wrapper.setProps({ loadingMore: true })
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
  })

  it('다음 목록을 못 불러오면 받은 목록은 두고 다시 시도를 보여 준다', async () => {
    const wrapper = render({ items: ITEMS, hasNext: true, errorMessage: '불러오지 못했어요.' })
    expect(wrapper.find('table').exists()).toBe(true)
    expect(wrapper.get('[role="alert"]').text()).toBe('불러오지 못했어요.')
    expect(buttonTexts(wrapper)).toEqual(['다시 시도'])
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
  })
})
