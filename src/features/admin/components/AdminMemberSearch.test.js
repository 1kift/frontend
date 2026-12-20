// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AdminMemberSearch from './AdminMemberSearch.vue'

const render = () => mount(AdminMemberSearch, { props: { modelValue: { keyword: '홍', filter: 'all' } } })

describe('AdminMemberSearch', () => {
  it('이름은 찾기를 눌러야 찾는다', async () => {
    const wrapper = render()
    await wrapper.get('input').setValue('홍길동')
    expect(wrapper.emitted('update:modelValue')).toEqual([[{ keyword: '홍길동', filter: 'all' }]])
    expect(wrapper.emitted('submit')).toBeUndefined()
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  it('탈퇴 여부를 고르면 바로 찾는다', async () => {
    const wrapper = render()
    expect(wrapper.findAll('option').map((option) => option.text())).toEqual(['모든 회원', '활동 중인 회원', '탈퇴한 회원'])
    await wrapper.get('select').setValue('withdrawn')
    expect(wrapper.emitted('update:modelValue')).toEqual([[{ keyword: '홍', filter: 'withdrawn' }]])
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  it('백엔드가 받는 10자까지만 입력할 수 있다', () => {
    expect(render().get('input').attributes('maxlength')).toBe('10')
  })
})
