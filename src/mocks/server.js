// 테스트용 가짜 서버. vitest.setup.js가 켜고 끈다.
import { setupServer } from 'msw/node'
import { handlers } from './handlers'

export const server = setupServer(...handlers)
