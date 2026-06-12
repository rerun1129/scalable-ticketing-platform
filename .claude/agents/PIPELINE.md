# Agent Pipeline

> 에이전트 토폴로지(오케스트레이터·도메인 에이전트)의 SSOT는 **docs/AGENTS.md**. 본 문서는 실행 절차(승인 게이트·QA 루프·커밋·마커)를 관할한다. 본 문서의 "도메인"은 기술 영역(back-end/front-end)을 뜻한다 — 업무 도메인(order·seat 등)과 구분.

메인 에이전트는 오케스트레이션 전담. 각 서브 에이전트의 입출력을 전달하고 사용자 승인 게이트를 관리한다. 직접 코드 작성/검수/실행하지 않는다 (예외: docs/AGENTS.md Hard Rule 3의 교차 도메인 기계적 반영).

## 흐름

```
사용자 요청
  → [Planner]                    기획 + 도메인별 작업 단위 분할
  → [메인] 사용자 승인 요청
  → (승인) 도메인별 순차 구현:
      · back-end 변경 있으면:
            echo "backend" > .claude/.coder_scope
            → [Backend-coder] 구현 (빌드·테스트 미수행, Backend-QA 담당)
            → rm -f .claude/.coder_scope
            → [메인] git add <변경파일> && git commit
      · front-end 변경 있으면:
            echo "frontend" > .claude/.coder_scope
            → [Frontend-coder] 구현 (빌드·lint 미수행, Frontend-QA 담당)
            → rm -f .claude/.coder_scope
            → [메인] git add <변경파일> && git commit
      · 공유영역(docs/, k6/, docker-compose.yml, .claude/ 등) → 메인 직접 처리 → git add + commit
  → QA 단계 (도메인별 분기):
      · back-end만 변경 → [Backend-QA] 호출
      · front-end만 변경 → [Frontend-QA] 호출
      · 둘 다 변경 → [Backend-QA] + [Frontend-QA] 한 메시지에서 병렬 호출 (Agent 도구 2개)
      · 전체 PASS → 사용자 보고 후 종료
      · 한쪽이라도 FAIL → 실패 도메인의 Backend/Frontend-coder 재호출 → commit → 같은 도메인 QA 재실행
             → FAIL 2회차 → 메인이 사용자에게 실패 항목 보고 + 중단
```

## .coder_scope 마커 관리

메인은 각 Backend/Frontend-coder 호출 전후 반드시 마커 파일을 생성/삭제한다. PreToolUse 훅이 이 마커를 읽어 도메인 외 경로 편집을 차단한다.

```bash
# Backend-coder 호출 전
echo "backend" > .claude/.coder_scope
# Backend-coder 호출 후
rm -f .claude/.coder_scope

# Frontend-coder 호출 전
echo "frontend" > .claude/.coder_scope
# Frontend-coder 호출 후
rm -f .claude/.coder_scope
```

- 공유영역 작업(메인 직접 처리)에는 마커를 생성하지 않는다.
- Backend/Frontend-coder 호출이 에러로 중단되더라도 마커를 반드시 삭제해 다음 호출을 오염시키지 않는다.
- **경로 표기는 항상 `.claude/.coder_scope` 상대경로만 사용**. 프로젝트 절대경로(예: `C:\...\.claude\.coder_scope`) 금지. 향후 추가되는 모든 센티넬 파일도 동일하게 `.claude/` 하위 상대경로로 표기.
- **마커 라이프사이클은 메인 에이전트의 단독 책임**. Backend-coder / Frontend-coder는 이 파일을 직접 읽거나 생성·삭제하지 않는다(코더 정의에서는 PreToolUse 훅이 차단 메커니즘으로만 동작하며, 마커 관리 자체는 코더 책임 밖).

## 핸드오프

| 구간 | 트리거 | 전달 내용 |
|------|--------|-----------|
| Main → Planner | Agent 도구 호출 | 사용자 요청 + 관련 파일 경로 |
| Planner → 사용자 | 메인이 기획서 출력 | 승인 게이트 (도메인별 작업 단위 포함) |
| Main → Backend-coder | Agent 도구 순차 호출 (사용자 승인 후) | 백엔드 작업 단위 기획 |
| Main → Frontend-coder | Agent 도구 순차 호출 | 프론트엔드 작업 단위 기획 |
| Backend/Frontend-coder → Main | 완료 반환 | 변경 파일 목록 |
| Main → Backend-QA | Backend-coder 완료 후 Agent 도구 호출 (BE 변경 있을 때) | 변경 파일 목록 (back-end) |
| Main → Frontend-QA | Frontend-coder 완료 후 Agent 도구 호출 (FE 변경 있을 때) | 변경 파일 목록 (front-end) |
| Backend-QA / Frontend-QA → Main (FAIL 시) | 미통과 보고 | 해당 도메인 Coder 재작업 항목 + 실패 명령어 출력 |
| Main → Backend/Frontend-coder (재작업 — QA FAIL) | Agent 도구 호출 | 실패 항목 목록 + 수정 대상 파일 |

## 메인 에이전트 참조 명령어

| 시점 | 명령어 |
|------|--------|
| Backend-coder 호출 전 | `echo "backend" > .claude/.coder_scope` |
| Backend-coder 호출 후 | `rm -f .claude/.coder_scope` |
| Frontend-coder 호출 전 | `echo "frontend" > .claude/.coder_scope` |
| Frontend-coder 호출 후 | `rm -f .claude/.coder_scope` |
| Backend/Frontend-coder 작업 완료 후 | `git add <변경된 파일들>` → `git commit -m "feat: <작업 설명>"` |
| QA FAIL 후 Backend/Frontend-coder 재작업 완료 시 | `git add <files>` → `git commit -m "fix: rework per QA failure"` |

## Discord 진행 상황 알림

Discord 채널이 연결된 경우, 메인 에이전트는 파이프라인 주요 단계마다 `mcp__plugin_discord_discord__reply` 도구로 요약을 전송한다.

| 시점 | 전송 내용 |
|------|-----------|
| AskUserQuestion 호출 직전 | `🔔 선택지 입력 대기 중 — 터미널을 확인하세요` |
| ExitPlanMode 호출 직전 | `🔔 플랜 완성 — 터미널에서 승인해 주세요` |
| Coder 구현 완료 | `✅ [도메인] 구현 완료 — 변경 파일 N개, 주요 내용 1줄` |
| QA PASS | `✅ QA 통과 — lint/build/test 모두 PASS` |
| QA FAIL | `⚠️ QA FAIL — 블로커: [오류 요약], 재작업 중` |
| 전체 작업 완료 | `🎉 작업 완료 — [작업명]` |

- chat_id는 `.claude/channels/discord/access.json`의 `defaultChatId` 값을 사용. 세션 내 Discord 메시지 수신 여부와 무관하게 항상 전송.
- `defaultChatId`가 없는 경우에만 생략.

## V 전환 절차 (CP 게이트)

ROADMAP의 체크포인트(CP) 통과 전에는 다음 V 작업의 승인 게이트를 열지 않는다.

1. 현재 V 통과 조건 충족 확인 (측정표 + DoD — docs/ROADMAP.md 기준)
2. 사용자에게 CP 통과 보고 + 승인
3. 메인이 CLAUDE.md의 '현재 단계' 포인터·SPEC 참조 갱신 (공유영역 커밋)
4. Planner가 SPEC_V(n+1) JIT 작성 (미래 V 선작성 금지)
5. README 동적부(측정표·ADR 링크·진행 상태) append + 사용자에게 이력서 bullet 갱신 리마인드 (즉시 회수)

## 공통 규칙

- **300줄 초과: 분리 검토 / 500줄 초과: 강제 분리** — 두 경우 모두 사용자 보고.
- 본인 tools 범위 밖 작업 금지.
- 추측 금지. 명령어 출력 또는 코드 인용으로 근거 제시.

## 환경 설정

- PreToolUse 훅: `.claude/hooks/restrict_coder_path.sh` 등록. `.coder_scope` 마커 기반으로 Backend/Frontend-coder의 도메인 외 경로 편집 차단.

## Backend/Frontend-coder→QA 독립 흐름 (`/pipeline-coder-qa`)

Planner 미발동 단축 사이클 (작은 수정·빠른 검증용). 상세 절차는 `commands/pipeline-coder-qa.md` 참조.
