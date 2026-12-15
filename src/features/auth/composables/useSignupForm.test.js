// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { delay, http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/mocks/server'
import { useSignupForm } from './useSignupForm'

const VALID = {
  email: 'signup-form@example.com',
  password: 'asdf1234',
  name: '홍길동',
  nickname: '가입테스트',
  phone: '010-2222-3333',
}

let wrapper
function setup() {
  let result
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: 0 } } })
  wrapper = mount(
    {
      setup() {
        result = useSignupForm()
        return () => null
      },
    },
    { global: { plugins: [[VueQueryPlugin, { queryClient }]] } },
  )
  return result
}

/** POST /auth/signup 요청을 모은다 */
function captureSignup(respond = () => HttpResponse.json({ success: true, data: 1 }, { status: 201 })) {
  const bodies = []
  server.use(
    http.post('*/api/v1/auth/signup', async ({ request }) => {
      bodies.push(await request.json())
      return respond()
    }),
  )
  return bodies
}

afterEach(() => wrapper?.unmount())

describe('useSignupForm', () => {
  it('처음에는 빈 폼이고 오류를 보여 주지 않는다', () => {
    const { form, fieldErrors, submitting, errorMessage } = setup()
    expect(form.value).toEqual({ email: '', password: '', name: '', nickname: '', phone: '' })
    expect(fieldErrors.value).toEqual({})
    expect(submitting.value).toBe(false)
    expect(errorMessage.value).toBeNull()
  })

  it('입력을 멈추면 그 필드의 규칙 오류만 보여 준다', async () => {
    const { form, fieldErrors } = setup()
    form.value = { ...form.value, password: 'short' }
    expect(fieldErrors.value).toEqual({})
    await vi.waitFor(() => expect(Object.keys(fieldErrors.value)).toEqual(['password']))
  })

  it('규칙에 맞지 않으면 보내지 않고 모든 오류를 보여 준다', async () => {
    const bodies = captureSignup()
    const { submit, fieldErrors } = setup()
    await expect(submit()).resolves.toBe(false)
    expect(Object.keys(fieldErrors.value)).toEqual(['email', 'password', 'name', 'nickname', 'phone'])
    expect(bodies).toEqual([])
  })

  it('이미 쓰는 이메일이면 입력 중에 알려 주고, 고치면 사라진다', async () => {
    const bodies = captureSignup()
    const { form, fieldErrors, submit } = setup()
    form.value = { ...VALID, email: 'user1@gmail.com' }
    await vi.waitFor(() => expect(fieldErrors.value).toEqual({ email: '이미 사용 중인 이메일이에요.' }))
    await expect(submit()).resolves.toBe(false)
    expect(bodies).toEqual([])
    form.value = { ...form.value, email: VALID.email }
    expect(fieldErrors.value).toEqual({})
  })

  it('가입되면 true. 하이픈을 뺀 값을 보내고 화면이 바뀔 때까지 잠긴 채로 둔다', async () => {
    const bodies = captureSignup()
    const { form, submit, submitting } = setup()
    form.value = { ...VALID }
    await expect(submit()).resolves.toBe(true)
    expect(bodies).toEqual([{ ...VALID, phone: '01022223333' }])
    expect(submitting.value).toBe(true)
  })

  it('요청 중에 다시 눌러도 한 번만 보낸다', async () => {
    const bodies = captureSignup(async () => {
      await delay(20)
      return HttpResponse.json({ success: true, data: 1 }, { status: 201 })
    })
    const { form, submit } = setup()
    form.value = { ...VALID }
    const first = submit()
    await expect(submit()).resolves.toBe(false)
    await expect(first).resolves.toBe(true)
    expect(bodies).toHaveLength(1)
  })

  it('서버가 중복이라고 하면 그 필드에 보여 주고, 그 값을 고치면 사라진다', async () => {
    captureSignup(() =>
      HttpResponse.json({ success: false, error: { code: 'DUPLICATE_PHONE', message: '' } }, { status: 409 }),
    )
    const { form, submit, fieldErrors, errorMessage, submitting } = setup()
    form.value = { ...VALID }
    await expect(submit()).resolves.toBe(false)
    expect(fieldErrors.value).toEqual({ phone: '이미 사용 중인 휴대폰 번호예요.' })
    expect(errorMessage.value).toBeNull()
    expect(submitting.value).toBe(false)
    form.value = { ...form.value, phone: '01044445555' }
    expect(fieldErrors.value).toEqual({})
  })

  it('필드에 붙일 수 없는 실패는 전체 문구로 보여 준다', async () => {
    captureSignup(() =>
      HttpResponse.json({ success: false, error: { code: 'INTERNAL_ERROR', message: '' } }, { status: 500 }),
    )
    const { form, submit, errorMessage } = setup()
    form.value = { ...VALID }
    await expect(submit()).resolves.toBe(false)
    expect(errorMessage.value).toBe('가입하지 못했어요. 잠시 후 다시 시도해 주세요.')
  })

  it('중복 검사가 실패해도 가입을 막지 않는다 (서버가 다시 확인한다)', async () => {
    server.use(http.get('*/api/v1/auth/check/:field', () => HttpResponse.error()))
    captureSignup()
    const { form, submit } = setup()
    form.value = { ...VALID }
    await expect(submit()).resolves.toBe(true)
  })
})
