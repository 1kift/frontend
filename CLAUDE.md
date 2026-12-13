@AGENTS.md

# Claude Code 전용

팀 규칙의 원본은 위에서 불러온 `AGENTS.md`다. 이 파일에는 Claude Code에만 해당하는 내용만 둔다. 규칙을 여기에 복사하지 않는다.

## 스킬
`/review`, `/new-feature <feature>`, `/sync-api`, `/design-sync`. 스킬 파일은 모든 도구가 함께 쓰는 `.agents/skills/`에 있고, `.claude/skills`는 그 폴더를 가리키는 링크다. 스킬을 고칠 때는 `.agents/skills/`의 파일을 고친다.

## 기능 폴더 안내
`src/features/<feature>/CLAUDE.md`는 `@AGENTS.md` 한 줄이다. 그 폴더의 파일을 읽으면 기능 안내(`AGENTS.md`)가 함께 불러와진다. 내용은 `AGENTS.md`에만 쓴다.

## 자동 장치 (`.claude/settings.json`)
`permissions`에서 Bash 명령의 허용·거부 범위를 설정한다. `hooks`는 `scripts/hooks/run.mjs claude`를 실행한다. 공용 훅의 동작과 검사 범위는 `docs/HARNESS.md` 6절을 따른다.

## 개인 설정
응답 언어, 모델, 추가 권한 같은 개인 설정은 `.claude/settings.local.json`(커밋 안 됨)이나 `~/.claude/`에 둔다. 저장소의 `.claude/settings.json`은 팀 공용이다.
