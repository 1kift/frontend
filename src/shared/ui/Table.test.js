// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import Table from './Table.vue'

const columns = [
  { key: 'code', label: '상품 코드' },
  { key: 'price', label: '정가', align: 'end' },
  { key: 'actions', label: '관리' },
]
const rows = [
  { code: 'COFFEE', price: 5000 },
  { code: 'CAKE', price: 7000 },
]
const render = (slots = {}) => mount(Table, { props: { caption: '상품 목록', columns, rows, rowKey: 'code' }, slots })

describe('Table', () => {
  it('표 이름과 머리글을 화면 낭독기가 읽을 수 있게 넣는다', () => {
    const wrapper = render()
    expect(wrapper.get('caption').text()).toBe('상품 목록')
    expect(wrapper.get('caption').classes()).toContain('sr-only')
    expect(wrapper.findAll('th').map((th) => [th.text(), th.attributes('scope')])).toEqual([
      ['상품 코드', 'col'],
      ['정가', 'col'],
      ['관리', 'col'],
    ])
  })

  it('줄마다 열 이름에 맞는 값을 보여 준다. 값이 없는 칸은 비운다', () => {
    const cells = render()
      .findAll('tbody tr')
      .map((tr) => tr.findAll('td').map((td) => td.text()))
    expect(cells).toEqual([
      ['COFFEE', '5000', ''],
      ['CAKE', '7000', ''],
    ])
  })

  it('열 이름의 슬롯으로 칸 모양을 바꾼다', () => {
    const wrapper = render({
      price: '<template #price="{ value }">{{ value }}원</template>',
      actions: '<template #actions="{ row }"><button>{{ row.code }} 수정</button></template>',
    })
    expect(wrapper.findAll('tbody td').map((td) => td.text())).toEqual([
      'COFFEE',
      '5000원',
      'COFFEE 수정',
      'CAKE',
      '7000원',
      'CAKE 수정',
    ])
  })

  it('금액과 수량 열은 머리글까지 오른쪽으로 정렬한다', () => {
    const wrapper = render()
    expect(wrapper.findAll('th').map((th) => th.classes('text-right'))).toEqual([false, true, false])
    expect(wrapper.findAll('tbody tr')[0].findAll('td').map((td) => td.classes('text-right'))).toEqual([
      false,
      true,
      false,
    ])
  })

  it('폭이 모자라면 표만 가로로 스크롤하고, 키보드로도 스크롤할 수 있다', () => {
    const wrapper = render()
    expect(wrapper.classes()).toContain('overflow-x-auto')
    expect(wrapper.attributes()).toMatchObject({ role: 'region', tabindex: '0', 'aria-label': '상품 목록' })
  })
})
