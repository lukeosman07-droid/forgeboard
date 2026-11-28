#!/usr/bin/env node
// Load test for the routes that cost money or change billing: the AI routes and
// the Stripe and inbound-email webhooks. It sends the traffic an attacker or a
// misbehaving client would: signed-out AI calls, and webhooks with missing or
// forged signatures, many at once. Every one must be refused quickly, with no
// server errors and no AI call made.
//
// It never sends a valid session or signature, so it can't spend AI runs or
// change a subscription. Point it at a local production build, not the live
// site. Give the server throwaway webhook secrets so signatures are actually
// checked (without them the webhooks answer "not configured"):
//
//   npm run build
//   STRIPE_WEBHOOK_SECRET=whsec_loadtest INBOUND_EMAIL_SECRET=loadtest npm run start -- --port 3100
//   node scripts/load-test.mjs http://localhost:3100
//
// Options (environment variables): REQUESTS per route (default 300),
// CONCURRENCY (default 25), P95_MS budget (default 500).

const base = (process.argv[2] ?? "http://localhost:3100").replace(/\/+$/, "");
const REQUESTS = Number(process.env.REQUESTS ?? 300);
const CONCURRENCY = Number(process.env.CONCURRENCY ?? 25);
const P95_MS = Number(process.env.P95_MS ?? 500);

if (/forgeboard-two\.vercel\.app|vercel\.app$/.test(new URL(base).hostname) && !process.env.ALLOW_REMOTE) {
  console.error("Refusing to load test a deployed site. Run it against a local build, or set ALLOW_REMOTE=1 if you really mean it.");
  process.exit(1);
}

const json = (body) => ({ body: JSON.stringify(body), headers: { "content-type": "application/json" } });
const t = Math.floor(Date.now() / 1000);

// [name, path, request options, status codes that count as correctly refused]
const ROUTES = [
  ["AI plan, signed out", "/api/ai/plan", json({ workspace: "x", name: "Load test", description: "A project description long enough to pass." }), [401]],
  ["AI extract, signed out", "/api/extract", json({ projectId: "00000000-0000-4000-8000-000000000000", text: "Minutes: Sam to send the drawings by Friday." }), [401]],
  ["AI ask, signed out", "/api/ai/ask", json({ workspace: "x", question: "What is overdue?" }), [401]],
  ["AI RFI draft, signed out", "/api/ai/rfi-draft", json({ projectId: "00000000-0000-4000-8000-000000000000", passage: "Confirm the anchor bolt embedment." }), [401]],
  ["AI submittal review, signed out", "/api/ai/submittal-review", json({ submittalId: "00000000-0000-4000-8000-000000000000", spec: "Section 43 21 13" }), [401]],
  ["AI weekly report, signed out", "/api/ai/weekly-report", json({ projectId: "00000000-0000-4000-8000-000000000000" }), [401]],
  ["Stripe webhook, no signature", "/api/stripe/webhook", json({ type: "customer.subscription.updated" }), [400]],
  [
    "Stripe webhook, forged signature",
    "/api/stripe/webhook",
    { body: JSON.stringify({ id: "evt_forged", type: "customer.subscription.deleted" }), headers: { "content-type": "application/json", "stripe-signature": `t=${t},v1=${"0".repeat(64)}` } },
    [400],
  ],
  [
    "Inbound email, forged signature",
    "/api/inbound-email",
    { body: "From: a@b.test\r\nTo: p-x@inbox.test\r\nSubject: hi\r\n\r\nhello", headers: { "content-type": "message/rfc822", "x-forgeboard-signature": "0".repeat(64), "x-forgeboard-timestamp": String(t) } },
    [401],
  ],
];

function percentile(sorted, p) {
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

async function hit(path, options) {
  const start = performance.now();
  try {
    const res = await fetch(`${base}${path}`, { method: "POST", ...options, redirect: "manual" });
    await res.arrayBuffer();
    return { status: res.status, ms: performance.now() - start };
  } catch (error) {
    return { status: 0, ms: performance.now() - start, error: String(error) };
  }
}

async function run([name, path, options, allowed]) {
  const results = [];
  let next = 0;
  const started = performance.now();
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < REQUESTS) {
        next++;
        results.push(await hit(path, options));
      }
    }),
  );
  const seconds = (performance.now() - started) / 1000;
  const times = results.map((r) => r.ms).sort((a, b) => a - b);
  const statuses = {};
  for (const r of results) statuses[r.status] = (statuses[r.status] ?? 0) + 1;
  const wrong = results.filter((r) => !allowed.includes(r.status)).length;
  const p95 = percentile(times, 95);
  const ok = wrong === 0 && p95 <= P95_MS;
  return { name, ok, wrong, statuses, p50: percentile(times, 50), p95, rps: results.length / seconds };
}

console.log(`Load test against ${base}: ${REQUESTS} requests per route, ${CONCURRENCY} at a time, p95 budget ${P95_MS} ms\n`);
let failed = 0;
for (const route of ROUTES) {
  const r = await run(route);
  if (!r.ok) failed++;
  const codes = Object.entries(r.statuses).map(([s, n]) => `${s}×${n}`).join(" ");
  console.log(
    `${r.ok ? "PASS" : "FAIL"}  ${r.name.padEnd(34)} ${codes.padEnd(12)} p50 ${r.p50.toFixed(0).padStart(4)} ms  p95 ${r.p95.toFixed(0).padStart(4)} ms  ${r.rps.toFixed(0).padStart(4)} req/s${r.wrong ? `  (${r.wrong} unexpected)` : ""}`,
  );
}
console.log(failed ? `\n${failed} route(s) failed.` : "\nAll routes refused bad traffic quickly, with no server errors.");
process.exit(failed ? 1 : 0);
