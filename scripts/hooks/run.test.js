import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// 훅을 부를 때마다 셸, node, git을 새로 띄운다. 프로세스 시작이 느린 Windows에서는 기본 5초를 넘는 테스트가 있다.
vi.setConfig({ testTimeout: 30_000 })

let root
const file = 'src/features/order/model/order.model.js'
const write = (path, body) => writeFileSync(join(root, path), body)
const config = { claude: '.claude/settings.json', codex: '.codex/hooks.json' }

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'kift hooks-'))
  execFileSync('git', ['init', '-q', '-b', 'feature-order-test'], { cwd: root })
  mkdirSync(join(root, 'src/features/order/model'), { recursive: true })
  cpSync('scripts', join(root, 'scripts'), { recursive: true })
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

// 훅 명령은 POSIX 셸 문법(${…}, $(…))이다. Windows의 기본 셸인 cmd.exe는 이것을 풀지 못하므로
// Claude Code처럼 Git Bash로 실행한다. PATH의 bash는 WSL일 수 있어서 Git 설치 폴더에서 찾는다.
const shell = process.platform === 'win32'
  ? resolve(execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim(), '../../../bin/bash.exe')
  : true

// 설정에 등록한 명령만 임시 프로젝트에서 실행한다. 검사 대상 문자열은 stdin으로만 보낸다.
function fire(client, event, payload = {}, cwd = root) {
  const settings = config[client]
  const hooks = existsSync(settings) ? JSON.parse(readFileSync(settings, 'utf8')).hooks : {}
  const commands = (hooks[event] ?? [])
    .filter((entry) => !entry.matcher || new RegExp(entry.matcher).test(payload.tool_name))
    .flatMap((entry) => entry.hooks)
  expect(commands, settings + ' ' + event).toHaveLength(1)
  const input = { hook_event_name: event, cwd, ...payload }
  const result = spawnSync(commands[0].command, {
    cwd, shell, encoding: 'utf8', input: JSON.stringify(input),
    // 임시 폴더 변수는 macOS·Linux가 TMPDIR, Windows가 TEMP·TMP다.
    env: { ...process.env, CLAUDE_PROJECT_DIR: root, TMPDIR: root, TEMP: root, TMP: root },
  })
  expect(result.status, result.stderr).toBe(0)
  return JSON.parse(result.stdout || '{}')
}

const clients = [
  { name: 'claude',
    edit: (path = file) => ({ tool_name: 'Edit', tool_input: { file_path: join(root, path) } }) },
  { name: 'codex',
    edit: (path = file) => patch('*** Update File: ' + path) },
]

function patch(...lines) {
  return { tool_name: 'apply_patch', tool_input: { command: ['*** Begin Patch', ...lines, '*** End Patch'].join('\n') } }
}

describe.each(clients)('$name 프로젝트 훅', ({ name, edit }) => {
  const command = (value) => ({ tool_name: 'Bash', tool_input: { command: value } })
  const failure = (output) => {
    expect(output.decision).toBe('block')
    return output.reason
  }

  it('세션에 현재 브랜치와 공개 API 정보를 넣는다', () => {
    const result = fire(name, 'SessionStart', {}, name === 'codex' ? join(root, 'src') : root)
    const context = result.hookSpecificOutput?.additionalContext
    expect(context).toContain('feature-order-test')
    expect(context).toContain('공개 API')
    expect(context).toContain('이름')
    expect(result.systemMessage).toContain('이름')
    expect(result.systemMessage).toContain('harness')
  })

  it('강제 push를 거부하고 일반 명령은 통과시킨다', () => {
    const deny = fire(name, 'PreToolUse', command('git push origin main --force'))
    expect(deny.hookSpecificOutput.permissionDecision).toBe('deny')
    expect(fire(name, 'PreToolUse', command('git status --short'))).toEqual({})
  })

  it.each([
    'cd tmp && rm -rf build', 'rm -f -R build', 'git reset --hard HEAD',
    'git clean -fd', 'git push -f origin main', 'git push origin +main', 'git push --force-with-lease',
  ])('기존 차단 규칙을 적용한다 (%s)', (value) => {
    const result = fire(name, 'PreToolUse', command(value))
    expect(result.hookSpecificOutput.permissionDecision).toBe('deny')
  })

  it('수정 직후 위반을 도구 형식에 맞춰 전달한다', () => {
    write(file, 'export const now = Date.now()')
    const text = failure(fire(name, 'PostToolUse', edit()))
    expect(text).toContain(file)
    expect(text).toContain('서버 시각')
  })

  it('종료 시 오류를 한 번만 돌려보낸다', () => {
    write(file, 'fetch("/api")')
    expect(failure(fire(name, 'Stop'))).toContain('fetch 위치')
    expect(fire(name, 'Stop', { stop_hook_active: true })).toEqual({})
  })

  it('디자인 토큰 위반을 수정 직후 알려 준다', () => {
    // Tailwind가 테스트용 임의값까지 배포 CSS에 넣지 않게 실행할 때 조합한다.
    const invalid = 'p-' + '[13px]'
    write(file, `export const style = '${invalid}'`)
    expect(failure(fire(name, 'PostToolUse', edit()))).toContain(invalid)
  })

  it('같은 이벤트에 공용 훅을 중복 등록하지 않는다', () => {
    const { hooks } = JSON.parse(readFileSync(config[name], 'utf8'))
    expect(Object.keys(hooks).sort()).toEqual(['PostToolUse', 'PreToolUse', 'SessionStart', 'Stop', 'UserPromptSubmit'])
    for (const entries of Object.values(hooks)) expect(entries.flatMap(entry => entry.hooks)).toHaveLength(1)
  })

  it('파트 범위 경고만으로 추가 수정을 요청하지 않는다', () => {
    // 프로젝트가 브랜치의 order 파트를 인식하려면 폴더 안에 실제 파일이 있어야 한다.
    write(file, 'export const initial = 1')
    mkdirSync(join(root, 'docs'))
    write('docs/API.md', '공용 문서')
    const result = fire(name, 'Stop')
    expect(result.systemMessage).toContain('파트 범위')
    expect(result.decision).toBeUndefined()
  })
})

function team() {
  mkdirSync(join(root, 'docs'))
  mkdirSync(join(root, 'src/features/chat'))
  write('docs/HARNESS.md', [
    '## 5. 작업 분담', '| 파트 | 담당 | 고칠 수 있는 파일과 상태 |', '|---|---|---|',
    '| `order` | 가람, 다솜 | 파일 |', '| `chat` | 나래 | 파일 |',
    '| `auth` (견본) | 미정 | 파일 |', '| 공용 영역 | 등록된 팀원 | 별도 PR |',
    '## 6. 공용 훅', '| `order` | 나래 | 예시 |',
  ].join('\n'))
  write('src/features/order/AGENTS.md', '| 고칠 수 있는 파일 | `src/features/order/`, `src/pages/OrderDevPage.vue` |')
  write('src/features/chat/index.js', '')
}

function session(client, id = 'fixture') {
  const send = (event, payload, cwd) => fire(client, event, { session_id: id, ...payload }, cwd)
  return {
    start: (source) => send('SessionStart', { source }),
    say: (prompt) => send('UserPromptSubmit', { prompt }).hookSpecificOutput?.additionalContext,
    before: (tool, cwd) => send('PreToolUse', tool, cwd),
  }
}
function denied(result) {
  expect(result.hookSpecificOutput?.permissionDecision).toBe('deny')
  return result.hookSpecificOutput.permissionDecisionReason
}
const branch = (name) => execFileSync('git', ['switch', '-qc', name], { cwd: root })

describe.each(clients)('$name 담당자 확인', ({ name, edit }) => {
  beforeEach(team)

  it('이름을 확인하기 전에는 읽기만 되고, 문장에 등장한 이름이나 미등록 이름으로는 편집할 수 없다', () => {
    const s = session(name)
    expect(denied(s.before(edit()))).toContain('이름')
    for (const text of ['가람의 코드를 고쳐 줘', '이름: 미정', '누군가']) {
      expect(s.say(text)).toContain('이름')
      denied(s.before(edit()))
    }
    expect(s.before({ tool_name: 'Bash', tool_input: { command: 'git status' } })).toEqual({})
    denied(fire(name, 'PreToolUse', edit()))
  })

  it('공동 담당자의 자기 폴더·페이지·mock을 허용하고, 다른 세션·다른 파트·공용 파일은 거부한다', () => {
    for (const member of ['가람', '다솜']) {
      const s = session(name, member)
      expect(s.say(member)).toContain('order')
      for (const path of [file, 'src/pages/OrderDevPage.vue', 'src/mocks/handlers/order.js']) {
        expect(s.before(edit(path))).toEqual({})
      }
      denied(s.before(edit('src/features/chat/index.js')))
      denied(s.before(edit('docs/HARNESS.md')))
    }
    denied(session(name, 'other').before(edit()))
  })

  it('세션 안에서는 담당자를 바꾸지 않고 새 세션과 분담 변경을 반영한다', () => {
    const s = session(name)
    s.say('이름: 나래')
    denied(s.before(edit()))
    s.say('가람')
    denied(s.before(edit()))
    s.start('startup')
    denied(s.before(edit()))
    s.say('가람')
    s.start('compact')
    expect(s.before(edit())).toEqual({})
    write('docs/HARNESS.md', '## 5. 작업 분담\n| `order` | 나래 | 파일 |')
    denied(s.before(edit()))
  })

  it('브랜치가 바뀌면 범위를 다시 계산하고 공용 브랜치에서는 모든 팀원의 공용 변경만 허용한다', () => {
    const s = session(name)
    s.say('가람')
    branch('develop')
    denied(s.before(edit()))
    branch('feature-shared-docs')
    expect(s.before(edit('src/shared/lib/format.js'))).toEqual({})
    denied(s.before(edit('docs/HARNESS.md')))
    for (const path of [file, 'src/pages/OrderDevPage.vue', 'src/features/new/index.js', 'src/mocks/handlers/chat.js',
      'src/pages/orderdevpage.vue', 'src/mocks/handlers/CHAT.js']) {
      denied(s.before(edit(path)))
    }
    const other = session(name, 'chat')
    denied(other.before(edit('src/shared/lib/format.js')))
    other.say('나래')
    expect(other.before(edit('src/shared/lib/format.js'))).toEqual({})
    branch('fix-chat-test')
    denied(s.before(edit('src/features/chat/index.js')))
    expect(other.before(edit('src/features/chat/index.js'))).toEqual({})
  })

  it('harness는 공용 브랜치의 하네스 파일만 편집하고 이름으로 등록한 팀원과 권한을 공유하지 않는다', () => {
    const role = session(name, 'role')
    const person = session(name)
    expect(role.say('harness')).toContain('하네스')
    person.say('가람')
    denied(role.before(edit(file)))
    denied(role.before(edit('AGENTS.md')))
    branch('feature-shared-harness')
    for (const path of ['AGENTS.md', 'docs/HARNESS.md', '.codex/hooks.json', '.agents/skills/kift-review/SKILL.md',
      '.claude/settings.json', '.github/CODEOWNERS', 'scripts/hooks/member.mjs', 'scripts/consistency/rules.mjs']) {
      expect(role.before(edit(path))).toEqual({})
      denied(person.before(edit(path)))
    }
    person.say('harness')
    denied(person.before(edit('AGENTS.md')))
    role.say('가람')
    for (const path of [file, 'src/shared/lib/time.js', 'src/pages/OrderDevPage.vue', 'package.json', 'docs-copy/a.md']) {
      denied(role.before(edit(path)))
    }
  })

  it('all은 작업 브랜치에서 기능·공용·하네스 파일을 모두 편집하고, 생성 파일·저장소 밖·develop은 거부한다', () => {
    const s = session(name)
    for (const text of ['all 역할로 해 줘', '이름: all']) {
      expect(s.say(text)).toContain('읽기만')
      denied(s.before(edit()))
    }
    expect(s.say('all')).toContain('전체 점검')
    const tokens = { tool_name: 'Bash', tool_input: { command: 'npm run design:tokens' } }
    // 파트 브랜치(feature-order-test), 공용 브랜치, 표에 없는 이름의 브랜치에서 범위가 같다.
    for (const work of [null, 'feature-shared-check', 'fix-review-all']) {
      if (work) branch(work)
      for (const path of [file, 'src/features/chat/index.js', 'src/pages/OrderDevPage.vue', 'src/mocks/handlers/chat.js',
        'src/app/router/routes.js', 'src/shared/lib/format.js', 'package.json', 'AGENTS.md', 'scripts/hooks/member.mjs']) {
        expect(s.before(edit(path))).toEqual({})
      }
      expect(s.before(tokens)).toEqual({})
      for (const path of ['src/styles/tokens.css', 'src/styles/TOKENS.css', '../outside.js', '.git/config']) denied(s.before(edit(path)))
      denied(s.before({ tool_name: 'Bash', tool_input: { command: 'git push --force' } }))
    }
    for (const base of ['develop', 'main']) {
      branch(base)
      denied(s.before(edit()))
      denied(s.before(tokens))
    }
    // 역할은 세션 안에서 바뀌지 않고, 다른 세션에 옮겨 가지 않는다.
    branch('feature-order-again')
    s.say('가람')
    expect(s.before(edit('AGENTS.md'))).toEqual({})
    const person = session(name, 'person')
    person.say('가람')
    person.say('all')
    denied(person.before(edit('AGENTS.md')))
  })

  it('분담 표의 담당자 칸에 역할 이름을 적어도 파트 담당자로 등록하지 않는다', () => {
    write('docs/HARNESS.md', '## 5. 작업 분담\n| `order` | all, harness | 파일 |')
    for (const role of ['all', 'harness']) expect(session(name, role).say(role)).not.toContain('담당 파트')
  })

  it('경로를 모르거나 저장소 밖이나 심볼릭 링크로 이어지면 거부한다', () => {
    const s = session(name)
    s.say('가람')
    // junction은 Windows에서 권한 없이 만들 수 있는 폴더 링크다. 다른 OS에서는 일반 심볼릭 링크가 된다.
    symlinkSync('../chat', join(root, 'src/features/order/link'), 'junction')
    denied(s.before(edit('src/features/order/link/new.js')))
    denied(s.before(edit('../outside.js')))
    denied(s.before({ ...edit(), tool_input: {} }))
  })

  it('셸을 통한 직접 파일 편집은 담당 확인 뒤에도 거부한다', () => {
    const s = session(name)
    s.say('가람')
    for (const command of [
      'echo x > docs/API.md', 'sed -i s/a/b/ docs/API.md', 'mv a.js b.js', 'node -e "process.exit()"',
      'git checkout -- docs/API.md', 'npm run design:tokens', 'node scripts/gen-tokens.mjs',
    ]) {
      denied(s.before({ tool_name: 'Bash', tool_input: { command } }))
    }
    for (const command of ['npm run test', 'npm run design:check', "rg 'a => b' src", 'git status --short']) {
      expect(s.before({ tool_name: 'Bash', tool_input: { command } })).toEqual({})
    }
    branch('feature-shared-tokens')
    const tokens = { tool_name: 'Bash', tool_input: { command: 'npm run design:tokens' } }
    denied(s.before(tokens))
    const role = session(name, 'role')
    denied(role.before(tokens))
    role.say('harness')
    expect(role.before(tokens)).toEqual({})
    denied(role.before(edit('src/styles/tokens.css')))
  })

  it('분담 표에 등록한 새 파트는 폴더가 없어도 그 담당자가 자기 브랜치에서 시작할 수 있다', () => {
    const table = readFileSync(join(root, 'docs/HARNESS.md'), 'utf8')
    write('docs/HARNESS.md', table.replace('| `chat` | 나래 |', '| `admin` | 가람, 나래 | 파일 |\n| `chat` | 나래 |'))
    const page = 'src/pages/AdminProductsPage.vue'
    const outsider = session(name, 'outsider')
    outsider.say('다솜')
    const s = session(name)
    expect(s.say('가람')).toContain('admin')

    branch('feature-admin-products')
    for (const path of ['src/features/admin/AGENTS.md', 'src/features/admin/index.js', 'src/mocks/handlers/admin.js']) {
      expect(s.before(edit(path))).toEqual({})
      denied(outsider.before(edit(path)))
    }
    for (const path of [file, 'src/features/chat/index.js', 'src/shared/lib/format.js', page]) denied(s.before(edit(path)))

    // 페이지는 파트 안내의 "고칠 수 있는 파일"에 적은 뒤에 만들 수 있다.
    mkdirSync(join(root, 'src/features/admin'))
    write('src/features/admin/AGENTS.md', '| 고칠 수 있는 파일 | `src/features/admin/`, `' + page + '` |')
    expect(s.before(edit(page))).toEqual({})

    branch('feature-shared-admin')
    denied(s.before(edit('src/mocks/handlers/admin.js')))
    // 표에 없는 파트는 브랜치 이름만으로 시작할 수 없다.
    branch('feature-coupon-list')
    denied(s.before(edit('src/features/coupon/index.js')))
  })
})

it('다른 파트가 이미 소유한 페이지를 내 안내에 중복 등록해도 편집할 수 없다', () => {
  team()
  write('src/features/chat/AGENTS.md', '| 고칠 수 있는 파일 | `src/pages/OrderDevPage.vue` |')
  const s = session('claude')
  s.say('나래')
  branch('feature-chat-ui')
  denied(s.before({ tool_name: 'Write', tool_input: { file_path: join(root, 'src/pages/OrderDevPage.vue') } }))
})

it('등록된 팀원도 경로 일부를 확인할 수 없는 패치는 적용할 수 없다', () => {
  team()
  const s = session('codex')
  s.say('가람')
  denied(s.before(patch('*** Update File: ' + file, '*** Add File:')))
})

it('한 패치에서 추가·삭제·이동 양쪽 중 하나라도 범위를 벗어나면 통째로 거부한다', () => {
  team()
  const s = session('codex')
  s.say('가람')
  const cwd = join(root, 'src/features/order')
  const own = '*** Update File: index.js'
  expect(s.before(patch(own, '*** Move to: model/new.js'), cwd)).toEqual({})
  for (const kind of ['Move to', 'Add File', 'Update File', 'Delete File']) {
    denied(s.before(patch(own, '*** ' + kind + ': ../chat/index.js'), cwd))
  }
  denied(s.before(patch('*** Update File: ../chat/index.js', '*** Move to: index.js'), cwd))
  denied(s.before(patch(own, '*** Add File: ../../../../outside.js'), cwd))
})

it('등록 파일은 자기 페이지와 핸들러 등록만 허용하고 남의 줄 수정과 덮어쓰기를 막는다', () => {
  team()
  const codex = session('codex')
  const claude = session('claude')
  codex.say('가람')
  const routes = '*** Update File: src/app/router/dev-routes.js'
  const route = "+  { path: '/dev/order', name: 'order', component: () => import('@/pages/OrderDevPage.vue') },"
  expect(codex.before(patch(routes, '@@', route))).toEqual({})
  denied(codex.before(patch(routes, '@@', route.replace('OrderDevPage', 'OtherPage'))))
  denied(codex.before(patch(routes, '@@', '-export const routes = []', route)))
  const file_path = join(root, 'src/mocks/handlers/index.js')
  const handler = (part) => ({ tool_name: 'Edit', tool_input: {
    file_path, old_string: 'export const handlers = [...chatHandlers]',
    new_string: `import { ${part}Handlers } from './${part}'\nexport const handlers = [...chatHandlers, ...${part}Handlers]`,
  } })
  denied(claude.before(handler('order')))
  claude.say('가람')
  expect(claude.before(handler('order'))).toEqual({})
  denied(claude.before(handler('chat')))
  denied(claude.before({ tool_name: 'Write', tool_input: { file_path, content: '' } }))
  expect(claude.before({ tool_name: 'Write', tool_input: { file_path: join(root, file), content: '' } })).toEqual({})
})

it('Codex가 하위 폴더에서 여러 파일을 한 번에 바꿔도 이동한 목적지와 추가 파일을 검사한다', () => {
  write(file, 'Date.now()')
  write('src/features/order/model/order.extra.js', 'fetch("/api")')
  const command = [
    '*** Begin Patch', '*** Delete File: old.js', '*** Update File: before.js',
    '*** Move to: order.model.js', '*** Add File: order.extra.js', '+fetch("/api")', '*** End Patch',
  ].join('\n')
  const result = fire('codex', 'PostToolUse', { tool_name: 'apply_patch', tool_input: { command } },
    join(root, 'src/features/order/model'))
  expect(result.reason).toContain('서버 시각')
  expect(result.reason).toContain('fetch 위치')
})

it('src가 바뀌었을 때만 설치된 프로젝트의 테스트를 돌리고 실패 내용을 전달한다', () => {
  mkdirSync(join(root, 'node_modules'))
  write('package.json', JSON.stringify({ scripts: { test: 'node fail.cjs' } }))
  write('fail.cjs', 'console.error("fixture failed"); process.exit(1)')
  expect(fire('codex', 'Stop')).toEqual({})
  write(file, 'export const ok = 1')
  const result = fire('codex', 'Stop')
  expect(result.decision).toBe('block')
  expect(result.reason).toContain('fixture failed')
})

it('파트 밖 파일은 세션당 한 번 경고하고 저장소 밖의 파일은 검사하지 않는다', () => {
  write(file, 'export const initial = 1')
  const edit = (path) => fire('claude', 'PostToolUse', {
    session_id: 'fixture', tool_name: 'Write', tool_input: { file_path: join(root, path) },
  })
  expect(edit('docs/API.md').hookSpecificOutput.additionalContext).toContain('파트 범위')
  expect(edit('docs/API.md')).toEqual({})
  expect(edit('../outside.js')).toEqual({})
})
