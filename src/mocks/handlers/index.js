// feature별 가짜 응답(MSW 핸들러)을 모은다. 각 파일은 그 feature 담당자가 관리한다.
// 테스트(src/mocks/server.js)와 개발 서버(VITE_API_MOCKING=true)가 같은 핸들러를 쓴다.
import { adminHandlers } from './admin'
import { authHandlers } from './auth'
import { chatHandlers } from './chat'
import { eventHandlers } from './event'
import { orderHandlers } from './order'
import { paymentHandlers } from './payment'

export const handlers = [
  ...authHandlers,
  ...eventHandlers,
  ...orderHandlers,
  ...paymentHandlers,
  ...adminHandlers,
  ...chatHandlers,
]
