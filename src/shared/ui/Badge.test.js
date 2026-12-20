// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import Badge from './Badge.vue'

describe('Badge', () => {
  it('상태를 글자로 보여 준다 (DESIGN.md badge)', () => {
    const wrapper = mount(Badge, { slots: { default: '진행 중' } })
    expect(wrapper.text()).toBe('진행 중')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['bg-tertiary-container', 'text-on-tertiary-container', 'rounded-full']),
    )
  })
})
