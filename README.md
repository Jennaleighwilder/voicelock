# VoiceLock · 33 Voices Digital Signature

**Mirror Protocol™** — Cryptographic verification for crypto, security, and digital assets.

The only verification system that works identically across **7 AI platforms** (Claude, ChatGPT, Grok, Gemini, Poe, Perplexity).

---

## Quick Start

```bash
cd voicelock
npm install
npm start
```

Open **http://localhost:3000**

**Step 5: User accounts** — Sign up at `/signup.html`, log in, then register assets. Dashboard and asset registration require authentication.

---

## Features

- **Register** — Sign any asset (file hash, transaction, data) with 33 Voices
- **Verify** — Check authenticity by ID or challenge a claimed signature
- **Persistent** — SQLite database stores all registrations
- **API** — REST endpoints for integration

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/register` | Register asset with signature |
| GET | `/api/verify/:id` | Verify asset by ID |
| POST | `/api/challenge` | Challenge a claimed signature |
| GET | `/api/signature` | Get canonical 33 Voices output |
| GET | `/api/assets` | List registered assets |
| GET | `/api/stats` | System stats |

---

## Register Payload

```json
{
  "assetName": "My Crypto Transaction",
  "assetHash": "sha256...",
  "assetData": "raw data to hash (alternative to assetHash)",
  "metadata": {}
}
```

---

## Testing (Break the Armour)

```bash
npm test              # 43 armour tests (no server needed)
npm run test:hardening # 100+ security/hardening tests
npm run test:full     # Full suite (requires npm start)
```

**Armour:** Canonical verification, tampering rejection, injection, Unicode, CRLF, database.

**Hardening:** Prompt integrity, API security, crypto, infrastructure, tamper-evidence. See `docs/HARDENING-REPORT.md`.

**Load test:** `npm start` then `npm run test:load` (1000 concurrent vs industry 1.8s benchmark).

**Compliance:** `docs/COMPLIANCE-ROADMAP.md`, `docs/MARKET-STANDARDS.md`, `docs/legal/`

**Deploy:** `docs/DEPLOY-RAILWAY.md` — 5-minute Railway deployment

## Copyright

© 2026 Jennifer Leigh West · The Forgotten Code Research Institute  
Mirror Protocol™ US Copyright No. 1-14949237971 · All Rights Reserved
