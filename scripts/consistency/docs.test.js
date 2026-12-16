// 하네스 문서 검사 테스트. 가짜 저장소(문서 내용과 경로 목록)로 돌려서 실제 문서와 무관하다.
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { checkDocs, loadDocs, REQUIRED_FILES } from './docs.mjs'

const SKILL = (name) => `---\nname: ${name}\ndescription: ${name} 절차\n---\n# ${name}\n`
const FEATURE_DOC = '# features/order\n\n| 항목 | 내용 |\n|---|---|\n| 고칠 수 있는 파일 | `src/pages/APage.vue` |\n| 상태 | 시작 전 |\n'

/** 검사를 통과하는 가장 작은 저장소. 고칠 부분만 덮어쓴다. */
function repo({ docs = {}, paths = [], scripts = ['test', 'consistency'], skillsLink = '../.agents/skills', skillsLinkAsFile, question } = {}) {
  const base = {
    ...Object.fromEntries(REQUIRED_FILES.map((f) => [f, `# ${f}\n`])),
    'docs/HARNESS.md': '# 하네스\n## 1. 구성\n## 5. 작업 분담\n',
    'docs/ARCHITECTURE.md': '# 아키텍처\n## 2. 템플릿\n### 3-3. 컴포넌트 계약\n',
    'docs/ADR.md': '# ADR\n### ADR-001: Vue\n### ADR-016: Stitch\n',
    'docs/API.md': '# API\n## 백엔드 협의 필요\n| # | 항목 |\n|---|---|\n| 3 | 주문 ID |\n| 12 | 만료 시각 |\n',
    '.agents/skills/review/SKILL.md': SKILL('review'),
    '.agents/skills/sync-api/SKILL.md': SKILL('sync-api'),
    'src/features/order/AGENTS.md': FEATURE_DOC,
    'src/features/order/CLAUDE.md': '@AGENTS.md\n',
  }
  const all = { ...base, ...docs }
  const files = Object.keys(all).filter((f) => all[f] !== null)
  const set = new Set([...files, 'src/pages/APage.vue', ...paths])
  for (const f of [...set]) {
    const parts = f.split('/')
    for (let i = 1; i < parts.length; i++) set.add(parts.slice(0, i).join('/') + '/')
  }
  set.add('.claude/skills')
  set.add('.claude/skills/')
  return checkDocs({
    docs: new Map(files.filter((f) => /\.(md|html)$/.test(f)).map((f) => [f, all[f]])),
    paths: set,
    scripts: new Set(scripts),
    skillsLink,
    skillsLinkAsFile,
    question,
  })
}
const rules = (findings) => findings.map((f) => `${f.level}:${f.rule}:${f.file}:${f.line}`)
const only = (findings, rule) => findings.filter((f) => f.rule === rule)

describe('문서 속 경로', () => {
  it('없는 파일·폴더를 가리키면 오류, 있는 것과 자리표시자는 통과한다', () => {
    const findings = repo({
      docs: { 'AGENTS.md': '- `docs/HARNESS.md`, `.agents/skills/` 와 `scripts/gone.mjs:12`\n- `src/features/<파트>/AGENTS.md`, `scripts/hooks/run.mjs <claude|codex>`\n' },
    })
    expect(rules(only(findings, '문서 속 경로'))).toEqual(['error:문서 속 경로:AGENTS.md:1'])
    expect(only(findings, '문서 속 경로')[0].message).toContain('scripts/gone.mjs')
  })

  it('지운 스킬 파일을 가리키면 오류다', () => {
    const findings = repo({ docs: { 'CLAUDE.md': '원본 `.agents/skills/design-sync/SKILL.md`\n' } })
    expect(rules(only(findings, '문서 속 경로'))).toEqual(['error:문서 속 경로:CLAUDE.md:1'])
  })

  it('마크다운 링크와 html 링크는 그 문서 위치에서 찾는다', () => {
    const findings = repo({
      docs: {
        'docs/guide.md': '[하네스](HARNESS.md) · [없는 것](../.agents/skills/design-sync/SKILL.md) · [밖](https://example.com) · [안](#a)\n',
        'docs/guide.html': '<a href="./HARNESS.md">ok</a> <code>.agents/skills/gone/SKILL.md</code>\n',
      },
    })
    expect(rules(only(findings, '문서 속 경로'))).toEqual(['error:문서 속 경로:docs/guide.html:1', 'error:문서 속 경로:docs/guide.md:1'])
  })

  it('/로 시작하는 저장소 경로도 본다', () => {
    const findings = repo({ docs: { '.agents/skills/review/SKILL.md': SKILL('review') + '- `/AGENTS.md`, `/docs/GONE.md`, `/api`\n' } })
    expect(only(findings, '문서 속 경로').map((f) => f.message)).toEqual([expect.stringContaining('docs/GONE.md')])
  })

  it('src 아래 경로, 기능 폴더 안내, 앞으로 만들 파일, 개인 파일은 막지 않는다', () => {
    const findings = repo({
      docs: {
        'docs/HARNESS.md': '# 하네스\n## 1. 구성\n## 5. 작업 분담\n- `src/pages/GonePage.vue`\n- 개인 설정(`.claude/settings.local.json`)은 커밋하지 않는다.\n',
        'src/features/order/AGENTS.md': FEATURE_DOC.replace('`src/pages/APage.vue`', '`src/pages/APage.vue`, `src/mocks/handlers/order.js`') +
          '| 가짜 응답 | 없음. 만들 때 `src/mocks/handlers/order.js` |\n- `docs/GONE.md`\n',
        'docs/FOUNDATION.md': '- `scripts/check-commit-msg.mjs`\n',
      },
    })
    expect(rules(only(findings, '문서 속 경로'))).toEqual([
      'warn:문서 속 경로:docs/HARNESS.md:4',
      'warn:문서 속 경로:src/features/order/AGENTS.md:8',
    ])
  })

  it('결정 기록(ADR)은 그때의 경로를 그대로 둔다', () => {
    const findings = repo({ docs: { 'docs/ADR.md': '# ADR\n### ADR-001: Vue\n### ADR-016: Stitch\n반영 절차는 design-sync 스킬(`.agents/skills/design-sync/SKILL.md`).\n' } })
    expect(findings).toEqual([])
  })

  it('코드 블록 안의 백틱은 경로로 읽지 않는다', () => {
    const findings = repo({ docs: { 'AGENTS.md': "```bash\nBASE=$(grep -o '@ `scripts/x`' docs/API.md)\n```\n" } })
    expect(findings).toEqual([])
  })
})

describe('스킬 이름', () => {
  it('"<이름> 스킬"이 없는 스킬을 가리키면 오류다', () => {
    const findings = repo({ docs: { 'docs/HARNESS.md': '# 하네스\n## 1. 구성\n## 5. 작업 분담\nreview 스킬로 본다. design-sync 스킬로 반영한다. 공용 스킬.\n' } })
    expect(only(findings, '스킬 이름').map((f) => `${f.line}:${f.message}`)).toEqual([expect.stringMatching(/^4:design-sync/)])
  })

  it('스킬을 나열한 목록에 없는 스킬이 섞이면 오류다', () => {
    const findings = repo({
      docs: {
        'AGENTS.md': '| 할 일 | 스킬 `.agents/skills/`의 `review`, `sync-api`, `design-sync` |\n맨 위에 `name`, `description`을 적는다 (스킬).\n',
      },
    })
    expect(only(findings, '스킬 이름').map((f) => f.message)).toEqual([expect.stringContaining('design-sync')])
  })

  it('CLAUDE.md의 /명령은 스킬이어야 한다', () => {
    const findings = repo({ docs: { 'CLAUDE.md': '## 스킬\n`/review`, `/new-feature <feature>` 스킬 파일은 공용이다.\n' } })
    expect(only(findings, '스킬 이름').map((f) => f.message)).toEqual([expect.stringContaining('new-feature')])
  })
})

describe('문서 사이의 참조', () => {
  it('절 번호는 그 문서의 제목에 있어야 한다', () => {
    const findings = repo({
      docs: { 'AGENTS.md': '`docs/HARNESS.md` 5절, ARCHITECTURE.md 3-3, `docs/ARCHITECTURE.md` 2~3절, FOUNDATION 9, HARNESS.md 7절\n' },
    })
    expect(only(findings, '절 번호').map((f) => f.message)).toEqual([
      expect.stringContaining('ARCHITECTURE.md 3절'),
      expect.stringContaining('FOUNDATION.md 9절'),
      expect.stringContaining('HARNESS.md 7절'),
    ])
  })

  it('번호 있는 문서 안의 "N절"은 그 문서를 가리킨다', () => {
    const findings = repo({ docs: { 'docs/HARNESS.md': '# 하네스\n## 1. 구성\n## 5. 작업 분담\n5절 분담 표, (8절)\n' } })
    expect(only(findings, '절 번호').map((f) => f.message)).toEqual([expect.stringContaining('HARNESS.md 8절')])
  })

  it('따옴표로 적은 절 이름은 그 문서의 제목·굵은 글씨·표 항목에 있어야 한다', () => {
    const findings = repo({
      docs: {
        'AGENTS.md': '# AGENTS\n## 명령어\n**끝내기 전 명령**\n## 작업 분담\n`AGENTS.md` "명령어", AGENTS.md "작업 분담", AGENTS.md "없는 절", 그 폴더 `AGENTS.md`의 "고칠 수 있는 파일"\n',
        'docs/PRD.md': '# PRD\n## 미정 (묻는다)\n',
        'README.md': '`docs/PRD.md` "미정", `docs/API.md` "백엔드 협의 필요"\n',
      },
    })
    expect(only(findings, '절 이름').map((f) => `${f.file}:${f.message}`)).toEqual([expect.stringMatching(/^AGENTS\.md:.*없는 절/)])
  })

  it('ADR 번호와 백엔드 협의 번호가 있어야 한다', () => {
    const findings = repo({ docs: { 'README.md': 'ADR-016, ADR-099, 협의 12, 협의 필요 3, (협의 3·7)\n' } })
    expect(rules(findings)).toEqual(['error:ADR 번호:README.md:1', 'error:협의 번호:README.md:1'])
    expect(findings.map((f) => f.message)).toEqual([expect.stringContaining('ADR-099'), expect.stringContaining('협의 7')])
  })

  it('npm run 명령은 package.json에 있거나 추가 예정이어야 한다', () => {
    const findings = repo({ docs: { 'AGENTS.md': '```bash\nnpm run test\nnpm run lint\nnpm run gone -- --x\n```\n' } })
    expect(only(findings, 'npm 명령').map((f) => `${f.line}:${f.message}`)).toEqual([expect.stringMatching(/^4:.*gone/)])
  })
})

describe('하네스 구성', () => {
  it('필수 파일, AGENTS.md 길이, 스킬 링크를 본다', () => {
    const findings = repo({ docs: { 'docs/PRD.md': null, 'AGENTS.md': 'x\n'.repeat(151) }, skillsLink: '.agents/skills' })
    expect(rules(findings)).toEqual(['error:하네스 구성:.claude/skills:1', 'error:하네스 구성:AGENTS.md:151', 'error:하네스 구성:docs/PRD.md:1'])
  })

  it('스킬 링크가 없으면 오류, Windows에서 git이 일반 파일로 받은 것이면 경고다', () => {
    expect(rules(repo({ skillsLink: null }))).toEqual(['error:하네스 구성:.claude/skills:1'])
    expect(rules(repo({ skillsLink: null, skillsLinkAsFile: true }))).toEqual(['warn:하네스 구성:.claude/skills:1'])
  })

  it('AGENTS.md의 이름 질문이 훅 문구와 같아야 한다 (훅이 없는 도구는 AGENTS.md를 보고 묻는다)', () => {
    const question = '이름이 어떻게 되세요?'
    const same = repo({ docs: { 'AGENTS.md': `**"${question}"**라고 묻는다.\n` }, question })
    const changed = repo({ docs: { 'AGENTS.md': '**"성함이 어떻게 되세요?"**라고 묻는다.\n' }, question })
    expect(same).toEqual([])
    expect(rules(changed)).toEqual(['error:하네스 구성:AGENTS.md:1'])
  })

  it('스킬의 name은 폴더 이름과 같고 description이 있어야 한다', () => {
    const findings = repo({ docs: { '.agents/skills/review/SKILL.md': '---\nname: reviews\n---\n' }, paths: ['.agents/skills/empty/notes.txt'] })
    expect(only(findings, '하네스 구성').map((f) => `${f.file}:${f.message}`)).toEqual([
      expect.stringMatching(/^\.agents\/skills\/empty\/SKILL\.md:/),
      expect.stringMatching(/^\.agents\/skills\/review\/SKILL\.md:.*name/),
      expect.stringMatching(/^\.agents\/skills\/review\/SKILL\.md:.*description/),
    ])
  })

  it('기능 폴더마다 AGENTS.md(필수 항목 포함)와 CLAUDE.md(@AGENTS.md)가 있어야 한다', () => {
    const findings = repo({
      docs: { 'src/features/order/CLAUDE.md': 'AGENTS.md\n', 'src/features/order/AGENTS.md': '# order\n| 상태 | 시작 전 |\n' },
      paths: ['src/features/chat/index.js'],
    })
    expect(only(findings, '하네스 구성').map((f) => `${f.file}:${f.message}`)).toEqual([
      expect.stringMatching(/^src\/features\/chat\/AGENTS\.md:/),
      expect.stringMatching(/^src\/features\/chat\/CLAUDE\.md:/),
      expect.stringMatching(/^src\/features\/order\/AGENTS\.md:.*고칠 수 있는 파일/),
      expect.stringMatching(/^src\/features\/order\/CLAUDE\.md:/),
    ])
  })
})

describe('디스크에서 읽기', () => {
  let root
  afterEach(() => root && rmSync(root, { recursive: true, force: true }))

  it('문서, 경로, 스킬 링크, package.json 명령을 모은다', () => {
    root = mkdtempSync(join(tmpdir(), 'kift docs-'))
    const write = (file, text) => {
      mkdirSync(dirname(join(root, file)), { recursive: true })
      writeFileSync(join(root, file), text)
    }
    write('package.json', JSON.stringify({ scripts: { test: 'vitest run' } }))
    write('AGENTS.md', '`docs/ADR.md`\n')
    write('docs/ADR.md', '# ADR\n')
    write('docs/guide.html', '<code>docs/ADR.md</code>\n')
    write('.agents/skills/review/SKILL.md', SKILL('review'))
    write('node_modules/pkg/README.md', '`docs/none.md`\n')
    mkdirSync(join(root, '.claude'))
    // Windows에서는 권한 없이 만들 수 있는 junction으로, 다른 OS에서는 심볼릭 링크로 만든다.
    symlinkSync('../.agents/skills', join(root, '.claude/skills'), 'junction')

    const input = loadDocs(root)
    expect([...input.docs.keys()].sort()).toEqual(['.agents/skills/review/SKILL.md', 'AGENTS.md', 'docs/ADR.md', 'docs/guide.html'])
    expect(input.paths.has('docs/')).toBe(true)
    expect(input.paths.has('.claude/skills')).toBe(true)
    expect(input.skillsLink).toBe('../.agents/skills')
    expect([...input.scripts]).toEqual(['test'])
  })

  it('git이 링크를 일반 파일로 받은 것은 Windows에서만 구분한다', () => {
    root = mkdtempSync(join(tmpdir(), 'kift docs-'))
    mkdirSync(join(root, '.claude'))
    writeFileSync(join(root, '.claude/skills'), '../.agents/skills')
    expect(loadDocs(root, 'win32')).toMatchObject({ skillsLink: null, skillsLinkAsFile: true })
    expect(loadDocs(root, 'linux')).toMatchObject({ skillsLink: null, skillsLinkAsFile: false })
    writeFileSync(join(root, '.claude/skills'), '다른 내용')
    expect(loadDocs(root, 'win32').skillsLinkAsFile).toBe(false)
  })
})
