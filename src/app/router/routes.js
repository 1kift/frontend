// 페이지 1개 = 1줄. 경로나 name을 바꾸면 다른 담당자의 링크가 깨지므로 공용 영역 PR로만 바꾼다.
export const routes = [
  { path: '/', name: 'event-list', component: () => import('@/pages/EventListPage.vue') },
  {
    path: '/events/:eventId',
    name: 'event-detail',
    component: () => import('@/pages/EventDetailPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/checkout/:orderNo',
    name: 'checkout',
    component: () => import('@/pages/CheckoutPage.vue'),
    meta: { requiresAuth: true, logoOnly: true }, // logoOnly: 헤더에 로고만 (app/AppHeader.vue)
  },
  {
    path: '/payments/result',
    name: 'payment-result',
    component: () => import('@/pages/PaymentResultPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/me/products',
    name: 'my-products',
    component: () => import('@/pages/MyProductsPage.vue'),
    meta: { requiresAuth: true },
  },
  { path: '/login', name: 'login', component: () => import('@/pages/LoginPage.vue') },
  { path: '/signup', name: 'signup', component: () => import('@/pages/SignupPage.vue') },
  { path: '/admin/products', name: 'admin-products', component: () => import('@/pages/AdminProductsPage.vue'), meta: { requiresAuth: true } },
  { path: '/admin/events', name: 'admin-events', component: () => import('@/pages/AdminEventsPage.vue'), meta: { requiresAuth: true } },
  { path: '/admin/members', name: 'admin-members', component: () => import('@/pages/AdminMembersPage.vue'), meta: { requiresAuth: true } },
  { path: '/admin/chats', name: 'admin-chats', component: () => import('@/pages/AdminChatsPage.vue'), meta: { requiresAuth: true } },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/pages/NotFoundPage.vue'),
  },
]
