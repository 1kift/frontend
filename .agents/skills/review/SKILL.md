---
name: review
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
1. **폴더와 파일 템플릿**: ARCHITECTURE.md 2절 feature 템플릿의 위치와 이름을 따르는가 (`<feature>.schema.js`, `<feature>.api.js`, `<feature>.queries.js`, `<Feature><Name>.vue` 등)? `app → pages → features → shared` 방향을 거스르는 import, 다른 feature 내부 파일 직접 import가 없는가?
2. **계약 (주고받는 값)**: ARCHITECTURE.md 3절을 따르는가?
   - 백엔드 응답 원형이 schema 밖으로 나가지 않고, 도메인 타입 표기(금액 원 단위 number, 시각 epoch ms, ID string)를 지키는가?
   - 표시 컴포넌트가 props/emits로만 통신하고 공통 prop·emit 이름(`loading`, `disabled`, `errorMessage`, `now`, `submit`, `select`, `retry`)을 쓰는가?
   - 모든 prop에 `type`과 `required`(또는 `default`)를 적었는가? emits를 `defineEmits`에 모두 적었는가?
   - `index.js`가 바뀌었다면(계약 변경) PR에 표시하고 이 feature를 쓰는 담당자가 리뷰하는가?
   - 기능 PR이면 바뀐 파일이 모두 그 파트 `AGENTS.md`의 "고칠 수 있는 파일" 안에 있는가? 남의 파트나 공용 영역을 함께 고치지 않았는가? (`AGENTS.md` CRITICAL, "작업 분담")
   - `shared/ui`에 있는 것과 비슷한 컴포넌트를 feature 안에 새로 만들지 않았는가?
3. **기술 스택**: ADR에 없는 라이브러리를 추가하지 않았는가?
4. **CRITICAL 규칙**: AGENTS.md CRITICAL 항목을 하나씩 대조한다.
   - 시각 판단에 `Date.now()`/`new Date()` 직접 사용이 없는가?
   - 금액·재고·상태를 화면에서 계산해 결정하지 않는가? PortOne에 서버 응답 값을 그대로 넘기는가?
   - 구매·결제 버튼이 요청 중 비활성화되는가? POST 자동 재시도가 없는가?
   - 컴포넌트·페이지에서 `fetch`를 직접 부르지 않는가? 응답을 zod로 검증하는가?
   - `VITE_` env에 비밀값이 없는가? env를 `shared/config/env.js` 밖에서 읽지 않는가?
5. **디자인**: DESIGN.md 토큰만 쓰는가? 임의 hex, 임의 px(`text-[13px]` 등), 인라인 style 색상이 없는가? 컴포넌트 상태(기본, 비활성, 요청 중, 오류)가 DESIGN.md "Kift 컴포넌트" 정의와 같은가? 문구가 Voice & Content Strategy(존댓말, 숫자 표기)를 따르는가? Do's and Don'ts 위반이 없는가?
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
