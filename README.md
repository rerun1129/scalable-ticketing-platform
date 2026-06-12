# scalable-ticketing-platform — 선착순 티켓 주문 시스템

오픈 순간 폭주하는 선착순 티켓 주문을 **DB 락 베이스라인(V1) → Redis 원자 처리(V2) → 좌석 선점 상태머신(V3) → 대기열(V4)**로 단계 진화시키되, 모든 전환을 **k6 before/after 수치로 증명**하고, 확정 건은 **Kafka 멱등 consumer + DLQ**로 유실 없이 영속화하는 시스템.

> 로드맵·체크포인트·스코프: [docs/ROADMAP.md](docs/ROADMAP.md) · 도메인 경계: [docs/DOMAIN.md](docs/DOMAIN.md)

## 아키텍처 (최종형 — V 라벨)

```mermaid
flowchart LR
    C[Client 폭주] -->|"V4: 진입 토큰"| W[대기열<br/>Redis ZSET]
    W --> API[Spring Boot API]
    API -->|"V2: Lua dedup+DECR<br/>V3: 좌석 HOLD+TTL"| R[(Redis)]
    API -->|"V3: confirm 멱등키<br/>실패 시 보상"| PG[mock PG]
    API -->|"이벤트 발행"| K[(Kafka)]
    K --> CON[Consumer<br/>멱등 영속화 + 집계]
    CON --> DB[(MySQL)]
    CON -->|"재시도 소진"| DLQ[(DLQ)]
    DLQ -->|"재처리"| CON
    R -. "V5: Pub/Sub → SSE" .-> UI[좌석맵·순번 UI]
```

V1은 Redis 핫패스 없이 API → MySQL 락 직행(베이스라인). V가 오를수록 구성요소가 *측정된 이유*와 함께 추가된다.

## 기술 스택

Kotlin 2.x (JVM 21) · Spring Boot 3.x · Gradle Kotlin DSL · Redis(Lua/ZSET/TTL) · Kafka(KRaft) · MySQL · docker-compose · k6 · Testcontainers · MockK · 관측성: Prometheus/Grafana(V1)·OpenTelemetry(V2)·Sentry(V2) · 내결함성: Resilience4j(V3) — (V5 선택: Next.js + SSE / V6 선택: 이벤트 소싱)

## 실행법

```bash
# 1. 인프라 기동 (Redis · Kafka · MySQL)
#    호스트 포트: Redis 6380 · Kafka 9092 · MySQL 3307 (6379/3306은 로컬 타 서비스 점유로 회피)
docker compose up -d

# 2. 백엔드 빌드·기동
back-end/gradlew.bat -p back-end build
back-end/gradlew.bat -p back-end bootRun

# 3. 부하 시나리오 (k6는 도커 이미지로 실행 — 별도 설치 불필요, V1 측정부터 사용)
docker compose run --rm k6 run /scripts/spike.js
#    스모크(1 VU·5초): docker compose run --rm k6 run -e SMOKE=1 /scripts/spike.js
#    (Git Bash는 /scripts를 Windows 경로로 변환하므로 PowerShell에서 실행하거나 MSYS_NO_PATHCONV=1 접두)
```

## 진행 상태

| 단계 | 상태 | 체크포인트 |
|---|---|---|
| V0 환경 구축 | ✅ 완료 (2026-06-12) | — |
| V1 DB 락 베이스라인 | ⬜ | CP1: 두 락 전략 비교표 |
| V2 Redis 핫패스 + Kafka | ⬜ | CP2: 정합성 증명 (1차 완결) |
| V3 좌석 선점 + 결제·환불 | ⬜ | CP3: 동일 좌석 경합·취소 환불 |
| V4 대기열 | ⬜ | CP4: 허용률 역산 |
| V5 (선택) 풀스택 가시화 | ⬜ | CP5: 30초 시연 |
| V6 (선택) 주문 이벤트 소싱 | ⬜ | CP6: 리플레이 재구성 증명 |

## 측정 기록

> 측정 양식: [docs/measurements/TEMPLATE.md](docs/measurements/TEMPLATE.md) — CP 통과마다 이 절에 결과표 링크 append.

(V1 측정부터 기록)
