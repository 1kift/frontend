import { describe, expect, it, vi } from 'vitest'
import { useAdminConfirm } from './useAdminConfirm'

const toErrorMessage = (error) => `문구: ${error.message}`

describe('useAdminConfirm', () => {
  it('대상을 물어보고, 확인하면 실행한 뒤 닫고 알린다', async () => {
    const run = vi.fn().mockResolvedValue(null)
    const onDone = vi.fn()
    const confirm = useAdminConfirm({ run, toErrorMessage, onDone })
    expect(confirm.open).toBe(false)
    confirm.ask({ code: 'A' })
    expect([confirm.open, confirm.target]).toEqual([true, { code: 'A' }])
    await confirm.submit()
    expect(run).toHaveBeenCalledExactlyOnceWith({ code: 'A' })
    expect(onDone).toHaveBeenCalledExactlyOnceWith({ code: 'A' }, null)
    expect([confirm.open, confirm.loading]).toEqual([false, false])
    // 창이 닫히는 동안 글자가 사라지지 않게 대상은 남겨 둔다.
    expect(confirm.target).toEqual({ code: 'A' })
  })

  it('요청 중에는 다시 보내지 않고, 닫거나 대상을 바꿀 수 없다', async () => {
    let finish
    const run = vi.fn(() => new Promise((resolve) => (finish = resolve)))
    const confirm = useAdminConfirm({ run, toErrorMessage })
    confirm.ask('A')
    const submitted = confirm.submit()
    expect(confirm.loading).toBe(true)
    confirm.submit()
    confirm.close()
    confirm.ask('B')
    expect([confirm.open, confirm.target]).toEqual([true, 'A'])
    expect(run).toHaveBeenCalledOnce()
    finish()
    await submitted
    expect(confirm.open).toBe(false)
  })

  it('실패하면 창을 열어 둔 채 문구를 보여 주고, 다시 물어볼 때 지운다', async () => {
    const onDone = vi.fn()
    const confirm = useAdminConfirm({ run: () => Promise.reject(new Error('실패')), toErrorMessage, onDone })
    confirm.ask('A')
    await confirm.submit()
    expect([confirm.open, confirm.loading, confirm.errorMessage]).toEqual([true, false, '문구: 실패'])
    expect(onDone).not.toHaveBeenCalled()
    confirm.close()
    confirm.ask('B')
    expect(confirm.errorMessage).toBeNull()
  })
})
