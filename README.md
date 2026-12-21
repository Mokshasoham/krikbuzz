# Krikbuzz Live

A production-quality, real-time full-stack cricket match centre built with **React + Vite + Tailwind CSS**, **Node.js + Express.js**, **MongoDB Atlas**, **Native WebSockets (`ws`)**, **JWT + bcrypt**, **Recharts**, and the **Google Gemini API (`@google/genai`)**.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Technology Stack](#technology-stack)
3. [Architecture Diagram](#architecture-diagram)
4. [Folder Structure](#folder-structure)
5. [Local Installation](#local-installation)
6. [Environment Variables](#environment-variables)
7. [Database Setup & Indexes](#database-setup--indexes)
8. [API Documentation](#api-documentation)
9. [WebSocket Architecture & Reconnect Replay](#websocket-architecture--reconnect-replay)
10. [Match Simulator & Continuous Demo Operation](#match-simulator--continuous-demo-operation)
11. [Prediction Scoring & Leaderboard](#prediction-scoring--leaderboard)
12. [Gemini AI Grounding & Moderation Strategy](#gemini-ai-grounding--moderation-strategy)
13. [Testing & 50-Client Load Test](#testing--50-client-load-test)
14. [Production Deployment (Vercel + Render/Railway + MongoDB Atlas)](#production-deployment)
15. [Known Limitations](#known-limitations)

---

## Project Overview

Krikbuzz Live simulates and broadcasts an always-live T20 match (`matchId: "demo"`) with:
- Atomic monotonically increasing ball sequence numbers persisted to MongoDB **before** broadcasting.
- Native WebSocket streaming (`/ws?matchId=demo&since=<seq>`) with zero-loss, duplicate-free reconnect replay.
- Fan/admin role-based authentication (`bcrypt` password hashing + JWT verification).
- Next-over run-bucket predictions (`0-5`, `6-10`, `11+`) with locking, unique MongoDB index enforcement, automatic over-end scoring, and a live leaderboard.
- Real-time, rate-limited (5 msgs / 10s), AI-moderated fan chat (rejects abusive content with HTTP `422` without storing or broadcasting).
- Three Google Gemini AI features: asynchronous ball-by-ball commentary, chat moderation, and strictly DB-grounded **Ask the Match** Q&A.
- Responsive dark sports-broadcast UI (desktop sidebar + 3-region live centre; mobile-first bottom nav) plus a restricted Admin Console.

---

## Technology Stack

- **Frontend:** React 18, Vite 6, Tailwind CSS v4, React Router 7, Recharts, Lucide Icons
- **Backend:** Node.js (ESM, `>=20`), Express.js, Helmet, CORS
- **Database:** MongoDB Atlas via Mongoose (with atomic counters & unique indexes)
- **Realtime:** Native WebSocket using `ws`
- **Auth:** `bcrypt` + `jsonwebtoken` (JWT)
- **AI:** Google Gemini API via the official `@google/genai` SDK (`Interactions API`)
- **Testing:** Node.js built-in test runner (`node --test`), `supertest`, `mongodb-memory-server`, and a 50+ client `ws` load test script

---

## Architecture Diagram

```mermaid
flowchart LR
  subgraph Client["React + Vite Client (Vercel)"]
    UI["Pages & Broadcast UI"]
    CTX["MatchSocketContext\n(lastSeq + dedup + auto-reconnect)"]
  end

  subgraph Server["Node.js + Express + ws Server (Render/Railway)"]
    API["REST Routes -> Controllers -> Services"]
    SIM["Singleton Ball Simulator\n(mutex + atomic Counter)"]
    WS["Native ws Hub\n(/ws?matchId=demo&since=N)"]
    AI["Gemini AI Service\n(async commentary, moderation, Ask Match)"]
  end

  subgraph Data["External Services"]
    DB[("MongoDB Atlas\n(users, matches, balls,\npredictions, chats, counters)")]
    GEM["Google Gemini API"]
  end

  UI -->|"HTTPS REST + JWT"| API
  CTX <-->|"WSS /ws?matchId=demo&since=N"| WS
  API --> DB
  SIM -->|"1. $inc lastSeq & save Ball"| DB
  SIM -->|"2. broadcast ball"| WS
  SIM -.->|"3. async commentary"| AI
  AI -.->|"save & broadcast commentary"| DB
  AI -.->|"type: commentary"| WS
  API -->|"moderation / Ask facts"| AI
  AI <--> GEM
```

---

## Folder Structure

```text
krikbuzz/
├── client/
│   ├── src/
│   │   ├── components/       # ScoreboardCard, BallFeed, RunRateChart, PredictionPanel, etc.
│   │   ├── context/          # AuthContext, MatchSocketContext
│   │   ├── lib/              # api.js (REST/WS URL helpers), format.js
│   │   ├── pages/            # 10 pages: Landing, Login, Signup, Dashboard, Live, Predictions,
│   │   │                     #           Leaderboard, Chat, AskMatch, Admin
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── vercel.json           # SPA rewrite config for Vercel
│   └── vite.config.js
├── server/
│   ├── src/
│   │   ├── config/           # env.js, db.js, teams.js
│   │   ├── controllers/      # thin HTTP handlers
│   │   ├── middleware/       # auth.js, errorHandler.js, rateLimit.js
│   │   ├── models/           # User, Match, Ball, Prediction, Chat, Counter
│   │   ├── routes/           # healthRoutes, authRoutes, matchRoutes, adminRoutes
│   │   ├── scripts/          # seedAdmin.js, loadTestWs.js
│   │   ├── services/         # business logic (auth, match, simulator, prediction,
│   │   │                     #                 leaderboard, chat, gemini, ask, admin)
│   │   ├── utils/            # cricket.js, logger.js, errors.js
│   │   ├── ws/               # wsServer.js (buffer + replay + dedup hub)
│   │   ├── app.js            # Express app factory
│   │   └── index.js          # Server bootstrap & graceful shutdown
│   └── tests/
│       └── api.test.js       # Full automated API + WS + 50-client + AI test suite
├── render.yaml               # Render blueprint for always-on backend
├── .env.example
├── .gitignore
└── package.json
```

---

## Local Installation

```bash
# 1. Install backend and frontend dependencies
npm run install:all

# 2. Copy environment templates
cp server/.env.example server/.env
cp client/.env.example client/.env
```

For quick zero-config local development without a live MongoDB Atlas cluster, set `ALLOW_IN_MEMORY_DB=true` in `server/.env` (runs a real `mongodb-memory-server` engine locally; **forbidden in production**).

```bash
# 3. Seed the initial admin account (requires MONGODB_URI or ALLOW_IN_MEMORY_DB=true)
npm run seed

# 4. Run backend (http://localhost:4000) and frontend (http://localhost:5173)
npm run dev:server
npm run dev:client
```

---

## Environment Variables

### Backend (`server/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | No | `4000` | HTTP & WebSocket server port |
| `NODE_ENV` | Yes (prod) | `development` | Set to `production` in deployment |
| `MONGODB_URI` | Yes (prod) | — | MongoDB Atlas connection string |
| `ALLOW_IN_MEMORY_DB` | No | `false` | Local-only `mongodb-memory-server` flag |
| `JWT_SECRET` | Yes (prod) | dev fallback | Strong secret (>=16 chars, >=32 recommended) |
| `JWT_EXPIRES_IN` | No | `7d` | Access token TTL |
| `CLIENT_ORIGIN` | Yes (prod) | `http://localhost:5173` | Comma-separated allowed CORS origins |
| `ADMIN_NAME` | No | `Krikbuzz Admin` | Initial seeded admin display name |
| `ADMIN_EMAIL` | Seed | — | Initial admin login email |
| `ADMIN_PASSWORD` | Seed | — | Initial admin password |
| `DEMO_MATCH_ID` | No | `demo` | Always-live demo match identifier |
| `SIMULATOR_INTERVAL_MS` | No | `2500` | Milliseconds per ball (clamped `100..3000`) |
| `SIMULATOR_AUTO_START` | No | `true` | Auto-start demo match simulator on boot |
| `DEMO_CYCLE_COOLDOWN_MS` | No | `9000` | Pause after match end before starting next cycle |
| `GEMINI_API_KEY` | Recommended | — | Google Gemini API key (server-side ONLY) |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Fast low-latency Gemini model |
| `GEMINI_TIMEOUT_MS` | No | `10000` | Per-request Gemini API timeout |
| `MODERATION_FAIL_CLOSED` | No | `false` | When `true`, returns `503` on Gemini outage instead of local fallback |

### Frontend (`client/.env`)

| Variable | Description |
| --- | --- |
| `VITE_API_URL` | Deployed backend base URL (e.g., `https://krikbuzz-api.onrender.com`) |
| `VITE_WS_URL` | Deployed WebSocket URL (e.g., `wss://krikbuzz-api.onrender.com/ws`) |

---

## Database Setup & Indexes

Mongoose creates all required indexes automatically:
- **Users:** unique index on `email`.
- **Matches:** unique index on `matchId`.
- **Balls:** unique compound index `{ matchId: 1, seq: 1 }` for strict ordering & fast `since` replay queries; compound index `{ matchId: 1, cycle: 1, innings: 1, over: 1 }` for over totals and scorecards.
- **Predictions:** unique compound index `{ userId: 1, matchId: 1, cycle: 1, innings: 1, over: 1 }` to prevent duplicate predictions per user/innings/over; scoring index `{ matchId: 1, cycle: 1, innings: 1, over: 1, scored: 1 }`.
- **Chats:** `{ matchId: 1, createdAt: -1 }` for fast recent message loads.
- **Counters:** unique index on `matchId` used with atomic `$inc: { lastSeq: 1 }`.

---

## API Documentation

### Mandatory Endpoints

| Method | Endpoint | Auth | Contract |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | `{ "status": "ok" }` |
| `POST` | `/api/auth/signup` | Public | Body: `{ email, password, name }` -> `201 { token, user }` (always creates `role: "fan"`) |
| `POST` | `/api/auth/login` | Public | Body: `{ email, password }` -> `200 { token, user }` |
| `GET` | `/api/matches` | Public | `200 { matches: [...] }` |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | `200 { balls: [...] }` strictly ascending where `seq > since` |
| `POST` | `/api/matches/:id/predictions` | Fan JWT | Body: `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`) -> `201 { prediction }` |
| `GET` | `/api/matches/:id/leaderboard` | Public | `200 { matchId, leaderboard: [...] }` (no emails exposed) |
| `POST` | `/api/matches/:id/chat` | JWT | Body: `{ text }` -> `201 { message }`, `422` if abusive, `429` if >5/10s |
| `POST` | `/api/matches/:id/ask` | JWT | Body: `{ question }` -> `200 { answer, refused, source, groundedFacts }` |
| `POST` | `/api/matches/:id/simulate` | Admin JWT | Body optional `{ action: "step" \| "start" \| "pause" \| "resume" }` |

### Supporting Endpoints

- `GET /api/auth/me` (JWT) — returns authenticated user profile.
- `GET /api/matches/:id` (Public) — single match snapshot with batting/bowling scorecards & over summary.
- `GET /api/matches/:id/predictions/me` (JWT) — user's own prediction history.
- `GET /api/matches/:id/chat` (Public) — recent persisted chat messages.
- `GET /api/admin/overview?matchId=demo` (Admin JWT) — simulator status, WS client count, users, prediction stats, recent balls, chat monitor.
- `DELETE /api/admin/chat/:messageId` (Admin JWT) — deletes a chat message and broadcasts `chat_deleted`.

---

## WebSocket Architecture & Reconnect Replay

**Endpoint:** `/ws?matchId=demo&since=0`

Each ball delivery frame is broadcast as:
```json
{
  "type": "ball",
  "seq": 42,
  "matchId": "demo",
  "cycle": 1,
  "innings": 1,
  "over": 7,
  "ball": 3,
  "runs": 4,
  "extras": 0,
  "totalRuns": 4,
  "extraType": null,
  "isLegal": true,
  "wicket": false,
  "batter": "V. Kohli",
  "bowler": "M. Starc",
  "commentary": null,
  "scoreboard": { "runs": 54, "wickets": 1, "overs": "6.3", "runRate": 8.31 }
}
```

### Exact 6-Step Zero-Loss Reconnect Algorithm (`server/src/ws/wsServer.js`)
1. Client connects with `since=<lastProcessedSeq>`.
2. Server immediately registers the socket in `state: "replaying"` and buffers incoming live ball frames in `ballBuffer` (and non-ball events in `auxBuffer`).
3. Server queries MongoDB for `{ matchId, seq: { $gt: since } }` sorted `{ seq: 1 }`.
4. Server sends each missed ball ascending, advancing `client.lastSentSeq`.
5. In a **single synchronous turn** (no `await` gap), server sorts `ballBuffer` by `seq` ascending, sends only entries where `seq > client.lastSentSeq` (eliminating all duplicates), and clears `ballBuffer`.
6. Server switches `client.state = "live"`, emits `{ type: "sync_complete", lastSeq, replayedCount }`, and flushes `auxBuffer`.

Auxiliary events (`commentary`, `chat`, `chat_deleted`, `leaderboard`, `prediction_scored`, `match_status`) never touch `lastSentSeq` or delay ball frames.

---

## Match Simulator & Continuous Demo Operation

`server/src/services/simulatorService.js` runs as a guarded singleton (`timers` Map + per-match promise-chain mutex `runExclusive`):
- Automatically starts for `demo` on backend boot (works with zero connected clients).
- Generates realistic T20 outcomes weighted by match phase (powerplay, middle overs, death overs, chasing RRR): dots, 1–3s, 4s, 6s, wides, no-balls (with bat runs), byes, leg-byes, and wickets.
- Uses `Counter.findOneAndUpdate({ matchId }, { $inc: { lastSeq: 1 } }, { upsert: true, new: true })`.
- **Persists every `Ball` document to MongoDB before broadcasting.**
- Automatically transitions Innings 1 -> Innings 2 with target tracking.
- When Innings 2 finishes, waits `DEMO_CYCLE_COOLDOWN_MS`, increments `match.cycle`, and starts a fresh T20 **without ever resetting `Counter.lastSeq`** — so reconnecting clients with high `since` values never stall.

---

## Prediction Scoring & Leaderboard

- **Buckets:** `0-5`, `6-10`, `11+` (calculated from total over runs = `runs + extras` across all balls in that over).
- **Locking:** Rejected with HTTP `409 PREDICTION_LOCKED` if `innings < match.innings`, `match.status === "completed"`, or any `Ball` already exists in MongoDB for `(matchId, cycle, innings, over)` (including a wide on ball 1).
- **Duplicate Prevention:** Unique MongoDB index `{ userId, matchId, cycle, innings, over }` returns HTTP `409 DUPLICATE_PREDICTION`.
- **Scoring:** Exact = **10 pts**, Adjacent (`0-5`↔`6-10` or `6-10`↔`11+`) = **3 pts**, Opposite (`0-5`↔`11+`) = **0 pts**.
- **No Double Scoring:** Atomic `Prediction.findOneAndUpdate({ _id, scored: false }, { $set: { scored: true, ... } })`.

---

## Gemini AI Grounding & Moderation Strategy

1. **AI Ball Commentary (`geminiService.js` + `chatService.js`):**
   - Runs **after** ball persistence and WebSocket broadcast (never blocks delivery).
   - Supplies only the single ball's structured facts and forbids inventing career stats or external events.
   - Retries transient errors with backoff; stores the commentary in MongoDB and broadcasts `{ type: "commentary", seq, commentary }`.
2. **Ask the Match (`askService.js`):**
   - Queries persisted MongoDB `Ball` docs for the current cycle and computes ALL statistics (score, wickets, CRR/RRR, top scorer, top bowler, boundaries) in backend JavaScript (`computeMatchStatsFromBalls`).
   - Passes verified JSON facts to Gemini strictly for natural-language phrasing (`{ answer, refused }`), refusing out-of-scope queries (weather, career stats, future predictions, etc.).
3. **AI Chat Moderation (`geminiService.js`):**
   - Evaluates submitted messages with Gemini structured JSON output (`{ allowed, category, reason }`).
   - **Separates API failures from moderation decisions:** policy blocks return `decision: "block"` -> HTTP `422` (never persisted/broadcast). API errors/timeouts are caught separately, logged as `ai.moderation_provider_error`, and either fail-closed (`503` when `MODERATION_FAIL_CLOSED=true`) or evaluate the deterministic local baseline filter (`provider: "local-fallback"`).

---

## Testing & 50-Client Load Test

```bash
# Run full automated backend integration suite (uses mongodb-memory-server)
npm test

# Run standalone 50+ concurrent WebSocket load test against a running server
WS_URL=ws://localhost:4000/ws WS_CLIENTS=50 TARGET_BALLS=3 npm run test:load
```

Against a deployed backend:
```bash
WS_URL=wss://your-backend.onrender.com/ws WS_CLIENTS=50 TARGET_BALLS=3 npm run test:load
```

---

## Production Deployment

1. **MongoDB Atlas:** Create a free M0+ cluster, add a database user, allow network access (`0.0.0.0/0` or hosting egress IPs), and copy the SRV URI.
2. **Backend (Render or Railway):**
   - Deploy from GitHub with root directory `server/` (or use the included `render.yaml` blueprint).
   - Build command: `npm install` | Start command: `npm start` | Health check path: `/api/health`.
   - Set env vars: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN` (your Vercel URL), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `GEMINI_API_KEY`.
   - Verify `https://<backend-url>/api/health` returns `{"status":"ok"}`.
3. **Frontend (Vercel):**
   - Import the repo with Root Directory set to `client/`.
   - Framework preset: Vite (`client/vercel.json` handles SPA routing).
   - Set `VITE_API_URL=https://<backend-url>` and `VITE_WS_URL=wss://<backend-url>/ws`.
   - Redeploy and confirm live WebSocket connection badge shows `LIVE WS`.

---

## Known Limitations

- The sliding-window chat rate limiter (`5 / 10s`) and simulator singleton lock run in process memory, ideal for a single always-on backend instance. For horizontal multi-instance scaling, back them with Redis pub/sub + Redis rate-limit counters.
- When `GEMINI_API_KEY` is omitted, the AI service uses deterministic grounded fallback templates/filters so local evaluation and automated CI remain reliable without leaking hallucinations.
- `demo` automatically starts fresh match cycles after match completion while keeping `Counter.lastSeq` strictly monotonic across all historical deliveries.
