## 프로젝트

선착순 티켓 주문 시스템 `scalable-ticketing-platform`(약칭 `ticketing` — 패키지·DB·컨테이너 식별자) — DB 락 베이스라인(V1) → Redis 원자 처리(V2) → 좌석 선점(V3) → 대기열(V4)로 단계 진화. 모든 전환은 k6 before/after 수치로 증명.

* 로드맵(단계·체크포인트·Out of Scope): docs/ROADMAP.md — 기획·구현 전 필독. **본문 복붙 금지, 참조만.**
* 도메인 경계(코어 5 + 지원 1)·작업 분리 기준: docs/DOMAIN.md
* 에이전트 운영 구조(오케스트레이터·도메인 에이전트 토폴로지 SSOT): docs/AGENTS.md
* **현재 단계: V0 완료 — V1 진입 대기 (SPEC_V1 JIT 작성 전)** — V 전환 시 이 줄과 아래 SPEC 참조를 갱신
* 현재 V SPEC: 없음 (V1부터 docs/specs/SPEC_Vn.md를 해당 V 시작 직전 JIT 작성)
* 스택: Kotlin 2.x (JVM 21) · Spring Boot 3.x · Gradle Kotlin DSL · Redis · Kafka(KRaft) · MySQL · docker-compose · k6 · Testcontainers · MockK · 관측성: Prometheus/Grafana(V1)·OTel(V2)·Sentry(V2) · 내결함성: Resilience4j(V3) — (V5 선택: Next.js+SSE / V6 선택: 이벤트 소싱)



## 빌드 명령어

### 백엔드

* back-end/gradlew.bat -p back-end build
* back-end/gradlew.bat -p back-end bootRun
* back-end/gradlew.bat -p back-end test

### 인프라·부하

* docker compose up -d / docker compose down  (Redis·Kafka(KRaft)·MySQL — k6는 profile이라 미기동)
* docker compose run --rm k6 run /scripts/<시나리오>.js  (k6는 도커 이미지 실행, 스모크: -e SMOKE=1)

### 프론트엔드 (V5 선택 단계 — front-end/ 생성 후에만 유효, 그 전 실행 금지)

* npm --prefix front-end run dev
* npm --prefix front-end run build
* npm --prefix front-end run lint



## 규칙

* Critical - 코드 파일 하나의 코드가 300줄이 넘어가면 분리 검토, 500줄이 넘어가면 무조건 분리. 두 케이스 모두 사용자에게 보고. (테스트 코드 클래스 예외)
* Critical - 테스트의 수정 및 삭제는 에이전트 단독 판단이 아닌 사용자의 명시적인 승인을 얻은 후에 진행. 신규 작성은 Backend/Frontend-coder 재량.
* Critical - 워크트리(isolation:"worktree") 사용 절대 금지. 모든 서브 에이전트는 메인 작업 디렉토리에서 직접 작업.
* 메인 에이전트는 오케스트레이션 역할만 담당하며 각 서브 에이전트에 전달할 내용만을 Input / Output함. 단, 교차 도메인 변경의 일괄 적용은 docs/AGENTS.md Hard Rule 3(기본 위임, 기계적 소규모 반영만 직접)을 따름.
* 에이전트 토폴로지는 docs/AGENTS.md(SSOT), 실행 절차(승인 게이트·QA·커밋)는 .claude/agents/PIPELINE.md 참조 필수. Phase 0(도메인 에이전트 구현 전) 실행 기준은 PIPELINE.md.

* Plan Mode에서 plan 출력 시 10~20줄 사이로 간결하게 요약해서 출력할것. 사용자 요청이 있으면 상세 설명 첨부 가능. 단, 20줄 이내로 요약이 불가능한 경우에는 사용자에게 상세 설명 첨부 요청 가능.

### 프로젝트 운영 규칙 (요약 — 상세는 docs/ROADMAP.md)

* CP 게이트 — 체크포인트 미통과 시 다음 V 진입 금지. 수치 없는 V 종료 불가.
* JIT 스펙 — SPEC_Vn은 해당 V 시작 직전에만 작성. 미래 V SPEC·스텁 선작성 금지.
* 측정 표준 — 모든 수치는 before→after + 컨텍스트(머신·데이터 규모·엔드포인트) 명기. 단독 절대값 금지.
* 스코프 경계 — ROADMAP 'Out of Scope' 목록 침범 금지. 편입은 "현재 CP 통과 + ADR 명시적 결정" 충족 시에만.
* 즉시 회수 — CP 통과마다 README 동적부·이력서 bullet 갱신. 메인은 CP 통과 보고 시 사용자에게 리마인드.


## 디렉토리 구조

'back-end/' Kotlin/Spring Boot 백엔드(헥사고널) 'front-end/' Next.js 프론트엔드(V5에서 생성) 'docs/' ROADMAP.md·DOMAIN.md·AGENTS.md·specs/(SPEC_Vn)·adr/(ADR-00n) 'k6/' 부하 시나리오(공유영역) 'rules/' 코딩 규칙 루트 docker-compose.yml(Redis·Kafka·MySQL, 공유영역)
