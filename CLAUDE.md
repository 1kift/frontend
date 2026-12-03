@AGENTS.md

# Claude Code 전용

팀 규칙의 원본은 위에서 불러온 `AGENTS.md`다. 이 파일에는 Claude Code에만 해당하는 내용만 둔다. 규칙을 여기에 복사하지 않는다.

## 스킬
- `/review`: 변경 사항을 팀 체크리스트로 리뷰한다 (`docs/workflows/review.md`). PR을 올리기 전에 실행한다.

## 자동 장치 (`.claude/settings.json`)
- PreToolUse hook `.claude/hooks/block-dangerous.sh`: `rm -rf`, `git push --force`, `git reset --hard`, `git clean -f`를 차단한다. 차단되면 다른 방법을 찾고, 꼭 필요하면 사람에게 직접 실행을 요청한다.
- Stop hook `.claude/hooks/verify.sh`: `src/`가 바뀐 채로 끝내려 하면 `lint`, `type-check`, `test` 중 `package.json`에 있는 것을 실행한다. 실패 내용이 돌아오면 고친 뒤 끝낸다.

## 개인 설정
응답 언어, 모델, 추가 권한 같은 개인 설정은 `.claude/settings.local.json`(커밋 안 됨)이나 `~/.claude/`에 둔다. 저장소의 `.claude/settings.json`은 팀 공용이다.
