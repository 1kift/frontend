import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// Stop에서만 호출한다. 의존성 설치 전이나 문서만 고친 경우는 건너뛴다.
export function verify(root, files) {
  if (!files.some((file) => file.startsWith('src/'))) return
  const pkg = join(root, 'package.json')
  if (!existsSync(pkg) || !existsSync(join(root, 'node_modules'))) return
  const { scripts } = JSON.parse(readFileSync(pkg, 'utf8'))
  for (const name of ['lint', 'test']) {
    if (!scripts?.[name]) continue
    const result = spawnSync('npm', ['run', '-s', name], {
      cwd: root, encoding: 'utf8', shell: process.platform === 'win32',
      stdio: ['ignore', 'pipe', 'pipe'], timeout: 240_000, maxBuffer: 4 * 1024 * 1024,
    })
    if (result.status !== 0) {
      const output = result.error?.message || [result.stdout, result.stderr].join('\n')
      return 'npm run ' + name + ' 실패\n' + output.trim().split('\n').slice(-60).join('\n').slice(-6000)
    }
  }
}
