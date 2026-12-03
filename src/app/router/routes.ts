import type { RouteRecordRaw } from 'vue-router'

// 페이지 1개 = 1줄. 경로나 name을 바꾸면 다른 담당자의 링크가 깨지므로 공용 영역 PR로만 바꾼다.
export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'event-list', component: () => import('@/pages/EventListPage.vue') },
  {
    path: '/events/:eventId',
    name: 'event-detail',
    component: () => import('@/pages/EventDetailPage.vue'),
  },
  {
    path: '/checkout/:orderNo',
    name: 'checkout',
    component: () => import('@/pages/CheckoutPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/payments/result',
    name: 'payment-result',
    component: () => import('@/pages/PaymentResultPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/me/coupons',
    name: 'my-coupons',
    component: () => import('@/pages/MyCouponsPage.vue'),
    meta: { requiresAuth: true },
  },
  { path: '/login', name: 'login', component: () => import('@/pages/LoginPage.vue') },
  { path: '/signup', name: 'signup', component: () => import('@/pages/SignupPage.vue') },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/pages/NotFoundPage.vue'),
  },
]
