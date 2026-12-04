// 개발 서버에서 백엔드 대신 가짜 응답을 준다. src/app/main.js가 VITE_API_MOCKING=true일 때만 부른다.
import { HttpNetworkFrame } from 'msw/experimental'
import { network } from 'virtual:msw'
import { handlers } from './handlers'

export async function startMocking() {
  network.configure({
    handlers,
    // 화면 파일(.vue, .js) 요청은 조용히 통과시키고, 핸들러가 없는 /api 요청만 경고한다.
    onUnhandledFrame({ frame, defaults }) {
      if (frame instanceof HttpNetworkFrame && new URL(frame.data.request.url).pathname.startsWith('/api/')) {
        defaults.warn()
      }
    },
  })
  await network.enable()
}
