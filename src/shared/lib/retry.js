// 조회(GET) 자동 재시도 간격: 지수 백오프 + 지터. 주문·결제 같은 POST에는 쓰지 않는다 (AGENTS.md CRITICAL).

const BASE_DELAY_MS = 1_000
const MAX_BASE_DELAY_MS = 20_000 // 지터를 더해도 30초를 넘지 않는다

/**
 * 다음 재시도까지 기다릴 시간(ms). 1초, 2초, 4초…로 늘리고 0.5~1.5배로 흩는다.
 * 오픈 순간 함께 실패한 사용자들이 같은 때에 다시 몰리지 않게 한다.
 * @param {number} failureCount 지금까지 다시 시도한 횟수. 첫 재시도는 0 (vue-query `retryDelay`와 같다)
 */
export function getRetryDelay(failureCount) {
  const base = Math.min(BASE_DELAY_MS * 2 ** failureCount, MAX_BASE_DELAY_MS)
  return Math.round(base * (0.5 + Math.random()))
}
