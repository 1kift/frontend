// Claude Code와 Codex의 공통 훅 입력과 응답을 처리한다.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { blockedReason, generatesTokens } from './block-dangerous.mjs'
import { member, memberContext, question } from './member.mjs'

const root = resolve(import.meta.dirname, '../..')
const client = process.argv[2]

function context(hookEventName, additionalContext) {
  return { hookSpecificOutput: { hookEventName, additionalContext } }
}

function deny(reason) {
  if (!reason) return {}
  return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }
}

async function run(input) {
  const event = input.hook_event_name
  if (event === 'PreToolUse') {
    if (input.tool_name === 'Bash') {
      const command = input.tool_input?.command
      const reason = blockedReason(command)
      if (reason || !generatesTokens(command)) return deny(reason)
    }
    try {
      const { editDenial } = await import('./edit-scope.mjs')
      return deny(editDenial(root, input, member(root, client, input)))
    } catch {
      return deny('담당자나 파일 범위를 확인할 수 없어 편집을 중단했어요. docs/HARNESS.md 5절과 세션 설정을 확인해 주세요.')
    }
  }
  if (event === 'UserPromptSubmit') {
    return context(event, memberContext(member(root, client, input)))
  }

  const { checkFiles, editedFiles, sessionContext } = await import('./consistency.mjs')
  if (event === 'SessionStart') {
    const user = member(root, client, input)
    const result = context(event, memberContext(user) + '\n\n' + sessionContext(root))
    if (!user) result.systemMessage = question
    return result
  }
  if (event === 'PostToolUse') {
    const result = checkFiles(root, editedFiles(root, input), input.session_id)
    if (!result) return {}
    if (result.error) return { decision: 'block', reason: result.text }
    return context('PostToolUse', result.text)
  }
  if (event === 'Stop') {
    if (input.stop_hook_active) return {}
    const { uncommittedFiles } = await import('../check-consistency.mjs')
    const { verify } = await import('./verify.mjs')
    const files = uncommittedFiles(root, { includeDeleted: true })
    const result = checkFiles(root, files)
    const failure = verify(root, files)
    if (result?.error || failure) {
      const reason = [result?.text, failure].filter(Boolean).join('\n')
      return { decision: 'block', reason }
    }
    if (result) return { systemMessage: result.text }
  }
  return {}
}

try {
  const input = JSON.parse(readFileSync(0, 'utf8'))
  process.stdout.write(JSON.stringify(await run(input)))
} catch (error) {
  console.error('Kift 훅 실행 실패', client, error.message)
  process.exitCode = error instanceof SyntaxError ? 2 : 1
}
