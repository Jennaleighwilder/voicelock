#!/usr/bin/env node
/**
 * VoiceLock Load Test
 * Benchmark: 100, 500, 1000 concurrent verifications
 * Industry benchmark: ParaScript ~1.8s verify, 2.3s sign
 * Run: npm start (in another terminal), then node tests/load-test.js
 */

const BASE = process.env.VOICELOCK_URL || 'http://localhost:3000';

async function fetchJson(url, options = {}) {
  const res = await fetch(url, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
  return res.json();
}

async function runConcurrent(n, fn) {
  const start = Date.now();
  const results = await Promise.all(Array(n).fill(0).map(() => fn()));
  const elapsed = Date.now() - start;
  const ok = results.filter(r => r.ok).length;
  const fail = results.filter(r => !r.ok).length;
  return { n, elapsed, ok, fail, avgMs: elapsed / n };
}

async function main() {
  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log('  VOICELOCK LOAD TEST');
  console.log('  Industry benchmark: 1.8s verify, 2.3s sign (ParaScript)');
  console.log('═══════════════════════════════════════════════════════════════\n');

  // Check server
  try {
    await fetch(`${BASE}/api/signature`);
  } catch (e) {
    console.log('❌ Server not running. Start with: npm start\n');
    process.exit(1);
  }

  // Get canonical signature for challenge
  const { signature } = await fetchJson(`${BASE}/api/signature`);

  // Benchmark: GET /api/signature (public)
  console.log('📊 GET /api/signature (public)\n');
  for (const n of [10, 100, 500, 1000]) {
    const r = await runConcurrent(n, async () => {
      const t = Date.now();
      try {
        const j = await fetchJson(`${BASE}/api/signature`);
        return { ok: !!j.signature, ms: Date.now() - t };
      } catch (e) {
        return { ok: false, ms: Date.now() - t };
      }
    });
    const status = r.fail ? `❌ ${r.fail} failed` : '✅';
    console.log(`  ${n} concurrent: ${r.elapsed}ms total, ${(r.elapsed / n).toFixed(0)}ms avg ${status}`);
  }

  // Benchmark: POST /api/challenge (public)
  console.log('\n📊 POST /api/challenge (verify signature)\n');
  for (const n of [10, 100, 500, 1000]) {
    const r = await runConcurrent(n, async () => {
      try {
        const res = await fetch(`${BASE}/api/challenge`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ claimedSignature: signature })
        });
        const j = await res.json();
        return { ok: res.ok && j.match };
      } catch (e) {
        return { ok: false };
      }
    });
    const status = r.fail ? `❌ ${r.fail} failed` : '✅';
    console.log(`  ${n} concurrent: ${r.elapsed}ms total, ${(r.elapsed / n).toFixed(0)}ms avg ${status}`);
  }

  // Benchmark: GET /api/verify/:id (need a real ID - use stats as proxy for now)
  console.log('\n📊 GET /api/stats (lightweight read)\n');
  for (const n of [10, 100, 500, 1000]) {
    const r = await runConcurrent(n, async () => {
      try {
        const j = await fetchJson(`${BASE}/api/stats`);
        return { ok: typeof j.totalAssets === 'number' };
      } catch (e) {
        return { ok: false };
      }
    });
    const status = r.fail ? `❌ ${r.fail} failed` : '✅';
    console.log(`  ${n} concurrent: ${r.elapsed}ms total, ${(r.elapsed / n).toFixed(0)}ms avg ${status}`);
  }

  // Single-request latency (compare to 1.8s industry)
  console.log('\n📊 Single-request latency (vs 1.8s industry benchmark)\n');
  const times = [];
  for (let i = 0; i < 20; i++) {
    const t = Date.now();
    await fetchJson(`${BASE}/api/challenge`, {
      method: 'POST',
      body: JSON.stringify({ claimedSignature: signature })
    });
    times.push(Date.now() - t);
  }
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  const p95 = times.sort((a, b) => a - b)[Math.floor(times.length * 0.95)];
  console.log(`  Verify avg: ${avg.toFixed(0)}ms (industry: 1800ms)`);
  console.log(`  Verify p95: ${p95}ms`);
  console.log(`  Result: ${avg < 1800 ? '✅ FASTER than industry' : '⚠️ Slower'}\n`);

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  Load test complete.');
  console.log('  VoiceLock target: <1s verify (industry 1.8s)');
  console.log('═══════════════════════════════════════════════════════════════\n');
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
