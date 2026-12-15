// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import Spinner from './Spinner.vue'

describe('Spinner', () => {
  it('꾸밈이라 화면 낭독기가 읽지 않는다', () => {
    expect(mount(Spinner).attributes('aria-hidden')).toBe('true')
  })

  it('크기는 sm(기본)과 md', () => {
    expect(mount(Spinner).classes()).toContain('size-5')
    expect(mount(Spinner, { props: { size: 'md' } }).classes()).toContain('size-8')
  })
})
