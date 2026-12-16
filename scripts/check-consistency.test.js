import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { branchFiles, run, uncommittedFiles, withoutIgnored } from './check-consistency.mjs'

let root
const git = (...args) => execFileSync('git', args, { cwd: root })
const file = 'src/features/payment/model/payment.model.js'
const commit = () => git(
  '-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false',
  '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', '[test] 기준 파일',
)

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'kift git-'))
  git('init', '-q', '-b', 'feature-shared-test')
  mkdirSync(join(root, 'src/features/payment/model'), { recursive: true })
  writeFileSync(join(root, file), 'export const initial = 1\n')
  git('add', file)
  commit()
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

it('스테이징하지 않은 첫 파일에서도 --changed가 시각 위반과 파트 경계를 잡는다', () => {
  writeFileSync(join(root, file), 'export const now = Date.now()\n')
  const { findings } = run({ root, changed: true })
  expect(findings).toEqual(expect.arrayContaining([
    expect.objectContaining({ file, rule: '서버 시각' }),
    expect.objectContaining({ file, rule: '파트 범위' }),
  ]))
})

it('이름 변경과 새 파일의 한글, 공백, 화살표를 그대로 읽고 삭제된 경로도 구분한다', () => {
  // Windows는 파일 이름에 >를 쓸 수 없다. 화살표 구분은 macOS·Linux와 CI에서 확인한다.
  const moved = process.platform === 'win32' ? '한글 - 옮김.js' : '한글 -> 옮김.js'
  renameSync(join(root, file), join(root, moved))
  git('add', '-A')
  writeFileSync(join(root, '공백 파일.js'), '')
  expect(uncommittedFiles(root).sort()).toEqual(['공백 파일.js', moved])
  expect(uncommittedFiles(root, { includeDeleted: true })).toContain(file)
  git('branch', 'develop', 'HEAD')
  commit()
  expect(branchFiles(root)).toEqual([moved])
})

it('파일을 CRLF로 받아도 DESIGN.md 컴포넌트 기준을 읽는다', () => {
  const design = ['---', 'components:', '  badge:', "    rounded: '{rounded.full}'", '---', ''].join('\r\n')
  writeFileSync(join(root, 'DESIGN.md'), design)
  expect(run({ root }).project.designComponents.get('badge')?.classes.rounded).toBe('rounded-full')
})

it('한글이 있는 무시 대상은 파일별 검사에서 제외한다', () => {
  writeFileSync(join(root, '.gitignore'), '개인 설정/\n')
  expect(withoutIgnored(root, [file, '개인 설정/a.js'])).toEqual([file])
})
