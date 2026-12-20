// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ChatPanel from './ChatPanel.vue'

const sanctionedUsers = [
  { id: '1', nickname: '별사탕', type: 'WARNING', reason: 'SPAM', content: '<b>반복 메시지</b>' },
  { id: '2', nickname: '바다소리', type: 'BAN', reason: 'ADVERTISEMENT', content: '홍보 메시지' },
]

function mountPanel(props = {}) {
  return mount(ChatPanel, { props: { messages: [], modelValue: '', ...props } })
}

function viewButtons(panel) {
  return panel.get('[aria-label="채팅 화면"]').findAll('button')
}

describe('ChatPanel', () => {
  it('관리자 표시를 켜지 않으면 목록을 전달해도 제재 정보를 렌더링하지 않는다', () => {
    const panel = mountPanel({ sanctionedUsers })
    expect(panel.text()).not.toContain('제재 사용자')
    expect(panel.text()).not.toContain('별사탕')
    expect(panel.html()).not.toContain('반복 메시지')
    expect(panel.html()).not.toContain('원문 보기')
    expect(panel.find('[aria-label="채팅 화면"]').exists()).toBe(false)
    expect(panel.find('[role="log"]').exists()).toBe(true)
  })

  it('선택한 제재의 사유와 채팅 원문을 글자로만 보여 주고 권한이 바뀌면 지운다', async () => {
    const panel = mountPanel({ isAdmin: true, sanctionedUsers })
    await viewButtons(panel)[1].trigger('click')
    const rows = panel.findAll('li')
    expect(rows[0].text()).toContain('도배')
    expect(rows[1].text()).toContain('광고')
    expect(panel.find('blockquote').exists()).toBe(false)
    await rows[0].get('button').trigger('click')
    expect(panel.emitted('select')).toEqual([['1']])
    expect(rows[0].get('blockquote').text()).toBe('<b>반복 메시지</b>')
    expect(rows[0].find('b').exists()).toBe(false)
    await rows[1].get('button').trigger('click')
    expect(panel.get('blockquote').text()).toBe('홍보 메시지')
    expect(panel.html()).not.toContain('반복 메시지')
    await panel.setProps({ isAdmin: false })
    expect(panel.html()).not.toContain('홍보 메시지')
    expect(panel.find('[aria-label="제재 사용자"]').exists()).toBe(false)
    expect(panel.find('form').exists()).toBe(true)
  })

  it('관리자는 제재된 사용자의 닉네임과 상태를 확인하고 목록을 접을 수 있다', async () => {
    const panel = mountPanel({ isAdmin: true, sanctionedUsers, modelValue: '작성 중' })
    const [chat, sanctions] = viewButtons(panel)
    expect(panel.find('[aria-label="제재 사용자"]').exists()).toBe(false)
    expect(sanctions.text()).toContain('2명')
    await sanctions.trigger('click')
    const list = panel.get('[aria-label="제재 사용자"]')
    expect(sanctions.attributes('aria-pressed')).toBe('true')
    expect(panel.find('input').exists()).toBe(false)
    expect(panel.find('[role="log"]').exists()).toBe(false)
    const rows = list.findAll('li')
    expect(rows[0].text()).toContain('별사탕')
    expect(rows[0].text()).toContain('경고')
    expect(rows[1].text()).toContain('바다소리')
    expect(rows[1].text()).toContain('정지')
    await rows[0].get('button').trigger('click')
    await chat.trigger('click')
    expect(panel.emitted('select').at(-1)).toEqual([null])
    expect(panel.find('[aria-label="제재 사용자"]').exists()).toBe(false)
    expect(panel.html()).not.toContain('반복 메시지')
    expect(panel.get('input').element.value).toBe('작성 중')
    await panel.setProps({ isAdmin: false })
    expect(panel.find('[aria-label="채팅 화면"]').exists()).toBe(false)
  })

  it('제재 목록이 비어 있으면 관리자에게 빈 상태를 안내한다', async () => {
    const panel = mountPanel({ isAdmin: true, sanctionedUsers: [] })
    const sanctions = viewButtons(panel)[1]
    expect(sanctions.text()).toContain('0명')
    await sanctions.trigger('click')
    expect(panel.text()).toContain('제재 중인 사용자가 없어요.')
  })

  it('목록 오류를 빈 목록으로 표시하지 않고 다시 시도할 수 있다', async () => {
    const panel = mountPanel({ isAdmin: true, errorMessage: '다시 시도해 주세요.' })
    const [chat, sanctions] = viewButtons(panel)
    expect(sanctions.text()).not.toContain('0명')
    await sanctions.trigger('click')
    expect(panel.get('[role="alert"]').text()).toContain('다시 시도해 주세요.')
    expect(panel.text()).not.toContain('제재 중인 사용자가 없어요.')
    await panel.get('[aria-label="제재 사용자"] button').trigger('click')
    expect(panel.emitted('retry')).toHaveLength(1)
    await chat.trigger('click')
    expect(panel.find('[role="alert"]').exists()).toBe(false)
  })

  it('이모지 버튼 없이 메시지와 글자 수를 표시하고 공백을 정리해 전송한다', async () => {
    const panel = mountPanel()
    const form = panel.get('form')
    expect(form.findAll('button')).toHaveLength(1)
    expect(form.get('button').element.disabled).toBe(true)
    expect(form.get('input').element.maxLength).toBe(255)
    await form.get('input').setValue(' 안녕 ')
    expect(panel.emitted('update:modelValue')).toEqual([[' 안녕 ']])
    await panel.setProps({ modelValue: ' 안녕 ' })
    expect(form.text()).toContain('4 / 255자')
    await form.trigger('submit')
    expect(panel.emitted('submit')).toEqual([['안녕']])
  })
})
