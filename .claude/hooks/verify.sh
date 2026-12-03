#!/usr/bin/env bash
# Stop hook: src/가 바뀐 채로 작업을 끝내려 하면 lint, type-check, test 중 package.json에 있는 것을 실행한다.
# 출력: exit 2 = 끝내지 말고 고치라고 Claude에게 돌려보냄 (stderr 전달), exit 0 = 통과.
# 최종 검증은 git hook과 CI가 맡는다. 이 hook은 Claude 사용자를 위한 빠른 피드백이다.
set -u

input="$(cat)"

# 이미 한 번 돌려보낸 뒤면 통과시킨다 (무한 반복 방지, Claude Code hooks 문서 권장).
if printf '%s' "$input" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

# package.json이 없거나 의존성 설치 전이면 건너뛴다.
[ -f package.json ] || exit 0
[ -d node_modules ] || exit 0

# src/에 커밋되지 않은 변경이 없으면 건너뛴다 (문서만 고친 경우 등).
[ -n "$(git status --porcelain -- src 2>/dev/null)" ] || exit 0

# 공통 기반 작업 중에는 lint, test가 아직 없을 수 있어서 있는 스크립트만 고른다.
scripts="$(node -e 'const s = require("./package.json").scripts || {}; process.stdout.write(["lint", "type-check", "test"].filter((k) => s[k]).join(" "))' 2>/dev/null)" || exit 0
[ -n "$scripts" ] || exit 0

run_checks() {
  for s in $scripts; do
    npm run -s "$s" || return 1
  done
}

if ! out="$(run_checks 2>&1)"; then
  {
    echo "검증 실패: src/가 바뀌었는데 검사($scripts) 중 실패한 항목이 있습니다. 고친 뒤 끝내세요."
    echo
    printf '%s\n' "$out" | tail -n 60
  } >&2
  exit 2
fi

exit 0
