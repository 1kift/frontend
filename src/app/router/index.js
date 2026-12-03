import { createRouter, createWebHistory } from 'vue-router'
import { routes } from './routes'

// 라우트의 meta.requiresAuth: 로그인이 필요한 화면.
// 로그인 확인 가드는 features/auth와 함께 추가한다 (docs/FOUNDATION.md 8).
export const router = createRouter({
  history: createWebHistory(),
  routes,
})
