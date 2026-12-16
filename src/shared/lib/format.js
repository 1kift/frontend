// 화면에 보여 줄 숫자·시각 표기. 문구 규칙은 AGENTS.md "화면 문구"와 DESIGN.md Voice & Content를 따른다.
const number = new Intl.NumberFormat('ko-KR')
const seoulClock = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const seoulDate = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' })

/** 1000 → "1,000원" */
export function formatKrw(amount) {
  return `${number.format(amount)}원`
}

/** 3 → "3개" */
export function formatCount(count) {
  return `${number.format(count)}개`
}

/** epoch ms → 서울 기준 "12:00" */
export function formatClock(epochMs) {
  const parts = seoulClock.formatToParts(epochMs)
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00'
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00'
  return `${hour}:${minute}`
}

/** epoch ms → 서울 기준 "12월 4일" */
export function formatDate(epochMs) {
  return seoulDate.format(epochMs)
}

/**
 * 남은 시간(ms) → "1:05", 1시간 이상이면 "1:02:05".
 * 초는 올림한다: 시간이 조금이라도 남아 있으면 "0:00"을 보여 주지 않는다.
 */
export function formatRemaining(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
  return `${minutes}:${seconds}`
}
