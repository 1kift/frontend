# 백엔드 API 계약 (프론트 기준 미러)

> 기준: `1kift/backend` `develop` @ `98ce1db` (2026-12-12, 백엔드 PR #45까지). 이후 인증은 PR #48(2026-12-17, `df896fb`, 2026-12-22에 #62 `427b150`에서 재확인), 중복 주문(`ALREADY_ORDERED`)은 PR #50, #51을 반영했다.
> 백엔드가 바뀌면 sync-api 스킬(`.agents/skills/sync-api/SKILL.md`)로 이 문서를 맞춘다. 이 문서는 공용 영역이라 기능 PR에서 고치지 않는다. 기능 작업 중 다른 점을 찾으면 사람에게 알리고 별도 `feature-shared-*` PR로 고친다 (`docs/HARNESS.md` 5절).

## 서버
| 서버 | 주소 (로컬) | 용도 |
|---|---|---|
| server-api | `http://localhost:8080` | REST API (`/api/v1/**`) |
| server-chat | `http://127.0.0.1:8081` | STOMP 채팅 (`/ws/chat`), 채팅 내역 REST |

로컬 시드 계정: `user1@gmail.com` / `asdf1234` (USER), `admin1@gmail.com` / `asdf1234` (ADMIN). 서버를 켤 때마다 DB가 새로 만들어진다 (`ddl-auto: create`).

## 공통 응답 형식
모든 REST 응답은 envelope로 감싸져 온다. envelope의 필드(`data`, `message`, `error`)는 값이 `null`이면 JSON에서 빠진다. `data` 안의 필드는 빠지지 않고 `null`로 온다.
```ts
// 성공
{ success: true, data?: T, message?: string }
// 실패
{ success: false, error: { code: string, message: string, errors: { field: string, reason: string }[] } }
```
- `data`가 없는 성공 응답도 있다 (`ApiResponse.ok()`).
- 실패 응답에 `data`가 함께 오는 코드는 `ALREADY_ORDERED` 하나다 (아래 "주문").
- `message`는 한국어 안내 문구 (예: 회원가입 성공 시 "회원가입이 완료되었습니다.").
- 예외: `GET /api/v1/users/test`는 envelope 없이 문자열을 돌려준다 (테스트용, 사용하지 않는다).

## 페이지 응답
```ts
PageResponse<T> = { content: T[], page: number /* 0부터 */, size: number, totalElements: number, totalPages: number, hasNext: boolean }
```
쿼리: `?page=0&size=20` (기본 20, 최대 100). 예외: 내 주문 목록(`GET /api/v1/orders`)은 기본 10, 채팅 제재 목록은 기본 30이다.

## 에러 코드
| 코드 | HTTP | 출처 | 의미 |
|---|---|---|---|
| `INVALID_INPUT` | 400 | 공통 | 입력 검증 실패. `errors[]`에 필드별 사유 |
| `INVALID_JSON` | 400 | 공통 | 요청 본문 파싱 실패 |
| `UNAUTHORIZED` | 401 | 공통 | 토큰 없음 |
| `FORBIDDEN` | 403 | 공통 | 권한 부족 (예: USER가 관리자 API 호출) |
| `NOT_FOUND` | 404 | 공통 | 리소스 없음 (결제 API는 주문·결제를 찾지 못해도 이 코드로 온다) |
| `METHOD_NOT_ALLOWED` | 405 | 공통 | |
| `CONFLICT` | 409 | 공통 | 상태 충돌 (결제 준비에서 주문 만료, 이미 결제됨 등도 이 코드 + 한국어 메시지) |
| `INTERNAL_ERROR` | 500 | 공통 | PortOne 조회·환불 실패는 같은 코드에 HTTP 502로 온다 |
| `TOKEN_EXPIRED` | 401 | 보안 | 액세스 토큰 만료 |
| `INVALID_REFRESH_TOKEN` | 401 | 인증 | 만료·회수·교체됐거나 유효하지 않은 리프레시 토큰 |
| `INVALID_TOKEN` | 401 | 보안 | 위조·손상된 토큰 |
| `LOGIN_FAILED` | 401 | 보안 | 이메일 또는 비밀번호 불일치 |
| `INVALID_LOGIN_REQUEST` | 400 | 보안 | 로그인 요청 형식 오류 |
| `DUPLICATE_EMAIL` / `DUPLICATE_NICKNAME` / `DUPLICATE_PHONE` / `DUPLICATE_USER` | 409 | 회원 | 중복 |
| `DUPLICATE_PRODUCT_CODE` | 409 | 상품 | |
| `PRODUCT_NOT_FOUND` | 404 | 상품 | |
| `PRODUCT_NOT_DELETED` | 409 | 상품 | 삭제되지 않은 상품 복구 시도 |
| `USER_NOT_FOUND` | 404 | 회원 | |
| `INVALID_PASSWORD` | 400 | 회원 | 내 정보 수정·탈퇴·비밀번호 확인에서 현재 비밀번호 불일치 |
| `EVENT_NOT_FOUND` | 404 | 이벤트, 주문 | |
| `INVALID_EVENT_PERIOD` | 400 | 이벤트 | 시작 시각이 종료 시각보다 늦음 |
| `INSUFFICIENT_PRODUCT_STOCK` | 409 | 이벤트 | 이벤트 재고가 상품 재고보다 많음 |
| `EVENT_ALREADY_STARTED` | 409 | 이벤트 | 시작한 이벤트를 수정·삭제하려 함 |
| `ORDER_NOT_FOUND` | 404 | 주문 | 없는 주문, 남의 주문 (구분하지 않는다) |
| `EVENT_NOT_OPEN` | 409 | 주문 | 판매 시간이 아님 (오픈 전, 마감 후) |
| `OUT_OF_STOCK` | 409 | 주문 | 품절. 재고를 오픈 여부보다 먼저 확인하므로, 재고가 없으면 마감 뒤에도 이 코드가 온다 |
| `ALREADY_ORDERED` | 409 | 주문 | 이 이벤트에 유효한 주문이 이미 있음. 재고와 오픈 여부보다 먼저 확인한다. `data`에 기존 주문이 함께 온다 (아래 "주문") |
| `ORDER_LOCK_TIMEOUT` / `ORDER_RETRY_EXHAUSTED` / `STOCK_NOT_LOADED` | 503 | 주문 | 요청이 몰리거나 재고가 준비되지 않아 처리하지 못함. 서버의 재고 처리 방식 설정에 따라 온다 |

주의: 결제 오류는 전용 코드 없이 `NOT_FOUND`/`CONFLICT`와 한국어 메시지로 온다. 메시지 문구로 분기하지 말고 코드와 HTTP 상태로만 분기한다. 화면 문구는 프론트에서 정한다.

## 인증
- 방식: JWT Bearer. 요청 헤더 `Authorization: Bearer <accessToken>`. 쿠키·세션 없음.
- 로그인: `POST /api/v1/auth/login` `{ email, password }` → `data: { accessToken, refreshToken }`. 로그인 필터가 처리한다.
- 토큰 만료: 10분. 토큰 payload: `sub`(이메일), `type: "access"`, `name`, `nickname`, `role`(`USER`|`ADMIN`). 서명 검증은 서버 몫이고, 화면에 필요한 내 정보는 `GET /api/v1/users/me`로 받는다.
- 리프레시 토큰은 로그인할 때부터 60분간 유효하다. 재발급할 때 두 토큰이 모두 바뀌고 이전 리프레시 토큰은 폐기된다. 최초 만료 시각은 그대로다. 같은 로그인에서 동시에 만료된 요청은 재발급 한 건을 공유한다.
- 리프레시 토큰은 재발급·로그아웃 요청의 JSON 본문에만 보낸다. 로그아웃은 해당 로그인에서 마지막으로 받은 리프레시 토큰을 회수한다. 기존 액세스 토큰은 만료 전까지 유효하므로 클라이언트에서도 지운다.
- CORS: `/api/**`에 모든 origin 허용, credentials 미허용.

## 엔드포인트 (server-api)
| 메서드·경로 | 권한 | 요청 | 응답 `data` |
|---|---|---|---|
| `POST /api/v1/auth/signup` | 공개 | `{ email, password, name, nickname, phone }` | 생성된 회원 ID(number), 201 |
| `POST /api/v1/auth/login` | 공개 | `{ email, password }` | `{ accessToken, refreshToken }` |
| `POST /api/v1/auth/reissue` | 공개 | `{ refreshToken }` | `{ accessToken, refreshToken }` |
| `POST /api/v1/auth/logout` | 공개 | `{ refreshToken }` | 없음 |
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
| `GET /api/v1/events/{eventId}/result` | 로그인 | | `EventResult` (아래 "이벤트") |
| `GET·PUT·DELETE /api/v1/events/{eventId}` | ADMIN | (PUT) `{ productCode, price, stock, openAt, closeAt }` | `EventDetail`. DELETE는 없음 |
| `POST /api/v1/events` | ADMIN | `{ productCode, price, stock, openAt, closeAt }` | `EventDetail`, 201 |
| `GET /api/v1/products?keyword=&includeDeleted=&page=&size=` | ADMIN | | `PageResponse<ProductDetail>` (상품 코드 순. 아래 "상품·이벤트 관리") |
| `GET /api/v1/products/{code}` | ADMIN | | `ProductDetail` (삭제한 상품도 온다) |
| `POST /api/v1/products` | ADMIN | `{ code, name, price, stock }` | `{ code, name, price, stock }`, 201 |
| `PUT /api/v1/products/{code}` | ADMIN | `{ name, price, stock }` (코드는 바꿀 수 없다) | `{ code, name, price, stock }` |
| `DELETE /api/v1/products/{code}` | ADMIN | | 없음 (soft delete) |
| `POST /api/v1/products/{code}/restore` | ADMIN | | `{ code, name, price, stock }` |
| `POST /api/v1/orders` | 로그인 | `{ eventId: string }` (이벤트 API의 UUID) | `{ orderNo, status: "PENDING", totalPrice, expiredAt }`, 201 |
| `GET /api/v1/orders?page=&size=` | 로그인 | | `PageResponse<OrderSummary>` (내 주문, 최신순. 아래 "주문") |
| `GET /api/v1/orders/{orderNo}` | 로그인 | | `OrderDetail` |
| `GET /api/v1/orders/{orderNo}/checkout` | 로그인 | | `OrderCheckout` |
| `POST /api/v1/payments` | 로그인 | `{ orderNo }` | `{ paymentId, orderName, totalAmount, currency: "KRW", payment: "CARD", storeId, channelKey, buyer: { name, phone, email } }` |
| `POST /api/v1/payments/complete` | 로그인 | `{ paymentId }` | `{ paymentId, orderNo, status: "READY" \| "PAID" \| "FAILED" \| "CANCELLED" }` (아래 "결제 확인") |
| `POST /api/v1/payments/webhook` | (PortOne 서버 전용) | | 프론트에서 호출하지 않는다 |

### 회원가입 검증 규칙 (백엔드 `UserFieldRules`와 같게 맞춘다)
| 필드 | 규칙 |
|---|---|
| email | 이메일 형식, 최대 255자 |
| password | 공백 없는 ASCII(영문·숫자·특수문자) 8~20자, 조합 강제 없음 (`^[\x21-\x7E]{8,20}$`) |
| name | 최대 10자 |
| nickname | 최대 20자 |
| phone | 하이픈 없이 `010` + 숫자 8자리 (`^010\d{8}$`) |

### 상품·이벤트 관리 (ADMIN. 백엔드 `ProductFieldRules`, `EventFieldRules`와 같게 맞춘다)
`ProductDetail = { code: string, name: string, price: number, stock: number, deleted: boolean, createdAt: LocalDateTime, updatedAt: LocalDateTime }`

| 필드 | 규칙 |
|---|---|
| 상품 code | 영문 대문자, 숫자, 하이픈 1~20자 (`^[A-Z0-9-]{1,20}$`) |
| 상품 name, 검색어 keyword | 최대 20자 |
| 상품 price(정가), stock | 0 이상 정수 |
| 이벤트 price | 0 이상 정수 |
| 이벤트 stock | 1 이상 정수. 상품에 남은 재고보다 많으면 `INSUFFICIENT_PRODUCT_STOCK` |
| 이벤트 openAt, closeAt | 타임존 없는 한국 시각 (`2026-12-04T12:00:00`). openAt이 더 빨라야 한다 (`INVALID_EVENT_PERIOD`) |

- 상품 수정(PUT)은 `stock`을 보낸 값으로 덮어쓴다. 이벤트를 만들거나 지우면 상품 재고가 바뀌므로, 수정 폼을 열 때 상품을 다시 조회한다.
- 회원 목록의 `withdrawn`은 없으면 전체, `true`면 탈퇴 회원만, `false`면 활성 회원만이다. `name`은 최대 10자다.

### 결제 요청 값 변환 (PortOne V2 브라우저 SDK)
| `/payments` 응답 | `PortOne.requestPayment` 인자 |
|---|---|
| `storeId`, `channelKey`, `paymentId`, `orderName`, `totalAmount` | 같은 이름 그대로 |
| `currency: "KRW"` | `currency: "KRW"` 그대로 (`@portone/browser-sdk` 0.2.x 기준. 예전 0.0.x는 `"CURRENCY_KRW"`였다) |
| `payment: "CARD"` | `payMethod: "CARD"` |
| `buyer: { name, phone, email }` (협의 필요 14) | `customer: { fullName: name, phoneNumber: phone, email }`. 없으면 넘기지 않는다. 화면에 보여 주거나 저장하지 않는다 |

- 같은 주문에 `READY` 결제가 있으면 `/payments`를 다시 불러도 같은 `paymentId`가 온다. 앞 결제가 `FAILED`가 된 뒤에는 새 `paymentId`가 온다.
- 주문은 생성 후 1분이 지나면 만료되어 `/payments`가 409를 돌려준다.
- `orderName`은 상품 이름이다. 찾지 못하면 "1K Gift 쿠폰"이 온다.

### 결제 확인 (`POST /payments/complete`)
서버가 PortOne에 결제를 조회해 반영한 뒤의 상태를 돌려준다. 웹훅과 같은 처리이고, 여러 번 불러도 결과가 같다.

| `status` | 뜻 |
|---|---|
| `READY` | 아직 결제되지 않음 |
| `PAID` | 금액·통화·상점이 맞아 결제와 주문이 완료됨 |
| `FAILED` | 결제창에서 취소했거나 결제에 실패함. 주문 기한 안이면 다시 결제할 수 있다 |
| `CANCELLED` | 환불됨 (결제 시간이 지난 뒤 결제, 금액 불일치 등은 서버가 자동 환불한다) |

- 없는 결제와 남의 결제는 404, PortOne 조회·환불 실패는 502(`INTERNAL_ERROR`)다. 502면 다시 불러 확인한다.

## 주문
시각은 이벤트와 같은 타임존 없는 `LocalDateTime` 문자열이다 (협의 필요 5).

```ts
DisplayStatus = 'PAID' | 'AWAITING_PAYMENT' | 'EXPIRED' | 'REFUNDED'
OrderSummary = { orderNo: string, productName: string | null, quantity: number, totalPrice: number, displayStatus: DisplayStatus, payable: boolean, orderedAt: LocalDateTime, expiredAt: LocalDateTime }
OrderDetail = OrderSummary & {
  eventId: string | null, unitPrice: number,
  payment: { paymentId: string, status: 'PAID' | 'CANCELLED', amount: number, payMethod: string, processedAt: LocalDateTime, refundReason: string | null } | null
}
// 결제 전 확인 화면
OrderCheckout = OrderSummary & {
  unitPrice: number, serverTime: LocalDateTime, pendingPaymentId: string | null,
  buyer: { name: string, phone: string /* 010-****-5678 */, email: string } | null
}
// 주문 만들기가 ALREADY_ORDERED(409)로 실패했을 때의 data
ExistingOrder = { orderNo: string, displayStatus: 'AWAITING_PAYMENT' | 'PAID' | 'EXPIRED', payable: boolean, expiredAt: LocalDateTime }
```
- 한 계정은 한 이벤트에 유효한 주문(결제 대기, 결제 완료)을 하나만 가질 수 있다 (백엔드 #50, #51). 또 주문하면 `ALREADY_ORDERED`와 `ExistingOrder`가 온다. `AWAITING_PAYMENT`면 그 `orderNo`로 결제를 이어 가고, `PAID`면 이미 산 것이고, `EXPIRED`면 서버가 정리한 뒤(30초마다) 다시 주문할 수 있다. 드물게 `data` 없이 올 수 있다 (그사이 주문이 만료된 경우).
- 주문을 만들면 이벤트 재고 1개를 선점하고, 1분(`expiredAt`) 안에 결제하지 않으면 만료된다. 서버는 30초마다 만료된 주문을 정리하고 재고를 되돌리므로, 품절이던 이벤트의 재고가 다시 생길 수 있다.
- `displayStatus`와 `payable`은 서버가 계산한다. 결제하기 버튼은 `payable`이 `true`일 때만 보여 준다. 기한이 지나면 정리 전이라도 `EXPIRED`로 온다.
- `payment`는 `PAID`나 환불된(`CANCELLED`) 결제만 온다. 그 밖에는 `null`이다.
- `checkout`은 만료되거나 이미 결제된 주문도 200으로 온다. 남은 시간은 `expiredAt - serverTime`으로 계산할 수 있다.
- `pendingPaymentId`가 있으면 결제창을 연 적이 있는 주문이다. 이미 결제됐을 수 있으므로 결제하기 전에 `/payments/complete`로 먼저 확인한다.

## 채팅 (server-chat)
| 항목 | 값 |
|---|---|
| STOMP 엔드포인트 | `ws://127.0.0.1:8081/ws/chat` (SockJS 없음). 서버 실행에 Redis(6379)와 server-api가 쓰는 MySQL이 필요하다 |
| 인증 | CONNECT 프레임 헤더 `Authorization: Bearer <accessToken>`. 헤더가 없으면 읽기 전용으로 접속된다. 토큰이 잘못됐거나 만료됐거나 탈퇴한 회원이면 연결되지 않는다. 이때 **아무 응답도 오지 않고 끊기지도 않는다** (협의 16). 그래서 프론트는 내 정보(`/users/me`)의 401로 만료를 확인한다. 접속 뒤 토큰이 만료되면 보낼 때마다 `TOKEN_EXPIRED` 에러가 온다 (연결은 유지) |
| 발행 | `/app/chat/send` `{ content (1~255자) }`. 닉네임은 보내지 않는다 (서버가 회원 정보에서 찾는다). 로그인하지 않았으면 `UNAUTHORIZED` 에러가 온다 |
| 구독 | `/topic/chat` → `{ chatId, nickname, content, createdAt, role: "USER" \| "ADMIN" }` |
| 숨김·가림 구독 | `/topic/chat/events` → `{ eventType, chatId }`. `CHAT_HIDDEN`이면 그 채팅을 화면에서 지우고, `CHAT_MASKED`면 내용을 `*****`로 바꾼다 |
| 에러 구독 | `/user/queue/errors` → `{ code, message, sanctionType?, expiresAt? }` (아래 "채팅 에러". REST envelope와 형식이 다르다) |
| 최근 내역 | `GET /api/v1/chats` (8081) → 최근 24시간 중 마지막 30개 (envelope 형식, 인증 없음). 모양은 `/topic/chat`과 같다. 숨긴 채팅은 빠지고 가린 채팅은 `*****`로 온다 |

발행은 `/app/chat/send`, 구독은 위의 세 곳만 된다. 백엔드 코드는 다른 목적지를 거부한다. 다만 거부를 알려 주지 않을 수 있다 (협의 16).

### 채팅 에러
| 코드 | 의미 |
|---|---|
| `VALIDATION_ERROR`, `INVALID_MESSAGE_FORMAT` | 내용이 비었거나 255자를 넘음, 메시지 형식 오류 |
| `UNAUTHORIZED`, `TOKEN_EXPIRED` | 로그인하지 않음, 접속 뒤 토큰 만료 |
| `CHAT_RATE_LIMITED` | 너무 빨리 보내서 방금 제재됨. `sanctionType`과 `expiresAt`이 함께 온다 |
| `CHAT_SANCTIONED` | 이미 제재 중이라 보낼 수 없음. `sanctionType`과 `expiresAt`이 함께 온다 |
| `CHAT_RATE_LIMIT_UNAVAILABLE`, `CHAT_PUBLISH_FAILED`, `CHAT_STORAGE_FAILED`, `INTERNAL_ERROR` | 서버 쪽 실패. 전송 결과를 알 수 없을 수 있다 |

- 5초에 10개까지 보낼 수 있다. 넘으면 `WARNING`(30초 전송 제한)이고, 같은 날 경고가 3번이면 `BAN`(관리자가 풀 때까지 정지)이다. `BAN`에는 `expiresAt`이 없다. 관리자(`ADMIN`)는 제한받지 않는다.

### 채팅 관리자 API (server-chat 8081, ADMIN)
envelope 형식이고 `Authorization: Bearer` 헤더가 필요하다.

| 메서드·경로 | 요청 | 응답 `data` |
|---|---|---|
| `POST /api/v1/admin/chats/messages/{chatId}/warnings` | `{ reason }` | `Sanction` |
| `POST /api/v1/admin/chats/messages/{chatId}/bans` | `{ reason }` | `Sanction` |
| `POST /api/v1/admin/chats/messages/{chatId}/hide` | | `{ eventType: "CHAT_HIDDEN", chatId }` |
| `GET /api/v1/admin/chats/sanctions?activeOnly=&userId=&page=&size=` | | `PageResponse<Sanction>` (`activeOnly` 기본 `true`) |
| `GET /api/v1/admin/chats/sanctions/{id}/evidence` | | `{ chatId, nickname, content, sentAt }` |
| `POST /api/v1/admin/chats/sanctions/{id}/revoke` | | `Sanction` |

- `reason`: `SPAM` / `ABUSE` / `ADVERTISEMENT` / `PRIVACY` / `OTHER`
- `Sanction`: `{ id: number, chatId, nickname, sanctionType: "WARNING" | "BAN", reason, expiresAt, revokedAt, revoked, active, createdAt, createdBy, updatedBy }`

참고 클라이언트: 백엔드 `server-chat/src/main/resources/static/chat-test.html` (`@stomp/stompjs` 7.2.0).

## 이벤트
백엔드 PR #24에서 머지됐다. 외부 식별자는 `eventId`(UUID 문자열)다.

```ts
// 공개 (목록, 다음 이벤트): 상품 정보와 수량이 없다
EventSummary = { eventId: string, price: number, openAt: LocalDateTime, closeAt: LocalDateTime, status: 'OPEN' | 'CLOSED' }
// 로그인한 회원 (이벤트 결과). 당첨자는 결제까지 끝낸 주문의 회원이고 주문한 순서다
EventResult = { eventId: string, productName: string, price: number, totalStock: number, remainingStock: number, winners: { nickname: string, wonAt: LocalDateTime, mine: boolean }[] }
// 관리자 전용 (단건, 생성, 수정)
EventDetail = EventSummary & { productCode: string, productName: string, totalStock: number, remainingStock: number }
```
- `GET /events/{eventId}/result`: 이벤트 시각을 확인하지 않아서 오픈 전이나 진행 중에도 응답이 온다. 결제한 사람이 없으면 `winners`는 빈 배열이다.
- `GET /events/upcoming`: 진행 중인 이벤트(`openAt <= 지금 < closeAt`)가 있으면 그것, 없으면 가장 빨리 시작할 이벤트, 둘 다 없으면 `data` 없이 온다. 메인 화면용이다.
- `status`는 이벤트를 만들 때 항상 `OPEN`이고 시각에 따라 바뀌지 않는다. 예정·진행 중·마감은 `openAt`/`closeAt`과 서버 기준 시각으로 **표시만** 계산한다. 살 수 있는지는 서버가 주문을 만들 때 판단한다 (`EVENT_NOT_OPEN`, `OUT_OF_STOCK`).
- 시각은 타임존 없는 `LocalDateTime` 문자열(`2026-12-04T12:00:00`)이다. 한국 시간으로 보고 schema에서 epoch ms로 바꾼다 (협의 필요 5).
- 이벤트를 만들면 상품 재고가 이벤트로 옮겨지고, 주문은 이벤트의 `remainingStock`만 줄인다. 주문이 만료되면 되돌린다.
- 시작한 이벤트는 수정·삭제할 수 없다 (`EVENT_ALREADY_STARTED`).

## 백엔드 협의 필요
프론트 MVP 흐름을 막는 항목. 해결되면 줄을 지우지 말고 "해결 (커밋/PR)"을 적는다.

| # | 항목 | 영향 | 제안 |
|---|---|---|---|
| 1 | 이벤트 조회 API 없음 (목록·상세) | 홈·이벤트 화면을 만들 수 없음 | **부분 해결 (백엔드 #24)**: 목록·다음 이벤트는 공개. 로그인한 회원용 결과 API가 생겼다 (#44). **더 요청하지 않음 (ADR-019)**: 이벤트 상세는 로그인한 회원만 봐서 비로그인용 상세는 필요 없다 (13번) |
| 2 | 이벤트 상태에 예정(`SCHEDULED`) 없음, 생성 즉시 `OPEN` | 예정 이벤트를 구분할 수 없음 | `SCHEDULED`/`OPEN`/`SOLD_OUT`/`CLOSED`를 서버가 계산해서 응답 |
| 3 | `POST /orders`가 숫자 `eventId`·`productId`를 요구하지만, API는 UUID `eventId`와 상품 `code`만 노출 | 주문을 만들 수 없음 | **해결 (백엔드 #35, #36)**: `{ eventId: UUID }`만 받는다. 프론트 order 파트도 이 모양으로 보낸다 |
| 4 | 서버 시각 API 없음. `Date` 헤더는 CORS에서 JS가 읽을 수 없음 | 카운트다운 기준이 기기 시계가 됨 | `GET /api/v1/time` → `{ now: ISO-8601 with offset }`, 또는 `Access-Control-Expose-Headers: Date`. **부분 해결 (백엔드 #42)**: 결제 전 확인 응답(`/orders/{orderNo}/checkout`)에 `serverTime`이 있다. 이벤트 카운트다운에 쓸 API는 아직 없다 |
| 5 | 날짜가 `LocalDateTime`(타임존 없음)으로 직렬화되고 서버 JVM 타임존을 따른다 | 배포 환경에 따라 9시간 어긋날 수 있음 | `OffsetDateTime` 또는 `Instant`(ISO-8601 + 오프셋)로 응답 |
| 6 | 결제 웹훅이 주문·결제를 `PAID`로 바꾸지 않음, 결제 상태 조회 API 없음 | 결제 성공을 확인할 수 없음 | **해결 (백엔드 #28, 결제 실패 상태는 #38)**: `POST /api/v1/payments/complete` (위 "결제 확인"). 프론트 결제 결과 화면이 쓰고, 완료는 `PAID`일 때만 보여 준다 |
| 7 | 내 주문·상품 API 없음, 상품 엔티티 없음 | 내 상품 화면을 만들 수 없음 | `GET /api/v1/me/products`. **부분 해결 (백엔드 #41)**: 내 주문 목록·상세가 생겼다 (위 "주문"). **더 요청하지 않음 (ADR-018)**: 기프티콘은 관리자가 문자로 전달해서 구매한 기프티콘(쿠폰 번호 등)을 주는 API와 엔티티는 필요 없다 |
| 8 | refresh 없음, 토큰 10분 만료 | 이벤트를 기다리거나 결제하는 중에 로그인이 풀림 | **해결 (백엔드 #48)**: 로그인·재발급에서 두 토큰 발급, 로그아웃에서 회수. `/me`는 **해결 (백엔드 #27)**: `GET /api/v1/users/me` |
| 9 | 주문 생성 시 이벤트 오픈 여부, 재고, 중복 구매를 검사하지 않음 | 프론트가 막아도 우회 가능 | 서버 검증 추가, 전용 에러 코드. **해결 (오픈 여부·재고는 백엔드 #35, #36, 중복 주문은 #50, #51)**: `EVENT_NOT_OPEN`, `OUT_OF_STOCK`, `ALREADY_ORDERED`로 알려 준다 (위 "주문") |
| 10 | 채팅 WebSocket에 허용 origin 설정 없음, 에러 형식이 REST와 다름 | 프론트 도메인에서 연결 실패 가능 | `setAllowedOriginPatterns` 설정, 에러 형식 통일 검토. (채팅 인증은 **해결 (백엔드 #25)**: CONNECT에 Bearer 토큰) |
| 11 | OpenAPI(springdoc) 문서 없음 | 이 문서를 손으로 유지해야 함 | springdoc 도입 시 스키마 자동 생성 검토 (ADR-002) |
| 12 | 주문 만료 시각을 응답으로 주지 않음 (서버 `OrderEntity.expiredAt`에는 있음) | 결제 화면이 남은 시간을 정확히 모름. 지금은 주문 직후 프론트가 `serverNow() + 1분`을 계산해 넘긴다 | **요청**: 주문 응답에 `expiredAt`(ISO-8601 + 오프셋)을 넣어 달라. 프론트는 오면 쓰고, 없으면 `serverNow() + 1분`을 쓴다. **부분 해결 (백엔드 #35, #36)**: 주문 응답에 `expiredAt`이 온다. 오프셋이 없어서 프론트는 아직 `serverNow() + 1분`을 쓴다 (5번). 결제 화면은 이 값을 읽지 않고 결제 전 확인 응답의 `expiredAt - serverTime`으로만 남은 시간을 센다 (ADR-022) |
| 13 | 공개 이벤트 응답에 상품 이름·남은 수량이 없고, 사용자용 이벤트 상세 API가 없음 (백엔드 주석: 비로그인 공개라서 일부러 뺐다) | 무엇을 파는지, 몇 개 남았는지 보여 줄 수 없음. 품절 표시 불가 | 공개해도 되는 필드(`productName`, `remainingStock`)를 넣은 사용자용 상세 API. **부분 해결 (백엔드 #44)**: 로그인한 회원은 `GET /events/{eventId}/result`로 두 값을 볼 수 있다. **더 요청하지 않음 (ADR-019)**: 두 값은 로그인한 회원에게만 보여 준다 (남은 수량은 상세 화면에서만). 비로그인용 상세 API와 `/result` 응답에 오픈·마감 시각을 넣는 것은 요청하지 않는다 |
| 14 | PortOne 채널이 KG이니시스 V2라서 구매자 이름·휴대폰 번호·이메일이 없으면 결제창이 열리지 않는다 (2026-12-04 실제 백엔드로 확인: PortOne `BadRequest` "이니시스 V2 일반 결제의 경우 구매자 이메일은 필수 입력입니다") | 실제 결제를 할 수 없음 | **해결 (백엔드 #28)**: `POST /payments` 응답에 `buyer: { name, phone, email }`(주문한 회원 정보)가 온다. 프론트는 PortOne `customer`로 바꿔 넘긴다 |
| 15 | 주문의 재고 차감 방식 기본값이 락 없음(`kift.order.stock-strategy`의 기본값 `no-lock`)이고, `application.yaml`에 다른 값이 없다 | 동시에 주문하면 재고보다 많이 팔릴 수 있음 | 배포 설정에서 동시성을 막는 방식(`pessimistic`, `conditional-update` 등)을 쓰는지 백엔드에 확인 |
| 16 | 채팅 CONNECT의 토큰이 잘못됐거나 만료됐을 때 ERROR 프레임도 종료도 오지 않는다 (2026-12-20 로컬 채팅 서버로 확인: 유효한 토큰과 토큰 없음은 바로 `CONNECTED`, 잘못된 토큰은 20초 동안 무응답). 백엔드 `WebSocketConfig`의 `setPreserveReceiveOrder(true)`를 켜면 Spring(`OrderedMessageChannelDecorator`)이 인터셉터의 예외를 로그만 남기고 넘기기 때문으로 보인다 | 프론트가 거절된 이유를 알 수 없다. 거절된 연결이 서버에 남는다 | 인증에 실패하면 ERROR를 보내고 연결을 끊는다 (`StompAuthChannelInterceptor` 주석에 적힌 원래 의도). 그전까지 프론트는 10초 안에 연결되지 않으면 스스로 끊고 내 정보로 로그인 만료를 확인한다 |
| 17 | 결제창을 닫아도 결제가 `READY`로 남는다. 결제창을 닫으면 PortOne 브라우저 SDK가 `{ paymentId, code: "FAILURE_TYPE_PG", message: "사용자가 결제를 취소하였습니다." }`를 주지만, `POST /payments/complete`는 `paymentId`만 받는다 (develop `77d0461`의 `CompletePaymentRequest`) | 닫은 결제가 `READY`로 남아 다시 결제할 때 같은 결제 번호로 결제창을 연다 | **요청**: 선택 필드 `code`를 받아, `FAILURE_TYPE_PG`이고 PortOne 조회로 미결제가 확인될 때만 결제를 `FAILED`로 바꾼다. 주문은 `PENDING`으로 둔다. 프론트는 결제 번호가 일치할 때만 `code`를 보낸다 (#69) |
