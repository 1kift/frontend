# 하네스 운영 가이드 (사람용)

이 저장소의 "하네스"는 AI 코딩 도구와 사람이 같은 규칙으로 일하게 만드는 파일과 장치의 묶음이다. 목적은 팀원이 각자 다른 화면을 만들어도 **폴더 구조, 주고받는 데이터·props 모양, 화면 디자인**이 하나로 맞춰지게 하는 것이다. 이 문서는 그 구성, 도구별 연결 방법, 작업 분담, 규칙을 바꾸는 절차를 설명한다.

## 1. 구성

| 계층 | 파일 | 누가 읽나 | 커밋 |
|---|---|---|---|
| 팀 규칙 (원본) | `AGENTS.md` | 모든 AI 도구, 사람 | O |
| 디자인 원본 | `DESIGN.md` | 모든 AI 도구, 사람, 토큰 생성 CLI | O |
| 구조·계약 | `docs/ARCHITECTURE.md` (feature 템플릿, 주고받는 값의 모양) | 모든 AI 도구, 사람 | O |
| 상세 문서 | 그 밖의 `docs/*.md`, `docs/workflows/*.md` | 필요할 때 펼쳐 읽음 (AGENTS.md 문서 지도) | O |
| 결정과 미정 | `docs/ADR.md`(정한 것), `docs/PRD.md` "미정"(아직 안 정한 것) | 모든 AI 도구, 사람 | O |
| 기능 안내 | `src/features/<feature>/AGENTS.md` (+ Claude Code용 `CLAUDE.md`: `@AGENTS.md` 한 줄) | 그 폴더에서 일하는 AI 도구, 사람 | O |
| 견본 코드 | 지금은 `features/payment`·`features/order`, 나중에 `features/auth` (auth 담당자의 첫 작업) | AI가 따라 할 실제 예시 | O |
| Claude Code 어댑터 | `CLAUDE.md`, `.claude/settings.json`, `.claude/hooks/`, `.claude/skills/` | Claude Code | O |
| 강제 장치 | `.github/workflows/`, `scripts/check-consistency.mjs`(일관성 검사, 8절), (공통 기반 작업 이후) ESLint, lefthook | 도구와 무관 | O |
| 개인 설정 | `.claude/settings.local.json`, `~/.claude/`, `~/.codex/` 등 | 본인만 | X |

원칙:
1. **규칙은 AGENTS.md 한 곳에만 쓴다.** CLAUDE.md나 다른 도구 설정에 규칙을 복사하지 않는다. 복사본은 반드시 어긋난다.
2. **기계로 검사할 수 있는 규칙은 장치로 강제한다.** 문서는 이유를 설명하고, lint·git hook·CI가 막는다. 팀원마다 AI 도구가 달라서 Claude hooks는 Claude 사용자에게만 걸린다. 최종 방어선은 git hook과 CI다.
3. **AGENTS.md는 150줄 이하로 유지한다.** 모든 작업에 적용되는 규칙만 둔다. 특정 작업에만 필요한 내용은 `docs/`로 옮기고 문서 지도에 연결한다.
4. **문서보다 견본 코드가 강하다.** AI는 저장소에 있는 코드를 따라 쓴다. 그래서 `shared/ui`와 견본 feature(`features/auth`)를 되도록 일찍 만들고, 견본이 생긴 뒤에는 새 feature를 견본을 복사해서 시작한다.
5. **개인 취향은 개인 설정에 둔다.** 응답 언어, 모델, 상태 표시줄 같은 것은 커밋하지 않는다.
6. **결정은 개인 설정이 아니라 저장소에 남긴다** (ADR-012). 취향과 달리 결정은 팀 모두의 AI가 알아야 한다. 대화나 개인 AI 메모리에서 정한 것은 그 자리에서 `docs/ADR.md`, `docs/PRD.md` "미정", 기능 폴더 `AGENTS.md` 중 맞는 곳에 옮긴다.

## 2. 도구별 연결

| 도구 | AGENTS.md를 읽는 방법 | 추가로 할 일 |
|---|---|---|
| Claude Code | `CLAUDE.md`가 `@AGENTS.md`를 import한다 (CLAUDE.md가 있으면 AGENTS.md를 따로 읽지 않으므로 import가 필요하다) | 없음. `.claude/settings.json`의 권한·hook과 `/review` 스킬이 자동 적용된다 |
| Codex CLI | 저장소 루트의 `AGENTS.md`를 자동으로 읽는다 | 없음. 리뷰는 "docs/workflows/review.md 기준으로 리뷰해 줘"처럼 문서를 지정해서 요청한다 |
| Cursor | 저장소 루트의 `AGENTS.md`를 읽는다 | 없음. `.cursor/rules`에 규칙을 복사하지 않는다 |
| Gemini CLI 등 | 기본 컨텍스트 파일 이름이 다를 수 있다 | 각 도구 설정에서 컨텍스트 파일을 `AGENTS.md`로 지정한다 (개인 설정, 커밋하지 않음) |

**기능 폴더 안내** (`src/features/<feature>/AGENTS.md`): Claude Code는 같은 폴더의 `CLAUDE.md`(`@AGENTS.md`)로, 그 폴더의 파일을 읽을 때 불러온다. Codex·Cursor 등은 도구 버전과 실행 위치에 따라 하위 폴더의 AGENTS.md를 자동으로 읽지 않을 수 있다. 그래서 루트 AGENTS.md "작업 방식" 1번에 "작업할 기능 폴더의 AGENTS.md를 먼저 읽는다"를 적어 두었다. 새 feature 폴더에는 두 파일을 함께 만든다 (CI `harness.yml`이 검사한다).

연결 확인: 새 세션에서 "이 저장소의 CRITICAL 규칙을 요약해 줘"라고 물었을 때 시각 판단, 서버 기준 금액, 중복 요청 방지 규칙이 나오면 연결된 것이다. "화면 하나 만들어 줘"처럼 파트 없이 요청했을 때 "어느 파트를 지금 만드실 건가요?"라고 먼저 물으면 AGENTS.md "시작할 때"도 적용된 것이다. Claude Code는 `/memory`로 CLAUDE.md와 AGENTS.md가 함께 로드됐는지 볼 수 있다.

## 3. 규칙을 바꾸는 절차

1. **언제 규칙을 추가하나**: AI나 사람이 같은 실수를 두 번 하면 규칙 후보다. 한 번 실수는 리뷰 코멘트로 끝낸다.
2. **어디에 넣나** (위에서부터 검토):
   1. lint 규칙이나 CI 검사로 막을 수 있으면 → 장치로 만든다 (AGENTS.md에는 한 줄로 이유만).
   2. 모든 작업에 적용되면 → `AGENTS.md`의 CRITICAL 또는 해당 절.
   3. 특정 작업(UI, API, 결제 등)에만 적용되면 → 해당 `docs/` 문서 또는 `DESIGN.md`.
3. **어떻게 쓰나**: "X 하지 마라. 이유: Y" 형식. "조심해라", "적절히" 같은 표현은 쓰지 않는다.
4. **PR**: 브랜치 `feature-shared-<내용>`, 커밋 `[docs] ...`. 하네스 파일은 `.github/CODEOWNERS`의 담당자 리뷰를 받는다. PR 본문에 "어떤 실수를 막으려는 규칙인지"를 적는다.
5. **정리**: 분기마다 한 번 AGENTS.md를 훑어 더 이상 필요 없는 규칙, 장치로 옮겨진 규칙을 지운다.

## 4. DESIGN.md 관리

- 형식: Google Stitch의 공개 스펙 `@google/design.md` (alpha). YAML front matter의 토큰이 기준값이고, 본문 `##` 섹션은 스펙(0.4.0)의 순서(Overview(Brand & Style) → Colors → Typography → Layout → Elevation & Depth → Shapes → Components → Do's and Don'ts)를 따르고, Kift가 추가한 Voice & Content Strategy는 Components 앞에 둔다.
- 원본: Stitch 프로젝트에서 처음 내보냈다. **커밋된 뒤에는 저장소의 DESIGN.md가 기준**이다.
- 검사: `npx @google/design.md lint DESIGN.md` (PR마다 CI가 실행). 공통 기반 작업 이후에는 `npm run design:lint`.
- 토큰 생성: `npm run design:tokens` → `src/styles/tokens.css`. 이 파일은 손으로 고치지 않는다. CI가 재생성 결과와 커밋본을 비교한다.

**Stitch에서 디자인을 바꿨을 때**: `docs/workflows/design-sync.md` (Claude Code는 `/design-sync`). Stitch에서는 시각 디자인만 가져오고, Stitch 설명 글과 화면 코드가 다르면 화면 코드를 따른다 (ADR-011).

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
| 공용 영역 | 누구나 (별도 PR) | 아래 "자기 파트와 공용 영역". 공통 기반 진행 상황은 `docs/FOUNDATION.md` |

**공통 기반이 아직 없을 때** (분담과 기반 작업이 동시에 진행되므로)
- 필요한 공용 코드(`shared/api/http.js`, `shared/lib/server-time.js`, `shared/ui` 컴포넌트 등)가 없으면 **feature 안에 임시로 만들지 않는다.** 사람마다 다른 것이 생겨 나중에 합칠 수 없다.
- 먼저 열린 `feature-shared-*` PR이 있는지 본다. 없으면 기반 담당에게 요청하거나, `docs/FOUNDATION.md`에 정해진 파일 이름과 시그니처로 직접 `feature-shared-*` PR을 연다.
- 기다리는 동안에는 공용 코드가 필요 없는 일부터 한다: 계약(schema, `index.js`), `model/`의 순수 함수, 페이지와 컴포넌트의 구조와 props/emits.
- 디자인 토큰(`src/styles/tokens.css`, `docs/FOUNDATION.md` 3)이 들어오기 전에는 화면에 색, 글꼴, 간격 값을 넣지 않고 구조와 동작만 만든다. DESIGN.md의 문구 규칙과 컴포넌트 상태는 지금부터 따른다.

**자기 파트와 공용 영역** (AGENTS.md CRITICAL: 기능 작업에서 자기 파트 밖의 파일을 고치지 않는다)
| 영역 | 경로 | 바꾸는 방법 |
|---|---|---|
| 자기 파트 | 그 기능 폴더 `AGENTS.md`의 "고칠 수 있는 파일": `src/features/<내 파트>/`, 내 파트의 페이지, `src/mocks/handlers/<내 파트>.js` | 담당자가 기능 PR에서 자유롭게 |
| 등록 한 줄 | `src/app/router/routes.js`, `src/app/router/dev-routes.js`(개발 모드 전용 화면, ADR-015), `src/mocks/handlers/index.js` | 내 페이지·내 핸들러를 등록하는 줄만 기능 PR에 넣는다. 다른 줄을 바꾸는 것은 공용 영역 |
| 다른 파트 | 다른 기능 폴더와 그 파트의 페이지·가짜 응답 | 고치지 않는다. 필요한 것을 그 담당자에게 요청한다 |
| 공용 영역 | 위가 아닌 모든 파일 (`src/shared/`, `src/app/`, `src/styles/`, `DESIGN.md`, `AGENTS.md`, `docs/`, `.claude/`, `.github/`, `scripts/`, `package.json`, `src/pages/NotFoundPage.vue` 등) | 누구나 고칠 수 있다. **기능 PR에 섞지 않고** `develop`에서 만든 `feature-shared-*` 별도 PR로. API 문서 맞추기는 `docs/workflows/sync-api.md` |

- 새 페이지가 필요하면 `src/pages/<이름>Page.vue`를 기능 PR에서 만들고, 그 파트 `AGENTS.md`의 "고칠 수 있는 파일"에 추가한다.
- `shared/ui`에 필요한 컴포넌트가 없으면 feature 안에서 비슷한 것을 만들지 말고, DESIGN.md에 정의가 있는지 확인한 뒤 `shared/ui` 추가 PR을 먼저 연다. DESIGN.md에도 없으면 DESIGN.md부터 바꾼다.
- 다른 feature의 `index.js`가 바뀌는 PR(계약 변경)은 PR 템플릿에 표시하고 그 feature를 쓰는 담당자를 리뷰어로 지정한다.

**브랜치와 PR**
- 브랜치: `feature-<feature>-<작업>` (예: `feature-event-countdown`), 공용 영역은 `feature-shared-<작업>`.
- PR은 작게: 계약 PR → 구현 PR. 화면 PR에는 스크린샷.

## 6. Claude Code 전용 장치

| 파일 | 하는 일 |
|---|---|
| `.claude/settings.json` `permissions` | 자주 쓰는 안전한 명령(`npm run`, `git status` 등)은 묻지 않고, 위험한 명령(`rm -rf`, `git push --force`, `git reset --hard`, `git clean -f`)은 거부 |
| `.claude/hooks/block-dangerous.sh` (PreToolUse) | Bash 명령에 위험 패턴이 있으면 exit 2로 차단. `bash -c "..."`처럼 권한 규칙을 우회하는 형태도 잡는다 |
| `.claude/hooks/verify.sh` (Stop) | `src/`가 바뀐 상태로 작업을 끝내려 하면 `lint`, `test` 중 `package.json`에 있는 것을 돌리고, 실패하면 Claude에게 고치라고 한 번 돌려보낸다 (무한 반복 방지로 두 번째에는 통과). `package.json`이나 `node_modules`가 없으면 건너뛴다 |
| `.claude/hooks/consistency.mjs` (SessionStart, PostToolUse, Stop) | 일관성 검사(8절)를 Claude가 일하는 자리에 연결한다. 세션 시작 때 팀 컨텍스트 지도를 넣는다. Edit·Write 뒤에 그 파일을 검사해 오류면 고치라고 돌려보내고, 경고는 참고로 붙인다. 지금 브랜치의 파트 밖 파일이면 세션마다 파일당 한 번 알린다. 끝낼 때 커밋 안 한 `src/` 변경을 다른 화면과 비교해, 오류면 한 번 돌려보내고 경고는 사람에게 보여 준다. 검사 장치가 없는 브랜치에서는 건너뛴다 |
| `.claude/skills/review` | `/review`: 리뷰 체크리스트 (`docs/workflows/review.md`) |
| `.claude/skills/new-feature`, `sync-api`, `design-sync` | `/new-feature`, `/sync-api`, `/design-sync`: `docs/workflows/`의 같은 이름 문서를 따르게 하는 얇은 연결. 절차는 문서에만 쓴다 |

개인 권한 추가는 `.claude/settings.local.json`에 한다 (`.gitignore` 대상).

## 7. 백엔드와의 계약

- 프론트가 기대하는 API는 `docs/API.md`에 있다. 기준 커밋을 문서 맨 위에 적는다.
- 백엔드 PR이 머지되면 `docs/workflows/sync-api.md`로 문서를 맞춘다 (Claude Code는 `/sync-api`). 새 기능을 시작하기 전에도 한 번 맞춘다.
- 백엔드에 없거나 다른 API는 `docs/API.md`의 "백엔드 협의 필요" 표에 추가하고 백엔드 팀에 공유한다. 추측해서 프론트 코드에 박지 않는다.
- 백엔드 저장소에도 같은 하네스 패턴(AGENTS.md 단일 원본)을 적용하는 것은 후속 과제다.

## 8. 일관성 검사 (파트끼리 맞물리는지)

각자 다른 파트를 만들어도 한 서비스처럼 보이고 서로 맞물려야 한다. `scripts/check-consistency.mjs`가 그것을 코드에서 확인한다. 어떤 도구를 쓰든 `npm run consistency`로 돌릴 수 있고, CI가 오류를 막는다. Claude Code에서는 hook(6절)이 일하는 그 자리에서 알려 준다.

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
| 파트 범위 | 브랜치 `feature-<파트>-*`에서 파트 밖 파일, `feature-shared-*`에서 기능 코드 (Claude hook과 `--changed`에서만) | 경고 |

- 오류는 문서에 정해진 규칙을 확실히 어긴 것이라 CI가 실패한다. 경고는 화면끼리 어긋날 가능성이 큰 것이라 CI는 통과한다. 고치거나, 일부러라면 PR에 이유를 적는다.
- 화면 기준은 DESIGN.md front matter의 `components`에서 읽는다. DESIGN.md가 바뀌면(`docs/workflows/design-sync.md`) 검사 기준도 함께 바뀐다.
- 팀 컨텍스트 지도(`npm run consistency:context`): 지금 있는 공용 코드, 파트별 공개 API와 컴포넌트 props·emits, 페이지와 조합한 파트, 화면 기준, 여러 곳에서 따로 그리는 같은 모양을 코드에서 뽑아 보여 준다. 다른 파트가 이미 만든 것을 알고 시작하게 하려는 것이다. Claude Code는 세션 시작 때 자동으로 받고, Codex·Cursor에서는 작업 전에 이 명령을 실행하게 한다.
- 규칙을 바꾸려면 `scripts/consistency/rules.mjs`와 옆의 테스트(`rules.test.js`)를 함께 고치는 `feature-shared-*` PR을 연다. 경고가 반복해서 무시되면 오류로 올리고(3절), 같은 규칙을 ESLint가 맡게 되면(`docs/FOUNDATION.md` 2) 여기서 지운다.
