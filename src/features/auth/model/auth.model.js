// auth의 상수와 순수 함수 (docs/ARCHITECTURE.md 2절). 회원가입 검증 규칙은 구현 PR에서 여기에 둔다.

/** 회원 권한. 백엔드 값 그대로다 (docs/API.md "인증") */
export const USER_ROLE = Object.freeze({ USER: 'USER', ADMIN: 'ADMIN' })
