// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ErrorNotice from './ErrorNotice.vue'

const errorMessage = '불러오지 못했어요. 다시 시도해 주세요.'

describe('ErrorNotice', () => {
  it('오류 문구를 화면 낭독기에 알린다. 기본은 버튼이 없다', () => {
    const wrapper = mount(ErrorNotice, { props: { errorMessage } })
    expect(wrapper.get('[role="alert"]').text()).toBe(errorMessage)
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('retryLabel을 주면 버튼을 보여 주고, 누르면 retry를 알린다', async () => {
    const wrapper = mount(ErrorNotice, { props: { errorMessage, retryLabel: '다시 시도' } })
    expect(wrapper.get('button').text()).toBe('다시 시도')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
  })

  it('다시 시도할 수 없으면 actions 슬롯으로 다른 행동을 놓는다', () => {
    const wrapper = mount(ErrorNotice, { props: { errorMessage }, slots: { actions: '<a href="/">돌아가기</a>' } })
    expect(wrapper.get('a').text()).toBe('돌아가기')
    expect(wrapper.get('[role="alert"]').find('a').exists()).toBe(false)
  })
})
