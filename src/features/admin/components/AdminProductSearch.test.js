// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AdminProductSearch from './AdminProductSearch.vue'

const render = () => mount(AdminProductSearch, { props: { modelValue: { keyword: '커피', filter: 'active' } } })

describe('AdminProductSearch', () => {
  it('검색어는 찾기를 눌러야 찾는다', async () => {
    const wrapper = render()
    await wrapper.get('input').setValue('케이크')
    expect(wrapper.emitted('update:modelValue')).toEqual([[{ keyword: '케이크', filter: 'active' }]])
    expect(wrapper.emitted('submit')).toBeUndefined()
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  it('무엇을 볼지 고르면 바로 찾는다', async () => {
    const wrapper = render()
    await wrapper.get('select').setValue('all')
    expect(wrapper.emitted('update:modelValue')).toEqual([[{ keyword: '커피', filter: 'all' }]])
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  it('백엔드가 받는 20자까지만 입력할 수 있다', () => {
    expect(render().get('input').attributes('maxlength')).toBe('20')
  })
})
