// 모든 API 실패는 ApiError 하나로 온다 (docs/ARCHITECTURE.md 3-2).
// 화면 문구는 feature가 code별로 정한다. message(서버 문구)로 분기하지 않는다.

/** 서버가 아니라 프론트에서 생기는 실패의 code */
export const CLIENT_ERROR_CODE = Object.freeze({
  NETWORK_ERROR: 'NETWORK_ERROR',
  TIMEOUT: 'TIMEOUT',
  INVALID_RESPONSE: 'INVALID_RESPONSE',
  AUTH_RENEWED: 'AUTH_RENEWED', // 변경 요청은 자동으로 다시 보내지 않는다
  SESSION_CHANGED: 'SESSION_CHANGED',
})

export class ApiError extends Error {
  /**
   * @param {{ code: string, status: number, message?: string, fieldErrors?: Record<string, string>, data?: unknown }} init
   * status 0은 네트워크, 타임아웃, 로그인 변경 등 클라이언트 오류다.
   * data는 실패 응답에 함께 온 값을 request의 errorDataSchema로 변환한 것이다. 없거나 모양이 다르면 null.
   */
  constructor({ code, status, message = '', fieldErrors = {}, data = null }) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.fieldErrors = fieldErrors
    this.data = data
  }
}

export function isApiError(error) {
  return error instanceof ApiError
}
