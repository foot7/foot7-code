import http from 'k6/http';
import { check, sleep } from 'k6';

// Target: 100,000+ Requests Per Minute (~1,667 RPS avg, 5,000 RPS burst)
// Usage: k6 run -e BASE_URL=https://your-admin-gateway.vercel.app load-tests/foot7_100k_rpm.js

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:3001';

export const options = {
  scenarios: {
    sustained_100k_rpm: {
      executor: 'constant-arrival-rate',
      rate: 1700, // 102,000 RPM sustained
      timeUnit: '1s',
      duration: '5m',
      preAllocatedVUs: 200,
      maxVUs: 1500
    },
    match_goal_spike_300k_rpm: {
      executor: 'ramping-arrival-rate',
      startTime: '5m',
      startRate: 1700,
      timeUnit: '1s',
      preAllocatedVUs: 400,
      maxVUs: 3500,
      stages: [
        { target: 5000, duration: '30s' }, // 300,000 RPM goal burst
        { target: 5000, duration: '1m' },
        { target: 1700, duration: '30s' }
      ]
    }
  },
  thresholds: {
    http_req_failed: ['rate<0.001'], // < 0.1% errors
    http_req_duration: ['p(95)<80', 'p(99)<250'] // Edge CDN + Redis SLA
  }
};

const READ_ENDPOINTS = [
  '/api/v1/home',
  '/api/v1/league/overview?group=group1',
  '/api/v1/clubs?group=all',
  '/api/v1/players',
  '/api/v1/matches?day=%D8%A7%D9%84%D9%8A%D9%88%D9%85'
];

export default function () {
  const path = READ_ENDPOINTS[Math.floor(Math.random() * READ_ENDPOINTS.length)];
  const res = http.get(`${BASE_URL}${path}`, {
    headers: { Accept: 'application/json' }
  });

  check(res, {
    'status 200 or 304': (r) => r.status === 200 || r.status === 304,
    'has Cache-Control': (r) => Boolean(r.headers['Cache-Control'])
  });

  sleep(0.1);
}
