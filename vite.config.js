import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { msw } from 'msw/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  // msw(): 개발 서버에서 가짜 응답을 켤 수 있게 한다. 실제로 켜는 것은 src/app/main.js (VITE_API_MOCKING=true).
  plugins: [vue(), tailwindcss(), msw()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    // 개발 중 /api 요청은 로컬 백엔드(server-api)로, 채팅 REST는 채팅 서버(server-chat)로 넘긴다.
    // 위에서부터 먼저 맞는 주소를 쓰므로 채팅 경로를 /api보다 앞에 둔다.
    proxy: {
      '/api/v1/admin/chats': 'http://127.0.0.1:8081',
      '/api/v1/chats': 'http://127.0.0.1:8081',
      '/api': 'http://localhost:8080',
      // 채팅 서버는 자기 주소에서 온 WebSocket만 받는다. changeOrigin을 켜면 주소가 달라져 403으로 막힌다 (docs/API.md 협의 10).
      '/ws/chat': { target: 'http://127.0.0.1:8081', ws: true, changeOrigin: false },
    },
  },
  test: {
    environment: 'node', // 컴포넌트 테스트는 파일 맨 위에 `// @vitest-environment jsdom`
    globals: false,
    setupFiles: ['./vitest.setup.js'],
    env: { VITE_API_BASE_URL: 'http://api.test', VITE_CHAT_WS_URL: 'ws://chat.test/ws/chat' },
  },
})
