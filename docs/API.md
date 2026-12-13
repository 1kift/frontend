# 백엔드 API 계약 (프론트 기준 미러)

> 기준: `1kift/backend` `develop` @ `2e80b53` (2026-12-04, 백엔드 PR #27까지). 백엔드에 OpenAPI 문서가 없어서 코드를 읽고 옮겼다.
> 백엔드가 바뀌면 sync-api 스킬(`.agents/skills/sync-api/SKILL.md`)로 이 문서를 맞춘다. 이 문서는 공용 영역이라 기능 PR에서 고치지 않는다. 기능 작업 중 다른 점을 찾으면 사람에게 알리고 별도 `feature-shared-*` PR로 고친다 (`docs/HARNESS.md` 5절).

## 서버
| 서버 | 주소 (로컬) | 용도 |
|---|---|---|
| server-api | `http://localhost:8080` | REST API (`/api/v1/**`) |
| server-chat | `http://127.0.0.1:8081` | STOMP 채팅 (`/ws/chat`), 채팅 내역 REST |

로컬 시드 계정: `user1@gmail.com` / `asdf1234` (USER), `admin1@gmail.com` / `asdf1234` (ADMIN). 서버를 켤 때마다 DB가 새로 만들어진다 (`ddl-auto: create`).

## 공통 응답 형식
모든 REST 응답은 envelope로 감싸져 온다. 값이 `null`인 필드는 JSON에서 빠진다.
```ts
// 성공
{ success: true, data?: T, message?: string }
// 실패
{ success: false, error: { code: string, message: string, errors: { field: string, reason: string }[] } }
```
- `data`가 없는 성공 응답도 있다 (`ApiResponse.ok()`).
- `message`는 한국어 안내 문구 (예: 회원가입 성공 시 "회원가입이 완료되었습니다.").
- 예외: `GET /api/v1/users/test`는 envelope 없이 문자열을 돌려준다 (테스트용, 사용하지 않는다).

## 페이지 응답
```ts
PageResponse<T> = { content: T[], page: number /* 0부터 */, size: number, totalElements: number, totalPages: number, hasNext: boolean }
```
쿼리: `?page=0&size=20` (기본 20, 최대 100).

## 에러 코드
| 코드 | HTTP | 출처 | 의미 |
|---|---|---|---|
| `INVALID_INPUT` | 400 | 공통 | 입력 검증 실패. `errors[]`에 필드별 사유 |
| `INVALID_JSON` | 400 | 공통 | 요청 본문 파싱 실패 |
| `UNAUTHORIZED` | 401 | 공통 | 토큰 없음 |
| `FORBIDDEN` | 403 | 공통 | 권한 부족 (예: USER가 관리자 API 호출) |
| `NOT_FOUND` | 404 | 공통 | 리소스 없음 (주문·결제도 이 코드로 온다) |
| `METHOD_NOT_ALLOWED` | 405 | 공통 | |
| `CONFLICT` | 409 | 공통 | 상태 충돌 (주문 만료, 이미 결제됨 등도 이 코드 + 한국어 메시지) |
| `INTERNAL_ERROR` | 500 | 공통 | |
| `TOKEN_EXPIRED` | 401 | 보안 | 액세스 토큰 만료 |
| `INVALID_TOKEN` | 401 | 보안 | 위조·손상된 토큰 |
| `LOGIN_FAILED` | 401 | 보안 | 이메일 또는 비밀번호 불일치 |
| `INVALID_LOGIN_REQUEST` | 400 | 보안 | 로그인 요청 형식 오류 |
| `DUPLICATE_EMAIL` / `DUPLICATE_NICKNAME` / `DUPLICATE_PHONE` / `DUPLICATE_USER` | 409 | 회원 | 중복 |
| `DUPLICATE_PRODUCT_CODE` | 409 | 상품 | |
| `PRODUCT_NOT_FOUND` | 404 | 상품 | |
| `PRODUCT_NOT_DELETED` | 409 | 상품 | 삭제되지 않은 상품 복구 시도 |
| `USER_NOT_FOUND` | 404 | 회원 | |
| `INVALID_PASSWORD` | 400 | 회원 | 내 정보 수정·탈퇴·비밀번호 확인에서 현재 비밀번호 불일치 |
| `EVENT_NOT_FOUND` | 404 | 이벤트 | |
| `INVALID_EVENT_PERIOD` | 400 | 이벤트 | 시작 시각이 종료 시각보다 늦음 |
| `INSUFFICIENT_PRODUCT_STOCK` | 409 | 이벤트 | 이벤트 재고가 상품 재고보다 많음 |
| `EVENT_ALREADY_STARTED` | 409 | 이벤트 | 시작한 이벤트를 수정·삭제하려 함 |

주의: 주문·결제 오류는 전용 코드 없이 `NOT_FOUND`/`CONFLICT`와 한국어 메시지로 온다. 메시지 문구로 분기하지 말고 코드와 HTTP 상태로만 분기한다. 결제 만료 시 서버 메시지("쿠폰 1장의 결제 금액은 1,000원입니다.")가 실제 상황과 맞지 않으므로 화면 문구는 프론트에서 정한다.

## 인증
- 방식: JWT Bearer. 요청 헤더 `Authorization: Bearer <accessToken>`. 쿠키·세션 없음.
- 로그인: `POST /api/v1/auth/login` `{ email, password }` → `data: { accessToken }`. 컨트롤러가 아니라 필터가 처리한다.
- 토큰 만료: 10분. 토큰 payload: `sub`(이메일), `type: "access"`, `name`, `nickname`, `role`(`USER`|`ADMIN`). 서명 검증은 서버 몫이고, 화면에 필요한 내 정보는 `GET /api/v1/users/me`로 받는다.
- refresh, 로그아웃 API 없음. 서버 설정에 refresh 만료 시간은 있지만 발급하는 API가 없다.
- CORS: `/api/**`에 모든 origin 허용, credentials 미허용.

## 엔드포인트 (server-api)
| 메서드·경로 | 권한 | 요청 | 응답 `data` |
|---|---|---|---|
| `POST /api/v1/auth/signup` | 공개 | `{ email, password, name, nickname, phone }` | 생성된 회원 ID(number), 201 |
| `POST /api/v1/auth/login` | 공개 | `{ email, password }` | `{ accessToken }` |
| `GET /api/v1/auth/check/email?value=` | 공개 | | `{ available: boolean }` |
| `GET /api/v1/auth/check/nickname?value=` | 공개 | | `{ available: boolean }` |
| `GET /api/v1/auth/check/phone?value=` | 공개 | | `{ available: boolean }` |
| `GET /api/v1/users/me` | 로그인 | | `{ email, name, nickname, phone, role, createdAt }` |
| `PUT /api/v1/users/me` | 로그인 | `{ currentPassword, name, nickname, phone }` | 위와 같음 |
| `DELETE /api/v1/users/me` | 로그인 | `{ currentPassword }` | 없음 (탈퇴, soft delete) |
| `POST /api/v1/users/me/password/verify` | 로그인 | `{ password }` | 없음 (맞으면 성공, 틀리면 `INVALID_PASSWORD`) |
| `GET /api/v1/users?name=&withdrawn=&page=&size=` | ADMIN | | `PageResponse<{ email, name, nickname, phone, role, deleted, createdAt, deletedAt }>` |
| `GET /api/v1/events?page=&size=` | 공개 | | `PageResponse<EventSummary>` (끝난 이벤트 포함, 시작 시각 순) |
| `GET /api/v1/events/upcoming` | 공개 | | `EventSummary` 또는 `data` 없음 (아래 "이벤트") |
| `GET·PUT·DELETE /api/v1/events/{eventId}` | ADMIN | (PUT) `{ productCode, price, stock, openAt, closeAt }` | `EventDetail` |
| `POST /api/v1/events` | ADMIN | `{ productCode, price, stock, openAt, closeAt }` | `EventDetail`, 201 |
| `GET /api/v1/products?keyword=&includeDeleted=&page=&size=` | ADMIN | | `PageResponse<{ code, name, price, stock, deleted, createdAt, updatedAt }>` |
| `POST /api/v1/products` | ADMIN | `{ code, name, price, stock }` | `{ code, name, price, stock }` |
| `GET·PUT·DELETE /api/v1/products/{code}` | ADMIN | (PUT) 위와 같음 | 상품 |
| `POST /api/v1/products/{code}/restore` | ADMIN | | 상품 |
| `POST /api/v1/orders` | 로그인 | `{ eventId: number, productId: number }` | `{ orderNo: string }`, 201 |
| `POST /api/v1/payments` | 로그인 | `{ orderNo }` | `{ paymentId, orderName, totalAmount, currency: "KRW", payment: "CARD", storeId, channelKey }` |
| `POST /api/v1/payments/webhook` | (PortOne 서버 전용) | | 프론트에서 호출하지 않는다 |

### 회원가입 검증 규칙 (백엔드 `UserFieldRules`와 같게 맞춘다)
| 필드 | 규칙 |
|---|---|
| email | 이메일 형식, 최대 255자 |
| password | 공백 없는 ASCII(영문·숫자·특수문자) 8~20자, 조합 강제 없음 (`^[\x21-\x7E]{8,20}$`) |
| name | 최대 10자 |
| nickname | 최대 20자 |
| phone | 하이픈 없이 `010` + 숫자 8자리 (`^010\d{8}$`) |

### 결제 요청 값 변환 (PortOne V2 브라우저 SDK)
| `/payments` 응답 | `PortOne.requestPayment` 인자 |
|---|---|
| `storeId`, `channelKey`, `paymentId`, `orderName`, `totalAmount` | 같은 이름 그대로 |
| `currency: "KRW"` | `currency: "KRW"` 그대로 (`@portone/browser-sdk` 0.2.x 기준. 예전 0.0.x는 `"CURRENCY_KRW"`였다) |
| `payment: "CARD"` | `payMethod: "CARD"` |
| `buyer: { name, phone, email }` (협의 필요 14, 백엔드 작업 중) | `customer: { fullName: name, phoneNumber: phone, email }`. 없으면 넘기지 않는다. 화면에 보여 주거나 저장하지 않는다 |

- 같은 주문으로 `/payments`를 다시 부르면 같은 `paymentId`가 온다 (멱등).
- 주문은 생성 후 1분이 지나면 만료되어 `/payments`가 409를 돌려준다.

## 채팅 (server-chat)
| 항목 | 값 |
|---|---|
| STOMP 엔드포인트 | `ws://127.0.0.1:8081/ws/chat` (SockJS 없음). 서버 실행에 Redis(6379)가 필요하다 |
| 인증 | CONNECT 프레임 헤더 `Authorization: Bearer <accessToken>`. 없거나 만료되면 연결이 거부된다. 접속 뒤 토큰이 만료되면 보낼 때마다 `TOKEN_EXPIRED` 에러가 온다 |
| 발행 | `/app/chat/send` `{ content (1~255자) }`. 닉네임은 보내지 않는다 (서버가 토큰의 `nickname`을 쓴다) |
| 구독 | `/topic/chat` → `{ chatId, nickname, content, createdAt }`. 구독은 `/topic/`, `/user/`로 시작하는 곳만 허용 |
| 에러 구독 | `/user/queue/errors` → `{ code, message }`. code: `VALIDATION_ERROR`, `INVALID_MESSAGE_FORMAT`, `UNAUTHORIZED`, `TOKEN_EXPIRED` (REST envelope와 형식이 다르다) |
| 최근 내역 | `GET /api/v1/chats` (8081) → 최근 24시간 중 마지막 30개 (envelope 형식, 인증 없음) |

참고 클라이언트: 백엔드 `server-chat/src/main/resources/static/chat-test.html` (`@stomp/stompjs` 7.2.0).

## 이벤트
백엔드 PR #24에서 머지됐다. 외부 식별자는 `eventId`(UUID 문자열)다.

```ts
// 공개 (목록, 다음 이벤트): 상품 정보와 수량이 없다
EventSummary = { eventId: string, price: number, openAt: LocalDateTime, closeAt: LocalDateTime, status: 'OPEN' | 'CLOSED' }
// 관리자 전용 (단건, 생성, 수정)
EventDetail = EventSummary & { productCode: string, productName: string, totalStock: number, remainingStock: number }
```
- `GET /events/upcoming`: 진행 중인 이벤트(`openAt <= 지금 < closeAt`)가 있으면 그것, 없으면 가장 빨리 시작할 이벤트, 둘 다 없으면 `data` 없이 온다. 메인 화면용이다.
- `status`는 이벤트를 만들 때 항상 `OPEN`이고 시각에 따라 바뀌지 않는다. 예정·진행 중·마감은 `openAt`/`closeAt`과 서버 기준 시각으로 **표시만** 계산한다. 살 수 있는지는 서버가 판단해야 한다 (협의 필요 9).
- 시각은 타임존 없는 `LocalDateTime` 문자열(`2026-12-04T12:00:00`)이다. 한국 시간으로 보고 schema에서 epoch ms로 바꾼다 (협의 필요 5).
- 이벤트를 만들면 상품 재고가 이벤트로 옮겨지고, 주문은 이벤트의 `remainingStock`만 줄인다 (지금 주문 API는 아직 재고를 줄이지 않는다, 협의 필요 9).
- 시작한 이벤트는 수정·삭제할 수 없다 (`EVENT_ALREADY_STARTED`).

## 백엔드 협의 필요
프론트 MVP 흐름을 막는 항목. 해결되면 줄을 지우지 말고 "해결 (커밋/PR)"을 적는다.

| # | 항목 | 영향 | 제안 |
|---|---|---|---|
| 1 | 이벤트 조회 API 없음 (목록·상세) | 홈·이벤트 화면을 만들 수 없음 | **부분 해결 (백엔드 #24)**: 목록·다음 이벤트는 공개. 사용자용 상세는 없음 (13번) |
| 2 | 이벤트 상태에 예정(`SCHEDULED`) 없음, 생성 즉시 `OPEN` | 예정 이벤트를 구분할 수 없음 | `SCHEDULED`/`OPEN`/`SOLD_OUT`/`CLOSED`를 서버가 계산해서 응답 |
| 3 | `POST /orders`가 숫자 `eventId`·`productId`를 요구하지만, API는 UUID `eventId`와 상품 `code`만 노출 | 주문을 만들 수 없음 | **지금 (2026-12-04)**: 프론트가 지금 백엔드 모양(`{ eventId: number, productId: number }` → 201 `{ orderNo }`)을 그대로 쓴다. 개발용 `/dev/order`에서 숫자를 직접 넣는다. **남은 것**: 이벤트 API는 숫자 ID를 주지 않으므로, 이벤트 화면에 구매 버튼을 붙이기 전에 주문 API가 이벤트 API의 ID(UUID `eventId`)를 받도록 백엔드와 맞춰야 한다 |
| 4 | 서버 시각 API 없음. `Date` 헤더는 CORS에서 JS가 읽을 수 없음 | 카운트다운 기준이 기기 시계가 됨 | `GET /api/v1/time` → `{ now: ISO-8601 with offset }`, 또는 `Access-Control-Expose-Headers: Date` |
| 5 | 날짜가 `LocalDateTime`(타임존 없음)으로 직렬화되고 서버 JVM 타임존을 따른다 | 배포 환경에 따라 9시간 어긋날 수 있음 | `OffsetDateTime` 또는 `Instant`(ISO-8601 + 오프셋)로 응답 |
| 6 | 결제 웹훅이 주문·결제를 `PAID`로 바꾸지 않음, 결제 상태 조회 API 없음 | 결제 성공을 확인할 수 없음 | **백엔드 PR 1kift/backend#28 (리뷰 중)**: `POST /api/v1/payments/complete { paymentId }` → `{ paymentId, orderNo, status: READY\|PAID\|FAILED\|CANCELLED }`. 서버가 PortOne 결제 조회로 금액·통화·`storeId`를 확인하고 맞으면 결제와 주문을 `PAID`로 바꾼다 (웹훅과 같은 처리, 여러 번 불러도 같은 결과). 결제 시간이 지난 뒤 끝난 결제나 금액이 다른 결제는 PortOne에서 자동 환불하고 `CANCELLED`. 남의 결제·없는 결제는 404, PortOne 조회·환불 실패는 502(`INTERNAL_ERROR`, 다시 부르면 다시 시도). 결제 마감 시각은 응답에 없다. 프론트 결제 결과 화면이 쓰고, 완료는 `PAID`일 때만 보여 준다 |
| 7 | 내 주문·상품 API 없음, 상품 엔티티 없음 | 내 상품 화면을 만들 수 없음 | `GET /api/v1/me/products` |
| 8 | refresh 없음, 토큰 10분 만료 | 이벤트를 기다리거나 결제하는 중에 로그인이 풀림 | refresh 토큰 발급 API 또는 만료 시간 조정. (`/me`는 **해결 (백엔드 #27)**: `GET /api/v1/users/me`) |
| 9 | 주문 생성 시 이벤트 오픈 여부, 재고, 중복 구매를 검사하지 않음 | 프론트가 막아도 우회 가능 | 서버 검증 추가, 전용 에러 코드(`EVENT_NOT_OPEN`, `SOLD_OUT`, `ALREADY_ORDERED` 등) |
| 10 | 채팅 WebSocket에 허용 origin 설정 없음, 에러 형식이 REST와 다름 | 프론트 도메인에서 연결 실패 가능 | `setAllowedOriginPatterns` 설정, 에러 형식 통일 검토. (채팅 인증은 **해결 (백엔드 #25)**: CONNECT에 Bearer 토큰) |
| 11 | OpenAPI(springdoc) 문서 없음 | 이 문서를 손으로 유지해야 함 | springdoc 도입 시 스키마 자동 생성 검토 (ADR-002) |
| 12 | 주문 만료 시각을 응답으로 주지 않음 (서버 `OrderEntity.expiredAt`에는 있음) | 결제 화면이 남은 시간을 정확히 모름. 지금은 주문 직후 프론트가 `serverNow() + 1분`을 계산해 넘긴다 | **요청**: 주문 응답에 `expiredAt`(ISO-8601 + 오프셋)을 넣어 달라. 프론트는 오면 쓰고, 없으면 `serverNow() + 1분`을 쓴다 |
| 13 | 공개 이벤트 응답에 상품 이름·남은 수량이 없고, 사용자용 이벤트 상세 API가 없음 (백엔드 주석: 비로그인 공개라서 일부러 뺐다) | 무엇을 파는지, 몇 개 남았는지 보여 줄 수 없음. 품절 표시 불가 | 화면에 무엇을 보여 줄지 팀이 먼저 정한 뒤(`docs/PRD.md` 미정), 공개해도 되는 필드(`productName`, `remainingStock`)를 넣은 사용자용 상세 API 요청 |
| 14 | PortOne 채널이 KG이니시스 V2라서 구매자 이름·휴대폰 번호·이메일이 없으면 결제창이 열리지 않는다 (2026-12-04 실제 백엔드로 확인: PortOne `BadRequest` "이니시스 V2 일반 결제의 경우 구매자 이메일은 필수 입력입니다") | 실제 결제를 할 수 없음 | **합의**: `POST /payments` 응답에 `buyer: { name, phone, email }`(로그인한 사용자 정보)를 추가한다. 프론트는 PortOne `customer`로 바꿔 넘긴다. 백엔드 payment 담당이 작업 중 |
