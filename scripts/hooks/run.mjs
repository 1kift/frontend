// Claude Code와 Codex의 공통 훅 입력과 응답을 처리한다.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { blockedReason } from './block-dangerous.mjs'

const root = resolve(import.meta.dirname, '../..')
const client = process.argv[2]

function context(hookEventName, additionalContext) {
  return { hookSpecificOutput: { hookEventName, additionalContext } }
}

function beforeShell(input) {
  const reason = blockedReason(input.tool_input?.command)
  if (!reason) return {}
  return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }
}

async function run(input) {
  const event = input.hook_event_name
  // 명령 차단은 검사기나 npm 의존성을 불러오기 전에 처리한다.
  if (event === 'PreToolUse') return beforeShell(input)

  const { checkFiles, editedFiles, sessionContext } = await import('./consistency.mjs')
  if (event === 'SessionStart') {
    return context('SessionStart', sessionContext(root))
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
