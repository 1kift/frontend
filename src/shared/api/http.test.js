import { delay, http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { server } from '@/mocks/server'
import * as retry from '@/shared/lib/retry'
import { ApiError, CLIENT_ERROR_CODE } from './errors'
import { request, setAuthTokenProvider, setUnauthorizedHandler } from './http'

const itemSchema = z.object({ id: z.string() }).transform((d) => ({ itemId: d.id }))

afterEach(() => {
  vi.restoreAllMocks()
  setAuthTokenProvider(() => null)
  setUnauthorizedHandler(() => {})
})

describe('request', () => {
  describe('액세스 토큰 갱신', () => {
    const path = '/api/v1/things'
    const expired = () => HttpResponse.json(
      { success: false, error: { code: 'TOKEN_EXPIRED', message: '만료' } }, { status: 401 },
    )
    function setup({ beforeWrite = false, getSession } = {}) {
      vi.spyOn(retry, 'getRetryDelay').mockReturnValue(0)
      let token = 'old'
      const refresh = vi.fn(async () => {
        token = 'new'
        return true
      })
      const unauthorized = vi.fn()
      setAuthTokenProvider(() => token, { refresh, shouldRefresh: () => beforeWrite, getSession })
      setUnauthorizedHandler(unauthorized)
      return { refresh, unauthorized }
    }

    it('조용한 조회도 만료되면 새 토큰으로 한 번만 다시 보낸다', async () => {
      const { refresh, unauthorized } = setup()
      const seen = []
      server.use(http.get('*' + path, ({ request }) => {
        seen.push(request.headers.get('authorization'))
        return seen.length === 1 ? expired() : HttpResponse.json({ success: true, data: { id: 'x' } })
      }))
      await expect(request(path, itemSchema, { handleUnauthorized: false })).resolves.toEqual({ itemId: 'x' })
      expect(seen).toEqual(['Bearer old', 'Bearer new'])
      expect(refresh).toHaveBeenCalledOnce()
      expect(unauthorized).not.toHaveBeenCalled()
      expect(retry.getRetryDelay).toHaveBeenCalledWith(0)
    })

    it('다시 보낸 조회까지 401이면 멈춘다', async () => {
      const { refresh, unauthorized } = setup()
      const get = vi.fn(expired)
      server.use(http.get('*' + path, get))
      await expect(request(path, itemSchema)).rejects.toMatchObject({ status: 401 })
      expect(get).toHaveBeenCalledTimes(2)
      expect(refresh).toHaveBeenCalledOnce()
      expect(unauthorized).toHaveBeenCalledOnce()
    })

    it('갱신 중 계정이 바뀌면 새 계정으로 이전 요청을 보내지 않는다', async () => {
      let session = 1
      const { refresh, unauthorized } = setup({ getSession: () => session })
      refresh.mockImplementationOnce(async () => {
        session++
        return true
      })
      const get = vi.fn(expired)
      server.use(http.get('*' + path, get))
      await expect(request(path, itemSchema)).rejects.toMatchObject({ code: 'SESSION_CHANGED' })
      expect(get).toHaveBeenCalledOnce()
      expect(unauthorized).not.toHaveBeenCalled()
    })

    it('갱신 대기 중 취소한 요청은 전송하지 않는다', async () => {
      const { refresh, unauthorized } = setup({ beforeWrite: true })
      const controller = new AbortController()
      refresh.mockImplementationOnce(async () => {
        controller.abort()
        return true
      })
      const post = vi.fn(expired)
      server.use(http.post('*' + path, post))
      await expect(request(path, itemSchema, { method: 'POST', signal: controller.signal })).rejects.toBeInstanceOf(ApiError)
      expect(post).not.toHaveBeenCalled()
      expect(unauthorized).not.toHaveBeenCalled()
    })

    it('변경 요청은 보내기 전에 갱신하고 새 토큰으로 한 번 보낸다', async () => {
      const { refresh } = setup({ beforeWrite: true })
      const seen = []
      server.use(http.post('*' + path, ({ request }) => {
        seen.push(request.headers.get('authorization'))
        return HttpResponse.json({ success: true, data: { id: 'x' } })
      }))
      await request(path, itemSchema, { method: 'POST' })
      expect(refresh).toHaveBeenCalledOnce()
      expect(seen).toEqual(['Bearer new'])
    })

    it('POST 도중 만료되면 로그인만 갱신하고 POST를 반복하지 않는다', async () => {
      const { refresh, unauthorized } = setup()
      const post = vi.fn(expired)
      server.use(http.post('*' + path, post))
      await expect(request(path, itemSchema, { method: 'POST' })).rejects.toMatchObject({ code: 'AUTH_RENEWED' })
      expect(post).toHaveBeenCalledOnce()
      expect(refresh).toHaveBeenCalledOnce()
      expect(unauthorized).not.toHaveBeenCalled()
    })

    it('인증 자체를 처리하는 요청은 Bearer와 갱신, 401 처리를 모두 건너뛴다', async () => {
      const { refresh, unauthorized } = setup({ beforeWrite: true })
      let authorization
      server.use(http.post('*' + path, ({ request }) => {
        authorization = request.headers.get('authorization')
        return expired()
      }))
      await expect(request(path, itemSchema, { method: 'POST', auth: false })).rejects.toMatchObject({ status: 401 })
      expect(authorization).toBeNull()
      expect(refresh).not.toHaveBeenCalled()
      expect(unauthorized).not.toHaveBeenCalled()
    })
  })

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
