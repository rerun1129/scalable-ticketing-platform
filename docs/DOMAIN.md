# 도메인 분류 (scalable-ticketing-platform)

> 작업 분리 기준이 되는 도메인 경계 정의. ROADMAP의 V 진행에 따라 도메인이 **추가**된다 — 등장 V 전에 미리 만들지 않는다(JIT).
> 유비쿼터스 언어: Event · TicketType · Order · User · (V3+) Seat · Hold

## 한눈에 보기 — 코어 5 + 지원 1

| # | 도메인 | 등장 V | 핵심 책임 | 의존 (포트 호출) |
|---|--------|:------:|-----------|------------------|
| 1 | **event** | V0 | 공연(Event)·티켓타입(TicketType) 카탈로그. 시드 데이터 + 조회만 (어드민 없음) | 없음 (최하위) |
| 2 | **user** (지원) | V1 | 요청 유저 식별자 저장 — 헤더 스텁 userId를 주문 시 upsert. orders FK·dedup(1인 1건) 기준점. 인증 없음 | 없음 |
| 3 | **order** | V1~V2 | 주문 생성 핫패스(V1 DB 락 → V2 Redis Lua dedup+DECR) · `OrderReserved` 발행 · consumer 멱등 영속화·판매 집계·DLQ·대사 · (V3+) 취소 상태 전이·자원 반환 트리거 | event, user, (V3+) seat·payment |
| 4 | **seat** | V3 | 좌석 상태머신 `AVAILABLE→HOLD→CONFIRMED\|EXPIRED(→AVAILABLE)` · TTL 만료 회수 · confirm/expire/취소 race CAS · 취소 시 `AVAILABLE` 복귀 | 없음 (order가 포트로 사용) |
| 5 | **payment** | V3 | mock PG confirm·refund — 멱등키 · 타임아웃/실패 보상 · 중복 결제·중복 환불 방지 | 없음 (order가 포트로 사용) |
| 6 | **queue** | V4 | ZSET 대기열 — 진입 토큰 발급·순번 조회·검증 · rate limit. API 앞단 게이트(핫패스 진입 전 필터) | 없음 (독립) |

## 도메인이 아닌 것 (분류 주의)

- **취소·환불** — 새 도메인 아님. order(상태 전이 + 자원 반환 트리거) + payment(refund 멱등·보상) + 비동기 파이프라인(`OrderCancelled`/`PaymentRefunded` 이벤트·집계 보정·대사 확장)의 유스케이스 확장. V3에서 구현.
- **재고 카운터(수량제 DECR)** — 별도 inventory 도메인으로 빼지 않는다. V2에서는 order의 Redis 아웃 어댑터. 좌석만 V3에서 seat 도메인으로 분리 — fungible(카운터) vs non-fungible(좌석)의 차이가 이 프로젝트의 차별화 축이라 합치지 않는다.
- **V5 실시간 가시화(SSE·Redis Pub/Sub)** — 도메인이 아니라 어댑터 계층(adapter/in SSE 엔드포인트 + Pub/Sub 구독).
- **환불 이후 정산·취소 수수료·user 프로필 확장** — 만들지 않는다 (ROADMAP Out of Scope 준수).

## 헥사고널 패키지 매핑

도메인당 패키지 1세트(domain / application / adapter in·out). 의존 방향: adapter → application → domain. 도메인 간 호출은 application 레이어의 포트 인터페이스로만.

```
back-end/src/main/kotlin/com/ticketing/
├── event/      (V0)  domain · application · adapter
├── user/       (V1)
├── order/      (V1~) ← V2에서 Redis 어댑터·Kafka 발행/consumer, V3에서 취소 유스케이스 추가
├── seat/       (V3)
├── payment/    (V3)
└── queue/      (V4)
```

세부 키 설계는 각 V의 SPEC_Vn에서 확정 (이 문서는 경계만 정의).

## 작업 분리 가이드 (파이프라인 작업 단위)

- **1 작업 단위 = 1 도메인** 원칙. 도메인끼리 포트로만 만나므로 순차 구현해도 충돌이 적다 (병렬 전파는 docs/AGENTS.md의 안전 조건 충족 시에만).
- 예: V3 = ① seat 상태머신 ② payment 멱등·보상·환불 ③ order 통합(취소 API·이벤트 확장) — 3단위.
- 도메인마다 도메인 에이전트가 1:1 관할한다 — 에이전트 토폴로지·교차 도메인 프로토콜은 docs/AGENTS.md.
- 도메인 신설·경계 변경은 이 문서 갱신 + 사용자 승인 후에만.
