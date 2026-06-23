# Deploy Guide

## Architecture

```
Vercel (Next.js)  ──cron Monday──►  Railway (Python/Flask)
     │                                      │
     │◄──── client list, briefs ────────────┤
     │◄──── SSE pipeline stream ────────────┤
                                            │
                                     Upstash Redis
                                  (briefs + triggered log)
```

---

## 1. Upstash Redis (free)

1. Go to https://upstash.com and create a free Redis database
2. Copy:
   - **REST URL** → `UPSTASH_REDIS_REST_URL`
   - **REST Token** → `UPSTASH_REDIS_REST_TOKEN`

---

## 2. Railway (Python backend)

### Deploy
1. Go to https://railway.app → New Project → Deploy from GitHub repo
2. Point it at your repo (the `Call Prep Script` folder, or the whole repo)
3. Railway auto-detects the `Procfile`

### Environment variables (set in Railway dashboard)
```
GOOGLE_TOKEN_JSON        # contents of token.json — run command below
UPSTASH_REDIS_REST_URL   # from Upstash
UPSTASH_REDIS_REST_TOKEN # from Upstash
CRON_SECRET              # any random string e.g. openssl rand -hex 16
ANTHROPIC_API_KEY        # already in step3 — move to env var
CLICKUP_API_TOKEN        # already in code — move to env var
SEMRUSH_API_KEY          # already in code — move to env var
CALLRAIL_API_KEY_GPS     # already in code — move to env var
CALLRAIL_API_KEY_CWA     # already in code — move to env var
PORT                     # Railway sets this automatically
```

### Get your Google token JSON
Run this in the Call Prep Script folder (after auth has been done locally):
```
python -c "import pathlib; print(pathlib.Path('token.json').read_text())"
```
Copy the entire JSON output and paste as the value of `GOOGLE_TOKEN_JSON`.

### Get your Railway URL
After deploy, Railway gives you a URL like `https://your-app.railway.app`.
Copy it — you need it in Vercel.

---

## 3. Vercel (Next.js frontend)

### Deploy
1. Go to https://vercel.com → New Project → Import GitHub repo (the `call-prep-web` folder)
2. Framework: Next.js (auto-detected)

### Environment variables (set in Vercel dashboard)
```
NEXT_PUBLIC_RAILWAY_URL  # your Railway URL e.g. https://your-app.railway.app
RAILWAY_URL              # same URL (server-side, used by cron route)
CRON_SECRET              # same secret as Railway
```

### Cron schedule
`vercel.json` sets the cron to `0 14 * * 1` = Monday 14:00 UTC = 9:00am CST.
Adjust the UTC hour to match your timezone:
- EST: 14:00 UTC = 9am EST
- CST: 15:00 UTC = 9am CST
- PST: 17:00 UTC = 9am PST

---

## 4. Verify

1. Open your Vercel URL — you should see the client grid
2. Click "Pull" on any client — you should see the pipeline stream
3. After it completes, "View Brief" shows the result
4. To test the cron manually, hit: `POST https://your-app.railway.app/api/cron/calendar`
   with header `x-cron-secret: your-secret`

---

## Local dev (no changes needed)

The Python app still runs locally as before:
```
py app.py        # dashboard at http://localhost:5000
py run_pipeline.py --client "CWA"   # manual run
```

The Next.js app can also run locally against Railway:
```
cd call-prep-web
npm install
NEXT_PUBLIC_RAILWAY_URL=https://your-app.railway.app npm run dev
```
