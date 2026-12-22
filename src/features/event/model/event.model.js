// 이벤트 관련 순수 함수와 상수. 시각은 항상 now 인자로 받는다 (Date.now() 금지).
import { CLIENT_ERROR_CODE } from '@/shared/api/errors'
import { formatClock, formatDate } from '@/shared/lib/format'

/** 화면에 보여 줄 이벤트 단계 (docs/ARCHITECTURE.md 3-1) */
export const EVENT_PHASE = Object.freeze({
  SCHEDULED: 'scheduled', // 오픈 전
  OPEN: 'open', // 진행 중
  ALL_RESERVED: 'allReserved', // 남은 수량은 없지만 결제가 다 끝나지 않음. 만료되는 주문이 있으면 다시 살 수 있다
  SOLD_OUT: 'soldOut', // 모두 결제까지 끝남
  CLOSED: 'closed', // 마감
})

/** 단계가 ALL_RESERVED일 때의 안내 */
export const RESTOCK_NOTICE = '결제되지 않은 수량이 나오면 다시 살 수 있어요.'

/** 전체 수량이 모두 결제까지 끝났는가. winners는 결제를 끝낸 회원이고 한 명이 한 개씩 산다. */
export function isSoldOut({ totalStock, remainingStock, winners }) {
  return remainingStock === 0 && winners.length >= totalStock
}

/**
 * 이벤트 단계. 표시용이다: 살 수 있는지는 서버가 주문을 만들 때 정한다 (ADR-014, ADR-022).
 * 경계는 백엔드와 같다: openAt <= now < closeAt이면 진행 중.
 * 수량(totalStock, remainingStock, winners)은 로그인한 회원만 안다. 없으면 시각으로만 정한다.
 */
export function getEventPhase(event, now) {
  if (now < event.openAt) return EVENT_PHASE.SCHEDULED
  if (now >= event.closeAt) return EVENT_PHASE.CLOSED
  if (event.remainingStock !== 0) return EVENT_PHASE.OPEN
  return isSoldOut(event) ? EVENT_PHASE.SOLD_OUT : EVENT_PHASE.ALL_RESERVED
}

/** 홈의 신규 구매 버튼에만 적용한다. 기존 주문과 결제는 창 크기로 제한하지 않는다. */
export const PURCHASE_MIN_WIDTH = 1025
export const PURCHASE_MIN_HEIGHT = 700

export function canShowPurchase(width, height) {
  return width >= PURCHASE_MIN_WIDTH && height >= PURCHASE_MIN_HEIGHT
}

const PHASE_LABELS = Object.freeze({
  [EVENT_PHASE.SCHEDULED]: '예정',
  [EVENT_PHASE.OPEN]: '진행 중',
  [EVENT_PHASE.ALL_RESERVED]: '결제 대기',
  [EVENT_PHASE.SOLD_OUT]: '품절',
  [EVENT_PHASE.CLOSED]: '마감',
})

/** 단계 → 목록과 상세에 보여 줄 이름 */
export function eventPhaseLabel(phase) {
  return PHASE_LABELS[phase]
}

/** 이벤트 기간 → "12월 4일 12:00 ~ 12:30". 마감이 다른 날이면 마감 날짜도 쓴다. */
export function formatEventPeriod({ openAt, closeAt }) {
  const openDate = formatDate(openAt)
  const closeDate = formatDate(closeAt)
  const close = openDate === closeDate ? formatClock(closeAt) : `${closeDate} ${formatClock(closeAt)}`
  return `${openDate} ${formatClock(openAt)} ~ ${close}`
}

/** 남은 시간(ms) → 카운트다운 칸에 넣을 두 자리 글자. formatRemaining처럼 초를 올림하고, 하루가 넘으면 시간으로 센다. */
export function getCountdownParts(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000))
  const pad = (value) => String(value).padStart(2, '0')
  return {
    hours: pad(Math.floor(totalSeconds / 3600)),
    minutes: pad(Math.floor((totalSeconds % 3600) / 60)),
    seconds: pad(totalSeconds % 60),
  }
}

// 주문은 1분 동안 결제할 수 있어서, 마감 직전의 주문은 마감 뒤에 결제되거나 만료된다. 서버가 확인할 시간까지 더한다.
const RESULT_SETTLE_MS = 2 * 60_000

/** 남은 수량이나 당첨자가 바뀔 수 있는 때인가 (다시 불러올지 정할 때만 쓴다) */
export function isEventResultChanging({ openAt, closeAt }, now) {
  return openAt <= now && now < closeAt + RESULT_SETTLE_MS
}

/** 없는 이벤트인가. 주소의 eventId가 UUID가 아니면 400으로 온다. */
export function isEventNotFound(error) {
  return error?.status === 404 || error?.status === 400
}

/** 이벤트를 불러오지 못했을 때의 화면 문구 */
export function eventErrorMessage(error) {
  if (isEventNotFound(error)) return '이벤트를 찾을 수 없어요. 이벤트 목록에서 다시 골라 주세요.'
  if (error?.code === CLIENT_ERROR_CODE.NETWORK_ERROR) return '네트워크 연결을 확인해 주세요.'
  return '이벤트를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
}
