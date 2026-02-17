# VoiceLock · Deploy to Railway

**5-minute deployment. Live URL in minutes.**

---

## Prerequisites

- GitHub account
- Railway account (railway.app — login with GitHub)
- VoiceLock code in a GitHub repo

---

## Step 1: Push to GitHub

```bash
cd /Users/jenniferwest/voicelock
git init
git add .
git commit -m "VoiceLock ready for production"
git remote add origin https://github.com/YOUR_USERNAME/voicelock.git
git branch -M main
git push -u origin main
```

*(Create the repo on github.com first: New → voicelock → Public)*

---

## Step 2: Deploy on Railway

1. Go to **railway.app** → Login with GitHub
2. **New Project** → **Deploy from GitHub repo**
3. Select **voicelock**
4. Railway auto-detects Node.js and runs `npm install` + `npm start`
5. Wait ~2 minutes for build
6. **Settings** → **Generate Domain** → You get `voicelock-production.up.railway.app`

---

## Step 3: Environment Variables

In Railway dashboard → your service → **Variables**:

| Variable | Value |
|----------|-------|
| `NODE_ENV` | `production` |
| `SESSION_SECRET` | Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

---

## Step 4: Test

1. Open your Railway URL
2. Scroll to **Live 33 Voices Demo**
3. Click **Generate Signature**
4. Should see the canonical 33 Voices output

---

## Optional: PostgreSQL

For production scale, add PostgreSQL:

1. Railway → **New** → **Database** → **PostgreSQL**
2. Railway sets `DATABASE_URL` automatically
3. Update `server/database.js` to use PostgreSQL instead of JSON (future)

---

## Custom Domain

1. Railway → Settings → **Domains** → **Custom Domain**
2. Add `voicelock.com` (or your domain)
3. Update DNS: CNAME → `voicelock-production.up.railway.app`

---

## Pricing

- **Hobby:** $5/month credit (covers basic usage)
- **Pro:** $20/month (higher traffic)

---

## Troubleshooting

**Port binding:** Server uses `process.env.PORT` — Railway sets this automatically.

**Build fails:** Check Railway logs. Ensure `package.json` has `"start": "node server/server.js"`.

**Demo doesn't work:** Verify `/api/signature` returns 200. Check browser Network tab.

---

**VoiceLock: 33 Voices. One Signature. Tamper-Proof.**
