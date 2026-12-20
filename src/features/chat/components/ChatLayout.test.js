// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import ChatLayout from './ChatLayout.vue'

let wrapper
let viewport
beforeEach(() => {
  viewport = Object.assign(new EventTarget(), { matches: true })
  vi.stubGlobal('matchMedia', () => viewport)
})
afterEach(() => {
  wrapper.unmount()
  vi.unstubAllGlobals()
})

function setup({ desktop }) {
  viewport.matches = desktop
  wrapper = mount(ChatLayout, {
    slots: {
      default: () => h('input', { id: 'content' }),
      chat: ({ dismissible, close }) =>
        h('div', { id: 'chat' }, dismissible ? [h('button', { id: 'close', autofocus: '', onClick: close }, '닫기')] : []),
    },
    attachTo: document.body,
  })
}

async function resize(desktop) {
  viewport.matches = desktop
  viewport.dispatchEvent(Object.assign(new Event('change'), { matches: desktop }))
  await nextTick()
}

const openButton = () => wrapper.findAll('button').find((button) => button.text() === '채팅 열기')

describe('ChatLayout', () => {
  it('넓은 화면에서는 채팅을 옆에 늘 보여 준다', () => {
    setup({ desktop: true })
    expect(wrapper.get('aside').find('#chat').exists()).toBe(true)
    expect(wrapper.find('#close').exists()).toBe(false)
    expect(openButton()).toBeUndefined()
    expect(wrapper.emitted('toggle')).toEqual([[true]])
  })

  it('좁은 화면에서는 버튼으로 하단 시트를 여닫고, 닫으면 포커스를 버튼으로 돌려준다', async () => {
    setup({ desktop: false })
    expect(wrapper.find('#chat').exists()).toBe(false)
    expect(wrapper.emitted('toggle')).toEqual([[false]])
    await openButton().trigger('click')
    await vi.waitFor(() => expect(document.activeElement.id).toBe('close'))
    expect(wrapper.get('dialog').element.open).toBe(true)
    expect(wrapper.emitted('toggle').at(-1)).toEqual([true])
    await wrapper.get('#close').trigger('click')
    await vi.waitFor(() => expect(wrapper.find('#chat').exists()).toBe(false))
    expect(wrapper.emitted('toggle').at(-1)).toEqual([false])
    expect(document.activeElement).toBe(openButton().element)
  })

  it('화면 폭이 바뀌어도 페이지 내용은 다시 만들지 않는다', async () => {
    setup({ desktop: false })
    const content = wrapper.get('#content').element
    await openButton().trigger('click')
    await resize(true)
    expect(wrapper.get('#content').element).toBe(content)
    expect(wrapper.get('aside').find('#chat').exists()).toBe(true)
    expect(wrapper.find('dialog').exists()).toBe(false)
    await resize(false)
    expect(wrapper.get('#content').element).toBe(content)
    expect(wrapper.find('#chat').exists()).toBe(false)
    expect(wrapper.emitted('toggle').at(-1)).toEqual([false])
  })
})
