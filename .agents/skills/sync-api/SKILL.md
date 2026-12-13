---
name: sync-api
description: 백엔드(1kift/backend) 변경을 docs/API.md에 반영할 때 사용한다. "백엔드 바뀐 것 반영해 줘", "API 문서 최신으로", 백엔드 PR이 머지됐을 때, 새 기능을 시작하기 전.
---

# 백엔드 변경을 docs/API.md에 반영하기

백엔드 PR이 `develop`에 머지될 때마다, 적어도 새 기능을 시작하기 전에 한 번 한다. 요청에 추가 지시가 있으면 그것을 따른다.

## 1. 백엔드 최신 코드 받기
백엔드 저장소(`1kift/backend`)를 이 저장소 옆 `../backend`에 두었다고 본다. 없으면 `gh repo clone 1kift/backend ../backend`.
```bash
git -C ../backend fetch origin
BASE=$(grep -o -m1 '@ `[0-9a-f]*`' docs/API.md | tr -d '@ `')   # docs/API.md 맨 위 기준 커밋
git -C ../backend log --oneline --first-parent "$BASE"..origin/develop   # 그사이 머지된 PR
git -C ../backend diff --name-only "$BASE" origin/develop | grep -v -i test \
  | grep -E 'controller|dto|ErrorCode|SecurityConfig|application\.ya?ml|server-chat'
```
변경이 없으면 여기서 끝낸다.

## 2. 바뀐 파일을 읽고 옮기기
`git -C ../backend show origin/develop:<경로>`로 읽는다. 백엔드 브랜치를 바꾸지 않는다.

| 백엔드 파일 | 고칠 곳 (`docs/API.md`) |
|---|---|
| `*Controller.java`의 `@*Mapping`, `SecurityConfig`의 공개 경로 | "엔드포인트" 표 (메서드·경로, 권한) |
| `dto/*Request.java`, `*Response.java` | 요청·응답 모양. 검증 규칙(`*FieldRules`)은 회원가입 표처럼 따로 적는다 |
| `*ErrorCode.java` | "에러 코드" 표 |
| `application.yaml` (`kift.jwt.*`, 포트, CORS) | "인증", "서버". **비밀값(secret, password, key)은 옮기지 않는다** |
| `server-chat/**` | "채팅" |
| 서비스 코드의 동작(정렬, 필터, 상태 변경) | 해당 절의 설명. 주석만 믿지 말고 코드를 본다 |

## 3. "백엔드 협의 필요" 정리
- 풀린 항목: 줄을 지우지 않고 "**해결 (백엔드 #PR번호)**"을 적는다. 일부만 풀렸으면 "부분 해결"과 남은 것을 적는다.
- 새로 생긴 문제(프론트 흐름을 막는 것): 번호를 이어서 추가한다. 영향과 제안을 함께 적는다.

## 4. 기준 줄 고치기
맨 위 `> 기준:` 줄을 새 커밋 해시, 날짜, 마지막 백엔드 PR 번호로 바꾼다.

## 5. 영향받는 프론트 코드 찾기
```bash
grep -rn '/api/v1/<바뀐 경로>' src
```
- 찾은 feature마다 `src/features/<feature>/api/*.schema.js`(zod 스키마), `src/mocks/handlers/<feature>.js`(가짜 응답), `src/features/<feature>/AGENTS.md`("쓰는 백엔드 API", "주의할 점")를 확인한다.
- 화면을 막던 협의 항목이 풀렸으면 그 feature의 `AGENTS.md`와 `docs/PRD.md` "미정"도 고친다.

## 6. PR
- 문서만 바뀌면: 브랜치 `feature-shared-api-sync`, 커밋 `[docs] 백엔드 #NN까지 API 문서 반영`.
- 스키마·가짜 응답도 바뀌어야 하면: 문서 PR 본문에 "영향받는 feature와 파일"을 적고 그 담당자를 리뷰어로 지정한다. 스키마와 가짜 응답은 담당자가 자기 기능 PR에서 고친다.
- `AGENTS.md` "명령어"의 끝내기 전 명령이 통과해야 한다.
