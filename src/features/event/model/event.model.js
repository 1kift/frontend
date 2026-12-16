// 이벤트 관련 순수 함수와 상수. 시각은 항상 now 인자로 받는다 (Date.now() 금지).
import { CLIENT_ERROR_CODE } from '@/shared/api/errors'

/** 화면에 보여 줄 이벤트 단계 (docs/ARCHITECTURE.md 3-1) */
export const EVENT_PHASE = Object.freeze({
  SCHEDULED: 'scheduled', // 오픈 전
  OPEN: 'open', // 진행 중
  SOLD_OUT: 'soldOut', // 모두 팔림. 공개 응답에 남은 수량이 없어서 getEventPhase는 이 값을 주지 않는다 (API 협의 13)
  CLOSED: 'closed', // 마감
})

/**
 * 이벤트 단계. 표시용이다: 살 수 있는지는 서버가 주문을 만들 때 정한다 (ADR-014).
 * 경계는 백엔드와 같다: openAt <= now < closeAt이면 진행 중.
 */
export function getEventPhase({ openAt, closeAt }, now) {
  if (now < openAt) return EVENT_PHASE.SCHEDULED
  if (now < closeAt) return EVENT_PHASE.OPEN
  return EVENT_PHASE.CLOSED
}

/** 이벤트를 불러오지 못했을 때의 화면 문구 */
export function eventErrorMessage(error) {
  if (error?.code === CLIENT_ERROR_CODE.NETWORK_ERROR) return '네트워크 연결을 확인해 주세요.'
  return '이벤트를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
}
