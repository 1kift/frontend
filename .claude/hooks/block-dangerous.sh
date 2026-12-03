#!/usr/bin/env bash
# PreToolUse(Bash) hook: 위험한 명령을 실행 전에 차단한다.
# 입력: stdin JSON ({"tool_name":"Bash","tool_input":{"command":"..."}, ...})
# 출력: exit 2 = 차단 (stderr가 Claude에게 사유로 전달됨), exit 0 = 통과.
# permissions.deny는 명령 앞부분만 보므로 `bash -c "rm -rf ..."`, `cd x && rm -rf y` 같은 형태는 이 hook이 잡는다.
set -u

input="$(cat)"

# tool_input.command만 꺼낸다. node가 없거나 파싱에 실패하면 입력 전체를 검사한다.
cmd="$(printf '%s' "$input" | node -e '
let s = ""
process.stdin.on("data", (d) => (s += d)).on("end", () => {
  try { process.stdout.write(String(JSON.parse(s)?.tool_input?.command ?? "")) }
  catch { process.stdout.write(s) }
})' 2>/dev/null)" || cmd="$input"
[ -n "$cmd" ] || cmd="$input"

block() {
  echo "BLOCKED: $1 (AGENTS.md '하지 않는 것'). 다른 방법을 찾고, 꼭 필요하면 사람에게 직접 실행을 요청하세요." >&2
  exit 2
}

# rm -rf / rm -fr / rm -Rf / rm -r -f
printf '%s' "$cmd" | grep -Eq '(^|[;&|[:space:]("'\''])rm[[:space:]]+(-[a-zA-Z]*[rR][a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*[rR]|-[rR][[:space:]]+-f|-f[[:space:]]+-[rR])' \
  && block "rm -rf"
# git push --force / -f / --force-with-lease
printf '%s' "$cmd" | grep -Eq 'git[[:space:]]+push([[:space:]]+[^;&|]*)?[[:space:]](--force[a-z-]*|-f)([[:space:]=]|$)' \
  && block "git push --force"
printf '%s' "$cmd" | grep -Eq 'git[[:space:]]+push([[:space:]]+[^;&|]*)?[[:space:]]\+[^[:space:]]' \
  && block "git push +refspec (강제 push)"
printf '%s' "$cmd" | grep -Eq 'git[[:space:]]+reset[[:space:]]+([^;&|]*[[:space:]])?--hard' \
  && block "git reset --hard"
printf '%s' "$cmd" | grep -Eq 'git[[:space:]]+clean[[:space:]]+([^;&|]*[[:space:]])?-[a-zA-Z]*f' \
  && block "git clean -f"

exit 0
