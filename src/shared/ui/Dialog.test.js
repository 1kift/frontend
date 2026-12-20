// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import Dialog from './Dialog.vue'

let wrapper
const render = (props = {}) => {
  wrapper = mount(Dialog, {
    props: { open: false, title: '상품을 삭제할까요?', confirmText: '삭제하기', ...props },
    slots: { default: '이벤트에서 더는 고를 수 없어요.' },
    attachTo: document.body,
  })
  return wrapper
}
const dialog = () => wrapper.get('dialog').element
const button = (text) => wrapper.findAll('button').find((item) => item.text() === text)
// 브라우저가 Esc를 처리하는 순서: cancel을 알리고, 막지 않으면 닫는다.
const pressEsc = async ({ cancelable = true } = {}) => {
  const event = new Event('cancel', { cancelable })
  dialog().dispatchEvent(event)
  if (!event.defaultPrevented) dialog().close()
  await nextTick()
}

describe('Dialog', () => {
  afterEach(() => {
    wrapper.unmount()
    document.body.innerHTML = ''
  })

  it('open에 맞춰 모달로 열고 닫는다. 처음부터 열려 있을 수도 있다', async () => {
    render()
    expect(dialog().open).toBe(false)
    await wrapper.setProps({ open: true })
    expect(dialog().open).toBe(true)
    await wrapper.setProps({ open: false })
    expect(dialog().open).toBe(false)
    expect(wrapper.emitted('close')).toBeUndefined()

    wrapper.unmount()
    render({ open: true })
    expect(dialog().open).toBe(true)
  })

  it('제목과 설명이 창의 이름과 설명이 된다', () => {
    render({ open: true })
    const text = (name) => wrapper.get(`[id="${wrapper.get('dialog').attributes(name)}"]`).text()
    expect(text('aria-labelledby')).toBe('상품을 삭제할까요?')
    expect(text('aria-describedby')).toBe('이벤트에서 더는 고를 수 없어요.')
  })

  it('취소, 행동 순서로 놓고 각각 close와 submit을 알린다', async () => {
    render({ open: true })
    expect(wrapper.findAll('button').map((item) => item.text())).toEqual(['취소', '삭제하기'])
    await button('삭제하기').trigger('click')
    expect(wrapper.emitted('submit')).toHaveLength(1)
    expect(wrapper.emitted('close')).toBeUndefined()
    await button('취소').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('열리면 취소에 포커스를 두고, 닫으면 연 버튼으로 돌려준다', async () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    render()
    await wrapper.setProps({ open: true })
    expect(document.activeElement).toBe(button('취소').element)
    await wrapper.setProps({ open: false })
    expect(document.activeElement).toBe(opener)
  })

  it('Esc를 누르면 닫아 달라고 한 번만 알린다. 실제로 닫는 것은 open이 정한다', async () => {
    render({ open: true })
    await pressEsc()
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(dialog().open).toBe(true)
  })

  it('요청 중에는 두 버튼을 누를 수 없고 Esc로도 닫히지 않는다', async () => {
    render({ open: true, loading: true })
    expect(wrapper.findAll('button').map((item) => item.attributes('disabled'))).toEqual(['', ''])
    expect(button('삭제하기').attributes('aria-busy')).toBe('true')
    await pressEsc()
    // Esc를 거듭 누르면 브라우저가 막을 수 없는 cancel을 보내고 닫아 버린다.
    await pressEsc({ cancelable: false })
    expect(dialog().open).toBe(true)
    expect(wrapper.emitted('close')).toBeUndefined()
  })

  it('막을 수 없는 Esc로 창이 닫히면 close를 알린다', async () => {
    render({ open: true })
    await pressEsc({ cancelable: false })
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('실패하면 창 안에 오류를 보여 준다', async () => {
    render({ open: true })
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    await wrapper.setProps({ errorMessage: '삭제하지 못했어요. 다시 시도해 주세요.' })
    expect(wrapper.get('[role="alert"]').text()).toBe('삭제하지 못했어요. 다시 시도해 주세요.')
  })
})
