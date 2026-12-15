import { computed, onScopeDispose, ref, watch } from 'vue'
import { useAvailabilityQuery, useSignupMutation } from '../api/auth.queries'
import {
  DUPLICATE_MESSAGE,
  emptySignupForm,
  signupErrorMessage,
  signupFieldErrors,
  toSignupRequest,
  validateSignup,
} from '../model/auth.model'

/** 입력을 멈춘 뒤 오류를 보여 주고 중복 검사를 하기까지 기다리는 시간 */
const SETTLE_MS = 400

/**
 * 회원가입 폼: 입력, 규칙 검사, 중복 검사, 가입. 화면 이동은 페이지가 한다 (router를 쓰지 않는다).
 * - 규칙 오류는 입력을 멈춘 필드에만 보여 주고, 한 번 제출한 뒤에는 모든 필드에 보여 준다.
 * - 요청 중에는 다시 보내지 않고, 성공한 뒤에도 페이지가 이동할 때까지 잠긴 채로 둔다.
 */
export function useSignupForm() {
  const mutation = useSignupMutation()
  const form = ref(emptySignupForm())
  const settledForm = ref(emptySignupForm()) // 입력을 멈췄을 때의 값
  const submitted = ref(false)
  const submitting = ref(false)
  const errorMessage = ref(null)
  const rejected = ref({ request: emptySignupForm(), errors: {} }) // 서버가 거절한 값과 이유

  let timer
  const settle = () => {
    settledForm.value = { ...form.value }
  }
  watch(
    form,
    () => {
      clearTimeout(timer)
      timer = setTimeout(settle, SETTLE_MS)
    },
    { deep: true },
  )
  onScopeDispose(() => clearTimeout(timer))

  const request = computed(() => toSignupRequest(form.value))
  const settled = computed(() => toSignupRequest(settledForm.value))
  const ruleErrors = computed(() => validateSignup(request.value))
  const settledRuleErrors = computed(() => validateSignup(settled.value))

  const availability = Object.fromEntries(
    Object.keys(DUPLICATE_MESSAGE).map((field) => [
      field,
      useAvailabilityQuery(
        field,
        () => settled.value[field],
        () => !settledRuleErrors.value[field],
      ),
    ]),
  )

  function fieldError(field) {
    const value = request.value[field]
    const isSettled = value === settled.value[field]
    if (ruleErrors.value[field]) {
      return submitted.value || (isSettled && value !== '') ? ruleErrors.value[field] : null
    }
    if (rejected.value.errors[field] && rejected.value.request[field] === value) return rejected.value.errors[field]
    if (isSettled && availability[field]?.data.value?.available === false) return DUPLICATE_MESSAGE[field]
    return null
  }

  const fieldErrors = computed(() =>
    Object.fromEntries(
      Object.keys(form.value)
        .map((field) => [field, fieldError(field)])
        .filter(([, message]) => message !== null),
    ),
  )

  /** @returns {Promise<boolean>} 가입됐으면 true, 막혔거나 실패했으면 false */
  async function submit() {
    if (submitting.value) return false
    submitted.value = true
    errorMessage.value = null
    if (Object.keys(fieldErrors.value).length > 0) return false

    const body = request.value
    submitting.value = true
    try {
      await mutation.mutateAsync(body)
      return true
    } catch (error) {
      const errors = signupFieldErrors(error)
      rejected.value = { request: body, errors }
      if (Object.keys(errors).length === 0) errorMessage.value = signupErrorMessage(error)
      submitting.value = false
      return false
    }
  }

  return { form, fieldErrors, submit, submitting, errorMessage }
}
