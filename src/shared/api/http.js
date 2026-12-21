// 모든 API 요청이 지나는 곳 (docs/ARCHITECTURE.md 6절). 컴포넌트·페이지에서 fetch를 직접 쓰지 않는다.
// 자동 재시도는 하지 않는다. 조회 재시도는 vue-query가 맡고, 주문·결제 같은 변경 요청은 다시 보내지 않는다.
import { getEnv } from '@/shared/config/env'
import { envelopeSchema } from './envelope'
import { ApiError, CLIENT_ERROR_CODE } from './errors'

const DEFAULT_TIMEOUT_MS = 10_000

let getToken = () => null
let onUnauthorized = () => {}

/** 액세스 토큰을 꺼낼 함수를 등록한다 (features/auth가 등록). */
export function setAuthTokenProvider(provider) {
  getToken = provider
}

/** 401을 받았을 때 할 일을 등록한다 (토큰 지우고 로그인 화면으로, features/auth가 등록). */
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

function toFieldErrors(errors = []) {
  return Object.fromEntries(errors.map((e) => [e.field, e.reason]))
}

function invalidResponse(status) {
  return new ApiError({
    code: CLIENT_ERROR_CODE.INVALID_RESPONSE,
    status,
    message: '서버 응답 형식이 약속과 달라요.',
  })
}

/**
 * 실패 응답에도 data가 오는 API는 options.errorDataSchema(zod)를 넘긴다. 변환한 값이 ApiError의 data에 담긴다.
 *
 * 요청을 보내고 envelope를 풀어 dataSchema로 검증한 값만 돌려준다. 실패하면 ApiError를 던진다.
 * @param {string} path 예: '/api/v1/payments'
 * @param {import('zod').ZodType} dataSchema 응답 data의 스키마 (feature의 <feature>.schema.js)
 * @param {{ method?: string, body?: unknown, timeoutMs?: number, signal?: AbortSignal, handleUnauthorized?: boolean }} [options]
 *   handleUnauthorized: false면 401이어도 등록한 처리(로그인 화면으로 이동)를 하지 않는다. 사용자가 누르지 않은,
 *   없어도 화면을 볼 수 있는 조회에만 쓴다 (features/auth의 useQuietMeQuery).
 */
export async function request(path, dataSchema, options = {}) {
  const { method = 'GET', body, timeoutMs = DEFAULT_TIMEOUT_MS, signal, handleUnauthorized = true } = options

  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  signal?.addEventListener('abort', () => controller.abort(), { once: true })

  let response
  try {
    response = await fetch(`${getEnv().apiBaseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    })
  } catch {
    throw new ApiError(
      timedOut
        ? { code: CLIENT_ERROR_CODE.TIMEOUT, status: 0, message: '응답이 너무 늦어요.' }
        : { code: CLIENT_ERROR_CODE.NETWORK_ERROR, status: 0, message: '네트워크에 연결할 수 없어요.' },
    )
  } finally {
    clearTimeout(timer)
  }

  if (response.status === 401 && handleUnauthorized) onUnauthorized()

  let json
  try {
    json = await response.json()
  } catch {
    throw invalidResponse(response.status)
  }

  const envelope = envelopeSchema.safeParse(json)
  if (!envelope.success) throw invalidResponse(response.status)

  if (!envelope.data.success || !response.ok) {
    const error = envelope.data.error
    throw new ApiError({
      code: error?.code ?? `HTTP_${response.status}`,
      status: response.status,
      message: error?.message ?? '',
      fieldErrors: toFieldErrors(error?.errors),
      // 모양이 달라도 원래 실패(code)를 알리는 것이 먼저라서 INVALID_RESPONSE로 바꾸지 않는다.
      data: options.errorDataSchema?.safeParse(envelope.data.data).data ?? null,
    })
  }

  const data = dataSchema.safeParse(envelope.data.data)
  if (!data.success) throw invalidResponse(response.status)
  return data.data
}
