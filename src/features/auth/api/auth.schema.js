// 회원가입, 로그인, 중복 검사, 내 정보 응답 → 도메인 타입 (docs/API.md "인증", "엔드포인트")
import { z } from 'zod'
import { USER_ROLE } from '../model/auth.model'

// POST /api/v1/auth/login, /reissue. 재발급할 때도 반드시 두 토큰을 함께 받는다.
const token = z.string().trim().min(1)
export const loginSchema = z.object({ accessToken: token, refreshToken: token })
export const storedLoginSchema = loginSchema.extend({ loginId: z.string().min(1) })
export const logoutSchema = z.null().optional().transform(() => null)

// POST /api/v1/auth/signup. 응답은 숫자 회원 ID인데 화면에서 쓰지 않으므로 내보내지 않는다.
// 모양이 달라도 실패시키지 않는다: 가입은 이미 끝났으므로, 오류로 보이면 다시 눌러 "이미 있는 이메일"을 보게 된다.
export const signupResultSchema = z.unknown().transform(() => null)

// GET /api/v1/auth/check/{email,nickname,phone}
export const availabilitySchema = z
  .object({ available: z.boolean() })
  .transform((r) => ({ available: r.available }))

// GET /api/v1/users/me. createdAt(가입 시각)은 쓰는 화면이 없어서 내보내지 않는다.
export const userSchema = z
  .object({
    email: z.string().min(1),
    name: z.string(),
    nickname: z.string(),
    phone: z.string(),
    role: z.enum(Object.values(USER_ROLE)),
  })
  .transform((r) => ({ email: r.email, name: r.name, nickname: r.nickname, phone: r.phone, role: r.role }))
