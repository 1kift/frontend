@AGENTS.md

# Claude Code 전용

팀 규칙의 원본은 위에서 불러온 `AGENTS.md`다. 이 파일에는 Claude Code에만 해당하는 내용만 둔다. 규칙을 여기에 복사하지 않는다.

## 스킬
- `/review`: 변경 사항을 팀 체크리스트로 리뷰한다 (`docs/workflows/review.md`). PR을 올리기 전에 실행한다.
- `/new-feature <feature>`: 새 기능을 계약 → 테스트 → 구현 → 검증 순서로 시작한다 (`docs/workflows/new-feature.md`).
- `/sync-api`: 백엔드 변경을 `docs/API.md`에 반영한다 (`docs/workflows/sync-api.md`).
- `/design-sync`: Stitch에서 바뀐 디자인을 `DESIGN.md`에 반영한다 (`docs/workflows/design-sync.md`).

## 기능 폴더 안내
`src/features/<feature>/CLAUDE.md`는 `@AGENTS.md` 한 줄이다. 그 폴더의 파일을 읽으면 기능 안내(`AGENTS.md`)가 함께 불러와진다. 내용은 `AGENTS.md`에만 쓴다.

## 자동 장치 (`.claude/settings.json`)
- PreToolUse hook `.claude/hooks/block-dangerous.sh`: `rm -rf`, `git push --force`, `git reset --hard`, `git clean -f`를 차단한다. 차단되면 다른 방법을 찾고, 꼭 필요하면 사람에게 직접 실행을 요청한다.
- Stop hook `.claude/hooks/verify.sh`: `src/`가 바뀐 채로 끝내려 하면 `lint`, `test` 중 `package.json`에 있는 것을 실행한다. 실패 내용이 돌아오면 고친 뒤 끝낸다.
- SessionStart·PostToolUse(Edit|Write)·Stop hook `.claude/hooks/consistency.mjs`: 팀 일관성 검사(`scripts/check-consistency.mjs`, `docs/HARNESS.md` 8절)를 연결한다. 세션 시작 때 팀 컨텍스트 지도가 들어오니 거기 있는 공용 코드·공개 API·화면 모양을 먼저 쓴다. 파일을 고칠 때마다, 끝낼 때 다시 검사한다. 오류가 돌아오면 고치고, 경고(화면 간 차이, shared/ui 후보, 파트 범위 등)는 고치거나 고치지 않은 이유를 사람에게 알린다.

## 개인 설정
응답 언어, 모델, 추가 권한 같은 개인 설정은 `.claude/settings.local.json`(커밋 안 됨)이나 `~/.claude/`에 둔다. 저장소의 `.claude/settings.json`은 팀 공용이다.
