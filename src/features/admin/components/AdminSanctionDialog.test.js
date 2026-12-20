// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import AdminSanctionDialog from './AdminSanctionDialog.vue'

let wrapper
function render(props = {}) {
  wrapper = mount(AdminSanctionDialog, {
    props: { open: true, type: 'WARNING', nickname: '길동', modelValue: '', ...props },
    attachTo: document.body,
  })
  return wrapper
}
afterEach(() => wrapper.unmount())
const button = (text) => wrapper.findAll('button').find((item) => item.text() === text)

describe('AdminSanctionDialog', () => {
  it.each([
    ['WARNING', '길동 님에게 경고할까요?', '30초', '경고하기'],
    ['BAN', '길동 님을 정지할까요?', '해제할 때까지', '정지하기'],
  ])('%s: 무엇이 달라지는지 알리고 묻는다', (type, title, effect, confirmText) => {
    render({ type })
    expect(wrapper.get('h2').text()).toBe(title)
    expect(wrapper.get('p').text()).toContain(effect)
    expect(button(confirmText)).toBeDefined()
  })

  it('이유를 골라서 알린다', async () => {
    render()
    expect(wrapper.findAll('option').map((option) => option.text())).toEqual([
      '이유를 골라 주세요',
      '도배',
      '욕설·비방',
      '광고',
      '개인정보 노출',
      '기타',
    ])
    await wrapper.get('select').setValue('ABUSE')
    expect(wrapper.emitted('update:modelValue')).toEqual([['ABUSE']])
    await button('경고하기').trigger('click')
    await button('취소').trigger('click')
    expect(wrapper.emitted('submit')).toHaveLength(1)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('이유를 고르지 않았으면 고르는 칸으로 포커스를 옮긴다', async () => {
    render()
    await wrapper.setProps({ reasonErrorMessage: '이유를 골라 주세요.' })
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('select').element)
    expect(wrapper.get('select').attributes('aria-invalid')).toBe('true')
  })

  it('보내는 중에는 이유를 바꿀 수 없다', () => {
    render({ modelValue: 'SPAM', loading: true })
    expect(wrapper.get('select').attributes('disabled')).toBeDefined()
  })
})
