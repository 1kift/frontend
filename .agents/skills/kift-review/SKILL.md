---
name: kift-review
description: 현재 브랜치나 작업 중인 변경 사항을 팀 체크리스트(폴더·의존 방향, ADR 스택, AGENTS.md CRITICAL, DESIGN.md, 접근성, 테스트, API 계약)로 리뷰할 때 사용한다. PR을 올리기 전에 실행하고, 사람이 PR을 리뷰할 때도 같은 기준을 쓴다.
---

# 변경 사항 리뷰

PR을 올리기 전에 실행한다. 사람이 PR을 리뷰할 때도 이 체크리스트를 쓴다.
리뷰 대상은 요청에 적힌 것이다. 없으면 `git diff develop...HEAD`와 작업 중인 변경(`git diff`)을 본다.

## 먼저 읽기
- `/AGENTS.md`
- `/docs/ARCHITECTURE.md`, `/docs/ADR.md`
- UI가 바뀌었으면 `/DESIGN.md`, API 호출이 바뀌었으면 `/docs/API.md`
- 바뀐 feature의 `src/features/<feature>/AGENTS.md`, `/docs/PRD.md`의 "미정"

그다음 변경된 파일을 확인한다 (`git diff develop...HEAD`, 작업 중이면 `git diff`).

## 체크리스트
기계로 잡히는 것은 검사 결과를 보고, 사람이 판단할 것만 직접 읽는다. 검사가 보는 것은 `docs/HARNESS.md` 8절 표에 있다.
- `npm run consistency -- --changed`: 템플릿 위치·이름, 의존 방향, `index.js`로만 import, props·emits 문법과 공통 이름, `Date.now()`·`fetch`·`import.meta.env`·`v-html` 위치, 토큰, 파트 범위
- `npm run design:check`: 임의값, 색 값, `style` 속성

1. **폴더와 파일 템플릿**: `consistency` 구조 오류가 없는가? 각 파일이 ARCHITECTURE.md 2절 "레이어별 역할"에 맞는 일만 하는가 (예: 페이지가 응답을 가공하거나, model이 반응형 상태를 쓰지 않는가)?
2. **계약 (주고받는 값)**: ARCHITECTURE.md 3절을 따르는가?
   - 백엔드 응답 원형이 schema 밖으로 나가지 않고, 도메인 타입(3-1)으로 바꿔 내보내는가?
   - 표시 컴포넌트가 props/emits로만 통신하는가? 이름이 3-3 공통 이름과 뜻이 맞는가? (문법과 이름 바꾸기는 `consistency`가 본다)
   - `index.js`가 바뀌었다면(계약 변경) PR에 표시하고 이 feature를 쓰는 담당자가 리뷰하는가?
   - 기능 PR이면 남의 파트나 공용 영역을 함께 고치지 않았는가? (`consistency`의 파트 범위 경고, `AGENTS.md` "작업 분담")
   - `shared/ui`에 있는 것과 비슷한 컴포넌트를 feature 안에 새로 만들지 않았는가?
3. **기술 스택**: ADR에 없는 라이브러리를 추가하지 않았는가?
4. **CRITICAL 규칙**: `consistency`·`design:check` 오류가 없는가? 그리고 검사가 못 보는 항목을 대조한다.
   - 금액·재고·상태를 화면에서 계산해 결정하지 않는가? PortOne에 서버 응답 값을 그대로 넘기는가?
   - 구매·결제 버튼이 요청 중 비활성화되는가? POST 자동 재시도가 없는가?
   - API 응답을 zod로 검증한 값만 내보내는가?
   - `VITE_` env에 비밀값이 없는가?
5. **디자인**: 컴포넌트 상태(기본, 비활성, 요청 중, 오류)가 DESIGN.md "Kift 컴포넌트" 정의와 같은가? 문구가 Voice & Content Strategy(존댓말, 숫자 표기)를 따르는가? Do's and Don'ts 위반이 없는가? (토큰 밖 값은 검사가 잡는다)
6. **접근성**: 버튼·링크에 포커스 표시가 있는가? 아이콘만 있는 버튼에 `aria-label`이 있는가? 오류 문구가 입력과 `aria-describedby`로 연결되는가? 카운트다운이 화면 낭독기에 매초 읽히지 않는가(`aria-live` 남용 금지)?
7. **테스트**: 새 로직(`shared/lib`, `model`, composable)에 테스트가 있는가? 실제 네트워크 호출 없이 MSW를 쓰는가? 시간 의존 테스트가 가짜 타이머를 쓰는가?
8. **API 계약**: `docs/API.md`와 요청·응답 형식이 같은가? 백엔드에 없는 API를 가정했다면 사람에게 알렸고, "백엔드 협의 필요"는 별도 PR로 적었는가?
9. **팀 컨텍스트**: 바뀐 feature의 `AGENTS.md`(상태, 공개하는 것, 쓰는 API, 주의할 점)가 코드와 맞는가? 새 feature 폴더에 `AGENTS.md`와 `CLAUDE.md`가 있는가? `docs/PRD.md` "미정" 항목을 추측으로 채우지 않았는가? 작업 중 정한 것이 별도 PR로 `docs/ADR.md`에 적혔거나 사람에게 전달됐는가?
10. **검증 명령**: `AGENTS.md` "명령어"의 끝내기 전 명령이 모두 통과하는가? `npm run consistency -- --changed`의 경고(화면 간 차이, shared/ui 후보, 파트 범위 등)를 고쳤거나 이유를 PR에 적었는가?

## 출력 형식
| 항목 | 결과 | 비고 |
|---|---|---|
| 폴더와 파일 템플릿 | ✅/❌ | {상세} |
| 계약 (주고받는 값) | ✅/❌ | |
| 기술 스택 | ✅/❌ | |
| CRITICAL 규칙 | ✅/❌ | |
| 디자인 | ✅/❌/해당 없음 | |
| 접근성 | ✅/❌/해당 없음 | |
| 테스트 | ✅/❌ | |
| API 계약 | ✅/❌/해당 없음 | |
| 팀 컨텍스트 | ✅/❌ | |
| 검증 명령 | ✅/❌ | |

위반이 있으면 `파일:줄`과 함께 구체적인 수정 방안을 적는다. 같은 위반이 반복되면 `docs/HARNESS.md` 3절에 따라 규칙이나 검사로 승격할지 제안한다.
