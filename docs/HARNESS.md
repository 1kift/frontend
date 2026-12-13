# 하네스 운영 가이드 (사람용)

[훅과 스킬을 설명하는 HTML 가이드](./kift-harness.html)를 브라우저로 열면 파일 편집부터 PR 검사까지 직접 실험해 볼 수 있다. 모의 실험에는 도입 예정인 Git 훅도 포함한다.

이 저장소의 "하네스"는 AI 코딩 도구와 사람이 같은 규칙으로 일하게 만드는 파일과 장치의 묶음이다. 목적은 팀원이 각자 다른 화면을 만들어도 **폴더 구조, 주고받는 데이터·props 모양, 화면 디자인**이 하나로 맞춰지게 하는 것이다. 이 문서는 그 구성(무엇이 공용이고 무엇이 도구 전용인지), 도구별 연결 방법, 작업 분담, 규칙을 바꾸는 절차를 설명한다.

## 1. 구성

하네스는 여섯 묶음이다. 각 묶음의 공용 파일과 도구별 연결 설정을 나눠 적는다.

| 묶음 | 하는 일 | 공용 (모든 AI 도구와 사람) | 도구별 연결 |
|---|---|---|---|
| Context | 프로젝트 배경, 요구사항, 정한 것 | `docs/PRD.md`(목적, 흐름, 미정), `docs/API.md`(백엔드 계약), `docs/ADR.md`(정한 것과 이유), `src/features/<파트>/AGENTS.md`(기능 안내), `README.md` | `src/features/<파트>/CLAUDE.md` (`@AGENTS.md` 한 줄. 기능 안내를 불러오는 연결) |
| Rules | 아키텍처, 코딩 규칙, 협업 규칙 | `AGENTS.md`(팀 규칙 원본), `docs/ARCHITECTURE.md`(폴더와 계약), 이 문서(담당, 규칙 바꾸는 절차) | `CLAUDE.md` (`@AGENTS.md`와 Claude 장치 안내) |
| Design System | 디자인과 공통 컴포넌트 | `DESIGN.md`, `src/styles/tokens.css`(생성물), `scripts/gen-tokens.mjs`, `src/shared/ui/`(아직 비어 있음, `docs/FOUNDATION.md` 6) | 없음 |
| Skills | 반복 작업 절차 | `.agents/skills/<이름>/SKILL.md`: `review`, `new-feature`, `sync-api`, `design-sync` | `.claude/skills` (`.agents/skills`를 가리키는 링크) |
| Tools | 개발 도구 | `vite.config.js`(프록시, 가짜 응답), `src/mocks/`, `.env.example`, `.nvmrc`, `.editorconfig`, `.vscode/extensions.json` | `.claude/settings.json`의 `permissions` (묻지 않고 실행할 명령, 거부할 명령) |
| Validation | 테스트와 자동 검증 | `scripts/hooks/`(6절), `.github/workflows/`(CI), `scripts/check-consistency.mjs`(8절), `scripts/check-design-usage.mjs`, `vitest.setup.js`, PR 템플릿, `.github/CODEOWNERS`, (공통 기반 이후) ESLint, lefthook | `.claude/settings.json`, `.codex/hooks.json` |

- Claude Code와 Codex가 같은 검사 함수를 쓴다. 도구가 훅을 지원하지 않거나 훅이 꺼져 있어도 PR에는 CI 검사가 적용된다.
- 견본 코드: 지금은 `features/payment`·`features/order`, 나중에 `features/auth`(auth 담당자의 첫 작업). AI는 문서보다 저장소의 코드를 따라 쓴다 (원칙 4).
- 브라우저로 화면을 확인하는 AI 도구(MCP 등)는 아직 정하지 않았다. 도구마다 설정 파일이 달라서(Claude Code는 `.mcp.json`) 정하면 이 표의 Tools 칸에 적는다.
- `docs/FOUNDATION.md`는 하네스가 아니라 공통 기반 작업의 할 일 목록이다. 다 끝나면 지운다.
- 개인 설정(`.claude/settings.local.json`, `~/.claude/`, `~/.codex/` 등)은 커밋하지 않는다.

원칙:
1. **규칙은 `AGENTS.md`, 작업 절차는 `.agents/skills/` 한 곳에만 쓴다.** `CLAUDE.md`나 다른 도구 설정에 복사하지 않는다. 복사본은 반드시 어긋난다.
2. **기계로 검사할 수 있는 규칙은 장치로 강제한다.** 문서는 이유를 설명하고, 훅은 작업 중에 알려 준다. 모든 PR에서 강제할 검사는 CI에 둔다.
3. **AGENTS.md는 150줄 이하로 유지한다.** 모든 작업에 적용되는 규칙만 둔다. 특정 작업에만 필요한 내용은 `docs/`로 옮기고 문서 지도에 연결한다.
4. **문서보다 견본 코드가 강하다.** AI는 저장소에 있는 코드를 따라 쓴다. 그래서 `shared/ui`와 견본 feature(`features/auth`)를 되도록 일찍 만들고, 견본이 생긴 뒤에는 새 feature를 견본을 복사해서 시작한다.
5. **개인 취향은 개인 설정에 둔다.** 응답 언어, 모델, 상태 표시줄 같은 것은 커밋하지 않는다.
6. **결정은 개인 설정이 아니라 저장소에 남긴다** (ADR-012). 취향과 달리 결정은 팀 모두의 AI가 알아야 한다. 대화나 개인 AI 메모리에서 정한 것은 그 자리에서 `docs/ADR.md`, `docs/PRD.md` "미정", 기능 폴더 `AGENTS.md` 중 맞는 곳에 옮긴다.
7. **같은 사실은 한 곳에만 쓰고, 다른 문서는 링크한다.** 이유: 같은 내용을 여러 곳에 쓰면 한 곳만 고쳐지고, 팀원의 AI마다 다른 문서를 믿게 된다. 원본은 이렇다.

   | 사실 | 원본 |
   |---|---|
   | API 요청·응답 모양, 백엔드와 협의 중인 것 | `docs/API.md` |
   | 검증 명령 | `AGENTS.md` "명령어"의 끝내기 전 명령 |
   | 자기 파트와 공용 영역의 경계 | `AGENTS.md` "작업 분담" (파트별 파일 목록은 그 기능 폴더 `AGENTS.md`의 "고칠 수 있는 파일") |
   | 파트 담당자 | 이 문서 5절 분담 표 |
   | 공용 훅의 동작과 도구별 연결 | 이 문서 6절 |
   | 작업 절차 | `.agents/skills/` |

## 2. 도구별 연결

| 도구 | 규칙(`AGENTS.md`)을 읽는 방법 | 스킬을 읽는 방법 | 추가로 할 일 |
|---|---|---|---|
| Claude Code | `CLAUDE.md`가 `@AGENTS.md`를 불러온다 | `.claude/skills` 링크를 거쳐 `.agents/skills`를 읽는다. `/review`처럼 부른다 | `.claude/settings.json`의 프로젝트 권한과 훅을 확인한다 |
| Codex | 저장소 루트의 `AGENTS.md`를 자동으로 읽는다 | `.agents/skills`를 자동으로 읽는다. 설명을 보고 고르거나, "review 스킬로 리뷰해 줘"처럼 이름으로 부른다 | 신뢰한 프로젝트에서 CLI의 `/hooks`로 새로 추가되거나 바뀐 훅을 검토하고 승인한다 |
| Gemini CLI 등 | 기본 컨텍스트 파일 이름이 다를 수 있다 | 도구마다 다르다 | 각 도구 설정에서 컨텍스트 파일을 `AGENTS.md`로 지정한다 (개인 설정, 커밋하지 않음) |

**스킬 링크** (`.claude/skills` → `../.agents/skills`): 스킬 파일은 한 벌이고, Claude Code가 `.claude/skills`만 읽어서 링크로 연결한다. CI(`harness.yml`)가 링크가 맞는지 검사한다. Windows에서는 git이 링크를 일반 파일로 받을 수 있다. Windows에서 Claude Code를 쓰면 개발자 모드를 켜고 `git config core.symlinks true`를 한 뒤, 일반 파일로 받아진 `.claude/skills`를 지우고 `git checkout -- .claude/skills`로 다시 받는다.

**기능 폴더 안내** (`src/features/<feature>/AGENTS.md`): Claude Code는 같은 폴더의 `CLAUDE.md`(`@AGENTS.md`)로, 그 폴더의 파일을 읽을 때 불러온다. Codex는 도구 버전과 실행 위치에 따라 하위 폴더의 AGENTS.md를 자동으로 읽지 않을 수 있다. 그래서 루트 AGENTS.md "작업 방식" 1번에 "작업할 기능 폴더의 AGENTS.md를 먼저 읽는다"를 적어 두었다. 새 feature 폴더에는 두 파일을 함께 만든다 (CI `harness.yml`이 검사한다).

연결 확인: 새 세션에서 "이 저장소의 CRITICAL 규칙을 요약해 줘"라고 물었을 때 시각 판단, 서버 기준 금액, 중복 요청 방지 규칙이 나오면 연결된 것이다. "화면 하나 만들어 줘"처럼 파트 없이 요청했을 때 "어느 파트를 지금 만드실 건가요?"라고 먼저 물으면 AGENTS.md "시작할 때"도 적용된 것이다. Claude Code는 `/memory`로 CLAUDE.md와 AGENTS.md가 함께 로드됐는지 볼 수 있다. 스킬 목록(Claude Code에서는 `/`를 입력해서)에 `review`, `new-feature`, `sync-api`, `design-sync`가 보이면 스킬도 연결된 것이다.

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
- 원본: Stitch 프로젝트에서 처음 내보냈다. **커밋된 뒤에는 저장소의 DESIGN.md가 기준**이다.
- 검사: `npx @google/design.md lint DESIGN.md` (PR마다 CI가 실행). 공통 기반 작업 이후에는 `npm run design:lint`.
- 토큰 생성: `npm run design:tokens` → `src/styles/tokens.css`. 이 파일은 손으로 고치지 않는다. CI가 재생성 결과와 커밋본을 비교한다.

**Stitch에서 디자인을 바꿨을 때**: design-sync 스킬(`.agents/skills/design-sync/SKILL.md`). Stitch에서는 시각 디자인만 가져오고, Stitch 설명 글과 화면 코드가 다르면 화면 코드를 따른다 (ADR-011).

**코드에서 새 토큰이 필요할 때**: DESIGN.md를 먼저 PR로 바꾸고, 필요하면 Stitch에도 반영(import)한다. 코드에 임의 값을 먼저 쓰지 않는다.

## 5. 작업 분담 (각자 화면을 나눠 만들 때)

**순서**
1. 하네스와 프로젝트 뼈대(PR #1)가 `develop`에 머지되면 바로 분담을 시작한다.
2. feature 단위로 담당자를 정한다 (예: event, order·payment, auth·product, chat). 정해지면 `.github/CODEOWNERS`에 `/src/features/<feature>/ @담당자`를 추가한다. 공통 기반 작업(`docs/FOUNDATION.md` 2~7)을 맡을 기반 담당도 한 명 정한다. 견본 `features/auth`(FOUNDATION 8)는 auth 담당자의 첫 작업이다.
3. 각 담당자는 **계약 먼저**(`ARCHITECTURE.md` 3-5): schema(값의 모양), `index.js` export 시그니처, MSW 핸들러를 먼저 PR로 올리고, 이 feature를 쓰는 담당자가 확인한 뒤 구현한다.

**분담 표** (담당이 정해지면 팀이 이 표와 그 기능 폴더 `AGENTS.md`의 "담당자"를 고친다. 기능의 진행 상태는 이 표가 아니라 그 폴더 `AGENTS.md`의 "상태"에 적는다. 그래야 담당자가 자기 기능 PR 안에서 상태를 고칠 수 있다)

| 파트 | 담당 | 고칠 수 있는 파일과 상태 |
|---|---|---|
| `auth` (견본) | 미정 | `src/features/auth/AGENTS.md` |
| `event` | 미정 | `src/features/event/AGENTS.md` |
| `order` | 미정 | `src/features/order/AGENTS.md` |
| `payment` | 미정 | `src/features/payment/AGENTS.md` |
| `product` | 미정 | `src/features/product/AGENTS.md` |
| `chat` | 미정 | `src/features/chat/AGENTS.md` |
| 공용 영역 | 누구나 (별도 PR) | `AGENTS.md` "작업 분담". 공통 기반 진행 상황은 `docs/FOUNDATION.md` |

**공통 기반이 아직 없을 때** (분담과 기반 작업이 동시에 진행되므로)
- 필요한 공용 코드(`shared/api/http.js`, `shared/lib/server-time.js`, `shared/ui` 컴포넌트 등)가 없으면 **feature 안에 임시로 만들지 않는다.** 사람마다 다른 것이 생겨 나중에 합칠 수 없다.
- 먼저 열린 `feature-shared-*` PR이 있는지 본다. 없으면 기반 담당에게 요청하거나, `docs/FOUNDATION.md`에 정해진 파일 이름과 시그니처로 직접 `feature-shared-*` PR을 연다.
- 기다리는 동안에는 공용 코드가 필요 없는 일부터 한다: 계약(schema, `index.js`), `model/`의 순수 함수, 페이지와 컴포넌트의 구조와 props/emits.
- 디자인 토큰(`src/styles/tokens.css`, `docs/FOUNDATION.md` 3)이 들어오기 전에는 화면에 색, 글꼴, 간격 값을 넣지 않고 구조와 동작만 만든다. DESIGN.md의 문구 규칙과 컴포넌트 상태는 지금부터 따른다.

**자기 파트와 공용 영역**: 경계와 바꾸는 방법은 `AGENTS.md` "작업 분담"이 원본이다 (원칙 7). 여기에는 그 표에 없는 것만 적는다.
- 새 페이지가 필요하면 `src/pages/<이름>Page.vue`를 기능 PR에서 만들고, 그 파트 `AGENTS.md`의 "고칠 수 있는 파일"에 추가한다.
- `shared/ui`에 필요한 컴포넌트가 없으면 feature 안에서 비슷한 것을 만들지 말고, DESIGN.md에 정의가 있는지 확인한 뒤 `shared/ui` 추가 PR을 먼저 연다. DESIGN.md에도 없으면 DESIGN.md부터 바꾼다.

**브랜치와 PR**
- 브랜치: `feature-<feature>-<작업>` (예: `feature-event-countdown`), 공용 영역은 `feature-shared-<작업>`.
- PR은 작게: 계약 PR → 구현 PR. 화면 PR에는 스크린샷.

## 6. 공용 훅

각 도구의 프로젝트 설정이 `node scripts/hooks/run.mjs <claude|codex>`를 호출한다. 명령을 실행할 환경에 Node 26, npm, Git이 필요하다. 검사 규칙은 공용 코드에 두고, 설정 파일에서는 실행 시점과 대상 도구만 지정한다.

| 시점 | Claude Code | Codex | 동작 |
|---|---|---|---|
| 세션 시작 | `SessionStart` | `SessionStart` | `consistency.mjs`가 팀 컨텍스트 지도를 전달한다 |
| 셸 명령 실행 전 | `PreToolUse` (Bash) | `PreToolUse` (Bash) | `block-dangerous.mjs`가 `AGENTS.md`의 금지 명령 패턴을 확인하고 거부한다 |
| 편집 직후 | `PostToolUse` (Edit·Write) | `PostToolUse` (apply_patch) | 일관성, 토큰 밖 값, 파트 경계를 확인한다. 수정 내용은 유지하고 오류와 경고를 도구에 돌려준다 |
| 응답 종료 전 | `Stop` | `Stop` | 커밋하지 않은 변경을 다시 검사하고 `src/` 변경이 있으면 `verify.mjs`로 검증한다 |

- Codex는 패치에서 추가·수정·삭제·이동 경로를 모두 읽는다.
- 종료 시 의존성이 설치되어 있으면 `package.json`에 등록된 `lint`, `test`만 실행한다. 오류가 있으면 한 번만 수정을 요청한다. 경고만으로는 작업을 연장하지 않는다.
- 훅이 보는 범위는 해당 도구의 이벤트와 미커밋 파일이다. 직접 터미널에서 실행한 명령이나 이미 커밋한 변경을 모두 감시하지 않는다. 작업을 마치기 전에는 `AGENTS.md`의 끝내기 전 명령을 따른다.
- `npm run test -- scripts/hooks/run.test.js scripts/check-consistency.test.js`로 임시 Git 저장소에서 두 설정의 명령과 응답을 검사한다. 실제 연결은 2절의 설정을 확인한 뒤 새 세션에서 팀 컨텍스트가 들어오는지 확인한다. [Claude Code](https://code.claude.com/docs/en/hooks) · [Codex](https://developers.openai.com/codex/hooks)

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
| 파트 범위 | 브랜치 `feature-<파트>-*`에서 파트 밖 파일, `feature-shared-*`에서 기능 코드 (공용 훅과 `--changed`에서만) | 경고 |

- 오류는 문서에 정해진 규칙을 확실히 어긴 것이라 CI가 실패한다. 경고는 화면끼리 어긋날 가능성이 큰 것이라 CI는 통과한다. 고치거나, 일부러라면 PR에 이유를 적는다.
- 화면 기준은 DESIGN.md front matter의 `components`에서 읽는다. DESIGN.md가 바뀌면(design-sync 스킬) 검사 기준도 함께 바뀐다.
- 팀 컨텍스트 지도(`npm run consistency:context`)는 공용 코드, 파트별 공개 API와 컴포넌트 props·emits, 페이지와 조합한 파트, 화면 기준, 여러 곳에서 따로 그리는 같은 모양을 코드에서 뽑아 보여 준다. 세션 시작 때 지도가 없으면 이 명령으로 확인한다.
- 규칙을 바꾸려면 `scripts/consistency/rules.mjs`와 옆의 테스트(`rules.test.js`)를 함께 고치는 `feature-shared-*` PR을 연다. 경고가 반복해서 무시되면 오류로 올리고(3절), 같은 규칙을 ESLint가 맡게 되면(`docs/FOUNDATION.md` 2) 여기서 지운다.
