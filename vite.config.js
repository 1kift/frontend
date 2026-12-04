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
    // 개발 중 /api 요청은 로컬 백엔드(server-api)로 넘긴다.
    proxy: { '/api': 'http://localhost:8080' },
  },
  test: {
    environment: 'node', // 컴포넌트 테스트는 파일 맨 위에 `// @vitest-environment jsdom`
    globals: false,
    setupFiles: ['./vitest.setup.js'],
    env: { VITE_API_BASE_URL: 'http://api.test' },
  },
})
