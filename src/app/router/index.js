import { createRouter, createWebHistory } from 'vue-router'
import { routes } from './routes'

// 라우트의 meta.requiresAuth: 로그인이 필요한 화면.
// 로그인 확인 가드는 src/app/main.js가 features/auth의 installAuth로 붙인다.
export const router = createRouter({
  history: createWebHistory(),
  routes,
})
