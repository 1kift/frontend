# AGENTS.md: Kift 프론트엔드

이 파일은 Claude Code, Codex와 사람이 함께 따르는 **팀 규칙의 단일 원본**이다. 도구별 설정에는 규칙을 복사하지 않고 공용 훅(`scripts/hooks/`)을 연결한다. 규칙을 바꾸려면 이 파일을 PR로 바꾼다 (절차: `docs/HARNESS.md`).

## 프로젝트
Kift("천원의 행복"): 정해진 시각에 열리는 이벤트에서 기프티콘을 1,000원에 한정 수량으로 판매하는 서비스의 웹 프론트엔드. 백엔드는 별도 저장소(`1kift/backend`, Spring)이고, 이 저장소는 화면만 맡는다.

팀원이 각자 다른 화면(feature)을 나눠 만든다. 그래서 **파일 구성, 주고받는 값의 모양(계약), 화면 디자인**을 모두 같은 기준(`docs/ARCHITECTURE.md`, `DESIGN.md`)에 맞춘다.

## 시작할 때: 이름으로 담당 범위를 먼저 확인한다
새 세션에서 이 파일과 `docs/HARNESS.md` 5절 분담 표를 먼저 읽는다. 이름이나 역할을 아직 받지 않았다면 **"이름이 어떻게 되세요? 본인 이름을 한 줄로 입력해 주세요. 하네스 작업은 이름 대신 harness를 입력해 주세요."**라고 묻는다. 요청에 파트가 있어도 이름을 추측하지 않는다.
1. 사용자가 직접 입력한 이름을 분담 표에서 찾는다. `harness`만 입력하면 하네스 전용 역할이다. `all`만 입력하면 전체 점검 역할이고, 팀이 다 같이 보면서 고칠 때만 쓴다. 미입력·미등록 상태에서는 읽기와 설명만 한다. 확인한 이름이나 역할은 새 세션에서만 바꾼다.
2. 담당 파트를 알려 주고, 작업 대상이 불분명할 때만 그중 어느 파트인지 묻는다. 다른 사람의 파트라면 편집을 중단하고 해당 담당자를 안내한다. 일반 공용 영역과 하네스의 편집 권한은 아래 "작업 분담"을 따른다.
3. 기능 작업은 `src/features/<파트>/AGENTS.md`의 "고칠 수 있는 파일"을 읽는다. 분담 표가 담당자 원본이다. 여러 파트를 맡아도 한 브랜치에서는 한 파트만 고친다.
4. `feature-<파트>-<작업>`, `fix-<파트>-<작업>` 또는 공용 `feature-shared-<작업>` 브랜치에서만 편집한다. 브랜치가 다르면 `develop`에서 알맞은 브랜치를 만들자고 제안한다. 공용 변경은 별도 PR로 한다.
5. 파일 수정은 편집 전 검사 대상 도구를 쓴다. 셸이나 다른 도구로 차단된 편집을 우회하지 않는다. 훅을 지원하지 않는 환경에서도 같은 범위를 지킨다.

## 문서 지도 (작업 전에 해당 문서를 먼저 읽는다)
| 할 일 | 읽을 문서 |
|---|---|
| 기능의 목적, 사용자 흐름, 범위, **아직 안 정한 것("미정")** | `docs/PRD.md` |
| 작업할 기능 폴더의 사정 (고칠 수 있는 파일, 상태, 공개하는 것, 쓰는 API, 주의할 점) | `src/features/<feature>/AGENTS.md` |
| 파일을 어디에 어떤 이름으로 둘지, 주고받는 값(타입·props·emits)의 모양 | `docs/ARCHITECTURE.md` |
| 기술 선택과 팀이 정한 것, 그 이유 (라이브러리 추가·교체 전에도) | `docs/ADR.md` |
| 백엔드 API 호출, 응답·에러 형식 | `docs/API.md` |
| 화면, 컴포넌트, 스타일, 문구 | `DESIGN.md` |
| 공통 기반 작업(lint, 토큰, shared/api·lib·ui, 견본 feature)의 목록과 진행 상황 | `docs/FOUNDATION.md` |
| 새 기능 시작, 코드 리뷰, 백엔드 변경 반영 | 스킬 `.agents/skills/`의 `new-feature`, `kift-review`, `sync-api` (도구마다 부르는 법: `docs/HARNESS.md` 2절) |
| 담당자, 하네스 구성(무엇이 공용이고 무엇이 도구 전용인지), 하네스 자체를 바꿀 때 | `docs/HARNESS.md` |

## 기술 스택
Vue 3(`<script setup>`, Composition API, **JavaScript**. TypeScript는 쓰지 않는다), Vite, Vue Router, Pinia, @tanstack/vue-query, zod, Tailwind CSS v4(토큰은 `DESIGN.md`에서 생성), Vitest + Vue Test Utils + MSW, @portone/browser-sdk(V2), @stomp/stompjs. 패키지 매니저는 npm. 결정 이유와 상태는 `docs/ADR.md`.

ADR에 없는 라이브러리를 추가하지 않는다. 필요하면 ADR 항목을 먼저 추가하는 PR을 연다.

## 명령어
```bash
npm install            # 처음 한 번 (Node 26, .nvmrc)
npm run dev            # 개발 서버 (Vite, /api → localhost:8080 프록시)
VITE_API_MOCKING=true npm run dev  # 백엔드 없이 가짜 응답(src/mocks/handlers)으로 개발
npm run build          # 프로덕션 빌드
npm run lint           # ESLint (안 쓰는 변수, props·emits, 시각·env 규칙. import 경계는 consistency가 본다) (CI)
npm run test           # Vitest (가짜 응답 MSW, 실제 백엔드 호출 없음)
npm run design:lint    # DESIGN.md 스펙 검사 (@google/design.md lint)
npm run design:tokens  # DESIGN.md → src/styles/tokens.css 재생성
npm run design:check   # tokens.css가 DESIGN.md와 같은지, 화면 코드에 임의값·색 값·style이 없는지 (CI)
npm run consistency    # 파트끼리 화면·코드가 맞물리는지 (구조, 계약, CRITICAL, DESIGN.md 컴포넌트, 문구). 오류면 실패 (CI)
npm run consistency -- --changed  # 내 브랜치에서 바뀐 파일만 + 파트 범위
npm run consistency:context       # 팀 컨텍스트 지도: 지금 있는 공용 코드, 파트별 공개 API, 화면 기준
npm run consistency -- --docs     # 문서 속 경로·스킬 이름·절 번호가 실제와 맞는지 (하네스 CI)
```
**끝내기 전 명령**: 작업을 끝내기 전에 `lint`, `test`, `design:check`, `consistency`, `build`를 통과시킨다. 검증 명령 목록은 여기에만 쓴다. 스킬과 PR 템플릿은 이 줄을 가리킨다.

## 폴더 구조와 계약 (상세: `docs/ARCHITECTURE.md`)
```
src/
  app/        # 진입점, 라우터, 전역 provider
  pages/      # 라우트 화면. features를 조합만 한다
  features/   # 도메인 기능: event, order, payment, product, auth, chat, admin
    <name>/   # api/<name>.schema.js .api.js .queries.js, model/, composables/, components/, index.js
  shared/     # api/(HTTP 클라이언트) ui/(디자인 시스템) lib/(순수 함수) config/(env)
  styles/     # tokens.css(생성물) main.css
```
- 의존 방향은 `app → pages → features → shared` 한 방향뿐이다. 거꾸로 import하지 않는다.
- 다른 feature는 그 feature의 `index.js`로만 import한다. 내부 파일을 직접 import하지 않는다.
- 테스트는 대상 파일 옆에 `*.test.js`로 둔다.
- 새 feature는 `ARCHITECTURE.md` 2절 템플릿의 위치·이름을 그대로 쓰고, 폴더마다 `AGENTS.md`(그 기능의 사정)를 둔다. 따라 쓸 본보기 feature도 그 절에 있다.
- 바깥으로 내보내는 값은 schema에서 변환한 모양(도메인 타입)만: 금액은 원 단위 숫자, 시각은 epoch ms 숫자, ID는 문자열. 백엔드 응답 원형은 `<feature>.schema.js` 밖으로 내보내지 않는다.
- 표시 컴포넌트는 props로 받고 emits로 알린다. 공통 이름(`loading`, `disabled`, `errorMessage`, `now`, `modelValue` / `submit`, `select`, `retry`, `close`)을 쓴다.
- props는 객체 문법으로 모든 prop에 `type`과 `required`(또는 `default`)를 적고, emits는 `defineEmits([...])`에 모두 적는다. 이것이 주고받는 값의 약속이다.
- `shared/ui`에 있는 컴포넌트와 비슷한 것을 feature 안에 새로 만들지 않는다. 없으면 `shared/ui` 추가 PR을 먼저 연다.

## CRITICAL 규칙
- CRITICAL: 이벤트 오픈·마감, 결제 만료 같은 시각 판단에 `Date.now()`나 `new Date()`를 직접 쓰지 마라. 이유: 사용자 기기 시계는 틀릴 수 있고, 오픈 시각이 몇 초만 어긋나도 구매 버튼이 일찍 열리거나 늦게 열린다. `shared/lib/server-time`의 서버 기준 시각을 쓰고, 순수 함수는 `now`를 인자로 받는다.
- CRITICAL: 금액, 재고, 이벤트 상태를 화면에서 계산해서 결정하지 마라. 이유: 판단 기준은 서버다. PortOne 결제 요청에는 `POST /api/v1/payments` 응답 값(`totalAmount`, `storeId`, `channelKey` 등)을 그대로 넘기고, 이 값들을 코드나 env에 하드코딩하지 않는다.
- CRITICAL: 구매·결제 버튼을 요청 중에 다시 누를 수 있게 두지 마라. 이유: 오픈 순간 중복 주문과 요청 폭주가 생긴다. 요청 중에는 비활성화하고, 자동 재시도는 GET에만 지수 백오프와 지터를 붙여서 한다. POST는 자동 재시도하지 않는다.
- CRITICAL: 컴포넌트나 페이지에서 `fetch`를 직접 호출하지 마라. 이유: 응답 형식 처리와 인증이 흩어진다. API 호출은 `features/*/api/`에서 `shared/api/http.js`를 통해서만 하고, 응답 envelope(`{ success, data, error }`)를 풀어 zod 스키마로 검증한 값만 밖으로 내보낸다.
- CRITICAL: `VITE_`로 시작하는 환경 변수에 비밀값을 넣지 마라. 이유: 빌드 결과물에 그대로 포함되어 누구나 볼 수 있다. env는 `shared/config/env.js`에서만 읽는다 (예외: `src/app/main.js`의 `import.meta.env.DEV`).
- CRITICAL: `DESIGN.md`에 없는 색, 글꼴, 간격, 모서리 값을 쓰지 마라 (임의 hex, `text-[13px]` 같은 임의값 포함). 이유: 화면마다 디자인이 갈라진다. 생성된 토큰(`src/styles/tokens.css`)만 쓰고, 새 값이 필요하면 `DESIGN.md`를 먼저 PR로 바꾼다. `tokens.css`는 손으로 고치지 않는다.
- CRITICAL: 테스트에서 실제 백엔드나 PortOne을 호출하지 마라. 이유: 결과가 매번 달라지고 CI가 백엔드에 묶인다. MSW로 가짜 응답을 쓴다. 백엔드가 꺼져 있어도 `npm run test`가 통과해야 한다.
- CRITICAL: `shared/lib`, `features/*/model`, composable의 새 로직은 테스트를 먼저 쓰고 구현한다.
- CRITICAL: 기능 작업에서 자기 파트 밖의 파일을 고치지 마라. 자기 파트는 그 기능 폴더 `AGENTS.md`의 "고칠 수 있는 파일"(기능 폴더, 그 파트의 페이지, `src/mocks/handlers/<파트>.js`, 라우트·핸들러 등록 한 줄)뿐이다. 이유: 팀원이 각자 다른 파트를 동시에 만든다. 남의 파트나 공용 파일을 같이 고치면 서로 충돌하고 PR이 섞인다. 예외는 다 같이 점검하는 `all` 역할뿐이다.

## 작업 방식
1. 탐색: 작업할 파트("시작할 때")의 기능 폴더 `AGENTS.md`, 문서 지도의 관련 문서, 기존 코드를 먼저 읽는다. 세션 시작 훅이 전달한 팀 컨텍스트(없으면 `npm run consistency:context`)로 공용 코드와 다른 파트의 공개 API·화면 모양을 보고, 같은 일을 하는 코드가 있으면 재사용한다.
2. 계획: 여러 파일이나 여러 레이어를 건드리면 바꿀 파일 목록을 먼저 정리한다. 새 feature는 계약부터 만든다 (`ARCHITECTURE.md` 3-5, new-feature 스킬).
3. 테스트 → 구현 → 검증("명령어"의 끝내기 전 명령).
4. UI 작업은 `DESIGN.md`를 읽고 시작하고, 끝나면 kift-review 스킬(`.agents/skills/kift-review/SKILL.md`)의 디자인 항목으로 스스로 점검한다.
5. 백엔드 API가 문서(`docs/API.md`)와 다르거나 없으면 추측해서 만들지 말고 사람에게 알린다. `docs/API.md`의 "백엔드 협의 필요"에 적는 일은 공용 영역이라 별도 PR로 한다.
6. `docs/PRD.md` "미정"에 있는 것은 추측해서 채우지 말고 사람에게 묻는다. 정한 것은 `docs/ADR.md`에(공용 영역이라 별도 PR), 기능의 사정이 바뀌면 그 폴더의 `AGENTS.md`에(기능 PR에 포함) 적는다. 대화나 개인 AI 메모리에만 두지 않는다. 이유: 다른 팀원의 AI는 그것을 볼 수 없다.

## 화면 문구
한국어 존댓말(~요)로 짧게 쓴다. 금액은 `1,000원`, 수량은 `3개`, 시각은 `12:00 오픈`처럼 쓴다. 상세는 `DESIGN.md`의 Voice & Content Strategy.

## 작업 분담 (상세: `docs/HARNESS.md` 5절)
| 무엇 | 누가, 어떻게 |
|---|---|
| **자기 파트**: `src/features/<내 파트>/`, 내 파트의 페이지(`src/pages/`), `src/mocks/handlers/<내 파트>.js`, `src/app/router/routes.js`·`dev-routes.js`·`src/mocks/handlers/index.js`에서 내 것을 등록하는 줄 | 그 파트 담당자가 기능 PR(`feature-<파트>-*`, `fix-<파트>-*`)에서 고친다. 파트마다 다른 페이지와 예외는 그 폴더 `AGENTS.md`의 "고칠 수 있는 파일" |
| **다른 파트** | 고치지 않는다. 그 담당자에게 요청한다 |
| **하네스**: 루트 `AGENTS.md`, `CLAUDE.md`, `DESIGN.md`, `docs/`, `.agents/`, `.claude/`, `.codex/`, `.github/`, `scripts/hooks/`, `scripts/consistency/`, `scripts/`의 일관성·디자인 검사와 토큰 생성 스크립트 및 해당 테스트 | `harness` 역할만 `feature-shared-*`에서 편집한다. 이 역할은 기능·일반 공용 파일을 고칠 수 없다. 디자인 토큰은 생성 명령으로만 갱신한다 |
| **일반 공용 영역**: 위에 해당하지 않는 파일 (`src/shared/`, `src/app/`, `src/styles/main.css`, `package.json` 등) | 분담 표에 이름이 등록된 팀원 모두 `develop`에서 만든 `feature-shared-*` 별도 PR에서 고친다 |
| **전체 점검**: 위의 모든 파일 | `all` 역할이 `feature-*`, `fix-*` 브랜치에서 고친다. 팀이 다 같이 볼 때만 쓴다. `tokens.css`는 이 역할도 생성 명령으로만 갱신한다 |

- 기능 작업 중에 공용 영역(API 문서, ADR, "미정", 공용 코드, 디자인)을 바꿔야 하면 그 자리에서 고치지 말고, 사람에게 알린 뒤 별도 PR로 한다.
- 필요한 공용 코드(`shared/api`, `shared/lib`, `shared/ui`)가 아직 없으면 feature 안에 임시로 만들지 않는다. `docs/FOUNDATION.md`에 정해진 이름으로 `feature-shared-*` PR을 열거나 사람에게 알린다.
- 다른 feature가 쓰는 `index.js` export를 바꾸면 계약 변경이다. PR에 표시하고 그 feature를 쓰는 담당자를 리뷰어로 지정한다.

## git 규칙 (백엔드 저장소와 같음)
- 브랜치: `feature-<feature>-<작업>`, `fix-<feature>-<작업>` (공용 영역은 `feature-shared-<작업>`). `develop`에서 분기하고 PR로 `develop`에 머지한다. `main`은 배포용이다.
- 커밋 메시지: `[타입] 한국어 설명`. 타입은 `feat`, `fix`, `refactor`, `docs`, `test`, `chore` 중 하나. 예: `[feat] 이벤트 카운트다운 추가`
- PR은 `.github/pull_request_template.md`를 채운다. "작업 분담"의 하네스 파일을 바꾸는 PR은 `.github/CODEOWNERS` 담당자 리뷰를 받는다.

## 하지 않는 것
- `git push --force`, `git reset --hard`, `git clean -f`, `rm -rf`를 실행하지 않는다.
- `.env`, `.env.local`을 커밋하지 않는다. 템플릿은 `.env.example`이다.
- 사람이 요청하지 않은 리팩터링이나 파일 이동을 하지 않는다.
- 기존 테스트를 지우거나 `skip`해서 통과시키지 않는다.
