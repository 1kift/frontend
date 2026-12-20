// 모든 테스트에서 가짜 서버를 켠다. 핸들러가 없는 요청은 실패시켜 실제 백엔드를 부르지 않게 한다.
import { afterAll, afterEach, beforeAll } from 'vitest'
import { server } from './src/mocks/server'

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

// jsdom에는 <dialog>의 showModal()과 close()가 없다. 열림 상태, 포커스, close 알림만 브라우저처럼 흉내 낸다 (shared/ui/Dialog.vue).
const { HTMLDialogElement, document } = globalThis
if (HTMLDialogElement) {
  const openers = new WeakMap()
  HTMLDialogElement.prototype.showModal ??= function () {
    openers.set(this, document.activeElement)
    this.open = true
    this.querySelector('[autofocus]')?.focus()
  }
  HTMLDialogElement.prototype.close ??= function () {
    if (!this.open) return
    this.open = false
    openers.get(this)?.focus()
    this.dispatchEvent(new Event('close'))
  }
}

// jsdom은 크기를 계산하지 않아서 ResizeObserver도 없다. 알림이 필요한 테스트는 직접 바꿔 넣는다 (features/chat의 ChatMessageList.test.js).
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
