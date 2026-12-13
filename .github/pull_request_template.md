## 변경 요약
<!-- 무엇을, 왜 바꿨는지 2~3줄 -->

## 관련
<!-- 이슈, 담당 feature, 백엔드 PR 링크 -->

## 체크리스트
- [ ] 변경 범위: 기능 PR이면 바뀐 파일이 모두 내 파트 `AGENTS.md`의 "고칠 수 있는 파일" 안에 있다 / 공용 PR(`feature-shared-*`)이면 기능 폴더의 코드를 고치지 않았다
- [ ] 계약 변경: 다른 feature가 쓰는 `index.js` export를 바꿨다면 그 담당자를 리뷰어로 지정했다
- [ ] `docs/ARCHITECTURE.md` feature 템플릿(파일 위치·이름)과 props/emits 공통 이름을 따랐다
- [ ] `AGENTS.md` CRITICAL 규칙을 지켰다. 검사(`consistency`, `design:check`)가 잡지 못하는 서버 금액·상태 판단, 요청 중 버튼 잠금과 POST 재시도 금지, `VITE_` 비밀값은 직접 확인했다
- [ ] UI 변경: `DESIGN.md` 토큰과 컴포넌트 정의만 썼다 (임의 색·크기 없음), 스크린샷을 첨부했다
- [ ] API 변경: zod 스키마와 MSW 핸들러를 함께 고쳤다. `docs/API.md`와 달라졌다면 별도 공용 PR로 고쳤거나 사람에게 알렸다
- [ ] 팀 컨텍스트: 기능 폴더 `AGENTS.md`(상태, 공개하는 것, 쓰는 API)를 고쳤다. 정한 것은 별도 PR로 `docs/ADR.md`에 적었거나 사람에게 알렸고, `docs/PRD.md` "미정"을 추측으로 채우지 않았다
- [ ] 새 로직에 테스트를 추가했다
- [ ] `AGENTS.md` "명령어"의 끝내기 전 명령이 모두 통과한다 (`package.json`에 아직 없는 명령은 건너뛴다)
- [ ] 리뷰: `.agents/skills/kift-review/SKILL.md` 체크리스트로 점검했다
- [ ] 하네스 파일(`AGENTS.md`의 "git 규칙" 참고)을 바꿨다면 어떤 실수를 막으려는 변경인지 적었다

## 스크린샷 (UI 변경 시)
