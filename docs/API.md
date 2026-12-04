# 백엔드 API 계약 (프론트 기준 미러)

> 기준: `1kift/backend` `develop` @ `c4947d2` (2026-12-03). 백엔드에 OpenAPI 문서가 없어서 코드를 읽고 옮겼다.
> 백엔드가 바뀌면 이 문서, `features/*/api`의 zod 스키마, MSW 핸들러를 같은 PR에서 함께 고친다.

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
| `INVALID_PRICE` | 400 | 상품 | 판매가 > 정가 |
| `PRODUCT_NOT_FOUND` | 404 | 상품 | |
| `PRODUCT_NOT_DELETED` | 409 | 상품 | 삭제되지 않은 상품 복구 시도 |

주의: 주문·결제 오류는 전용 코드 없이 `NOT_FOUND`/`CONFLICT`와 한국어 메시지로 온다. 메시지 문구로 분기하지 말고 코드와 HTTP 상태로만 분기한다. 결제 만료 시 서버 메시지("쿠폰 1장의 결제 금액은 1,000원입니다.")가 실제 상황과 맞지 않으므로 화면 문구는 프론트에서 정한다.

## 인증
- 방식: JWT Bearer. 요청 헤더 `Authorization: Bearer <accessToken>`. 쿠키·세션 없음.
- 로그인: `POST /api/v1/auth/login` `{ email, password }` → `data: { accessToken }`. 컨트롤러가 아니라 필터가 처리한다.
- 토큰 만료: 10분. 토큰 payload: `sub`(이메일), `type: "access"`, `name`, `role`(`USER`|`ADMIN`). 사용자 이름과 권한은 토큰을 디코드해서 얻는다 (서명 검증은 서버 몫).
- refresh, 로그아웃, `/me` API 없음.
- CORS: `/api/**`에 모든 origin 허용, credentials 미허용.

## 엔드포인트 (server-api)
| 메서드·경로 | 권한 | 요청 | 응답 `data` |
|---|---|---|---|
| `POST /api/v1/auth/signup` | 공개 | `{ email, password, name, nickname, phone }` | 생성된 회원 ID(number), 201 |
| `POST /api/v1/auth/login` | 공개 | `{ email, password }` | `{ accessToken }` |
| `GET /api/v1/auth/check/email?value=` | 공개 | | `{ available: boolean }` |
| `GET /api/v1/auth/check/nickname?value=` | 공개 | | `{ available: boolean }` |
| `GET /api/v1/auth/check/phone?value=` | 공개 | | `{ available: boolean }` |
| `GET /api/v1/products?keyword=&includeDeleted=&page=&size=` | ADMIN | | `PageResponse<ProductDetail>` |
| `POST /api/v1/products` | ADMIN | `{ code, name, originalPrice, sellPrice, stock }` | 상품 |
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

- 같은 주문으로 `/payments`를 다시 부르면 같은 `paymentId`가 온다 (멱등).
- 주문은 생성 후 1분이 지나면 만료되어 `/payments`가 409를 돌려준다.

## 채팅 (server-chat)
| 항목 | 값 |
|---|---|
| STOMP 엔드포인트 | `ws://127.0.0.1:8081/ws/chat` (SockJS 없음) |
| 발행 | `/app/chat/send` `{ nickname (≤20), content (≤255) }` |
| 구독 | `/topic/chat` → `{ chatId, nickname, content, createdAt }` |
| 에러 구독 | `/user/queue/errors` → `{ code, message }` (REST envelope와 형식이 다르다) |
| 최근 내역 | `GET /api/v1/chats` → 최근 24시간 중 마지막 30개 (envelope 형식) |
| 인증 | 없음 |

참고 클라이언트: 백엔드 `server-chat/src/main/resources/static/chat-test.html` (`@stomp/stompjs` 7.2.0).

## 이벤트 (아직 develop에 없음)
`origin/feature-event` 브랜치에만 있다. 머지되면 이 절을 다시 쓴다.
- `POST /api/v1/events` (ADMIN) `{ productCode, price, stock, openAt, closeAt }` → `{ eventId(UUID), productCode, productName, price, totalStock, remainingStock, openAt, closeAt, status }`
- `status`: `OPEN` | `CLOSED`만 있다. 생성 시 `openAt`과 상관없이 `OPEN`으로 저장된다.
- 이벤트를 만들면 상품 재고가 이벤트로 옮겨지고, 주문은 이벤트의 `remainingStock`만 줄인다.
- 상품의 `originalPrice`/`sellPrice`가 `price` 하나로 바뀔 예정이다.

## 백엔드 협의 필요
프론트 MVP 흐름을 막는 항목. 해결되면 줄을 지우지 말고 "해결 (커밋/PR)"을 적는다.

| # | 항목 | 영향 | 제안 |
|---|---|---|---|
| 1 | 이벤트 조회 API 없음 (목록·상세), `feature-event` 미머지 | 홈·이벤트 화면을 만들 수 없음 | `GET /api/v1/events`, `GET /api/v1/events/{eventId}` 공개 API |
| 2 | 이벤트 상태에 예정(`SCHEDULED`) 없음, 생성 즉시 `OPEN` | 예정 이벤트를 구분할 수 없음 | `SCHEDULED`/`OPEN`/`SOLD_OUT`/`CLOSED`를 서버가 계산해서 응답 |
| 3 | `POST /orders`가 숫자 `eventId`·`productId`를 요구하지만, API는 UUID `eventId`와 상품 `code`만 노출 | 주문을 만들 수 없음 | 요청을 `{ eventId: UUID }` 하나로 (상품은 이벤트에서 결정) |
| 4 | 서버 시각 API 없음. `Date` 헤더는 CORS에서 JS가 읽을 수 없음 | 카운트다운 기준이 기기 시계가 됨 | `GET /api/v1/time` → `{ now: ISO-8601 with offset }`, 또는 `Access-Control-Expose-Headers: Date` |
| 5 | 날짜가 `LocalDateTime`(타임존 없음)으로 직렬화되고 서버 JVM 타임존을 따른다 | 배포 환경에 따라 9시간 어긋날 수 있음 | `OffsetDateTime` 또는 `Instant`(ISO-8601 + 오프셋)로 응답 |
| 6 | 결제 웹훅이 주문·결제를 `PAID`로 바꾸지 않음, 결제 상태 조회 API 없음 | 결제 성공을 확인할 수 없음 | 웹훅에서 상태 갱신 + `GET /api/v1/orders/{orderNo}` |
| 7 | 내 주문·쿠폰 API 없음, 쿠폰 엔티티 없음 | 내 쿠폰 화면을 만들 수 없음 | `GET /api/v1/me/coupons` |
| 8 | refresh, `/me` 없음, 토큰 10분 만료 | 결제 중 만료 시 흐름이 끊김 | refresh 토큰 발급 또는 만료 시간 조정, `GET /api/v1/me` |
| 9 | 주문 생성 시 이벤트 오픈 여부, 재고, 중복 구매를 검사하지 않음 | 프론트가 막아도 우회 가능 | 서버 검증 추가, 전용 에러 코드(`EVENT_NOT_OPEN`, `SOLD_OUT`, `ALREADY_ORDERED` 등) |
| 10 | 채팅 WebSocket에 허용 origin 설정 없음, 에러 형식이 REST와 다름 | 프론트 도메인에서 연결 실패 가능 | `setAllowedOriginPatterns` 설정, 에러 형식 통일 검토 |
| 11 | OpenAPI(springdoc) 문서 없음 | 이 문서를 손으로 유지해야 함 | springdoc 도입 시 스키마 자동 생성 검토 (ADR-002) |
| 12 | 주문 만료 시각을 응답으로 주지 않음 (서버 `OrderEntity.expiredAt`에는 있음) | 결제 화면이 남은 시간을 정확히 모름. 지금은 주문 직후 프론트가 `serverNow() + 1분`을 계산해 넘긴다 | `POST /orders` 응답에 `expiredAt`(ISO-8601 + 오프셋) 추가 |
