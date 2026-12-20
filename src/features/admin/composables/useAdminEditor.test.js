import { describe, expect, it, vi } from 'vitest'
import { computed, nextTick, ref } from 'vue'
import { ApiError } from '@/shared/api/errors'
import { useAdminEditor } from './useAdminEditor'

/** id로 조회하는 척하는 쿼리. items[id]에 값을 넣으면 불러온 것이 된다 */
function fakeItemQuery(items) {
  const errors = ref({})
  const refetch = vi.fn()
  const useItemQuery = (id) => ({
    data: computed(() => items.value[id.value]),
    error: computed(() => errors.value[id.value] ?? null),
    isFetching: computed(() => Boolean(id.value) && !items.value[id.value] && !errors.value[id.value]),
    refetch,
  })
  return { useItemQuery, errors, refetch }
}

function setup(options = {}) {
  const items = ref({})
  const { useItemQuery, errors, refetch } = fakeItemQuery(items)
  const create = vi.fn().mockResolvedValue(null)
  const update = vi.fn().mockResolvedValue(null)
  const onSaved = vi.fn()
  const editor = useAdminEditor({
    useItemQuery,
    emptyValues: () => ({ name: '' }),
    toValues: (item) => ({ name: item.name }),
    toRequest: (values) => ({ name: values.name.trim() }),
    validate: (request) => (request.name ? {} : { name: '이름을 넣어 주세요.' }),
    toFieldErrors: (error) => (error.code === 'DUPLICATE' ? { name: '이미 있어요.' } : {}),
    toErrorMessage: (error) => `문구: ${error.code}`,
    toLoadErrorMessage: (error) => `불러오기 문구: ${error.code}`,
    create,
    update,
    onSaved,
    ...options,
  })
  return { editor, items, errors, refetch, create, update, onSaved }
}
const reject = (code) => vi.fn().mockRejectedValue(new ApiError({ code, status: 409 }))

describe('useAdminEditor 등록', () => {
  it('빈 폼을 열고, 저장하면 닫고 알린다', async () => {
    const { editor, create, onSaved } = setup()
    expect(editor.mode).toBeNull()
    editor.openCreate()
    expect([editor.mode, editor.ready, editor.values]).toEqual(['create', true, { name: '' }])
    editor.values = { name: ' 커피 ' }
    await editor.submit()
    expect(create).toHaveBeenCalledExactlyOnceWith({ name: '커피' })
    expect(onSaved).toHaveBeenCalledExactlyOnceWith('create', { name: '커피' })
    expect(editor.mode).toBeNull()
  })

  it('규칙 오류는 한 번 제출한 뒤부터 보여 주고, 맞을 때까지 보내지 않는다', async () => {
    const { editor, create } = setup()
    editor.openCreate()
    expect(editor.fieldErrors).toEqual({})
    await editor.submit()
    expect(editor.fieldErrors).toEqual({ name: '이름을 넣어 주세요.' })
    expect(create).not.toHaveBeenCalled()
    editor.values = { name: '커피' }
    expect(editor.fieldErrors).toEqual({})
  })

  it('서버가 거절한 칸은 값을 바꾸면 오류를 지운다', async () => {
    const { editor } = setup({ create: reject('DUPLICATE') })
    editor.openCreate()
    editor.values = { name: '커피' }
    await editor.submit()
    expect([editor.mode, editor.submitting]).toEqual(['create', false])
    expect(editor.fieldErrors).toEqual({ name: '이미 있어요.' })
    expect(editor.errorMessage).toBeNull()
    editor.values = { name: '커피2' }
    expect(editor.fieldErrors).toEqual({})
  })

  it('칸에 붙일 수 없는 실패는 폼 전체의 문구로 보여 준다', async () => {
    const { editor } = setup({ create: reject('INTERNAL_ERROR') })
    editor.openCreate()
    editor.values = { name: '커피' }
    await editor.submit()
    expect(editor.errorMessage).toBe('문구: INTERNAL_ERROR')
    editor.close()
    editor.openCreate()
    expect([editor.errorMessage, editor.values]).toEqual([null, { name: '' }])
  })

  it('요청 중에는 다시 보내지 않고, 닫거나 다른 것을 열 수 없다', async () => {
    let finish
    const create = vi.fn(() => new Promise((resolve) => (finish = resolve)))
    const { editor } = setup({ create })
    editor.openCreate()
    editor.values = { name: '커피' }
    const submitted = editor.submit()
    expect(editor.submitting).toBe(true)
    editor.submit()
    editor.close()
    editor.openEdit('A')
    expect([editor.mode, editor.id]).toEqual(['create', null])
    expect(create).toHaveBeenCalledOnce()
    finish()
    await submitted
    expect(editor.mode).toBeNull()
  })
})

describe('useAdminEditor 수정', () => {
  it('지금 값을 불러온 뒤에 폼을 채우고, 어느 것인지와 함께 저장한다', async () => {
    const { editor, items, update, onSaved } = setup()
    editor.openEdit('A')
    expect([editor.mode, editor.id, editor.ready, editor.loading]).toEqual(['edit', 'A', false, true])
    items.value = { A: { name: '커피' } }
    await nextTick()
    expect([editor.ready, editor.values]).toEqual([true, { name: '커피' }])
    editor.values = { name: '라떼' }
    await editor.submit()
    expect(update).toHaveBeenCalledExactlyOnceWith('A', { name: '라떼' })
    expect(onSaved).toHaveBeenCalledExactlyOnceWith('edit', { name: '라떼' })
  })

  it('고치는 중에 다시 불러온 값이 와도 입력한 글자를 덮어쓰지 않는다', async () => {
    const { editor, items } = setup()
    editor.openEdit('A')
    items.value = { A: { name: '커피' } }
    await nextTick()
    editor.values = { name: '입력 중' }
    items.value = { A: { name: '다른 관리자가 바꾼 이름' } }
    await nextTick()
    expect(editor.values).toEqual({ name: '입력 중' })
  })

  it('불러오기 전에는 저장할 수 없다', async () => {
    const { editor, update } = setup()
    editor.openEdit('A')
    await editor.submit()
    expect(update).not.toHaveBeenCalled()
    expect(editor.fieldErrors).toEqual({})
  })

  it('다른 것을 열면 그것으로 바꾸고, 같은 것을 다시 열면 그대로 둔다', async () => {
    const { editor, items } = setup()
    items.value = { A: { name: '커피' }, B: { name: '케이크' } }
    editor.openEdit('A')
    await nextTick()
    editor.values = { name: '입력 중' }
    editor.openEdit('A')
    await nextTick()
    expect(editor.values).toEqual({ name: '입력 중' })
    editor.openEdit('B')
    await nextTick()
    expect([editor.id, editor.values]).toEqual(['B', { name: '케이크' }])
  })

  it('불러오지 못하면 문구를 주고 다시 불러올 수 있다', async () => {
    const { editor, errors, refetch } = setup()
    editor.openEdit('A')
    errors.value = { A: new ApiError({ code: 'NOT_FOUND', status: 404 }) }
    await nextTick()
    expect([editor.ready, editor.loading, editor.loadErrorMessage]).toEqual([false, false, '불러오기 문구: NOT_FOUND'])
    editor.retryLoad()
    expect(refetch).toHaveBeenCalledOnce()
  })
})
