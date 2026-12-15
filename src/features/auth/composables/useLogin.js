import { ref } from 'vue'
import { useLoginMutation } from '../api/auth.queries'
import { loginErrorMessage } from '../model/auth.model'
import { useAuthStore } from '../model/auth.store'

/**
 * 로그인. 다음 화면으로 이동하는 것은 페이지가 한다 (router를 쓰지 않는다).
 * 요청 중에는 다시 보내지 않고, 성공한 뒤에도 페이지가 이동할 때까지 잠긴 채로 둔다.
 */
export function useLogin() {
  const mutation = useLoginMutation()
  const store = useAuthStore()
  const loggingIn = ref(false)
  const errorMessage = ref(null)

  /** @returns {Promise<boolean>} 로그인했으면 true, 실패했거나 이미 요청 중이면 false */
  async function login({ email, password }) {
    if (loggingIn.value) return false
    loggingIn.value = true
    errorMessage.value = null
    try {
      const { accessToken } = await mutation.mutateAsync({ email, password })
      store.setAccessToken(accessToken)
      return true
    } catch (error) {
      errorMessage.value = loginErrorMessage(error)
      loggingIn.value = false
      return false
    }
  }

  return { login, loggingIn, errorMessage }
}
