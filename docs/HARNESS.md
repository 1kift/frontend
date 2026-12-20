# 하네스 운영 가이드 (사람용)

[훅과 스킬을 설명하는 HTML 가이드](./kift-harness.html)를 브라우저로 열면 파일 편집부터 PR 검사까지 직접 실험해 볼 수 있다. 모의 실험에는 도입 예정인 Git 훅도 포함한다. 주문 버튼을 예로 기능 하나를 실제 코드로 따라가는 안내는 [kift-harness-implementation.md](./kift-harness-implementation.md)에 있다.

이 저장소의 "하네스"는 AI 코딩 도구와 사람이 같은 규칙으로 일하게 만드는 파일과 장치의 묶음이다. 목적은 팀원이 각자 다른 화면을 만들어도 **폴더 구조, 주고받는 데이터·props 모양, 화면 디자인**이 하나로 맞춰지게 하는 것이다. 이 문서는 그 구성(무엇이 공용이고 무엇이 도구 전용인지), 도구별 연결 방법, 작업 분담, 규칙을 바꾸는 절차를 설명한다.

## 1. 구성

하네스는 여섯 묶음이다. 각 묶음의 공용 파일과 도구별 연결 설정을 나눠 적는다.

| 묶음 | 하는 일 | 공용 (모든 AI 도구와 사람) | 도구별 연결 |
|---|---|---|---|
| Context | 프로젝트 배경, 요구사항, 정한 것 | `docs/PRD.md`(목적, 흐름, 미정), `docs/API.md`(백엔드 계약), `docs/ADR.md`(정한 것과 이유), `src/features/<파트>/AGENTS.md`(기능 안내), `README.md` | `src/features/<파트>/CLAUDE.md` (`@AGENTS.md` 한 줄. 기능 안내를 불러오는 연결) |
| Rules | 아키텍처, 코딩 규칙, 협업 규칙 | `AGENTS.md`(팀 규칙 원본), `docs/ARCHITECTURE.md`(폴더와 계약), 이 문서(담당, 규칙 바꾸는 절차) | `CLAUDE.md` (`@AGENTS.md`와 Claude 장치 안내) |
| Design System | 디자인과 공통 컴포넌트 | `DESIGN.md`, `src/styles/tokens.css`(생성물), `scripts/gen-tokens.mjs`, `src/shared/ui/`(남은 것은 `docs/FOUNDATION.md` 6) | 없음 |
| Skills | 반복 작업 절차 | `.agents/skills/<이름>/SKILL.md`: `kift-review`, `new-feature`, `sync-api` | `.claude/skills` (`.agents/skills`를 가리키는 링크) |
| Tools | 개발 도구 | `vite.config.js`(프록시, 가짜 응답), `src/mocks/`, `.env.example`, `.nvmrc`, `.editorconfig`, `.vscode/extensions.json` | `.claude/settings.json`의 `permissions` (묻지 않고 실행할 명령, 거부할 명령) |
| Validation | 테스트와 자동 검증 | `scripts/hooks/`(6절), `.github/workflows/`(CI), `scripts/check-consistency.mjs`(8절), `scripts/check-design-usage.mjs`, `vitest.setup.js`, PR 템플릿, `.github/CODEOWNERS`, ESLint(`eslint.config.js`), (공통 기반 이후) lefthook | `.claude/settings.json`, `.codex/hooks.json` |

- Claude Code와 Codex가 같은 검사 함수를 쓴다. 도구가 훅을 지원하지 않거나 훅이 꺼져 있어도 PR에는 CI 검사가 적용된다.
- 브라우저로 화면을 확인하는 AI 도구(MCP 등)는 아직 정하지 않았다. 도구마다 설정 파일이 달라서(Claude Code는 `.mcp.json`) 정하면 이 표의 Tools 칸에 적는다.
- `docs/FOUNDATION.md`는 하네스가 아니라 공통 기반 작업의 할 일 목록이다. 다 끝나면 지운다.
- 개인 설정(`.claude/settings.local.json`, `~/.claude/`, `~/.codex/` 등)은 커밋하지 않는다.

원칙:
1. **규칙은 `AGENTS.md`, 작업 절차는 `.agents/skills/` 한 곳에만 쓴다.** `CLAUDE.md`나 다른 도구 설정에 복사하지 않는다. 복사본은 반드시 어긋난다.
2. **기계로 검사할 수 있는 규칙은 장치로 강제한다.** 문서는 이유를 설명하고, 훅은 작업 중에 알려 준다. 모든 PR에서 강제할 검사는 CI에 둔다.
3. **AGENTS.md는 150줄 이하로 유지한다.** 모든 작업에 적용되는 규칙만 둔다. 특정 작업에만 필요한 내용은 `docs/`로 옮기고 문서 지도에 연결한다.
4. **문서보다 견본 코드가 강하다.** AI는 저장소에 있는 코드를 따라 쓴다. 그래서 `shared/ui`와 견본 feature를 되도록 일찍 만들고, 새 feature는 견본을 복사해서 시작한다. 지금 어느 feature가 견본인지는 `docs/ARCHITECTURE.md` 2절에만 적는다.
5. **개인 취향은 개인 설정에 둔다.** 응답 언어, 모델, 상태 표시줄 같은 것은 커밋하지 않는다.
6. **결정은 개인 설정이 아니라 저장소에 남긴다** (ADR-012). 취향과 달리 결정은 팀 모두의 AI가 알아야 한다. 대화나 개인 AI 메모리에서 정한 것은 그 자리에서 `docs/ADR.md`, `docs/PRD.md` "미정", 기능 폴더 `AGENTS.md` 중 맞는 곳에 옮긴다.
7. **같은 사실은 한 곳에만 쓰고, 다른 문서는 링크한다.** 이유: 같은 내용을 여러 곳에 쓰면 한 곳만 고쳐지고, 팀원의 AI마다 다른 문서를 믿게 된다. 원본은 이렇다.

   | 사실 | 원본 |
   |---|---|
   | API 요청·응답 모양, 백엔드와 협의 중인 것 | `docs/API.md` |
   | 검증 명령 | `AGENTS.md` "명령어"의 끝내기 전 명령 |
   | 자기 파트와 공용 영역의 경계 | `AGENTS.md` "작업 분담" (파트마다 다른 페이지와 예외는 그 기능 폴더 `AGENTS.md`의 "고칠 수 있는 파일") |
   | 파트 담당자 | 이 문서 5절 분담 표 (기능 폴더 `AGENTS.md`에는 적지 않는다) |
   | 본보기로 따라 쓸 feature | `docs/ARCHITECTURE.md` 2절 |
   | 주고받는 값의 모양, 공통 prop·emit 이름, 계약 먼저 | `docs/ARCHITECTURE.md` 3절 |
   | 브랜치 이름, 커밋 메시지 | `AGENTS.md` "git 규칙" |
   | 공용 훅의 동작과 도구별 연결 | 이 문서 6절 |
   | 작업 절차 | `.agents/skills/` |

   다른 문서에는 원본을 가리키는 한 줄만 둔다. 문서 속 경로, 스킬 이름, 절·ADR·협의 번호, `npm run` 명령이 실제와 맞는지는 `npm run consistency -- --docs`가 확인한다 (8절).

**하네스 코드를 고칠 때** 볼 파일이다. 훅의 동작은 6절, 검사 규칙은 8절에 있다.

| 바꿀 것 | 파일 |
|---|---|
| 두 도구의 훅 연결 | `.claude/settings.json`, `.codex/hooks.json` → `scripts/hooks/run.mjs`(`hook_event_name`으로 나눈다). Codex는 CLI의 `/hooks`에서 바뀐 훅을 다시 승인한다 |
| 이름·역할 확인, 편집 범위 | `scripts/hooks/member.mjs`(이름과 역할, 이름 질문 문구), `scripts/hooks/edit-scope.mjs`(하네스 파일 목록 `harnessFile`은 `AGENTS.md` "작업 분담"의 하네스 줄과 같게). 훅은 작업 폴더의 코드를 바로 실행하므로, 두 파일과 여기서 불러오는 파일은 저장할 때마다 실행되는 상태여야 한다 (`import`를 먼저 넣는다). 오류가 나면 모든 편집이 거부된다 |
| 일관성 규칙, 분담 표 읽기 | `scripts/consistency/project.mjs`(코드·라우트·DESIGN.md·5절 분담 표 수집) → `parse.mjs`(소스 구조) → `rules.mjs`(판정). 옆의 `rules.test.js`도 함께 고친다 |
| 문서 검사 | `scripts/consistency/docs.mjs`와 `docs.test.js` |
| 디자인 기준 | `DESIGN.md` → `scripts/gen-tokens.mjs` → `src/styles/tokens.css`(생성물). 화면 코드의 임의값은 `scripts/check-design-usage.mjs` |

## 2. 도구별 연결

| 도구 | 규칙(`AGENTS.md`)을 읽는 방법 | 스킬을 읽는 방법 | 추가로 할 일 |
|---|---|---|---|
| Claude Code | `CLAUDE.md`가 `@AGENTS.md`를 불러온다 | `.claude/skills` 링크를 거쳐 `.agents/skills`를 읽는다. `/kift-review`처럼 부른다 | `.claude/settings.json`의 프로젝트 권한과 훅을 확인한다 |
| Codex | 저장소 루트의 `AGENTS.md`를 자동으로 읽는다 | `.agents/skills`를 자동으로 읽는다. 설명을 보고 고르거나, "kift-review 스킬로 리뷰해 줘"처럼 이름으로 부른다 | 신뢰한 프로젝트에서 CLI의 `/hooks`로 새로 추가되거나 바뀐 훅을 검토하고 승인한다 |
| Gemini CLI 등 | 기본 컨텍스트 파일 이름이 다를 수 있다 | 도구마다 다르다 | 각 도구 설정에서 컨텍스트 파일을 `AGENTS.md`로 지정한다 (개인 설정, 커밋하지 않음) |

**스킬 링크** (`.claude/skills` → `../.agents/skills`): 스킬 파일은 한 벌이고, Claude Code가 `.claude/skills`만 읽어서 링크로 연결한다. CI(`harness.yml`)가 링크가 맞는지 검사한다. Windows에서는 git이 링크를 일반 파일로 받을 수 있다. 이때 문서 검사는 경고만 하지만 Claude Code는 팀 스킬을 읽지 못한다. Windows에서 Claude Code를 쓰면 개발자 모드를 켜고 `git config core.symlinks true`를 한 뒤, 일반 파일로 받아진 `.claude/skills`를 지우고 `git checkout -- .claude/skills`로 다시 받는다.

**기능 폴더 안내** (`src/features/<feature>/AGENTS.md`): Claude Code는 같은 폴더의 `CLAUDE.md`(`@AGENTS.md`)로, 그 폴더의 파일을 읽을 때 불러온다. Codex는 도구 버전과 실행 위치에 따라 하위 폴더의 AGENTS.md를 자동으로 읽지 않을 수 있다. 그래서 루트 AGENTS.md "작업 방식" 1번에 "작업할 기능 폴더의 AGENTS.md를 먼저 읽는다"를 적어 두었다. 새 feature 폴더에는 두 파일을 함께 만든다 (CI `harness.yml`이 검사한다).

**연결 확인**. 새 세션에서 이름 안내가 나오고, 이름을 보내면 담당 파트를 알려 주는지 본다 (6절). 훅을 승인하지 않았어도 AI가 `AGENTS.md`를 읽고 이름을 물을 수 있으므로 도구 설정에서 훅도 확인한다. Claude Code는 `/memory`로 CLAUDE.md와 AGENTS.md가 함께 로드됐는지 볼 수 있다. 스킬 목록(Claude Code에서는 `/`를 입력해서)에 `kift-review`, `new-feature`, `sync-api`가 보이면 스킬도 연결된 것이다.

## 3. 규칙을 바꾸는 절차

1. **언제 규칙을 추가하나**: AI나 사람이 같은 실수를 두 번 하면 규칙 후보다. 한 번 실수는 리뷰 코멘트로 끝낸다.
2. **어디에 넣나** (위에서부터 검토):
   1. lint 규칙이나 CI 검사로 막을 수 있으면 → 장치로 만든다 (AGENTS.md에는 한 줄로 이유만).
   2. 모든 작업에 적용되면 → `AGENTS.md`의 CRITICAL 또는 해당 절.
   3. 특정 작업(UI, API, 결제 등)에만 적용되면 → 해당 `docs/` 문서 또는 `DESIGN.md`.
   4. 여러 단계로 된 반복 작업 절차면 → `.agents/skills/<이름>/SKILL.md` (맨 위에 `name`, `description`. `name`은 폴더 이름과 같게).
3. **어떻게 쓰나**: "X 하지 마라. 이유: Y" 형식. "조심해라", "적절히" 같은 표현은 쓰지 않는다.
4. **PR**: 브랜치 `feature-shared-<내용>`, 커밋 `[docs] ...`. 하네스 파일은 `.github/CODEOWNERS`의 담당자 리뷰를 받는다. PR 본문에 "어떤 실수를 막으려는 규칙인지"를 적는다.
5. **정리**: 분기마다 한 번 AGENTS.md를 훑어 더 이상 필요 없는 규칙, 장치로 옮겨진 규칙을 지운다.

## 4. DESIGN.md 관리

- 형식: Google Stitch의 공개 스펙 `@google/design.md` (alpha). YAML front matter의 토큰이 기준값이고, 본문 `##` 섹션은 스펙(0.4.0)의 순서(Overview(Brand & Style) → Colors → Typography → Layout → Elevation & Depth → Shapes → Components → Do's and Don'ts)를 따르고, Kift가 추가한 Voice & Content Strategy는 Components 앞에 둔다.
- 원본: 2026-12-04에 Stitch 프로젝트에서 한 번 내보내 만들었다. 지금은 **저장소의 DESIGN.md가 유일한 기준**이고, Stitch에서 더 가져오지 않는다 (ADR-016).
- 검사: `npx @google/design.md lint DESIGN.md` (PR마다 CI가 실행). 공통 기반 작업 이후에는 `npm run design:lint`.
- 토큰 생성: `npm run design:tokens` → `src/styles/tokens.css`. 이 파일은 손으로 고치지 않는다. CI가 재생성 결과와 커밋본을 비교한다.

**새 토큰이 필요할 때**: DESIGN.md를 먼저 `feature-shared-*` PR로 바꾸고 `npm run design:tokens`로 다시 만든다. 코드에 임의 값을 먼저 쓰지 않는다. DESIGN.md에 남은 Stitch 원문(영어 설명, 럭키박스 컨셉)은 참고만 한다 (ADR-011, ADR-016).

## 5. 작업 분담 (각자 화면을 나눠 만들 때)

**순서**
1. 하네스와 프로젝트 뼈대(PR #1)가 `develop`에 머지되면 바로 분담을 시작한다.
2. feature별 담당자는 아래 분담 표에서 관리한다. GitHub 계정을 확인하면 `.github/CODEOWNERS`에 `/src/features/<feature>/ @담당자`를 추가한다. 공통 기반 작업(`docs/FOUNDATION.md` 2~7)을 맡을 기반 담당도 한 명 정한다. 견본 `features/auth`(FOUNDATION 8)는 auth 담당자의 첫 작업이다.
3. 각 담당자는 **계약 먼저** PR로 올리고, 이 feature를 쓰는 담당자가 확인한 뒤 구현한다 (`ARCHITECTURE.md` 3-5, new-feature 스킬).

**분담 표**는 세션에서 입력한 이름과 담당 파트를 연결하는 원본이다. 훅이 아래 표를 직접 읽는다. 파트는 백틱으로 감싸고, 공동 담당자는 쉼표로 구분한다. 담당이 없는 파트는 `미정`으로 둔다. 기능 폴더의 `AGENTS.md`는 고칠 수 있는 파일과 진행 상태를 확인할 때 읽는다. 담당자 표기가 다르면 이 표를 따른다.

| 파트 | 담당 | 고칠 수 있는 파일과 상태 |
|---|---|---|
| `auth` (견본) | 조태준 | `src/features/auth/AGENTS.md` |
| `event` | 조태준 | `src/features/event/AGENTS.md` |
| `order` | 조태준, 이상진 | `src/features/order/AGENTS.md` |
| `payment` | 이상진 | `src/features/payment/AGENTS.md` |
| `product` | 조태준 | `src/features/product/AGENTS.md` |
| `chat` | 이승재 | `src/features/chat/AGENTS.md` |
| `admin` | 이상진, 조태준, 이승재 | `src/features/admin/AGENTS.md` (첫 계약 PR에서 폴더를 만들 때 함께 쓴다. 범위와 화면은 ADR-020) |
| 일반 공용 영역 | 위에 등록된 팀원 모두 | `feature-shared-*` 별도 PR. 하네스·기능 파일은 제외한다 |
| 하네스 | `harness` 역할만 | `feature-shared-*` 별도 PR. 대상 파일은 루트 `AGENTS.md`의 "작업 분담"을 따른다 |
| 전체 점검 | `all` 역할 | 팀이 다 같이 보면서 고칠 때만 쓴다. `feature-*`, `fix-*` 브랜치에서 모든 파트·공용·하네스 파일 |

**새 파트를 더할 때**: 이 표에 줄을 넣는 하네스 PR을 먼저 머지한다. 훅은 폴더가 아직 없어도 표에 있는 파트를 인정하므로, 그다음부터 담당자가 `feature-<파트>-*` 브랜치에서 폴더를 만들 수 있다. 첫 PR에서 `AGENTS.md`를 먼저 만들고 "고칠 수 있는 파일"에 이 파트의 페이지를 적는다. 훅은 거기 적힌 페이지만 편집을 허용한다.

**공통 기반이 아직 없을 때** (분담과 기반 작업이 동시에 진행되므로)
- 필요한 공용 코드(`shared/api/http.js`, `shared/lib/server-time.js`, `shared/ui` 컴포넌트 등)가 없으면 **feature 안에 임시로 만들지 않는다.** 사람마다 다른 것이 생겨 나중에 합칠 수 없다.
- 먼저 열린 `feature-shared-*` PR이 있는지 본다. 없으면 기반 담당에게 요청하거나, `docs/FOUNDATION.md`에 정해진 파일 이름과 시그니처로 직접 `feature-shared-*` PR을 연다.
- 기다리는 동안에는 공용 코드가 필요 없는 일부터 한다: 계약(schema, `index.js`), `model/`의 순수 함수, 페이지와 컴포넌트의 구조와 props/emits.
- 디자인 토큰(`src/styles/tokens.css`, `docs/FOUNDATION.md` 3)이 들어오기 전에는 화면에 색, 글꼴, 간격 값을 넣지 않고 구조와 동작만 만든다. DESIGN.md의 문구 규칙과 컴포넌트 상태는 지금부터 따른다.

**자기 파트와 공용 영역**: 경계와 바꾸는 방법은 `AGENTS.md` "작업 분담"이 원본이다 (원칙 7). 여기에는 그 표에 없는 것만 적는다.
- 새 페이지가 필요하면 `src/pages/<이름>Page.vue`를 기능 PR에서 만들고, 그 파트 `AGENTS.md`의 "고칠 수 있는 파일"에 추가한다.
- `shared/ui`에 필요한 컴포넌트가 없으면 feature 안에서 비슷한 것을 만들지 말고, DESIGN.md에 정의가 있는지 확인한 뒤 `shared/ui` 추가 PR을 먼저 연다. DESIGN.md에도 없으면 DESIGN.md부터 바꾼다.

**브랜치와 PR**
- 브랜치 이름은 `AGENTS.md` "git 규칙"을 따른다. 훅은 `develop`이나 `main`에서 편집을 거부한다.
- PR은 작게: 계약 PR → 구현 PR. 화면 PR에는 스크린샷.

## 6. 공용 훅

각 도구의 프로젝트 설정이 `node scripts/hooks/run.mjs <claude|codex>`를 호출한다. 명령을 실행할 환경에 Node 26, npm, Git이 필요하다. 검사 규칙은 공용 코드에 두고, 설정 파일에서는 실행 시점과 대상 도구만 지정한다.

### 새 세션에서 작업하는 순서

1. 세션을 열면 이름을 묻는 안내가 나온다 (문구는 `AGENTS.md` "시작할 때"와 `scripts/hooks/member.mjs`의 `question`, 둘이 같은지 문서 검사가 본다). 채팅에 본인 이름만 보내거나 `이름: 이상진`처럼 입력한다. 하네스 작업은 `harness`만 한 줄로 보낸다. 문장에 등장한 동료 이름이나 Git 계정으로는 등록하지 않는다.
2. AI가 5절 분담 표에서 찾은 담당 파트나 하네스 역할을 알려 준다. 미입력·미등록 상태에서는 읽기와 설명만 가능하다. 오타는 다시 입력한다. 한 번 확인한 이름이나 역할을 바꾸려면 새 세션을 연다.
3. 작업할 브랜치와 파일을 확인한다. 예를 들어 이상진 님이 `feature-payment-timer`에서 결제 폴더, `src/pages/CheckoutPage.vue`, `src/mocks/handlers/payment.js`를 편집할 수 있다. 같은 사람이 맡은 주문 파일도 여기서는 막힌다. 주문 작업은 주문 브랜치에서 한다.
4. `feature-shared-*`에서 본인 이름을 입력한 팀원은 일반 공용 파일만, `harness`를 입력한 사람은 하네스 파일만 편집한다. 예를 들어 `src/shared/lib/format.js`는 일반 공용 파일이고 이 문서와 훅 코드는 하네스 파일이다. 어느 쪽도 이 브랜치에서 기능 폴더, 담당 페이지와 가짜 응답 파일을 고칠 수 없다.
5. 팀이 다 같이 보면서 점검할 때는 이름 대신 `all`만 한 줄로 보낸다. `feature-*`, `fix-*` 브랜치에서 파트 구분 없이 편집할 수 있다. `develop`·`main`에서의 편집, `tokens.css` 직접 편집, 저장소 밖 파일과 금지 명령은 이 역할도 막힌다. 편집 후의 파트 범위 경고는 그대로 나온다. 읽기만 할 때는 역할이 필요 없다.

### 자동으로 확인하는 시점

| 시점 | Claude Code | Codex | 동작 |
|---|---|---|---|
| 세션 시작 | `SessionStart` | `SessionStart` | 이름 입력을 안내하고 `consistency.mjs`가 팀 컨텍스트 지도를 전달한다 |
| 사용자가 메시지를 보낼 때 | `UserPromptSubmit` | `UserPromptSubmit` | `member.mjs`가 입력한 이름과 5절 분담 표를 대조하거나 `harness`, `all` 역할을 확인한다 |
| 편집 직전 | `PreToolUse` (Edit·Write·NotebookEdit) | `PreToolUse` (apply_patch) | `edit-scope.mjs`가 이름·브랜치·대상 경로를 확인한다. 허용되지 않은 파일 하나라도 있으면 편집 전체를 거부한다 |
| 셸 명령 실행 전 | `PreToolUse` (Bash) | `PreToolUse` (Bash) | `block-dangerous.mjs`가 금지 명령과 리다이렉션·파일 이동 등 직접 편집 패턴을 거부한다 |
| 편집 직후 | `PostToolUse` (Edit·Write) | `PostToolUse` (apply_patch) | 일관성, 토큰 밖 값, 파트 경계를 확인한다. 수정 내용은 유지하고 오류와 경고를 도구에 돌려준다 |
| 응답 종료 전 | `Stop` | `Stop` | 커밋하지 않은 변경을 다시 검사하고 `src/` 변경이 있으면 `verify.mjs`로 검증한다 |

- Codex는 패치에서 추가·수정·삭제 경로와 이동 전후의 경로를 모두 읽는다. 경로가 불분명하거나 저장소 밖 또는 심볼릭 링크로 이어지면 거부한다.
- 기능 브랜치에서 라우트와 가짜 응답의 공용 등록 파일은 기존 내용을 유지하고 자기 페이지와 핸들러를 추가하는 편집만 허용한다. 기존 등록을 바꾸는 작업은 공용 PR에서 한다.
- 훅은 저장소·도구·세션별로 임시 폴더에 이름이나 역할의 해시만 남긴다. 대화 원문은 저장하지 않는다. 같은 세션을 이어서 열거나 대화가 압축되면 기존 확인 결과를 사용한다. 임시 파일이 없어지면 이름이나 역할을 다시 입력한다.
- `DESIGN.md` 변경에 따른 `npm run design:tokens`는 `harness` 역할로 공용 브랜치에서 실행한다 (`all` 역할은 작업 브랜치 어디서나). 생성된 파일을 직접 편집할 수 없다.
- 종료 시 의존성이 설치되어 있으면 `package.json`에 등록된 `lint`, `test`만 실행한다. 오류가 있으면 한 번만 수정을 요청한다. 경고만으로는 작업을 연장하지 않는다.
- PR에서는 CI가 다시 검사한다: `ci.yml`(lint → test → design:check → consistency → build), `harness.yml`(DESIGN.md lint, 문서 검사). 훅을 끈 환경의 변경도 여기서 걸린다.
- 이 장치는 팀원의 실수로 PR이 섞이는 일을 줄인다. 입력한 이름의 실제 신원을 인증하지 않는다. 훅이 꺼진 환경, 별도 터미널·편집기, 연결하지 않은 도구와 임의의 셸 스크립트까지 통제할 수는 없다. 작업을 마치기 전에는 `AGENTS.md`의 끝내기 전 명령을 따른다.
- `npm run test -- scripts/hooks/run.test.js scripts/check-consistency.test.js`로 임시 Git 저장소에서 두 설정의 명령과 응답을 검사한다. 명령은 POSIX 셸 문법이라 Windows에서는 Git Bash로 실행한다. Windows의 Codex가 훅을 어떤 셸로 실행하는지는 확인하지 않았다. 실제 연결은 2절의 설정을 확인한 뒤 새 세션에서 팀 컨텍스트가 들어오는지 확인한다. [Claude Code](https://code.claude.com/docs/en/hooks) · [Codex](https://developers.openai.com/codex/hooks)

## 7. 백엔드와의 계약

- 프론트가 기대하는 API는 `docs/API.md`에 있다. 기준 커밋을 문서 맨 위에 적는다.
- 백엔드 PR이 머지되면 sync-api 스킬(`.agents/skills/sync-api/SKILL.md`)로 문서를 맞춘다. 새 기능을 시작하기 전에도 한 번 맞춘다.
- 백엔드에 없거나 다른 API는 `docs/API.md`의 "백엔드 협의 필요" 표에 추가하고 백엔드 팀에 공유한다. 추측해서 프론트 코드에 박지 않는다.
- 백엔드 저장소에도 같은 하네스 패턴(AGENTS.md 단일 원본)을 적용하는 것은 후속 과제다.

## 8. 일관성 검사 (파트끼리 맞물리는지)

각자 다른 파트를 만들어도 한 서비스처럼 보이고 서로 맞물려야 한다. `scripts/check-consistency.mjs`가 그것을 코드에서 확인한다. 어떤 도구를 쓰든 `npm run consistency`로 돌릴 수 있고, CI가 오류를 막는다. 공용 훅(6절)은 작업 중에 알려 준다.

| 묶음 | 보는 것 | 수준 |
|---|---|---|
| 구조 | feature 템플릿의 위치·이름, 페이지 이름, 의존 방향, 다른 feature는 `index.js`로만, 표시 컴포넌트에서 query·pinia·api 금지, SDK 위치 | 오류 |
| 계약 | props 객체 문법(type + required/default), 쓴 emit은 모두 선언, `index.js`에서 `*.api.js` 공개 금지 | 오류 |
| 계약 | 공통 이름(`isLoading` → `loading`, `on-submit` → `submit` 등), 쿼리 키 첫 칸 = 파트 이름, 공개한 이름이 파트 `AGENTS.md`에 있는지 | 경고 |
| CRITICAL | `Date.now()`·`new Date()`, `fetch`, `import.meta.env`, `v-html`의 위치 | 오류 |
| 디자인 토큰 | 숫자 간격(`p-4`), Tailwind 기본 색·글자 크기·모서리(꺼져 있어서 만들어지지 않는 클래스), 없는 토큰 이름, `font-`·`text-` 글자 토큰 짝 | 오류 |
| 디자인 토큰 | 굵기·줄 간격·기본 그림자로 글자 토큰이나 DESIGN.md를 덮어쓰기 | 경고 |
| 화면 사이 | DESIGN.md `components`(버튼, 카드, 오류 안내, 배지)와 다른 글자·모서리·높이, 같은 컴포넌트를 화면마다 다른 모양으로 그리기, shared/ui 후보(여러 파일에서 같은 모양), 페이지 틀(`<main>` 폭·여백, h1 하나), 화면마다 주 버튼 하나 | 경고 |
| 문구 | 합쇼체(~니다), `₩`·쉼표 없는 금액·`EA`·영어 대문자 라벨, 금액을 글자로 박기 | 경고 |
| 파트 범위 | 브랜치와 맞지 않는 변경을 편집 후·종료 시·`--changed`에서 검사한다. AI의 편집 전 차단은 6절을 따른다 | 경고 |
| 문서 (`--docs`) | 하네스 필수 문서, AGENTS.md 150줄, 스킬 `name`·`description`과 `.claude/skills` 링크, 기능 폴더 `AGENTS.md`·`CLAUDE.md`, 이름 질문 문구, 문서 속 경로·스킬 이름·절·ADR·협의 번호·`npm run` 명령 | 오류 (기능 폴더 안내와 `src/` 경로, Windows에서 일반 파일로 받은 스킬 링크는 경고) |

- 오류는 문서에 정해진 규칙을 확실히 어긴 것이라 CI가 실패한다. 경고는 화면끼리 어긋날 가능성이 큰 것이라 CI는 통과한다. 고치거나, 일부러라면 PR에 이유를 적는다.
- 화면 기준은 DESIGN.md front matter의 `components`에서 읽는다. DESIGN.md가 바뀌면 검사 기준도 함께 바뀐다.
- 문서 검사는 `npm run consistency -- --docs`로 따로 돌고, `harness.yml`이 PR마다 실행한다. 확정된 ADR은 그때의 경로를 그대로 두므로 경로와 스킬 이름을 보지 않는다. 앞으로 만들 파일을 적은 곳(`docs/FOUNDATION.md`, "만들 때"가 들어간 줄, 기능 안내의 "고칠 수 있는 파일")과 커밋하지 않는 개인 파일도 건너뛴다. 기능 폴더 안내는 파트 담당자가 고치므로 경고만 한다.
- 팀 컨텍스트 지도(`npm run consistency:context`)는 공용 코드, 파트별 공개 API와 컴포넌트 props·emits, 페이지와 조합한 파트, 화면 기준, 여러 곳에서 따로 그리는 같은 모양을 코드에서 뽑아 보여 준다. 세션 시작 때 지도가 없으면 이 명령으로 확인한다.
- 규칙을 바꾸려면 `scripts/consistency/rules.mjs`와 옆의 테스트(`rules.test.js`)를 함께 고치는 `feature-shared-*` PR을 연다. 경고가 반복해서 무시되면 오류로 올리고(3절), 같은 규칙을 ESLint가 맡게 되면(`docs/FOUNDATION.md` 2) 여기서 지운다.
