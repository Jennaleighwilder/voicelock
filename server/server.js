/**
 * VoiceLock - API Server
 * 33 Voices Digital Signature · Mirror Protocol™
 * Step 5: User accounts with secure auth
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const rateLimit = require('express-rate-limit');
const { v4: uuidv4 } = require('uuid');
const { getCanonicalSignature, generateSignatureForAsset, verifySignature, hashAsset } = require('./voices');
const {
  createAsset,
  getAsset,
  getAssetByHash,
  listAssetsByUser,
  getStatsByUser,
  getStats
} = require('./database');
const { registerUser, authenticateUser, getSafeUser, getUserById } = require('./auth');
const { auditAuth, auditAsset, auditVerify, auditChallenge } = require('./audit');

const app = express();

// CORS with credentials for cookies
app.use(cors({
  origin: true, // Reflect request origin
  credentials: true
}));
app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));

// Session - secure, httpOnly cookies
const sessionSecret = process.env.SESSION_SECRET || 'voicelock-dev-secret-change-in-production';
app.use(session({
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    sameSite: 'lax'
  },
  name: 'voicelock.sid'
}));

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Rate limiting - general
app.use(rateLimit({ windowMs: 60 * 1000, max: 300, message: { error: 'Too many requests' } }));
// Stricter for auth
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { error: 'Too many auth attempts' } });
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// Serve static frontend
app.use(express.static(path.join(__dirname, '..', 'public')));

// ─── MIDDLEWARE ─────────────────────────────────────────────────────

function requireAuth(req, res, next) {
  if (req.session && req.session.userId) {
    req.user = getUserById(req.session.userId);
    if (req.user) return next();
  }
  res.status(401).json({ error: 'Authentication required', code: 'AUTH_REQUIRED' });
}

// ─── AUTH ROUTES ─────────────────────────────────────────────────────

/**
 * POST /api/auth/register
 */
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await registerUser(email, password);
    auditAuth('register', user.id, user.email, true);
    req.session.userId = user.id;
    req.session.save((err) => {
      if (err) return res.status(500).json({ error: 'Session error' });
      res.status(201).json({
        user: getSafeUser({ ...user, id: user.id }),
        message: 'Account created'
      });
    });
  } catch (err) {
    auditAuth('register', null, req.body?.email, false, { error: err.message });
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/auth/login
 */
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await authenticateUser(email, password);
    if (!user) {
      auditAuth('login', null, req.body?.email, false);
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    auditAuth('login', user.id, user.email, true);
    req.session.userId = user.id;
    req.session.save((err) => {
      if (err) return res.status(500).json({ error: 'Session error' });
      res.json({ user: getSafeUser(user), message: 'Logged in' });
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/auth/logout
 */
app.post('/api/auth/logout', (req, res) => {
  const userId = req.session?.userId;
  const user = userId ? getUserById(userId) : null;
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ error: 'Logout error' });
    if (user) auditAuth('logout', user.id, user.email, true);
    res.clearCookie('voicelock.sid');
    res.json({ message: 'Logged out' });
  });
});

/**
 * GET /api/auth/me
 */
app.get('/api/auth/me', (req, res) => {
  if (req.session && req.session.userId) {
    const user = getUserById(req.session.userId);
    if (user) return res.json({ user: getSafeUser(user) });
  }
  res.status(401).json({ error: 'Not authenticated', code: 'AUTH_REQUIRED' });
});

// ─── PROTECTED API ROUTES ───────────────────────────────────────────

/**
 * POST /api/register - Register asset (requires auth)
 */
app.post('/api/register', requireAuth, (req, res) => {
  try {
    const { assetName, assetHash, assetData, metadata } = req.body;
    const hash = assetHash || (assetData ? hashAsset(assetData) : null);

    if (!hash) {
      return res.status(400).json({ error: 'assetHash or assetData required' });
    }

    const id = uuidv4();
    const { signature, bindingHash } = generateSignatureForAsset(hash);
    const userId = req.session.userId;

    createAsset({
      id,
      userId,
      assetName: assetName || 'Unnamed Asset',
      assetHash: hash,
      bindingHash,
      metadata: metadata || {},
      signature
    });
    auditAsset('register', id, userId, { assetName: assetName || 'Unnamed Asset' });

    res.json({
      id,
      timestamp: new Date().toISOString(),
      assetHash: hash,
      bindingHash,
      signature,
      verificationUrl: `/verify.html?id=${id}`,
      message: '✅ Asset registered with 33 Voices signature'
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/assets - List user's assets (requires auth)
 */
app.get('/api/assets', requireAuth, (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const assets = listAssetsByUser(req.session.userId, limit);
    const total = getStatsByUser(req.session.userId);
    res.json({ assets, total });
  } catch (err) {
    console.error('List assets error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ─── PUBLIC API ROUTES ───────────────────────────────────────────────

/**
 * GET /api/verify/:id - Verify asset by ID (public)
 */
app.get('/api/verify/:id', (req, res) => {
  try {
    const asset = getAsset(req.params.id);
    if (!asset) return res.status(404).json({ error: 'Asset not found', id: req.params.id });

    const canonical = getCanonicalSignature();
    const verified = verifySignature(asset.signature);
    const match = asset.signature.trim() === canonical.trim();
    auditVerify(asset.id, verified && match);

    res.json({
      id: asset.id,
      assetName: asset.asset_name,
      assetHash: asset.asset_hash,
      registered: asset.created_at,
      verified,
      match,
      signature: asset.signature,
      message: verified && match ? '✅ Asset authentic' : '❌ Signature mismatch - possible tampering'
    });
  } catch (err) {
    console.error('Verify error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/challenge - Challenge signature (public)
 */
app.post('/api/challenge', (req, res) => {
  try {
    const { assetHash, claimedSignature } = req.body;
    if (!claimedSignature) return res.status(400).json({ error: 'claimedSignature required' });

    const match = verifySignature(claimedSignature);
    auditChallenge(match);
    let registeredAsset = null;
    if (assetHash && req.session && req.session.userId) {
      registeredAsset = getAssetByHash(assetHash, req.session.userId);
    }
    if (!registeredAsset && assetHash) {
      registeredAsset = getAssetByHash(assetHash);
    }

    res.json({
      match,
      confidence: match ? 'HIGH' : 'LOW',
      platforms: ['Claude', 'ChatGPT', 'Grok', 'Gemini', 'Poe', 'Perplexity'],
      registeredAsset: registeredAsset ? {
        id: registeredAsset.id,
        assetName: registeredAsset.asset_name,
        registered: registeredAsset.created_at
      } : null,
      message: match ? '✅ Signature matches canonical 33 Voices' : '❌ Signature invalid or tampered'
    });
  } catch (err) {
    console.error('Challenge error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/signature - Canonical signature (public)
 */
app.get('/api/signature', (req, res) => {
  res.json({
    signature: getCanonicalSignature(),
    protocol: '33 Voices v1.0',
    copyright: 'Mirror Protocol™ US Copyright No. 1-14949237971'
  });
});

/**
 * GET /api/stats - Stats (public, shows global; add ?me for user stats when logged in)
 */
app.get('/api/stats', (req, res) => {
  let totalAssets = getStats();
  if (req.query.me === '1' && req.session && req.session.userId) {
    totalAssets = getStatsByUser(req.session.userId);
  }
  res.json({
    totalAssets,
    protocol: '33 Voices v1.0',
    platforms: ['Claude', 'ChatGPT', 'Grok', 'Gemini', 'Poe', 'Perplexity'],
    signatureStrength: 'MAXIMUM',
    copyright: 'Mirror Protocol™ US Copyright No. 1-14949237971'
  });
});

/**
 * POST /api/hash - Compute hash (public utility)
 */
app.post('/api/hash', (req, res) => {
  const { data } = req.body;
  if (!data) return res.status(400).json({ error: 'data required' });
  res.json({ hash: hashAsset(data) });
});

// SPA fallback
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`
  ╔═══════════════════════════════════════════════════════╗
  ║  🔐 VoiceLock · 33 Voices Digital Signature          ║
  ║  Mirror Protocol™ · US Copyright 1-14949237971       ║
  ║  Step 5: User accounts enabled                       ║
  ║                                                       ║
  ║  API: http://localhost:${PORT}                         ║
  ║  Dashboard: http://localhost:${PORT}/dashboard.html   ║
  ║  Login: http://localhost:${PORT}/login.html           ║
  ╚═══════════════════════════════════════════════════════╝
  `);
});
