/**
 * VoiceLock - Database Layer
 * Users + Assets with user scoping
 */

const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'voicelock.json');

function load() {
  try {
    const data = fs.readFileSync(dbPath, 'utf8');
    const parsed = JSON.parse(data);
    if (!parsed.users) parsed.users = [];
    if (!parsed.assets) parsed.assets = [];
    return parsed;
  } catch {
    return { users: [], assets: [] };
  }
}

function save(data) {
  fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf8');
}

// ─── USERS ──────────────────────────────────────────────────────────

function createUser({ id, email, passwordHash }) {
  const data = load();
  if (data.users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
    throw new Error('Email already registered');
  }
  data.users.push({
    id,
    email: email.toLowerCase().trim(),
    password_hash: passwordHash,
    created_at: new Date().toISOString()
  });
  save(data);
  return { id, email: email.toLowerCase().trim(), created_at: data.users[data.users.length - 1].created_at };
}

function getUserByEmail(email) {
  const data = load();
  return data.users.find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
}

function getUserById(id) {
  const data = load();
  return data.users.find(u => u.id === id) || null;
}

// ─── ASSETS ─────────────────────────────────────────────────────────

function createAsset({ id, userId, assetName, assetHash, bindingHash, metadata, signature }) {
  const data = load();
  data.assets.push({
    id,
    user_id: userId,
    asset_name: assetName || 'Unnamed Asset',
    asset_hash: assetHash,
    binding_hash: bindingHash || null,
    metadata: metadata || {},
    signature,
    created_at: new Date().toISOString()
  });
  save(data);
}

function getAsset(id) {
  const data = load();
  return data.assets.find(a => a.id === id) || null;
}

function getAssetByHash(assetHash, userId = null) {
  const data = load();
  const matches = data.assets.filter(a => a.asset_hash === assetHash);
  if (userId) {
    const userMatch = matches.find(a => a.user_id === userId);
    if (userMatch) return userMatch;
  }
  return matches.length ? matches[matches.length - 1] : null;
}

function listAssetsByUser(userId, limit = 50) {
  const data = load();
  return data.assets
    .filter(a => a.user_id === userId)
    .slice()
    .reverse()
    .slice(0, limit);
}

function getStatsByUser(userId) {
  const data = load();
  return data.assets.filter(a => a.user_id === userId).length;
}

function getStats() {
  const data = load();
  return data.assets.length;
}

module.exports = {
  createUser,
  getUserByEmail,
  getUserById,
  createAsset,
  getAsset,
  getAssetByHash,
  listAssetsByUser,
  getStatsByUser,
  getStats
};
