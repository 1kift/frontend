// 모든 테스트에서 가짜 서버를 켠다. 핸들러가 없는 요청은 실패시켜 실제 백엔드를 부르지 않게 한다.
import { afterAll, afterEach, beforeAll } from 'vitest'
import { server } from './src/mocks/server'

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
