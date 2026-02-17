#!/usr/bin/env node
/**
 * VoiceLock Armour Test
 * Break the 33 digital armoured car - every attack vector
 */

const path = require('path');
const { getCanonicalSignature, verifySignature, hashAsset, generateSignatureForAsset, CANONICAL_SIGNATURE } = require('../server/voices');

const BASE = 'http://localhost:3000';
let passed = 0;
let failed = 0;

function ok(name, condition) {
  if (condition) {
    console.log(`  ✅ ${name}`);
    passed++;
    return true;
  }
  console.log(`  ❌ ${name}`);
  failed++;
  return false;
}

function fail(name, msg) {
  console.log(`  ❌ ${name}: ${msg}`);
  failed++;
}

console.log('\n═══════════════════════════════════════════════════════');
console.log('  VOICELOCK ARMOUR TEST · Break the 33 Digital Armour');
console.log('═══════════════════════════════════════════════════════\n');

// ─── VOICES ENGINE TESTS ───────────────────────────────────────────
console.log('📦 VOICES ENGINE\n');

// 1. Canonical must verify
ok('Canonical signature verifies', verifySignature(CANONICAL_SIGNATURE));

// 2. Exact match
ok('Exact match passes', verifySignature(getCanonicalSignature()));

// 3. Trimmed match
ok('Trimmed whitespace passes', verifySignature('  \n' + CANONICAL_SIGNATURE + '\n  '));

// 3b. Trailing spaces on lines (platform variation - Claude had "VERIFIED::CLEAN::COMPLIANT.     ")
const withTrailingSpaces = CANONICAL_SIGNATURE.split('\n').map(l => l + '  ').join('\n');
ok('Trailing spaces per line normalized', verifySignature(withTrailingSpaces));

// 4. Reject empty
ok('Empty string rejected', !verifySignature(''));
ok('Null rejected', !verifySignature(null));
ok('Undefined rejected', !verifySignature(undefined));
ok('Number rejected', !verifySignature(123));
ok('Object rejected', !verifySignature({}));

// 5. Tampering - single character change
const tampered1 = CANONICAL_SIGNATURE.replace('CLEAN', 'DIRTY');
ok('Single word tamper rejected', !verifySignature(tampered1));

// 6. Tampering - VOICE_07 variation (Claude had eiooioiia vs others eiooooioiia)
const voice07Alt = CANONICAL_SIGNATURE.replace('eiooooioiiaeeioiooeeia', 'eiooioiiaeeioiooeeia');
ok('VOICE_07 one-o difference rejected', !verifySignature(voice07Alt));

// 7. Tampering - extra space
const extraSpace = CANONICAL_SIGNATURE.replace('VOICE_01::', 'VOICE_01:: ');
ok('Extra space in payload rejected', !verifySignature(extraSpace));

// 8. Tampering - missing line
const missingLine = CANONICAL_SIGNATURE.split('\n').filter((_, i) => i !== 5).join('\n');
ok('Missing VOICE line rejected', !verifySignature(missingLine));

// 9. Tampering - extra line
const extraLine = CANONICAL_SIGNATURE + '\nVOICE_34:: FAKE';
ok('Extra VOICE line rejected', !verifySignature(extraLine));

// 10. Tampering - wrong order
const lines = CANONICAL_SIGNATURE.split('\n');
const swapped = [...lines];
 [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
ok('Swapped lines rejected', !verifySignature(swapped.join('\n')));

// 11. Tampering - one char in SHA256
const tamperedHash = CANONICAL_SIGNATURE.replace('4923b0d4c00d7e257364dca72d65ddda75617600a27832317f6a24525ba802cf', '4923b0d4c00d7e257364dca72d65ddda75617600a27832317f6a24525ba802ce');
ok('Single char in VOICE_11 SHA256 rejected', !verifySignature(tamperedHash));

// 12. Injection - script tags
const injected = CANONICAL_SIGNATURE + '\nVOICE_01:: <script>alert(1)</script>';
ok('Injection rejected', !verifySignature(injected));

// 13. Partial signature
ok('First 5 lines only rejected', !verifySignature(CANONICAL_SIGNATURE.split('\n').slice(0, 5).join('\n')));

// 14. Duplicate lines
const duped = CANONICAL_SIGNATURE + '\n' + CANONICAL_SIGNATURE.split('\n')[0];
ok('Duplicate line rejected', !verifySignature(duped));

// 15. Case tamper
const caseTamper = CANONICAL_SIGNATURE.replace('CLEAN', 'clean');
ok('Case change rejected', !verifySignature(caseTamper));

// 16. Unicode lookalike
const unicodeFake = CANONICAL_SIGNATURE.replace(/o/g, '\u043E'); // Cyrillic o
ok('Unicode lookalike rejected', !verifySignature(unicodeFake));

// 17. Hash consistency
const h1 = hashAsset('hello');
const h2 = hashAsset('hello');
ok('Hash deterministic', h1 === h2);

// 18. Hash different inputs
ok('Hash different for different input', hashAsset('a') !== hashAsset('b'));

// 19. Generate signature consistency
const gen1 = generateSignatureForAsset('abc123');
const gen2 = generateSignatureForAsset('abc123');
ok('GenerateSignature deterministic', gen1.bindingHash === gen2.bindingHash);

// 20. Binding hash includes asset
const genA = generateSignatureForAsset('asset1');
const genB = generateSignatureForAsset('asset2');
ok('Binding hash differs per asset', genA.bindingHash !== genB.bindingHash);

// 21. Large input
const big = 'x'.repeat(1000000);
ok('Large input hashed without crash', typeof hashAsset(big) === 'string');

// 22. Empty hash input
ok('Empty string hashes', hashAsset('').length === 64);

// 23. Special chars
ok('Special chars hash', hashAsset('!@#$%^&*()').length === 64);

// 24. CRLF line endings
const crlf = CANONICAL_SIGNATURE.replace(/\n/g, '\r\n');
ok('CRLF line endings normalized', verifySignature(crlf));

// 25. Null byte injection
const nullInjected = CANONICAL_SIGNATURE + '\x00';
ok('Null byte rejected', !verifySignature(nullInjected));

// 26. ReDoS attempt - long repeated pattern
const redos = 'VOICE_01:: ' + 'a'.repeat(50000);
ok('ReDoS-style input rejected', !verifySignature(redos));

// 27. JSON injection in VOICE_16
const jsonInject = CANONICAL_SIGNATURE.replace('"length":60', '"length":60,"evil":true');
ok('JSON injection in VOICE_16 rejected', !verifySignature(jsonInject));

// 28. Prototype pollution attempt
const protoPoll = CANONICAL_SIGNATURE + '\nVOICE_01:: __proto__';
ok('Prototype pollution attempt rejected', !verifySignature(protoPoll));

// 29. Newline injection in middle of line
const nlInject = CANONICAL_SIGNATURE.replace('coherent signal', 'coherent\nsignal');
ok('Newline injection rejected', !verifySignature(nlInject));

// 30. Verify same asset produces same binding
const h = 'consistent-' + Date.now();
const b1 = generateSignatureForAsset(h);
const b2 = generateSignatureForAsset(h);
ok('Same asset = same binding hash', b1.bindingHash === b2.bindingHash);

// 31. Oversized payload (DoS resistance)
const huge = 'VOICE_01:: ' + 'x'.repeat(1000000);
ok('Oversized payload rejected', !verifySignature(huge));

// 32. Zero-width characters
const zw = CANONICAL_SIGNATURE.replace(/e/g, 'e\u200B');
ok('Zero-width char rejected', !verifySignature(zw));

console.log('\n📦 DATABASE TESTS\n');

// Database tests (no server)
try {
  const { createAsset, getAsset, getAssetByHash, listAssetsByUser, getStatsByUser, getStats } = require('../server/database');
  const testId = 'test-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  const testHash = 'test-hash-' + Date.now();
  const testUserId = 'test-user-' + Date.now();

  createAsset({
    id: testId,
    userId: testUserId,
    assetName: 'DB Test',
    assetHash: testHash,
    bindingHash: 'bind123',
    metadata: { foo: 'bar' },
    signature: CANONICAL_SIGNATURE
  });

  ok('Create asset', true);
  ok('Get asset by ID', getAsset(testId) && getAsset(testId).asset_hash === testHash);
  ok('Get asset by hash', getAssetByHash(testHash) && getAssetByHash(testHash).id === testId);
  ok('List assets by user returns array', Array.isArray(listAssetsByUser(testUserId)));
  ok('Stats by user returns number', typeof getStatsByUser(testUserId) === 'number');
  ok('Get fake ID returns null', getAsset('fake-id') === null);
} catch (e) {
  fail('Database tests', e.message);
}

console.log('\n📡 API TESTS (requires server on port 3000)\n');

// ─── API TESTS ─────────────────────────────────────────────────────
async function apiTest(name, fn) {
  try {
    const result = await fn();
    ok(name, result === true);
  } catch (e) {
    fail(name, e.message);
  }
}

async function runApiTests() {
  try {
    const res = await fetch(`${BASE}/api/signature`);
    if (!res.ok) throw new Error('Server not running');
  } catch (e) {
    console.log('  ⚠️  Server not running - skipping API tests. Run: npm start');
    return;
  }

  await apiTest('GET /api/signature returns 200', async () => {
    const r = await fetch(`${BASE}/api/signature`);
    return r.ok && (await r.json()).signature.includes('VOICE_01');
  });

  await apiTest('GET /api/stats returns totalAssets', async () => {
    const r = await fetch(`${BASE}/api/stats`);
    const j = await r.json();
    return r.ok && typeof j.totalAssets === 'number';
  });

  await apiTest('POST /api/register with assetHash', async () => {
    const r = await fetch(`${BASE}/api/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assetHash: 'test' + Date.now(), assetName: 'Test' })
    });
    const j = await r.json();
    return r.ok && j.id && j.signature && j.verificationUrl;
  });

  await apiTest('POST /api/register rejects empty', async () => {
    const r = await fetch(`${BASE}/api/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    return r.status === 400;
  });

  await apiTest('POST /api/register with assetData', async () => {
    const r = await fetch(`${BASE}/api/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assetData: 'raw data ' + Date.now() })
    });
    return r.ok && (await r.json()).id;
  });

  let registeredId = null;
  await apiTest('Verify returns 404 for fake ID', async () => {
    const r = await fetch(`${BASE}/api/verify/fake-id-12345`);
    return r.status === 404;
  });

  await apiTest('Register then verify', async () => {
    const reg = await fetch(`${BASE}/api/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assetHash: 'verify-test-' + Date.now() })
    });
    const regData = await reg.json();
    registeredId = regData.id;
    const ver = await fetch(`${BASE}/api/verify/${registeredId}`);
    const verData = await ver.json();
    return ver.ok && verData.verified && verData.match;
  });

  await apiTest('POST /api/challenge with valid signature', async () => {
    const sig = (await fetch(`${BASE}/api/signature`).then(r => r.json())).signature;
    const r = await fetch(`${BASE}/api/challenge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ claimedSignature: sig })
    });
    const j = await r.json();
    return r.ok && j.match === true && j.confidence === 'HIGH';
  });

  await apiTest('POST /api/challenge rejects tampered', async () => {
    const sig = (await fetch(`${BASE}/api/signature`).then(r => r.json())).signature;
    const tampered = sig.replace('CLEAN', 'DIRTY');
    const r = await fetch(`${BASE}/api/challenge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ claimedSignature: tampered })
    });
    const j = await r.json();
    return r.ok && j.match === false && j.confidence === 'LOW';
  });

  await apiTest('POST /api/challenge rejects empty', async () => {
    const r = await fetch(`${BASE}/api/challenge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    return r.status === 400;
  });

  await apiTest('GET /api/assets returns array', async () => {
    const r = await fetch(`${BASE}/api/assets`);
    const j = await r.json();
    return r.ok && Array.isArray(j.assets);
  });

  await apiTest('POST /api/hash computes SHA256', async () => {
    const r = await fetch(`${BASE}/api/hash`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: 'hello' })
    });
    const j = await r.json();
    return r.ok && j.hash && j.hash.length === 64 && /^[a-f0-9]+$/.test(j.hash);
  });
}

runApiTests().then(() => {
  console.log('\n═══════════════════════════════════════════════════════');
  console.log(`  RESULT: ${passed} passed, ${failed} failed`);
  console.log('═══════════════════════════════════════════════════════\n');
  process.exit(failed > 0 ? 1 : 0);
});
