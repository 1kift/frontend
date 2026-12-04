// 개발 모드에서만 있는 화면 (ADR-015). src/app/main.js가 import.meta.env.DEV일 때만 불러와서 배포 빌드에는 들어가지 않는다.
// 페이지 1개 = 1줄. 각 파트는 자기 개발용 페이지를 등록하는 줄만 기능 PR에 넣는다 (docs/HARNESS.md 5절).
export const devRoutes = [
  { path: '/dev/order', name: 'dev-order', component: () => import('@/pages/OrderDevPage.vue') },
]
