import { delay, http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { server } from '@/mocks/server'
import { ApiError, CLIENT_ERROR_CODE } from './errors'
import { request, setAuthTokenProvider, setUnauthorizedHandler } from './http'

const itemSchema = z.object({ id: z.string() }).transform((d) => ({ itemId: d.id }))

afterEach(() => {
  setAuthTokenProvider(() => null)
  setUnauthorizedHandler(() => {})
})

describe('request', () => {
  it('envelope를 풀고 스키마로 변환한 값만 돌려준다', async () => {
    server.use(http.get('*/api/v1/items/1', () => HttpResponse.json({ success: true, data: { id: 'a1' } })))
    await expect(request('/api/v1/items/1', itemSchema)).resolves.toEqual({ itemId: 'a1' })
  })

  it('토큰이 있으면 Bearer 헤더를 붙이고, POST 본문을 JSON으로 보낸다', async () => {
    setAuthTokenProvider(() => 'tok')
    let seen
    server.use(
      http.post('*/api/v1/things', async ({ request: req }) => {
        seen = { auth: req.headers.get('authorization'), body: await req.json() }
        return HttpResponse.json({ success: true, data: { id: 'x' } })
      }),
    )
    await request('/api/v1/things', itemSchema, { method: 'POST', body: { a: 1 } })
    expect(seen).toEqual({ auth: 'Bearer tok', body: { a: 1 } })
  })

  it('실패 envelope는 code, status, 필드 에러를 담은 ApiError가 된다', async () => {
    server.use(
      http.post('*/api/v1/things', () =>
        HttpResponse.json(
          {
            success: false,
            error: { code: 'INVALID_INPUT', message: '입력값 오류', errors: [{ field: 'email', reason: '형식 오류' }] },
          },
          { status: 400 },
        ),
      ),
    )
    const error = await request('/api/v1/things', itemSchema, { method: 'POST', body: {} }).catch((e) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ code: 'INVALID_INPUT', status: 400, fieldErrors: { email: '형식 오류' } })
  })

  describe('실패 응답에 data가 함께 올 때', () => {
    const failWith = async (data, options) => {
      server.use(
        http.get('*/api/v1/things', () =>
          HttpResponse.json({ success: false, data, error: { code: 'ALREADY', message: '' } }, { status: 409 }),
        ),
      )
      return request('/api/v1/things', z.string(), options).catch((error) => error)
    }

    it('errorDataSchema로 변환한 값을 error.data에 담는다', async () => {
      const error = await failWith({ id: 'a1' }, { errorDataSchema: itemSchema })
      expect(error).toMatchObject({ code: 'ALREADY', status: 409, data: { itemId: 'a1' } })
    })

    it('스키마를 주지 않았으면 백엔드 응답을 그대로 내보내지 않는다', async () => {
      expect((await failWith({ id: 'a1' })).data).toBeNull()
    })

    it('모양이 다르거나 없으면 data만 null이고, 원래 실패는 그대로 알린다', async () => {
      for (const data of [{ id: 1 }, undefined]) {
        const error = await failWith(data, { errorDataSchema: itemSchema })
        expect(error).toMatchObject({ code: 'ALREADY', status: 409, data: null })
      }
    })
  })

  it('401이면 등록한 처리 함수를 부른다', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    server.use(
      http.get('*/api/v1/me', () =>
        HttpResponse.json({ success: false, error: { code: 'TOKEN_EXPIRED', message: '만료' } }, { status: 401 }),
      ),
    )
    await expect(request('/api/v1/me', itemSchema)).rejects.toMatchObject({ code: 'TOKEN_EXPIRED', status: 401 })
    expect(onUnauthorized).toHaveBeenCalledOnce()
  })

  it('handleUnauthorized: false면 401이어도 처리 함수를 부르지 않고 실패만 알린다', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    server.use(
      http.get('*/api/v1/me', () =>
        HttpResponse.json({ success: false, error: { code: 'TOKEN_EXPIRED', message: '만료' } }, { status: 401 }),
      ),
    )
    await expect(request('/api/v1/me', itemSchema, { handleUnauthorized: false })).rejects.toMatchObject({
      code: 'TOKEN_EXPIRED',
      status: 401,
    })
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it('응답 data가 스키마와 다르면 INVALID_RESPONSE', async () => {
    server.use(http.get('*/api/v1/items/1', () => HttpResponse.json({ success: true, data: { id: 123 } })))
    await expect(request('/api/v1/items/1', itemSchema)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODE.INVALID_RESPONSE,
    })
  })

  it('네트워크 실패는 NETWORK_ERROR', async () => {
    server.use(http.get('*/api/v1/items/1', () => HttpResponse.error()))
    await expect(request('/api/v1/items/1', itemSchema)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODE.NETWORK_ERROR,
      status: 0,
    })
  })

  it('정해진 시간 안에 응답이 없으면 TIMEOUT', async () => {
    server.use(
      http.get('*/api/v1/items/1', async () => {
        await delay('infinite')
        return HttpResponse.json({ success: true, data: { id: 'a1' } })
      }),
    )
    await expect(request('/api/v1/items/1', itemSchema, { timeoutMs: 20 })).rejects.toMatchObject({
      code: CLIENT_ERROR_CODE.TIMEOUT,
    })
  })
})
