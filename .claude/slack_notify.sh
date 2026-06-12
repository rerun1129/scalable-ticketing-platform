#!/bin/bash
# 슬랙 알림 전송 스크립트
# Usage: slack_notify.sh <message>
# Env:   SLACK_WEBHOOK_URL — 기본값 덮어쓰기 가능

set -uo pipefail

# 훅에서 stdin으로 넘어오는 JSON을 소비 (차단 방지)
read -t 0.1 -r -d '' _STDIN_DRAIN 2>/dev/null || true

WEBHOOK_URL="${SLACK_WEBHOOK_URL:-}"
MSG="${1:-Claude Code 알림}"
TS=$(TZ=Asia/Seoul date "+%Y-%m-%d %H:%M KST" 2>/dev/null || date "+%Y-%m-%d %H:%M")

if [ -z "$WEBHOOK_URL" ]; then
  echo "[slack_notify] SLACK_WEBHOOK_URL 미설정 — 알림 스킵" >&2
  exit 0
fi

if command -v jq >/dev/null 2>&1; then
  PAYLOAD=$(jq -nc --arg text "${MSG} [${TS}]" '{"text": $text}')
else
  PAYLOAD="{\"text\":\"${MSG} [${TS}]\"}"
fi

curl -s --max-time 5 -X POST "$WEBHOOK_URL" \
  -H "Content-type: application/json" \
  -d "$PAYLOAD" \
  2>/dev/null || true
