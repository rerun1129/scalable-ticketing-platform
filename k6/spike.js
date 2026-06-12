import http from 'k6/http';
import { check, sleep } from 'k6';

// V0 골격 — 대상 엔드포인트·임계치·페이로드는 SPEC_V1 확정 후 채운다 (JIT).
// 실행(도커): docker compose run --rm k6 run /scripts/spike.js
// 스모크:     docker compose run --rm k6 run -e SMOKE=1 /scripts/spike.js  (1 VU·5초 — 시나리오·연결 검증)
// BASE_URL 기본값은 compose의 k6 서비스 env(host.docker.internal:8080)가 주입. 로컬 k6 직접 실행 시 localhost 폴백.
const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
// TODO(V1): 주문 API 경로·POST 페이로드로 교체 — SPEC_V1 계약 확정 후
const TARGET_PATH = __ENV.TARGET_PATH || '/actuator/health';

const SMOKE = __ENV.SMOKE === '1';

export const options = {
  scenarios: {
    spike: SMOKE
      ? { executor: 'constant-vus', vus: 1, duration: '5s' }
      : {
          executor: 'ramping-vus',
          startVUs: 0,
          stages: [
            { duration: '10s', target: 50 },    // 워밍업
            { duration: '20s', target: 1000 },  // 오픈 스파이크 — TODO(V1): 측정하며 조정
            { duration: '30s', target: 1000 },  // 유지
            { duration: '10s', target: 0 },     // 종료
          ],
        },
  },
  thresholds: {
    // TODO(V1): p95/p99·오류율 임계치 — V1 베이스라인 측정 후 설정
    http_req_failed: ['rate<1'],
  },
};

export default function () {
  const res = http.get(`${BASE_URL}${TARGET_PATH}`);
  check(res, { 'status 200': (r) => r.status === 200 });
  sleep(0.1);
}
