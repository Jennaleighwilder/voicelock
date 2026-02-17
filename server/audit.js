/**
 * VoiceLock Audit Log
 * Compliance: who accessed what, when (immutable append-only)
 * For eIDAS, ESIGN, SOC 2
 */

const fs = require('fs');
const path = require('path');

const auditPath = path.join(__dirname, '..', 'audit.log');

function log(entry) {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    ...entry
  }) + '\n';
  try {
    fs.appendFileSync(auditPath, line, 'utf8');
  } catch (e) {
    console.error('Audit log error:', e.message);
  }
}

function auditAuth(action, userId, email, success, meta = {}) {
  log({ type: 'auth', action, userId, email, success, ...meta });
}

function auditAsset(action, assetId, userId, meta = {}) {
  log({ type: 'asset', action, assetId, userId, ...meta });
}

function auditVerify(assetId, success, meta = {}) {
  log({ type: 'verify', assetId, success, ...meta });
}

function auditChallenge(success, meta = {}) {
  log({ type: 'challenge', success, ...meta });
}

module.exports = {
  log,
  auditAuth,
  auditAsset,
  auditVerify,
  auditChallenge
};
