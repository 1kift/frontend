## 변경 요약
<!-- 무엇을, 왜 바꿨는지 2~3줄 -->

## 관련
<!-- 이슈, 담당 feature, 백엔드 PR 링크 -->

## 체크리스트
- [ ] 변경 범위: 자기 feature만 / 공용 영역(`shared/`, `app/`, `DESIGN.md`, `docs/`)만 (둘을 섞지 않았다)
- [ ] 계약 변경: 다른 feature가 쓰는 `index.ts` export를 바꿨다면 그 담당자를 리뷰어로 지정했다
- [ ] `docs/ARCHITECTURE.md` feature 템플릿(파일 위치·이름)과 props/emits 공통 이름을 따랐다
- [ ] `AGENTS.md` CRITICAL 규칙을 지켰다 (서버 시각, 서버 금액, 중복 요청 방지, fetch 위치, env, 디자인 토큰, 테스트)
- [ ] UI 변경: `DESIGN.md` 토큰과 컴포넌트 정의만 썼다 (임의 색·크기 없음), 스크린샷을 첨부했다
- [ ] API 변경: `docs/API.md`, zod 스키마, MSW 핸들러를 함께 고쳤다
- [ ] 새 로직에 테스트를 추가했다
- [ ] `npm run lint && npm run type-check && npm run test` 통과 (`package.json`에 아직 없는 명령은 건너뛴다)
- [ ] 하네스 파일(`AGENTS.md`, `DESIGN.md`, `docs/`, `.claude/`)을 바꿨다면 어떤 실수를 막으려는 변경인지 적었다

## 스크린샷 (UI 변경 시)
