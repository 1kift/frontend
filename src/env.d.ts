/// <reference types="vite/client" />

// 값을 읽는 곳은 src/shared/config/env.ts 하나뿐이다.
interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_CHAT_WS_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
