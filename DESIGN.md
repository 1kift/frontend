---
name: Midnight Arcade Carnival
colors:
  surface: '#11131c'
  surface-dim: '#11131c'
  surface-bright: '#373943'
  surface-container-lowest: '#0c0e17'
  surface-container-low: '#191b25'
  surface-container: '#1d1f29'
  surface-container-high: '#282933'
  surface-container-highest: '#32343e'
  on-surface: '#e1e1ef'
  on-surface-variant: '#e5beb5'
  inverse-surface: '#e1e1ef'
  inverse-on-surface: '#2e303a'
  outline: '#ac8981'
  outline-variant: '#5c403a'
  surface-tint: '#ffb4a4'
  primary: '#ffb4a4'
  on-primary: '#640e00'
  primary-container: '#ff5633'
  on-primary-container: '#570b00'
  inverse-primary: '#b82200'
  secondary: '#fff0c8'
  on-secondary: '#3b2f00'
  secondary-container: '#fdd000'
  on-secondary-container: '#6e5900'
  tertiary: '#d4bbff'
  on-tertiary: '#41008b'
  tertiary-container: '#a775ff'
  on-tertiary-container: '#38007b'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#ffdad3'
  primary-fixed-dim: '#ffb4a4'
  on-primary-fixed: '#3e0500'
  on-primary-fixed-variant: '#8c1700'
  secondary-fixed: '#ffe07c'
  secondary-fixed-dim: '#ecc200'
  on-secondary-fixed: '#231b00'
  on-secondary-fixed-variant: '#564500'
  tertiary-fixed: '#ebdcff'
  tertiary-fixed-dim: '#d4bbff'
  on-tertiary-fixed: '#270058'
  on-tertiary-fixed-variant: '#5d00c2'
  background: '#11131c'
  on-background: '#e1e1ef'
  surface-variant: '#32343e'
typography:
  display-hero:
    fontFamily: Bricolage Grotesque
    fontSize: 56px
    fontWeight: '800'
    lineHeight: 64px
    letterSpacing: -0.03em
  display-hero-mobile:
    fontFamily: Bricolage Grotesque
    fontSize: 36px
    fontWeight: '800'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Bricolage Grotesque
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Bricolage Grotesque
    fontSize: 26px
    fontWeight: '700'
    lineHeight: 34px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bricolage Grotesque
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '500'
    lineHeight: 28px
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 22px
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-numeric:
    fontFamily: Space Grotesk
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: 0.02em
  label-badge:
    fontFamily: Space Grotesk
    fontSize: 12px
    fontWeight: '700'
    lineHeight: 16px
    letterSpacing: 0.05em
  label-micro:
    fontFamily: Space Grotesk
    fontSize: 10px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.08em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-desktop: 1.5rem
  margin: 1rem
  margin-desktop: 2.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
description: Kift("천원의 행복") 웹 화면의 디자인 기준. Stitch 프로젝트 "천원의 기적 프로젝트"의 디자인 시스템에서 가져왔고, components와 본문의 "Kift" 표시 부분은 저장소에서 추가했다.
components:
  button-primary:
    backgroundColor: '{colors.primary-container}'
    textColor: '{colors.on-primary-container}'
    typography: '{typography.label-numeric}'
    rounded: '{rounded.md}'
    height: 56px
  button-primary-disabled:
    backgroundColor: '{colors.surface-container-highest}'
    textColor: '{colors.on-surface-variant}'
    typography: '{typography.label-numeric}'
    rounded: '{rounded.md}'
    height: 56px
  button-secondary:
    backgroundColor: '{colors.surface-container-high}'
    textColor: '{colors.on-surface}'
    typography: '{typography.label-badge}'
    rounded: '{rounded.DEFAULT}'
    padding: 12px
  card:
    backgroundColor: '{colors.surface-container}'
    textColor: '{colors.on-surface}'
    rounded: '{rounded.md}'
    padding: 24px
  card-inset:
    backgroundColor: '{colors.surface-container-low}'
    textColor: '{colors.on-surface}'
    rounded: '{rounded.md}'
    padding: 16px
  price:
    textColor: '{colors.secondary-container}'
    typography: '{typography.label-numeric}'
  countdown-tile:
    backgroundColor: '{colors.surface-container-low}'
    textColor: '{colors.secondary-container}'
    typography: '{typography.label-numeric}'
    rounded: '{rounded.md}'
  badge:
    backgroundColor: '{colors.tertiary-container}'
    textColor: '{colors.on-tertiary-container}'
    typography: '{typography.label-badge}'
    rounded: '{rounded.full}'
  alert-error:
    backgroundColor: '{colors.error-container}'
    textColor: '{colors.on-error-container}'
    typography: '{typography.body-md}'
    rounded: '{rounded.DEFAULT}'
    padding: 16px
---

# Kift DESIGN.md

> 원본: Google Stitch 프로젝트 "천원의 기적 프로젝트"의 디자인 시스템 "Midnight Arcade Carnival" (2026-12-04 가져옴). 영어 본문은 Stitch 원문 그대로다. **"Kift"가 붙은 절과 front matter의 `components`는 저장소에서 추가했다.** Stitch에서 다시 가져올 때 이 부분을 덮어쓰지 않는다 (`docs/HARNESS.md` 4절).
>
> 커밋된 뒤에는 이 파일이 기준이다. 코드에는 front matter의 토큰 이름만 쓴다.

## Brand & Style

This design system powers high-octane, instant-gratification promotional event landing pages centered on micro-stakes lucky draw mechanics. The aesthetic blends **Modern Neon Brutalism** with **Luminous Glassmorphism**: ultra-saturated neon accents colliding against a velvety midnight cosmos.

### Core Tenets
- **Electrifying Urgency:** Real-time feedback, ticking countdowns, and dynamic live tickers create an unignorable impulse to participate.
- **Playful Tactility:** Interactive elements feel game-like, springy, and weighted—reminiscent of digital arcade prize grabbers.
- **Legible Density:** High information density balanced by luminous, translucent card decks, preventing visual fatigue during extended browsing or live draw sessions.

## Colors

The palette operates in a dark canvas ecosystem to amplify neon luminosity without blinding glare.

- **Primary (`#FF4B26` — Neon Coral Spark):** Drives key action vectors: draw triggers, urgent alerts, and high-impact conversion buttons.
- **Secondary (`#FFD200` — Electric Gold/Jackpot):** Reserved for win states, monetary values (`₩1,000`), prize highlights, and high-contrast countdown numerals.
- **Tertiary (`#8A3FFC` — Arcade Violet):** Serves as ambient framing, glowing badges, card elevation borders, and live system notifications.
- **Neutral (`#0D0F18` — Void Midnight):** The foundational ink canvas, complemented by surface containers at `#181B2A` (Card Deck) and `#23273D` (Raised Interactive Surface).

### Kift: 코드에서 쓰는 색 이름

위 설명의 `#FF4B26`, `#FFD200`, `#8A3FFC`, `#0D0F18`, `#181B2A`, `#23273D`는 Stitch가 팔레트를 만들 때 쓴 기준색이다. 토큰이 아니므로 코드에 쓰지 않는다. Stitch 화면 코드도 아래 토큰만 쓴다.

| 쓰임 | 토큰 |
|---|---|
| 가장 중요한 버튼(구매, 결제)의 배경 / 글자 | `primary-container` / `on-primary-container` |
| 금액, 카운트다운 숫자, 성공 강조 | `secondary-container` |
| 배지, 보조 강조, 은은한 배경 빛 | `tertiary-container` / `on-tertiary-container` |
| 페이지 바탕 | `surface` (= `background`) |
| 카드 / 카드 안쪽 칸 / 칸 안의 강조 줄 | `surface-container` / `surface-container-low` / `surface-container-high` |
| 본문 글자 / 보조 글자 | `on-surface` / `on-surface-variant` |
| 오류 안내의 배경 / 글자 | `error-container` / `on-error-container` |
| 로고, 링크 hover 같은 밝은 강조 글자 | `primary` |

글자 대비 (WCAG): 구매 버튼 4.56:1, 카드 위 금액 11.1:1, 카드 위 보조 글자 9.7:1, 오류 안내 7.2:1. Stitch 설명의 흰 글자 버튼(`#FFFFFF` on `primary-container`)은 3.17:1이라 쓰지 않고, Stitch 화면 코드처럼 `on-primary-container`를 쓴다.

## Typography

The type system blends expressive punch with mechanical precision.

- **Headline Font (Bricolage Grotesque):** Expressive, bouncy, yet robust. Injected into marquee headings, prize claims, and event banners to deliver carnival excitement.
- **Body Font (Plus Jakarta Sans):** Friendly and rounded with exceptional screen clarity. Used across terms, chat messages, and instructional copies.
- **Label & Data Font (Space Grotesk):** Monospaced-leaning geometric clarity. Applied to live countdown blocks, ticket serials, won amounts, and floating prize labels to preserve tabular alignment and technical snap.

### Kift: 한글

세 글꼴(Bricolage Grotesque, Plus Jakarta Sans, Space Grotesk)에는 한글 글자가 없다. 한글은 기기의 기본 한글 글꼴로 표시된다 (Stitch 화면도 같다). 한글 전용 글꼴을 넣을지는 아직 정하지 않았다. 정하면 이 절과 `typography` 토큰을 함께 바꾼다.

## Layout & Spacing

The layout employs a responsive 12-column fluid grid on desktop (`max-width: 1200px`) transitioning to a 4-column layout on mobile devices. 

- **Vertical Rhythm:** Main campaign landing stacks adhere to an 8px base grid. Sections use `space-xl` internally with distinct separator strips or glowing dividers.
- **Safe Floating Zones:** A persistent 80px bottom safe zone on mobile accommodates the sticky CTA drawer and floating live prize notifications.
- **Breakpoints:**
  - `Mobile (< 768px)`: 4 columns, `margin: 1rem`, stacked prize matrix.
  - `Tablet (768px - 1024px)`: 8 columns, `margin: 1.5rem`, 2-column prize grids.
  - `Desktop (> 1024px)`: 12 columns, `margin: 2.5rem`, side-docked real-time chat with centered interactive box chamber.

### Kift: 페이지 폭

위 설명의 데스크톱 최대 폭 1200px은 `max-w-page` 클래스로 쓴다 (`src/styles/main.css`). 좌우 여백은 `px-margin`, 768px 이상은 `md:px-margin-desktop`.

## Elevation & Depth

Visual hierarchy combines stacked midnight layers with neon backlit rim-lighting.

- **Surface Levels:**
  - **Canvas (Layer 0):** Pure `#0D0F18`.
  - **Panels & Decks (Layer 1):** `#181B2A` with 80% opacity, `backdrop-filter: blur(16px)`, and a 1px border colored `rgba(255, 255, 255, 0.08)`.
  - **Modals & Draw Chamber (Layer 2):** `#23273D` with 90% opacity, bordered by `rgba(255, 75, 38, 0.3)`.
- **Glow & Atmosphere:**
  - Floating items (e.g., golden keys, premium prize tags) cast localized drop shadows: `0 8px 24px rgba(255, 75, 38, 0.35)` and `0 4px 12px rgba(255, 210, 0, 0.2)`.
  - Glass borders use top-lit directional gradients (`linear-gradient(180deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.02) 100%)`).

### Kift: 빛나는 그림자

Stitch 화면 코드의 버튼 빛은 위 설명과 값이 다르다. 화면 코드를 기준으로, `src/styles/main.css`에 이름을 붙여 한 번만 정의한다.

| 이름 (클래스) | 값 | 쓰는 곳 |
|---|---|---|
| `shadow-glow-primary` | `primary-container` 55%, 퍼짐 28px | 구매·결제 버튼 |
| `shadow-glow-primary-strong` | `primary-container` 75%, 퍼짐 40px | 같은 버튼의 hover |

카드와 패널은 그림자 대신 `surface-container` 단계 차이로 구분한다.

## Shapes

The system relies on medium curvature (`roundedness: 2`, base `0.5rem` / `8px` up to `1.5rem` / `24px` for hero cards) to strike a balance between arcade chassis geometry and approachable mobile app ergonomics.

- **Interactive Nodes:** Form controls, countdown blocks, and input surfaces leverage `rounded-md` (`8px`).
- **Hero Prize Containers & Event Cards:** Enclosed in `rounded-xl` (`24px`).
- **Floating Badges & Live Status Indicators:** Fully radiused capsules (`9999px`) to distinguish fluid real-time notifications from static structural content.

### Kift: 모서리 값

Stitch 화면 코드는 위 토큰과 다른 모서리 표를 썼다 (화면의 `rounded-xl`이 12px). 이 저장소는 front matter 토큰을 기준으로 하고, 화면과 같은 모양이 나오도록 버튼과 카드는 `rounded.md`(12px), 작은 버튼과 입력은 `rounded.DEFAULT`(8px), 배지는 `rounded.full`을 쓴다 (`components` 참고).

## Voice & Content Strategy

<!-- Kift 추가. Stitch에서 다시 가져와도 이 절은 유지한다. -->

- 한국어 존댓말(~요)로 짧게 쓴다. 한 문장에는 한 가지만 쓴다.
- 표기:

| 무엇 | 쓰는 법 | 쓰지 않는 법 |
|---|---|---|
| 금액 | `1,000원` | `₩1,000`, `1000원`, `1천원` |
| 수량 | `3개` | `3EA`, `x3` |
| 오픈 시각 | `12:00 오픈` | `12시 정각 OPEN` |
| 남은 시간 | `0:42`, `1:02:05` | `00:00:42` |
| 카운트다운 칸 이름 | `시간`, `분`, `초` | `HOURS`, `MIN` |

- 버튼은 행동으로 끝낸다: `1,000원 결제하기`, `1,000원에 구매하기`, `다시 시도`. 요청 중에는 `결제창을 여는 중이에요`처럼 지금 일어나는 일을 쓴다.
- 오류는 "무슨 일이 있었는지 + 다음에 할 일"을 쓴다. 예: `결제 시간이 지났어요. 이벤트에서 다시 주문해 주세요.`
- 서비스가 실제로 하지 않는 일을 약속하지 않는다. Stitch 화면의 `미당첨 시 100% 환급 보장`, `즉시 추첨`, `동시 대기자 3,650명` 같은 문구는 백엔드에 그 기능이 생기기 전에는 쓰지 않는다.
- 이모지는 꾸밈으로만 쓰고 `aria-hidden="true"`를 붙인다. 뜻을 이모지로만 전하지 않는다.

## Components

<!-- Kift 추가 -->

> 아래 1~5는 Stitch 원문(럭키박스 컨셉)이라 참고용이다. 이대로 만들지 않는다 (ADR-011). 화면은 아래 "Kift 컴포넌트"와 front matter의 `components`를 따른다. 1~5에 적힌 hex·px 값은 토큰이 아니므로 코드에 쓰지 않는다.

### 1. CTA Primary ("Open ₩1,000 Box")
- **Base:** Height 56px, background `#FF4B26`, text `#FFFFFF`, bold `label-numeric` sizing.
- **Accents:** 2px solid `#FFD200` inner rim glow. Micro-spring scale (`transform: scale(0.97)`) on click/tap.
- **Idle State:** Subtle pulsing yellow-red aura filter around the perimeter.

### 2. Countdown Timer Matrix
- **Tiles:** Segmented twin-digit blocks (`00 : 14 : 32`) set in `#181B2A` with `#FFD200` numerals in `Space Grotesk`.
- **Labels:** Micro-caps below units (`DAYS`, `HOURS`, `MIN`, `SEC`) set in `rgba(255, 255, 255, 0.5)`.

### 3. Floating Prize Badges (Chicken, Pizza, Coffee)
- **Structure:** Pill-shaped flex items with a high-saturation emoji/icon badge alongside high-contrast label typography.
- **Styling:** Glassmorphic fill (`rgba(24, 27, 42, 0.85)`), hairline gold border, dynamic floating hover offset (`translateY(-4px)`).

### 4. Interactive Live Chat & Draw Feed
- **Feed Container:** Fixed bottom-left or right-side docked dock with auto-scroll lock.
- **Chat Bubbles:** Compact layout, alternating between system jackpot banners (gold gradient border) and user messages (`#23273D` background, `Plus Jakarta Sans` 13px).
- **Input Bar:** Compact pill input with attached instant emoji reactions (`🎉`, `🔥`, `🍗`, `☕`).

### 5. Surprise Mystery Box Card
- **Resting:** Centered, glowing backdrop spotlight using radial `#8A3FFC` at 25% opacity.
- **Active State:** Shake keyframe animation triggered on tap, followed by an explosive burst of confetti and gold particle tokens.

### Kift 컴포넌트

<!-- Kift 추가 -->

토큰 값은 front matter의 `components`에 있다. 상태 이름은 코드의 prop 이름(`loading`, `disabled`)과 맞춘다.

**공통 헤더** (`src/app/AppHeader.vue`, 모든 화면): 페이지가 따로 그리지 않는다.

| 무엇 | 기준 |
|---|---|
| 위치 | 화면 맨 위. 고정하지 않고 스크롤하면 함께 올라가 사라진다 (카운트다운과 구매 버튼을 가리지 않게) |
| 틀 | 높이 56px. 폭과 좌우 여백은 페이지와 같다 ("Kift: 페이지 폭"). 배경과 구분선은 없다 |
| 로고 | 왼쪽에 글자 `Kift`. `headline-md`, `primary`. 누르면 홈으로 간다 |
| 메뉴 | 오른쪽에 아이콘 없이 글자만. `label-badge`, `on-surface-variant`, hover와 지금 보는 화면은 `on-surface`. 누르는 영역 높이는 48px |
| 로그인 전 | `로그인`. 로그인하면 보던 화면으로 돌아온다. 로그인 화면에서는 보이지 않는다 |
| 로그인 후 | `내 상품`, `로그아웃`. 로그아웃하면 홈으로 간다 |
| 로그인이 만료됐을 때 | 누르지 않아도 로그인 전 모습으로 바뀐다. 로그인이 필요한 화면이면 로그인 화면으로 보낸다 |
| 관리자로 로그인한 후 | `관리자`, `내 상품`, `로그아웃`. `관리자`를 누르면 상품 관리(`/admin/products`)로 가고, 관리자 화면 네 곳 모두에서 지금 보는 화면으로 표시한다. 권한(`role`)을 확인하는 중이거나 실패하면 보이지 않는다 |
| 결제 화면 (`/checkout/:orderNo`) | 로고만 (라우트 `meta.logoOnly`). 결제 시간이 1분이라 메뉴를 잘못 눌러 놓치지 않게 한다. 결제 결과 화면에는 메뉴가 있다 |

**구매 버튼** (`button-primary`, 이벤트 화면)

| 상태 | 문구 | 모양 |
|---|---|---|
| 예정 | `12:00 오픈` | `button-primary-disabled`, 누를 수 없음 |
| 오픈 | `1,000원에 구매하기` | `button-primary` |
| 요청 중 | `주문하는 중이에요` | `button-primary`, `aria-busy="true"`, 누를 수 없음 |
| 결제 대기 (남은 수량은 없지만 결제가 다 끝나지 않음) | `모두 결제 중이에요` | `button-primary-disabled`. 버튼 아래에 `body-md`, `on-surface-variant`로 `결제되지 않은 수량이 나오면 다시 살 수 있어요.` |
| 품절 (모두 결제까지 끝남) | `모두 팔렸어요` | `button-primary-disabled` |
| 마감 | `이벤트가 끝났어요` | `button-primary-disabled` |

결제 대기와 품절은 로그인한 회원에게만 구분해서 보여 준다 (ADR-022).

**결제 버튼** (`button-primary`, 주문창): 기본 `1,000원 결제하기`, 요청 중 `결제창을 여는 중이에요`(`aria-busy="true"`). 결제 시간이 지나면 버튼 대신 안내 문구와 `이벤트로 돌아가기` 링크를 보여 준다.

**카운트다운** (`countdown-tile`): 시간·분·초를 칸으로 나누고, 칸 아래에 `label-micro`로 `시간`, `분`, `초`를 쓴다. 칸 사이의 `:`는 `on-surface-variant`. `role="timer"`를 쓰고 `aria-live`는 붙이지 않는다 (화면 낭독기가 매초 읽지 않게).

**결제 남은 시간**: 주문창 위쪽의 캡슐(`rounded.full`, `surface-container-high`). `남은 결제 시간 0:42`, 숫자는 `secondary-container` + `label-badge`.

**카드** (`card`, `card-inset`): `card`의 안쪽 여백은 24px(`space-lg`), 768px 이상은 40px(`space-xl`)이다. front matter의 `padding`은 좁은 화면 값이다. `card-inset`은 화면 폭과 관계없이 16px(`space-md`).

**주문 요약 카드** (`card`): 제목 `headline-md`, 상품명 `body-lg`, 금액 `price`. 카드 안의 강조 줄은 `card-inset`.

**오류 안내** (`alert-error`): `role="alert"`. 다음 행동 버튼(`다시 시도`, `이벤트로 돌아가기`)을 바로 아래에 둔다.

**빈 상태** (`EmptyState`, 목록을 불러왔는데 보여 줄 것이 없을 때): 배경과 테두리 없이 왼쪽 정렬하고, 문구와 버튼 사이는 `space-md`. 문구는 `body-md`, `on-surface-variant`로 무엇이 없는지 한 문장만 쓴다 (`아직 주문한 상품이 없어요.`). 다음에 할 일이 있을 때만 `button-secondary`를 하나 둔다 (`이벤트 보러 가기`). 불러오는 중이거나 오류일 때는 쓰지 않는다 (오류는 `alert-error`).

**관리자 메뉴** (관리자 화면 네 개, ADR-020): h1 아래에 글자 메뉴 `상품`, `이벤트`, `회원`, `채팅`을 둔다. 글자, 색, 누르는 영역 높이는 공통 헤더의 메뉴와 같다. `<nav aria-label="관리자 메뉴">`로 감싸고 지금 보는 화면에는 `aria-current="page"`를 붙인다.

**표** (`Table`, 관리자 목록)

| 무엇 | 기준 |
|---|---|
| 틀 | `surface-container`, `rounded.md`, 안쪽 여백 없음. 폭이 모자라면 페이지가 아니라 표만 가로로 스크롤한다 |
| 머리글 | `surface-container-low` 배경, `label-badge`, `on-surface-variant`. `<th scope="col">`을 쓰고, 표 이름은 보이지 않는 `<caption>`으로 넣는다 |
| 칸 | `body-md`, `on-surface`. 여백은 위아래 `space-sm`, 좌우 `space-md`. 줄 사이는 `surface-container-highest` 1px 선 |
| 금액, 수량 | 오른쪽 정렬. 표 안의 금액은 `price`를 쓰지 않고 다른 칸과 같은 `body-md`로 쓴다 |
| 상태 | `badge`. `삭제됨`, `예정`, `진행 중`, `마감`, `탈퇴`, `경고`, `정지`처럼 글자로 구분한다. 평소 상태(판매 중, 활성 회원)에는 붙이지 않는다 |
| 줄마다 하는 행동 | 마지막 칸에 `button-secondary` (`수정`, `삭제`). 어느 줄인지 `aria-label`에 넣는다 (`커피 기프티콘 수정`) |
| 다음 목록 | 표 아래에 `button-secondary`로 `더 보기` |

**등록·수정 폼** (관리자 화면): 표 위의 `card`에 한 번에 하나만 연다. 여는 버튼(`상품 등록`)은 `button-secondary`, 저장 버튼(`등록하기`, `수정하기`)만 `button-primary`다. 여러 개 중 고르는 입력(`SelectField`)은 `TextField`와 같은 모양으로 한다.

**확인 창** (`Dialog`): 되돌리기 어렵거나 다른 회원에게 바로 보이는 행동(상품·이벤트 삭제, 채팅 숨김·경고·정지, 제재 해제) 전에 보여 준다.

| 무엇 | 기준 |
|---|---|
| 틀 | `<dialog>`의 `showModal()`. `card`와 같은 배경과 모서리, 안쪽 여백은 `space-lg`. 뒤쪽은 `surface-container-lowest` 80%로 가린다 |
| 글 | 제목은 `headline-md`로 묻는다 (`상품을 삭제할까요?`). 그 아래 `body-md`로 무엇이 달라지는지 한 문장을 쓴다 |
| 버튼 | 오른쪽 정렬로 `취소`, 행동(`삭제하기`) 순서. 둘 다 `button-secondary`이고, 행동 버튼은 글자만 `error` 색이다 (대비 8.5:1, hover 7.3:1) |
| 요청 중, 실패 | 요청 중에는 두 버튼을 모두 누를 수 없고 창을 닫지 않는다. 실패하면 창 안에 `alert-error`를 보여 준다 |
| 키보드 | 열리면 `취소`에 포커스를 두고 Esc로 닫는다. 닫으면 창을 연 버튼으로 포커스를 돌려준다 |

**채팅** (`ChatLayout`, `ChatPanel`, 홈, ADR-021)

| 무엇 | 기준 |
|---|---|
| 넓은 화면 (1024px 초과) | 12칸 중 오른쪽 4칸. 스크롤해도 따라온다. 높이는 `h-chat-dock`(`src/styles/main.css`): 화면 높이에서 공통 헤더와 페이지 위아래 여백을 뺀 값이라, 스크롤하지 않아도 입력창까지 보인다 |
| 좁은 화면 (1024px 이하) | 페이지 내용 위 오른쪽의 `채팅 열기`(`button-secondary`)로 화면 높이 3/4의 하단 시트를 연다. 버튼을 화면에 떠 있게 두지 않는다 (카운트다운과 구매 버튼을 가리지 않게) |
| 시트 키보드 | 열리면 `닫기`에 포커스를 두고 Esc로 닫는다. 닫으면 `채팅 열기`로 포커스를 돌려준다 |
| 메시지 | 닉네임은 `body-sm`, `on-surface-variant`. 내용은 `surface-container-high` 배경에 `body-sm`. 맨 아래를 보고 있을 때만 새 메시지를 따라 내려가고, 위를 읽는 중이면 `최신 메시지 보기` 버튼을 보여 준다 |
| 연결 중 | 입력창 위에 `채팅에 연결하는 중이에요.` (`role="status"`). 글은 쓸 수 있고 `보내기`만 누를 수 없다 |
| 로그인 전, 로그인 만료 | 대화는 그대로 보여 주고, 입력창 자리에 안내와 `로그인`(`button-secondary`)을 둔다 |
| 보내기 실패 | 입력창 위에 `alert-error`. 보내지지 않은 것이 확실할 때만 쓰던 글을 입력창에 되돌린다 |

**포커스 표시** (모든 버튼, 링크, 입력): `focus-visible`일 때 `secondary-container` 2px 실선 테두리를 2px 띄워 그린다. 바탕 위 대비 12.5:1.

## Do's and Don'ts

<!-- Kift 추가 -->

- Do: 화면마다 `button-primary`는 가장 중요한 행동 하나에만 쓴다 (이벤트 화면은 구매, 주문창은 결제).
- Do: 금액과 카운트다운 숫자는 `label-numeric` + `secondary-container`로 쓴다 (관리자 표 안의 금액은 예외. "표" 기준을 따른다).
- Do: 글자 대비는 WCAG AA(본문 4.5:1, 큰 글자 3:1) 이상을 지킨다. 새 색 조합을 쓰면 대비를 계산해 PR에 적는다.
- Do: 흔들기, 폭죽, 반짝임 애니메이션은 `prefers-reduced-motion: reduce`일 때 끈다.
- Don't: 토큰에 없는 값을 쓰지 않는다. 임의 hex, `text-[13px]`, `rounded-2xl`, `shadow-[...]`, Tailwind 기본 색(`gray-500` 등)이 모두 해당한다. Stitch 화면 코드에 이런 값이 있어도 그대로 옮기지 않는다.
- Don't: 빛나는 그림자 값을 화면 코드에 직접 쓰지 않는다. "Kift: 빛나는 그림자"의 클래스 이름을 쓰고, 새 값이 필요하면 이 표와 `src/styles/main.css`를 함께 바꾼다.
- Don't: 카운트다운에 `aria-live`를 붙이지 않는다.
- Don't: 백엔드에 없는 기능을 화면에 넣지 않는다 (대기자 수, 환급, 휴대폰 인증 등). 필요하면 `docs/API.md`의 "백엔드 협의 필요"에 먼저 적는다.
