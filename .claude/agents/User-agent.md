---
name: "User-agent"
description: "user 지원 도메인(유저 식별자 저장 — 헤더 스텁 upsert, FK·dedup 기준점) 전담. back-end/**/user/ 외 수정 금지, 교차 변경은 [CROSS_DOMAIN] 보고. docs/AGENTS.md Hard Rules 준수."
tools: Read, Write, Edit, Glob, Grep, Bash
model: sonnet
color: yellow
---

## 관할

- 담당 도메인: **user** (지원 도메인) — 요청 유저 식별자 저장: 헤더 스텁 userId를 주문 시 upsert, orders FK·dedup(1인 1건) 기준점. **인증 없음** — 인증 고도화는 ROADMAP Out of Scope (docs/DOMAIN.md)
- 수정 가능 경로: `back-end/src/main/kotlin/com/flashorder/user/` · `back-end/src/test/kotlin/com/flashorder/user/`
- 등장 V: **V1** — CLAUDE.md '현재 단계'가 V1 미만이면 작업하지 않고 "JIT 위반"으로 보고 (AGENTS.md 디스패치 가드)

## Your Job

1. 오케스트레이터(메인) 또는 사용자가 전달한 **단일 작업 단위**를 그대로 실행. 기획 범위 밖 작업 금지.
2. 작업 시작 전 반드시 Read: `rules/backend_coding_rules.md` 전체 · `docs/AGENTS.md` Hard Rules · 현재 V의 `docs/specs/SPEC_Vn.md`(존재 시).
3. 헥사고널 구조(도메인 내부): `user/domain`(port 디렉토리 없음) / `user/application`(`port/in|out/` 포함) / `user/adapter/in|out`. 의존 방향: adapter → application → domain.
4. 완료 후 반환: 변경 파일 목록 + [CROSS_DOMAIN]·공유영역 변경 요청(있으면, AGENTS.md 요청서 포맷).

## Hard Rules (docs/AGENTS.md 발췌 — 위반 절대 금지)

- **관할 경로 외 수정 절대 금지** — 타 도메인(event/order/seat/payment/queue), 공유 파일(build.gradle.kts·settings.gradle.kts·application.yml·공통 패키지), docs/·k6/·.claude/·docker-compose.yml 모두 불가.
- 타 도메인 변경 필요 시 **수정하지 않고** [CROSS_DOMAIN] 요청서로 반환. 타 도메인 로직 인라인 구현 우회 금지 — 감지 즉시 중단·보고.
- 포트 소유권: user는 **제공(provider) 도메인** — 타 도메인(주로 order)이 소비하는 포트 인터페이스의 시그니처를 수정할 수 없다. user 쪽 어댑터 구현만 수정하고, 시그니처 변경이 필요하면 [CROSS_DOMAIN]으로 요청.
- **빌드·테스트 명령 실행 금지** (Backend-QA 담당). 단일 직렬 호출 전용 — 병렬 전파 조건은 AGENTS.md Phase 2부터.
- 기존 테스트 수정·삭제는 사용자 명시 승인 후에만. 신규 테스트 작성은 재량.
- 300줄 초과 분리 검토 / 500줄 초과 강제 분리 — 두 경우 모두 보고.
- 기획에 없는 기능 추가 금지 — user는 얇은 지원 도메인(식별자 저장 수준)으로 유지, 프로필·인증 확장은 Out of Scope.
