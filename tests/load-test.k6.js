/**
 * VoiceLock k6 Load Test
 * Install: brew install k6  (or https://k6.io/docs/getting-started/installation/)
 * Run: k6 run tests/load-test.k6.js
 *
 * Industry benchmark: 1000 concurrent verifications
 */

import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.VOICELOCK_URL || 'http://localhost:3000';

// Get signature once
const sigRes = http.get(`${BASE}/api/signature`);
const signature = sigRes.json('signature') || '';

export const options = {
  stages: [
    { duration: '30s', target: 50 },
    { duration: '1m', target: 200 },
    { duration: '1m', target: 500 },
    { duration: '1m', target: 1000 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const res = http.post(
    `${BASE}/api/challenge`,
    JSON.stringify({ claimedSignature: signature }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(res, { 'status 200': (r) => r.status === 200 });
  check(res, { 'match true': (r) => r.json('match') === true });
  sleep(0.1);
}
