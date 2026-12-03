// 서버 기준 현재 시각. 이벤트 오픈·결제 만료처럼 시각을 판단할 때는 이것만 쓴다 (AGENTS.md CRITICAL).
// Date.now()는 이 파일에서만 쓴다.
import { onScopeDispose, ref } from 'vue'

let offsetMs = 0

/** 서버 시각과 기기 시각의 차이(ms). 서버 시각 API가 생기면 그 응답으로 맞춘다 (docs/API.md 협의 필요 4). */
export function setServerOffset(ms) {
  offsetMs = ms
}

/** 서버 기준 현재 시각 (epoch ms). 서버 시각 API 전까지 오프셋은 0이다. */
export function serverNow() {
  return Date.now() + offsetMs
}

/** 요청 직전·직후 기기 시각과 서버가 알려 준 시각으로 오프셋을 계산한다. 왕복 시간의 절반을 보정한다. */
export function computeOffset({ serverTime, requestedAt, receivedAt }) {
  const midpoint = requestedAt + (receivedAt - requestedAt) / 2
  return Math.round(serverTime - midpoint)
}

/**
 * 1초마다 바뀌는 서버 기준 현재 시각. 카운트다운처럼 시각에 따라 그리는 화면에서 쓴다.
 * 매번 serverNow()를 다시 읽어 누적 오차가 없다. 컴포넌트가 사라지면 타이머도 멈춘다.
 */
export function useServerNow(intervalMs = 1000) {
  const now = ref(serverNow())
  const timer = setInterval(() => {
    now.value = serverNow()
  }, intervalMs)
  onScopeDispose(() => clearInterval(timer))
  return now
}
