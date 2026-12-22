/**
 * Media4Sport K6 Load Test (Task 4.2 — Gate 2 Verification)
 * Mục tiêu: Giả lập 1.000 người dùng đồng thời ngày sự kiện,
 * đảm bảo search latency p(95) < 1.500ms và tỷ lệ lỗi < 1%.
 *
 * Chạy lệnh: k6 run -e BASE_URL=https://staging.media4sport.com -e EVENT_ID=<uuid> ops/qa-benchmark/k6_load_test.js
 */
import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  stages: [
    { duration: "30s", target: 200 },
    { duration: "1m", target: 1000 },
    { duration: "1m", target: 1000 },
    { duration: "30s", target: 0 },
  ],
  thresholds: {
    http_req_duration: ["p(95)<1500"], // SLA < 1.5 giây
    http_req_failed: ["rate<0.01"],    // Tỷ lệ lỗi < 1%
  },
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const EVENT_ID = __ENV.EVENT_ID || "00000000-0000-0000-0000-000000000000";
const SAMPLE_BIBS = ["1042", "2088", "512", "777", "9001"];

export default function () {
  const healthRes = http.get(`${BASE_URL}/api/health`);
  check(healthRes, { "health status 200/503": (r) => r.status === 200 || r.status === 503 });

  const eventsRes = http.get(`${BASE_URL}/api/events`);
  check(eventsRes, { "events list 200": (r) => r.status === 200 });

  const bib = SAMPLE_BIBS[Math.floor(Math.random() * SAMPLE_BIBS.length)];
  const searchRes = http.get(`${BASE_URL}/api/search/bib?event_id=${EVENT_ID}&bib=${bib}`);
  check(searchRes, {
    "bib search 200": (r) => r.status === 200,
    "bib search < 1.5s": (r) => r.timings.duration < 1500,
  });

  sleep(1);
}
