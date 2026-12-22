# 아키텍처

> 상태: 확정 (ADR-003). 이 문서가 폴더 구조, 파일 구성, 그리고 각 부분이 **무엇을 주고받는지(계약)**의 기준이다.
> 팀원이 각자 다른 화면(feature)을 동시에 만든다. 누가 어떤 도구로 만들어도 같은 모양으로 나오고 서로 맞물리게 하는 것이 이 문서의 목적이다.

## 1. 전체 구조
```
src/
├── app/                        # 앱 조립 (공용 영역)
│   ├── main.js                 # createApp, provider 등록
│   ├── App.vue                 # 레이아웃 셸 (<AppHeader>, <RouterView>)
│   ├── AppHeader.vue           # 모든 화면 위의 공통 헤더
│   ├── router/index.js         # createRouter
│   ├── router/routes.js        # 라우트 목록. 페이지 1개 = 1줄
│   └── providers/index.js      # pinia, vue-query 설정
├── pages/                      # 라우트 화면 = 컨테이너. 데이터를 가져와 feature 컴포넌트에 넘긴다
│   └── <Name>Page.vue          # 예: EventListPage.vue, CheckoutPage.vue
├── features/                   # 도메인 기능. 담당자가 나눠 맡는 단위
│   └── <feature>/              # event, order, payment, product, auth, chat, admin
├── shared/                     # 도메인을 모르는 공용 코드 (공용 영역)
│   ├── api/                    # http.js, envelope.js, errors.js
│   ├── ui/                     # 디자인 시스템 컴포넌트 (DESIGN.md Components와 1:1)
│   ├── lib/                    # server-time.js, format.js, retry.js
│   └── config/env.js           # import.meta.env 읽기는 여기서만
├── mocks/
│   ├── handlers/<feature>.js   # feature별 MSW 핸들러 (feature 담당자 소유)
│   └── server.js
└── styles/
    ├── tokens.css              # DESIGN.md에서 생성. 손으로 고치지 않는다
    └── main.css
```
- 아직 파일이 없는 폴더에는 `.gitkeep`을 둔다. 첫 파일을 넣을 때 지운다.

### 의존 방향
```
app → pages → features → shared
```
- 반대 방향 import 금지. `shared`는 `features`를 모른다.
- 다른 feature는 그 feature의 `index.js`로만 import한다.
- 지금은 일관성 검사(`npm run consistency`, `docs/HARNESS.md` 8절)가 CI에서 막는다. 공통 기반 작업에서 ESLint가 맡게 되면 옮긴다 (`docs/FOUNDATION.md` 2). 문서와 검사가 다르면 검사를 문서에 맞게 고친다.

## 2. feature 파일 템플릿 (모든 feature가 같은 모양)
새 feature는 아래 구성과 이름을 그대로 쓴다. 필요 없는 파일은 만들지 않지만, **만든다면 이 위치와 이 이름**이다. 기준 구현인 `features/auth`를 본보기로 복사해서 시작한다. 본보기 feature는 이 문장에만 적고 다른 문서는 여기를 가리킨다. 시작 순서는 new-feature 스킬(`.agents/skills/new-feature/SKILL.md`).

```
features/<feature>/
├── api/
│   ├── <feature>.schema.js     # zod 스키마 + 도메인 타입 (백엔드 응답 → 도메인 타입 변환 포함)
│   ├── <feature>.api.js        # 엔드포인트 호출 함수 (shared/api/http.js만 사용)
│   └── <feature>.queries.js    # vue-query 훅과 쿼리 키 (use<Name>Query, use<Name>Mutation)
├── model/
│   └── <feature>.model.js      # 순수 함수와 상수 (시각은 now 인자로)
├── composables/
│   └── use<Name>.js            # 화면 로직 (model + queries + 반응형 상태)
├── components/
│   └── <Feature><Name>.vue     # 표시 컴포넌트. feature 이름을 접두사로 (EventCard, EventCountdown)
├── index.js                    # 공개 API. 바깥은 이것만 쓴다
├── AGENTS.md                   # 이 기능의 사정: 고칠 수 있는 파일, 상태, 공개하는 것, 쓰는 API, 주의할 점 (필수)
└── CLAUDE.md                   # `@AGENTS.md` 한 줄. Claude Code가 기능 안내를 불러오게 한다 (필수)
```
- 테스트: 대상 파일 옆 `<파일명>.test.js`.
- MSW 핸들러: `src/mocks/handlers/<feature>.js`.
- 파일 이름: `.vue`는 PascalCase, `.js`는 위 규칙(`<feature>.<역할>.js`, `use<Name>.js`).
- 기능 폴더 `AGENTS.md`: 맨 위 표에 `고칠 수 있는 파일`, `상태`, `쓰는 곳`, `쓰는 백엔드 API`, `가짜 응답`을 두고, 그 아래 `## 공개하는 것`(공개 API가 있으면), `## 주의할 점`을 둔다.
  - "고칠 수 있는 파일"에는 이 파트의 페이지와 예외만 적는다. 기능 폴더, `src/mocks/handlers/<feature>.js`, 등록 줄은 모든 파트가 같아서 루트 `AGENTS.md` "작업 분담"에만 있다. 훅과 일관성 검사가 이 항목에서 페이지를 읽는다.
  - 담당자는 적지 않는다. `docs/HARNESS.md` 5절 분담 표가 원본이다.
  - "공개하는 것" 표에는 `index.js` export를 하나씩 적는다. 일관성 검사가 양쪽이 맞는지 본다.

### 레이어별 역할
| 위치 | 하는 일 | 하지 않는 일 |
|---|---|---|
| `pages/` | 라우트 파라미터 읽기, queries·composables 호출, 결과를 컴포넌트 props로 전달, 페이지 단위 로딩·에러 | 백엔드 응답 가공, 금액·상태 계산 |
| `api/<feature>.schema.js` | 백엔드 응답 검증, 도메인 타입으로 변환 (시각 → epoch ms 등) | 화면 로직 |
| `api/<feature>.api.js` | 엔드포인트 호출 | 캐시, 상태 |
| `api/<feature>.queries.js` | 캐시, 폴링, 무효화 | 응답 가공 (schema가 함) |
| `model/` | 순수 계산 (`getEventPhase(event, now)`) | `Date.now()`, 네트워크, Vue 반응형 |
| `composables/` | model + queries + 반응형 상태 조합 | 스타일, DOM |
| `components/` | props로 받아 그리기, 사용자 행동을 emit | fetch, store·query 직접 사용, 금액·재고 판단 |
| `shared/ui` | 도메인 모르는 디자인 시스템 컴포넌트 | 도메인 용어, API |

## 3. 계약: 무엇을 주고받는가
각자 만든 부분이 맞물리려면 **주고받는 값의 모양**이 같아야 한다. 아래가 팀 공통 계약이다.

### 3-1. 데이터 계약 (백엔드 → 프론트)
- 백엔드 응답 원형은 `api/<feature>.schema.js` 밖으로 나가지 않는다. 바깥에는 schema가 변환한 **도메인 타입**(우리 앱이 쓰는 값의 모양)만 나간다.
- 도메인 타입 표기 규칙:

| 값 | 타입 | 규칙 |
|---|---|---|
| 금액 | `number` | 원 단위 정수. 표시할 때만 `formatKrw()` |
| 수량 | `number` | 정수 |
| 시각 | `number` | epoch ms. 백엔드 `LocalDateTime`은 schema에서 Asia/Seoul로 해석해 변환. 비교는 `serverNow()`와 |
| ID | `string` | UUID(`eventId`, `orderNo`)나 code(상품) 그대로. 백엔드가 숫자 ID를 요구하는 곳(`docs/API.md` 협의 필요 3)은 schema·api 파일 안에서만 다루고 바깥에 내보내지 않는다 |
| 상태 | 문자열 상수 | `model/`에 `export const EVENT_PHASE = Object.freeze({ SCHEDULED: 'scheduled', OPEN: 'open', ALL_RESERVED: 'allReserved', SOLD_OUT: 'soldOut', CLOSED: 'closed' })`처럼 정의하고, 코드에 `'open'` 같은 문자열을 직접 쓰지 않는다 (화면용 상태는 model에서 계산) |
| 목록 | 배열 또는 페이지 | 페이지는 `{ items: [...], page: 숫자, hasNext: 불리언 }` (백엔드 `PageResponse` 변환) |

- 값의 모양은 `<feature>.schema.js`의 zod 스키마 한 곳에서만 정한다. 다른 파일에서 같은 모양을 다시 정의하지 않는다. 편집기 자동완성이 필요하면 schema 파일에 JSDoc `@typedef`를 둘 수 있다.
- 다른 feature의 상수나 스키마가 필요하면 그 feature `index.js`에서 가져온다 (예: order가 `EVENT_PHASE`를 `@/features/event`에서 import).

### 3-2. 에러 계약
- 모든 API 실패는 `ApiError { code, status, message, fieldErrors, data }` 하나로 온다 (`shared/api/errors.js`). `data`는 실패 응답에도 값이 함께 오는 API에서만 쓴다: `request`에 `errorDataSchema`를 넘기면 변환한 값이 담기고, 그 밖에는 `null`이다.
- 화면에 보여 줄 문구는 feature가 `code`별로 정한다. 컴포넌트에는 이미 정해진 문구(`errorMessage: string | null`)만 넘긴다.
- 폼 필드 에러는 `fieldErrors`를 `Record<필드명, 문구>`로 바꿔 넘긴다.

### 3-3. 컴포넌트 계약 (props와 emits)
- 표시 컴포넌트는 **props로 받고 emits로 알린다.** 컴포넌트 안에서 데이터를 가져오지 않는다.
- props는 **객체 문법**으로 선언하고 모든 prop에 `type`과 `required`(또는 `default`)를 적는다. 잘못된 값이 들어오면 개발 중 Vue가 콘솔에 경고한다. 값이 정해진 prop(상태 등)은 `validator`로 허용값을 검사한다. 백엔드 응답 원형을 그대로 넘기지 않는다.
- emits는 `defineEmits([...])`에 모두 적는다.

```vue
<script setup>
const props = defineProps({
  price: { type: Number, required: true },
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null },
})
const emit = defineEmits(['submit'])
</script>
```
- 공통 prop 이름 (같은 의미면 이 이름만 쓴다):

| prop | `type` | 의미 |
|---|---|---|
| `loading` | `Boolean` (기본 `false`) | 요청 중. 버튼이면 비활성 + 요청 중 표시 |
| `disabled` | `Boolean` (기본 `false`) | 사용자가 누를 수 없음 |
| `errorMessage` | `String` (기본 `null`) | 보여 줄 오류 문구 |
| `now` | `Number` | 서버 기준 현재 시각 (카운트다운처럼 시각에 따라 그리는 컴포넌트) |
| `modelValue` | 값에 맞는 `type` | 입력 컴포넌트 (`v-model`) |

- 공통 emit 이름: `update:modelValue`, `submit`, `select`, `retry`, `close`. 이벤트 이름은 동사 원형 camelCase.
- `shared/ui` 컴포넌트의 variant, size 이름은 DESIGN.md Components 정의를 그대로 따른다.

### 3-4. feature 공개 API 계약 (`index.js`)
- `index.js`가 export하는 것: 상수(상태 값 등), queries 훅, composables, 페이지에서 쓸 컴포넌트.
- export하지 않는 것: `*.api.js` 함수, schema 원형, 내부 전용 컴포넌트.
- `index.js`를 바꾸는 것은 **계약 변경**이다. 이 feature를 쓰는 다른 담당자에게 PR로 알린다 (PR 템플릿 체크 항목).

### 3-5. 계약 먼저 (feature를 시작할 때)
1. 첫 PR(초안 가능)에 **계약만** 올린다: `<feature>.schema.js`(값의 모양), `index.js`의 export 목록, `mocks/handlers/<feature>.js`.
2. 이 feature를 쓸 담당자(예: event를 쓰는 order 담당)가 확인한다.
3. 그 뒤에 구현을 채운다. 백엔드 API가 없으면 MSW 핸들러로 먼저 만들고 `docs/API.md` "백엔드 협의 필요"에 적는다 (공용 영역이라 별도 PR).

## 4. 상태 관리
| 종류 | 어디에 | 예 |
|---|---|---|
| 서버 데이터 | vue-query 캐시 (`<feature>.queries.js`) | 이벤트 목록, 남은 수량, 내 상품 |
| 클라이언트 전역 상태 | Pinia store (최소한으로) | 로그인 토큰과 사용자 정보, 서버 시각 오프셋 |
| 화면 지역 상태 | 컴포넌트 `ref` / composable | 폼 입력, 모달 열림 |

- 서버 데이터를 Pinia에 복사하지 않는다.
- 쿼리 키는 `[<feature>, <종류>, ...파라미터]` 형태 (예: `['event', 'detail', eventId]`).

## 5. 시간 처리
- `shared/lib/server-time.js`가 서버 시각과 기기 시각의 차이(offset)를 보관하고 `serverNow()`를 제공한다. `Date.now()`는 이 파일에서만 쓴다.
- 오프셋을 얻는 방법은 백엔드 서버 시각 API가 생긴 뒤 확정한다 (`docs/API.md` 협의 필요 4). 그전까지는 오프셋 0.
- 카운트다운은 1초마다 `serverNow()`를 다시 읽어 계산한다 (누적 오차 방지). 페이지나 composable이 `now`를 만들어 컴포넌트에 prop으로 넘긴다.

## 6. API 통신
- 모든 요청은 `shared/api/http.js`를 지난다: base URL, `Authorization: Bearer`, JSON, 타임아웃.
- 응답 처리: HTTP 응답 → envelope 검증 → `success: false`면 `ApiError` → `data`를 feature schema로 검증·변환해서 반환.
- `http.js`는 auth가 등록한 함수로 `401 TOKEN_EXPIRED`를 처리한다. 재발급 후 같은 로그인에서 GET만 한 번 다시 보낸다. 변경 요청은 만료가 임박하면 **보내기 전에** 갱신한다. 이미 보낸 변경 요청은 반복하지 않는다. 재발급 자체도 자동 재시도하지 않는다.
- 갱신할 수 없는 401은 토큰을 지우고 로그인 화면으로 이동한다(돌아올 경로 보존). `handleUnauthorized: false`인 내 정보 조회도 갱신은 시도하되 공개 화면에서 이동하지 않는다. 로그인·재발급·로그아웃은 `auth: false`로 Bearer와 갱신 처리를 모두 끈다.
- 개발 서버는 Vite 프록시로 `/api`를 `localhost:8080`에 넘긴다. 채팅 서버의 `/api/v1/chats`, `/api/v1/admin/chats`, `/ws/chat`은 `127.0.0.1:8081`로 넘긴다.

## 7. 결제 흐름
화면이 어떤 순서로 이어지는지만 적는다. 요청·응답 모양, PortOne 인자 변환, 백엔드와 협의 중인 것은 `docs/API.md`가 원본이다 ("엔드포인트", "결제 요청 값 변환", 협의 3·6·12·14).
```
구매 버튼 → POST /orders → orderNo
         → /checkout/:orderNo?expiresAt=<결제 마감 epoch ms>
         → POST /payments → 결제 준비 값
         → PortOne.requestPayment(결제 준비 값 그대로 + redirectUrl)
         → PC: 응답으로 결과 / 모바일: redirectUrl?paymentId=…로 이동
         → /payments/result?paymentId=… → POST /payments/complete (서버가 PortOne에 확인) → 결과 화면
```
- PortOne SDK는 `features/payment` 안에서만 import한다.
- 주문 만료(생성 후 1분) 이후에는 결제 요청을 보내지 않는다.
- 체크아웃 주소는 `/checkout/:orderNo?expiresAt=<결제 마감 epoch ms>`다. 주문을 만든 화면이 주문 응답의 `expiredAt`을, 없으면 `serverNow() + 1분`을 넘긴다 (`docs/API.md` 협의 필요 12, ADR-013). 내 상품에서는 `expiresAt` 없이 들어온다. 체크아웃은 주소의 값을 읽지 않고 결제 전 확인(`GET /orders/{orderNo}/checkout`)이 준 마감 시각만 쓴다 (ADR-022).
- 결제 완료는 결과 화면이 서버 확인(`/payments/complete`)이 `PAID`라고 할 때만 보여 준다 (`docs/API.md` 협의 필요 6). 주소에 붙은 PortOne `code`·`message`는 사용자가 바꿀 수 있어서 쓰지 않는다.

## 8. 채팅
- `features/chat`이 `@stomp/stompjs`로 `/ws/chat`에 연결, `/topic/chat`·`/topic/chat/events`·`/user/queue/errors` 구독, `/app/chat/send` 발행. 화면과 연결 규칙은 ADR-021.
- 연결 코드는 `api/chat.api.js`의 `connectChat`에 있다. 받은 것은 schema로 바꿔서 콜백으로 넘기고, 다시 연결하는 시점은 `composables/useChatRoom.js`가 정한다.
- 연결할 때마다 구독을 먼저 하고 최근 내역을 불러온다. 그사이 온 것은 보관했다가 내역 위에 다시 반영한다. 그래서 놓치거나 두 번 보이는 메시지가 없고, 끊긴 동안 숨긴 채팅도 사라진다.
- 채팅 서버 에러 형식(`{ code, message }`)은 `features/chat/api`에서 `ApiError`로 바꾼다.

## 9. 테스트 전략
| 대상 | 방법 | 환경 |
|---|---|---|
| `shared/lib`, `model/` | 입력·출력 단위 테스트, `now` 고정 | node |
| `api/` (schema, api, queries) | MSW로 백엔드 응답 흉내, 변환·에러 검증 | node |
| `composables/` | `vi.useFakeTimers()` + MSW | jsdom |
| `components/` | Vue Test Utils로 props 넣고 렌더, emit 확인 | jsdom |

- 실제 백엔드, PortOne, WebSocket 서버에 연결하지 않는다. 채팅은 `src/mocks/handlers/chat.js`의 가짜 STOMP 서버를 쓴다.
- 시간 의존 테스트는 가짜 타이머를 쓴다.
