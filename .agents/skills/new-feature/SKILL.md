---
name: new-feature
description: 새 feature(event, order, payment, product, auth, chat, admin 등)를 시작하거나 기능 폴더에 새 화면·계약을 처음 만들 때 사용한다. 계약(schema, index.js, MSW) → 테스트 → 구현 → 검증 순서를 따른다.
---

# 새 기능(feature) 만들기

순서를 건너뛰지 않는다. 특히 계약(2단계) 없이 화면부터 만들지 않는다.

## 0. 시작 전 확인
- `AGENTS.md` "시작할 때"로 확인한 담당 파트가 이 feature인가? 아니면 편집하지 않고 `docs/HARNESS.md` 5절 분담 표의 담당자를 안내한다. 맡은 파트가 여럿이고 대상이 불분명하면 묻는다.
- 브랜치: `develop`에서 `feature-<feature>-<작업>` (예: `feature-event-countdown`). 이름 규칙은 `AGENTS.md` "git 규칙".
- 폴더가 아직 없는 파트: 분담 표에 있어야 시작할 수 있다. 기능 폴더의 `AGENTS.md`(고칠 수 있는 파일에 만들 페이지를 모두 적는다)와 `CLAUDE.md`부터 만든다. 훅은 거기 적힌 페이지만 편집을 허용한다.

## 1. 읽기
- `src/features/<feature>/AGENTS.md`: 고칠 수 있는 파일, 상태, 쓰는 API, 주의할 점
- `docs/PRD.md`: 이 기능이 들어가는 사용자 흐름과 "미정"
- `docs/API.md`: 쓸 API의 요청·응답. 없거나 다르면 추측해서 만들지 말고 사람에게 알린다. "백엔드 협의 필요"에 적는 일은 공용 영역이라 별도 `feature-shared-*` PR로 한다.
- `docs/ARCHITECTURE.md` 2~3절: 파일 위치와 이름, 주고받는 값의 모양
- 본보기 코드: `docs/ARCHITECTURE.md` 2절에 적힌 feature. 만들 파일과 같은 역할의 파일을 열어 모양을 따른다.
- `npm run consistency:context`: 지금 있는 공용 코드, 다른 파트의 공개 API와 컴포넌트, 화면 기준과 여러 곳에서 쓰는 모양. 새 화면은 이것과 맞춘다.
- 화면을 만들면 `DESIGN.md`. 필요한 공용 코드(`shared/api`, `shared/lib`, `shared/ui`)가 없으면 feature 안에 만들지 말고 `docs/FOUNDATION.md`를 본다.
- "미정"에 걸리는 것이 있으면 여기서 멈추고 사람에게 묻는다.

## 2. 계약 먼저 (첫 PR)
다른 담당자가 이것만 보고 이어서 만들 수 있어야 한다.
1. `api/<feature>.schema.js`: 백엔드 응답 zod 스키마와 도메인 타입 변환 (`docs/ARCHITECTURE.md` 3-1). 변환 테스트 `<feature>.schema.test.js`를 먼저 쓴다.
2. `index.js`: 바깥에 공개할 이름과 인자. 아직 구현이 없으면 주석으로 시그니처를 적는다.
3. `src/mocks/handlers/<feature>.js`: `docs/API.md`와 같은 모양의 가짜 응답. 실패 경우(404, 409 등)도 하나 이상. `src/mocks/handlers/index.js`에 등록한다.
4. `src/features/<feature>/AGENTS.md`: 상태, 공개하는 것, 쓰는 API를 고친다. 항목은 `docs/ARCHITECTURE.md` 2절.
5. PR을 올리고, 이 feature를 쓰는 담당자에게 리뷰를 받는다.

## 3. 구현 (테스트 → 구현)
1. `model/<feature>.model.js`: 순수 함수. 시각은 `now` 인자로 받는다. 테스트를 먼저 쓴다.
2. `api/<feature>.api.js`, `api/<feature>.queries.js`: `shared/api/http.js`의 `request`만 쓴다. 자동 재시도는 GET에만.
3. `composables/use<Name>.js`: 화면 로직. 테스트를 먼저 쓴다.
4. `components/<Feature><Name>.vue`: props로 받고 emits로 알린다. 이름은 `docs/ARCHITECTURE.md` 3-3의 공통 이름을 쓴다. `shared/ui`가 있으면 그것을 쓴다.
5. `pages/<Name>Page.vue`: features를 조합만 한다. 이 파트의 페이지만 고치고, 새 페이지는 파트 `AGENTS.md`의 "고칠 수 있는 파일"에 추가한다. 라우트 등록 한 줄은 기능 PR에 넣는다.

## 4. 검증
- `AGENTS.md` "명령어"의 끝내기 전 명령을 모두 돌린다. 그리고:
  ```bash
  npm run consistency -- --changed     # 내 브랜치 변경만 + 파트 범위 (경고도 확인)
  VITE_API_MOCKING=true npm run dev    # 가짜 응답으로 화면 확인
  ```
- kift-review 스킬(`.agents/skills/kift-review/SKILL.md`)의 체크리스트로 스스로 점검한다.
- 화면이면 스크린샷을 찍는다 (데스크톱, 모바일, 오류 상태).

## 5. PR
- `.github/pull_request_template.md`를 채운다. 바뀐 파일이 모두 이 파트 `AGENTS.md`의 "고칠 수 있는 파일" 안에 있어야 한다 (AGENTS.md CRITICAL). `git diff --name-only develop...HEAD`로 확인한다.
- `src/features/<feature>/AGENTS.md`의 상태를 고친다.
- 작업 중 정한 것(`docs/ADR.md`)과 정하지 못한 것(`docs/PRD.md` "미정")은 공용 영역이다. 별도 `feature-shared-*` PR로 적거나 사람에게 알린다 (ADR-012).
