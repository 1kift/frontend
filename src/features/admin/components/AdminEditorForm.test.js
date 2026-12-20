// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import AdminEditorForm from './AdminEditorForm.vue'

let wrapper
function render(props = {}) {
  wrapper = mount(AdminEditorForm, {
    props: { title: '상품 등록', submitText: '등록하기', loadingText: '등록하는 중이에요', ready: true, ...props },
    slots: { default: '<input name="code" /><input name="name" />' },
    attachTo: document.body,
  })
  return wrapper
}
afterEach(() => {
  wrapper.unmount()
  document.body.innerHTML = ''
})
const button = (text) => wrapper.findAll('button').find((item) => item.text() === text)

describe('AdminEditorForm', () => {
  it('열리면 제목으로 포커스를 옮겨서 표 아래쪽에서 열어도 폼이 보인다', () => {
    render()
    expect(document.activeElement.textContent.trim()).toBe('상품 등록')
    expect(wrapper.get('section').attributes('aria-labelledby')).toBe(document.activeElement.id)
  })

  it('닫히면 열었던 버튼으로 포커스를 돌려준다', () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    render()
    expect(document.activeElement).not.toBe(opener)
    wrapper.unmount()
    expect(document.activeElement).toBe(opener)
  })

  it('닫히기 전에 다른 곳으로 옮긴 포커스는 건드리지 않는다', () => {
    const [opener, other] = [document.createElement('button'), document.createElement('button')]
    document.body.append(opener, other)
    opener.focus()
    render()
    other.focus()
    wrapper.unmount()
    expect(document.activeElement).toBe(other)
  })

  it('제출과 닫기를 알린다', async () => {
    render()
    await wrapper.get('form').trigger('submit')
    await button('닫기').trigger('click')
    expect(wrapper.emitted('submit')).toHaveLength(1)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('요청 중에는 제출하거나 닫을 수 없다', async () => {
    render({ loading: true })
    expect(button('등록하는 중이에요').attributes('aria-busy')).toBe('true')
    expect(button('닫기').attributes('disabled')).toBeDefined()
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('서버가 거절한 칸이 생기면 첫 오류 칸으로 포커스를 옮긴다', async () => {
    render({ loading: true })
    wrapper.get('input[name="name"]').element.setAttribute('aria-invalid', 'true')
    await wrapper.setProps({ loading: false })
    await flushPromises()
    expect(document.activeElement.getAttribute('name')).toBe('name')
  })

  it('수정할 값을 불러오는 중이거나 못 불러왔으면 입력 칸을 보여 주지 않는다', async () => {
    render({ ready: false })
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.get('[role="status"]').text()).toBe('지금 값을 불러오는 중이에요.')
    await wrapper.setProps({ loadErrorMessage: '불러오지 못했어요.' })
    expect(wrapper.get('[role="alert"]').text()).toBe('불러오지 못했어요.')
    await button('다시 시도').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
    expect(button('닫기').attributes('disabled')).toBeUndefined()
  })

  it('저장하지 못한 이유를 보여 준다', () => {
    render({ errorMessage: '처리하지 못했어요.' })
    expect(wrapper.get('[role="alert"]').text()).toBe('처리하지 못했어요.')
  })
})
