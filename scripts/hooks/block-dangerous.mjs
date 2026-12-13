// AGENTS.md의 금지 명령을 도구 실행 전에 검사한다. 입력 명령을 실행하거나 로그에 남기지 않는다.
const rules = [
  [/(?:^|[;&|\s("'\/])rm\s+(?:-[a-zA-Z]*[rR][a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*[rR]|-[rR]\s+-f|-f\s+-[rR])/, 'rm -rf'],
  [/\bgit\s+push\s+(?:[^;&|\n]*\s)?(?:--force(?:-with-lease|-if-includes)?|-f)(?=[\s="';&|)]|$)/, 'git push --force'],
  [/\bgit\s+push\s+(?:[^;&|\n]*\s)?\+\S/, 'git push +refspec'],
  [/\bgit\s+reset\s+(?:[^;&|\n]*\s)?--hard\b/, 'git reset --hard'],
  [/\bgit\s+clean\s+(?:[^;&|\n]*\s)?-[a-zA-Z]*f/, 'git clean -f'],
]

export function blockedReason(command) {
  if (typeof command !== 'string' || !command.trim()) return '실행할 명령을 읽을 수 없어요.'
  for (const [pattern, name] of rules) {
    if (pattern.test(command)) return 'AGENTS.md에서 금지한 명령이에요 (' + name + ').'
  }
  return null
}
