// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import ChatMessageList from './ChatMessageList.vue'

afterEach(() => vi.unstubAllGlobals())

const messages = (from, count) =>
  Array.from({ length: count }, (_, index) => ({ id: String(from + index), nickname: '다람쥐', content: '안녕' }))

it('보관 개수가 꽉 차서 길이가 그대로여도 새 메시지를 따라 내려간다', async () => {
  const wrapper = mount(ChatMessageList, { props: { messages: messages(0, 3) } })
  const list = wrapper.get('[role="log"]').element
  Object.defineProperty(list, 'scrollHeight', { value: 500 })
  list.scrollTop = 0
  await wrapper.setProps({ messages: messages(1, 3) })
  await nextTick()
  expect(list.scrollTop).toBe(500)
})

it('아래에 오류 안내가 떠서 목록이 줄어들어도 마지막 메시지가 가려지지 않는다', async () => {
  let resize
  const disconnect = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback) {
        resize = callback
      }
      observe() {}
      disconnect = disconnect
    },
  )
  const wrapper = mount(ChatMessageList, { props: { messages: messages(0, 3) } })
  const list = wrapper.get('[role="log"]')
  Object.defineProperty(list.element, 'scrollHeight', { value: 500 })
  resize()
  expect(list.element.scrollTop).toBe(500)
  list.element.scrollTop = 100
  await list.trigger('scroll')
  resize()
  expect(list.element.scrollTop).toBe(100) // 위를 읽는 중이면 그대로 둔다
  wrapper.unmount()
  expect(disconnect).toHaveBeenCalled()
})

it('위로 올려 읽는 중이면 새 메시지가 와도 그 자리에 머문다', async () => {
  const wrapper = mount(ChatMessageList, { props: { messages: messages(0, 3) } })
  const list = wrapper.get('[role="log"]')
  Object.defineProperty(list.element, 'scrollHeight', { value: 500 })
  list.element.scrollTop = 100
  await list.trigger('scroll')
  await wrapper.setProps({ messages: messages(0, 4) })
  expect(list.element.scrollTop).toBe(100)
  await wrapper.findAll('button').at(-1).trigger('click')
  expect(list.element.scrollTop).toBe(500)
})
