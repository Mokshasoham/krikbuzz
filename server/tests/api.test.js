import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import supertest from 'supertest';
import WebSocket from 'ws';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-krikbuzz-super-secure-key-12345';
process.env.SIMULATOR_INTERVAL_MS = '2500';
process.env.GEMINI_API_KEY = '';

const { createApp } = await import('../src/app.js');
const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js');
const { Ball } = await import('../src/models/Ball.js');
const { Chat } = await import('../src/models/Chat.js');
const { Prediction } = await import('../src/models/Prediction.js');
const { ensureAdminAccount } = await import('../src/services/authService.js');
const { processAsyncBallCommentary } = await import('../src/services/chatService.js');
const { setGeminiTestOverride } = await import('../src/services/geminiService.js');
const { ensureDemoMatch } = await import('../src/services/matchService.js');
const { scoreOverPredictions, voidUnplayedOverPredictions } = await import('../src/services/predictionService.js');
const { computeNextDeliveryPacing, simulatorManager } = await import('../src/services/simulatorService.js');
const { loginRateLimiter, signupRateLimiter } = await import('../src/routes/authRoutes.js');
const { askRateLimiter, chatRateLimiter } = await import('../src/routes/matchRoutes.js');
const {
  calculatePredictionPoints,
  computeMatchStatsFromBalls,
  computeStrikeRotation,
} = await import('../src/utils/cricket.js');
const { wsHub } = await import('../src/ws/wsServer.js');

let server;
let request;
let wsBaseUrl;
let fanToken;
let fan2Token;
let fanUser;
let fan2User;
let adminToken;

function openWs(path) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${wsBaseUrl}${path}`);
    const messages = [];
    ws.on('message', (raw) => {
      messages.push(JSON.parse(raw.toString('utf8')));
    });
    ws.on('open', () => resolve({ ws, messages }));
    ws.on('error', reject);
  });
}

async function waitFor(predicate, timeoutMs = 4000, intervalMs = 25) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await predicate()) return true;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return false;
}

describe('Krikbuzz Live - Full Backend Verification Suite', () => {
  before(async () => {
    await connectDatabase();
    await ensureDemoMatch('demo');
    await ensureAdminAccount({
      name: 'Admin Tester',
      email: 'admin@krikbuzz.test',
      password: 'AdminPassword123!',
    });

    simulatorManager.setCommentaryHook(processAsyncBallCommentary);

    const app = createApp();
    server = http.createServer(app);
    wsHub.attach(server);
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    wsBaseUrl = `ws://127.0.0.1:${port}`;
    request = supertest(server);
  });

  after(async () => {
    setGeminiTestOverride(null);
    simulatorManager.stopAll();
    await wsHub.close();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDatabase();
  });

  it('GET /api/health returns { status: "ok" }', async () => {
    const res = await request.get('/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { status: 'ok' });
  });

  it('handles signup, login, prevents public admin signup, and rejects invalid JWT', async () => {
    const signupRes = await request.post('/api/auth/signup').send({
      name: 'Aarav Fan',
      email: 'aarav@example.com',
      password: 'Password123!',
      role: 'admin', // Must be ignored — forced to 'fan'
    });
    assert.equal(signupRes.status, 201);
    assert.ok(signupRes.body.token);
    assert.equal(signupRes.body.user.role, 'fan');
    assert.equal(signupRes.body.user.passwordHash, undefined);
    fanToken = signupRes.body.token;
    fanUser = signupRes.body.user;

    const dupRes = await request.post('/api/auth/signup').send({
      name: 'Duplicate',
      email: 'aarav@example.com',
      password: 'Password123!',
    });
    assert.equal(dupRes.status, 409);

    const fan2Res = await request.post('/api/auth/signup').send({
      name: 'Maya Fan',
      email: 'maya@example.com',
      password: 'Password123!',
    });
    assert.equal(fan2Res.status, 201);
    fan2Token = fan2Res.body.token;
    fan2User = fan2Res.body.user;

    const loginFan = await request.post('/api/auth/login').send({
      email: 'aarav@example.com',
      password: 'Password123!',
    });
    assert.equal(loginFan.status, 200);
    assert.ok(loginFan.body.token);

    const badPass = await request.post('/api/auth/login').send({
      email: 'aarav@example.com',
      password: 'wrong-password',
    });
    assert.equal(badPass.status, 401);

    const adminLogin = await request.post('/api/auth/login').send({
      email: 'admin@krikbuzz.test',
      password: 'AdminPassword123!',
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.body.user.role, 'admin');
    adminToken = adminLogin.body.token;

    const badJwtRes = await request
      .post('/api/matches/demo/chat')
      .set('Authorization', 'Bearer not.a.real.jwt')
      .send({ text: 'Hello' });
    assert.equal(badJwtRes.status, 401);

    const noJwtRes = await request
      .post('/api/matches/demo/predictions')
      .send({ innings: 1, over: 1, bucket: '6-10' });
    assert.equal(noJwtRes.status, 401);
  });

  it('enforces fan and admin role authorization', async () => {
    const fanSimulate = await request
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ action: 'step' });
    assert.equal(fanSimulate.status, 403);

    const fanAdmin = await request
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${fanToken}`);
    assert.equal(fanAdmin.status, 403);

    const adminPredict = await request
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    assert.equal(adminPredict.status, 403);

    const adminOverview = await request
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminOverview.status, 200);
    assert.equal(adminOverview.body.counts.users, 3);
  });

  it('locks predictions properly, prevents duplicates, scores accurately, and updates leaderboard', async () => {
    // Submit valid predictions for over 1 BEFORE any ball is bowled
    const p1 = await request
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    assert.equal(p1.status, 201);

    const p2 = await request
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ innings: 1, over: 1, bucket: '0-5' });
    assert.equal(p2.status, 201);

    // Duplicate prediction rejected via unique MongoDB index
    const dup = await request
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 1, bucket: '11+' });
    assert.equal(dup.status, 409);

    // Simulate balls until over 1 completes (6 legal balls), checking lock after ball 1
    const firstBall = await simulatorManager.step('demo');
    assert.equal(firstBall.seq, 1);
    assert.equal(firstBall.over, 1);

    // Attempting to predict over 1 AFTER ball 1 MUST be locked (409)
    const locked = await request
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    assert.equal(locked.status, 409);
    assert.equal(locked.body.code, 'PREDICTION_LOCKED');

    // Keep simulating until over 1 is completed
    for (let i = 0; i < 20; i += 1) {
      const matchRes = await request.get('/api/matches/demo');
      if (matchRes.body.match.scoreboard.completedOvers >= 1) break;
      await simulatorManager.step('demo');
    }

    // Wait briefly for async prediction scoring to finish
    await waitFor(async () => {
      const unscored = await Prediction.countDocuments({
        matchId: 'demo',
        innings: 1,
        over: 1,
        scored: false,
      });
      return unscored === 0;
    }, 3000);

    // Verify async scoring completed cleanly using stored deliveries
    const over1Balls = await Ball.find({ matchId: 'demo', cycle: 1, innings: 1, over: 1 }).lean();
    const actualRuns = over1Balls.reduce((sum, b) => sum + b.runs + b.extras, 0);
    const expectedP1 = calculatePredictionPoints('6-10', actualRuns);
    const expectedP2 = calculatePredictionPoints('0-5', actualRuns);

    await waitFor(async () => {
      const count = await Prediction.countDocuments({ matchId: 'demo', scored: true });
      return count === 2;
    }, 3000);

    const savedP1 = await Prediction.findOne({ userId: fanUser.id, innings: 1, over: 1 }).lean();
    const savedP2 = await Prediction.findOne({ userId: fan2User.id, innings: 1, over: 1 }).lean();
    assert.equal(savedP1.scored, true);
    assert.equal(savedP1.points, expectedP1.points);
    assert.equal(savedP2.scored, true);
    assert.equal(savedP2.points, expectedP2.points);

    // Re-running scoring must NOT double-score (scoredCount === 0)
    const rescore = await scoreOverPredictions({ matchId: 'demo', cycle: 1, innings: 1, over: 1 });
    assert.equal(rescore.scoredCount, 0);

    const lbRes = await request.get('/api/matches/demo/leaderboard');
    assert.equal(lbRes.status, 200);
    assert.equal(lbRes.body.leaderboard.length, 2);
    const totalPointsInLb = lbRes.body.leaderboard.reduce((sum, r) => sum + r.points, 0);
    assert.equal(totalPointsInLb, expectedP1.points + expectedP2.points);
    // Ensure emails are never leaked on public leaderboard
    assert.equal(lbRes.body.leaderboard[0].email, undefined);
  });

  it('persists balls with increasing seq, accurate scoreboard, and supports since=<seq>', async () => {
    const allRes = await request.get('/api/matches/demo/balls?since=0');
    assert.equal(allRes.status, 200);
    const balls = allRes.body.balls;
    assert.ok(balls.length >= 6);

    for (let i = 0; i < balls.length; i += 1) {
      assert.equal(balls[i].seq, i + 1);
    }

    const sinceRes = await request.get('/api/matches/demo/balls?since=3');
    assert.equal(sinceRes.status, 200);
    assert.equal(sinceRes.body.balls.length, balls.length - 3);
    assert.equal(sinceRes.body.balls[0].seq, 4);

    const invalidSince = await request.get('/api/matches/demo/balls?since=-5');
    assert.equal(invalidSince.status, 400);

    // Cross-check Match API scoreboard against pure recomputation from MongoDB Ball docs
    const matchRes = await request.get('/api/matches/demo');
    const match = matchRes.body.match;
    const recomputed = computeMatchStatsFromBalls(balls, match);
    assert.equal(match.scoreboard.runs, recomputed.runs);
    assert.equal(match.scoreboard.wickets, recomputed.wickets);
    assert.equal(match.scoreboard.overs, recomputed.overs);
    assert.equal(match.scoreboard.runRate, recomputed.runRate);

    // Verify asynchronous commentary populated for persisted balls
    await waitFor(async () => {
      const pending = await Ball.countDocuments({ matchId: 'demo', commentary: null });
      return pending === 0;
    }, 3000);
    const firstCommented = await Ball.findOne({ matchId: 'demo', seq: 1 }).lean();
    assert.ok(firstCommented.commentary && firstCommented.commentary.length > 5);
  });

  it('replays missed balls in order without duplicates on WebSocket reconnect and handles 50 concurrent clients', async () => {
    const existingBalls = (await request.get('/api/matches/demo/balls?since=0')).body.balls;
    const maxSeqBefore = existingBalls[existingBalls.length - 1].seq;
    const replayFrom = Math.max(0, maxSeqBefore - 3);

    // Reconnecting client requesting missed balls from `replayFrom`
    const { ws: replayWs, messages: replayMsgs } = await openWs(`/ws?matchId=demo&since=${replayFrom}`);
    const synced = await waitFor(() => replayMsgs.some((m) => m.type === 'sync_complete'), 3000);
    assert.equal(synced, true);

    const replayedBalls = replayMsgs.filter((m) => m.type === 'ball').map((m) => m.seq);
    assert.deepEqual(
      replayedBalls,
      existingBalls.filter((b) => b.seq > replayFrom).map((b) => b.seq)
    );
    replayWs.close();

    // Connect 50 simultaneous clients from current latest seq
    const clients = await Promise.all(
      Array.from({ length: 50 }, () => openWs(`/ws?matchId=demo&since=${maxSeqBefore}`))
    );
    await Promise.all(
      clients.map(({ messages }) =>
        waitFor(() => messages.some((m) => m.type === 'sync_complete'), 4000)
      )
    );

    const startTime = Date.now();
    const liveBall = await simulatorManager.step('demo');

    await Promise.all(
      clients.map(({ messages }) =>
        waitFor(() => messages.some((m) => m.type === 'ball' && m.seq === liveBall.seq), 1000)
      )
    );
    const fanOutMs = Date.now() - startTime;
    assert.ok(fanOutMs < 1000, `Expected fan-out < 1000ms, got ${fanOutMs}ms`);

    for (const { ws, messages } of clients) {
      const ballSeqs = messages.filter((m) => m.type === 'ball').map((m) => m.seq);
      assert.deepEqual(ballSeqs, [liveBall.seq]);
      ws.close();
    }

    // Verify duplicate prevention during simultaneous replay + live broadcast
    const { ws: raceWs, messages: raceMsgs } = await openWs(`/ws?matchId=demo&since=0`);
    const [, raceBall] = await Promise.all([
      waitFor(() => raceMsgs.some((m) => m.type === 'sync_complete'), 4000),
      simulatorManager.step('demo'),
    ]);
    await waitFor(() => raceMsgs.some((m) => m.type === 'ball' && m.seq === raceBall.seq), 2000);
    const seqs = raceMsgs.filter((m) => m.type === 'ball').map((m) => m.seq);
    assert.equal(new Set(seqs).size, seqs.length, 'No duplicate sequences allowed');
    for (let i = 1; i < seqs.length; i += 1) {
      assert.ok(seqs[i] > seqs[i - 1], 'Sequences must be strictly ascending');
    }
    raceWs.close();
  });

  it('moderates chat (HTTP 422), does not save rejected messages, broadcasts valid chat, and rate-limits at 5/10s', async () => {
    chatRateLimiter.reset();

    const { ws, messages } = await openWs('/ws?matchId=demo&since=999999');
    await waitFor(() => messages.some((m) => m.type === 'sync_complete'), 2000);

    // 1. Abusive message blocked with 422 and NEVER persisted or broadcast
    const abusiveRes = await request
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'You are an absolute idiot!' });
    assert.equal(abusiveRes.status, 422);
    const savedBad = await Chat.findOne({ text: /absolute idiot/i });
    assert.equal(savedBad, null);

    // 2. Separation of API failure vs moderation decision test
    setGeminiTestOverride({
      moderate: async () => ({
        decision: 'error',
        provider: 'gemini',
        category: 'provider_error',
        reason: 'Simulated outage',
      }),
    });
    const outageRes = await request
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ text: 'Nice cover drive!' });
    assert.equal(outageRes.status, 503);
    assert.equal(outageRes.body.code, 'MODERATION_UNAVAILABLE');
    setGeminiTestOverride(null);

    // 3. Valid fan chat passes, persists, broadcasts, and hits 5/10s rate limit on 6th
    chatRateLimiter.reset();
    for (let i = 1; i <= 5; i += 1) {
      const ok = await request
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ text: `Great shot #${i}!` });
      assert.equal(ok.status, 201);
    }
    const limited = await request
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'Sixth message too fast!' });
    assert.equal(limited.status, 429);

    const gotBroadcast = await waitFor(
      () => messages.filter((m) => m.type === 'chat').length === 5,
      2000
    );
    assert.equal(gotBroadcast, true);
    assert.equal(
      messages.some((m) => m.type === 'chat' && /idiot/i.test(m.message?.text || '')),
      false
    );
    ws.close();
  });

  it('grounds Ask the Match in real MongoDB stats and refuses unsupported questions', async () => {
    const match = (await request.get('/api/matches/demo')).body.match;

    const runsRes = await request
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ question: 'How many runs have been scored?' });
    assert.equal(runsRes.status, 200);
    assert.equal(runsRes.body.refused, false);
    assert.ok(runsRes.body.answer.includes(String(match.scoreboard.runs)));

    const rrRes = await request
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ question: 'What is the current run rate?' });
    assert.equal(rrRes.status, 200);
    assert.equal(rrRes.body.refused, false);
    assert.ok(rrRes.body.answer.includes(String(match.scoreboard.runRate)));

    const scorerRes = await request
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ question: 'Who is the top scorer?' });
    assert.equal(scorerRes.status, 200);
    assert.equal(scorerRes.body.refused, false);
    if (match.topScorer) {
      assert.ok(scorerRes.body.answer.includes(match.topScorer.name));
    }

    const refuseRes = await request
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ question: 'What is the weather forecast in Mumbai tomorrow?' });
    assert.equal(refuseRes.status, 200);
    assert.equal(refuseRes.body.refused, true);
  });

  it('validates simulate actions, CORS errors, boolean prediction inputs, and exact cricket extras math', async () => {
    // 1. Invalid simulate action returns 400; unknown match returns 404 (no bogus match created)
    const badAction = await request
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'invalid' });
    assert.equal(badAction.status, 400);

    const unknownMatch = await request
      .post('/api/matches/nonexistent-match/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'start' });
    assert.equal(unknownMatch.status, 404);

    // 2. Boolean innings/over values rejected with 400
    const boolPred = await request
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: true, over: true, bucket: '0-5' });
    assert.equal(boolPred.status, 400);

    // 3. Disallowed CORS origin returns 403 instead of 500
    const corsDenied = await request
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');
    assert.equal(corsDenied.status, 403);

    // 4. Deterministic cricket scoring math across legal balls + wide + no-ball + bye + leg-bye + run-out
    const syntheticBalls = [
      { seq: 1, innings: 1, over: 1, ball: 1, runs: 4, extras: 0, extraType: null, isLegal: true, wicket: false, batter: 'A', bowler: 'X' },
      { seq: 2, innings: 1, over: 1, ball: 2, runs: 0, extras: 1, extraType: 'wide', isLegal: false, wicket: false, batter: 'A', bowler: 'X' },
      { seq: 3, innings: 1, over: 1, ball: 2, runs: 6, extras: 1, extraType: 'no-ball', isLegal: false, wicket: false, batter: 'A', bowler: 'X' },
      { seq: 4, innings: 1, over: 1, ball: 2, runs: 0, extras: 2, extraType: 'bye', isLegal: true, wicket: false, batter: 'A', bowler: 'X' },
      { seq: 5, innings: 1, over: 1, ball: 3, runs: 0, extras: 1, extraType: 'leg-bye', isLegal: true, wicket: false, batter: 'A', bowler: 'X' },
      { seq: 6, innings: 1, over: 1, ball: 4, runs: 0, extras: 0, extraType: null, isLegal: true, wicket: true, wicketType: 'run-out', dismissedPlayer: 'A', batter: 'A', bowler: 'X' },
      { seq: 7, innings: 1, over: 1, ball: 5, runs: 1, extras: 0, extraType: null, isLegal: true, wicket: false, batter: 'B', bowler: 'X' },
      { seq: 8, innings: 1, over: 1, ball: 6, runs: 0, extras: 0, extraType: null, isLegal: true, wicket: true, wicketType: 'bowled', dismissedPlayer: 'B', batter: 'B', bowler: 'X' },
    ];
    const mockMatch = {
      innings: 1,
      cycle: 1,
      status: 'live',
      oversPerInnings: 20,
      teams: { teamA: { name: 'India', shortName: 'IND' }, teamB: { name: 'Australia', shortName: 'AUS' } },
    };
    const stats = computeMatchStatsFromBalls(syntheticBalls, mockMatch);
    assert.equal(stats.runs, 16); // 4 + 1 + 7 + 2 + 1 + 0 + 1 + 0
    assert.equal(stats.extras, 5); // 1 + 1 + 2 + 1
    assert.equal(stats.wickets, 2);
    assert.equal(stats.overs, '1.0');
    assert.equal(stats.runRate, 16);
    assert.deepEqual(stats.boundaries, { fours: 1, sixes: 1 });
    assert.equal(stats.inningsSummary[1].bowling[0].wickets, 1); // run-out not credited to bowler
    assert.equal(stats.inningsSummary[1].bowling[0].runsConceded, 13); // 16 total - bye (2) - leg-bye (1) = 13
    assert.equal(stats.inningsSummary[1].batting[0].balls, 5); // excludes wide
    assert.equal(stats.inningsSummary[1].batting[0].runs, 10); // 4 + 6 off no-ball

    // 5. Over 20 started => nextPredictableOver is null (never returns locked over 20)
    const over20Stats = computeMatchStatsFromBalls(
      [{ seq: 1, innings: 1, over: 20, ball: 1, runs: 1, extras: 0, extraType: null, isLegal: true, wicket: false, batter: 'A', bowler: 'X' }],
      mockMatch
    );
    assert.equal(over20Stats.nextPredictableOver, null);

    // 6. Live WS ball scoreboard includes boundaries matching REST snapshot
    const stepBall = await simulatorManager.step('demo');
    assert.ok(stepBall.scoreboard?.boundaries);
    const matchAfter = (await request.get('/api/matches/demo')).body.match;
    assert.deepEqual(stepBall.scoreboard.boundaries, matchAfter.scoreboard.boundaries);

    // 7. Optional `tail` query returns newest N balls ascending; secret-free AI status works
    const tailRes = await request.get('/api/matches/demo/balls?since=0&tail=2');
    assert.equal(tailRes.status, 200);
    assert.equal(tailRes.body.balls.length, 2);
    assert.ok(tailRes.body.balls[1].seq > tailRes.body.balls[0].seq);
    assert.equal(tailRes.body.balls[1].seq, stepBall.seq);

    const aiStatus = await request.get('/api/ai/status');
    assert.equal(aiStatus.status, 200);
    assert.equal(typeof aiStatus.body.geminiConfigured, 'boolean');
    assert.equal(typeof aiStatus.body.status, 'string');
    assert.equal(aiStatus.body.apiKey, undefined);
  });

  it('prevents admin account takeover, enforces IP/user rate limits, and supports 0-viewer simulation', async () => {
    // 1. Admin account takeover prevention
    signupRateLimiter.reset();
    const targetEmail = 'protected-admin@krikbuzz.test';
    const fanAttack = await request.post('/api/auth/signup').send({
      name: 'Attacker Fan',
      email: targetEmail,
      password: 'AttackerPassword123!',
    });
    assert.equal(fanAttack.status, 201);
    assert.equal(fanAttack.body.user.role, 'fan');

    // Attempted seed with real admin password MUST NOT promote attacker's account
    const blockedPromo = await ensureAdminAccount({
      name: 'Real Admin',
      email: targetEmail,
      password: 'DifferentRealAdminPassword!',
      allowPromote: true,
    });
    assert.equal(blockedPromo.promoted, false);
    assert.equal(blockedPromo.reason, 'email_conflict_password_mismatch');

    // Even with matching password, default allowPromote=false refuses silent promotion
    const disabledPromo = await ensureAdminAccount({
      name: 'Real Admin',
      email: targetEmail,
      password: 'AttackerPassword123!',
      allowPromote: false,
    });
    assert.equal(disabledPromo.promoted, false);
    assert.equal(disabledPromo.reason, 'email_conflict_promotion_disabled');

    // Matching password + explicit allowPromote=true succeeds
    const allowedPromo = await ensureAdminAccount({
      name: 'Real Admin',
      email: targetEmail,
      password: 'AttackerPassword123!',
      allowPromote: true,
    });
    assert.equal(allowedPromo.promoted, true);
    assert.equal(allowedPromo.user.role, 'admin');

    // 2. IP-based rate limits on signup & login, user-based on Ask the Match
    signupRateLimiter.reset();
    let sawSignup429 = false;
    for (let i = 0; i < 11; i += 1) {
      const r = await request.post('/api/auth/signup').send({
        name: 'X', // fails fast validation after rate limiter
        email: 'bad',
        password: '123',
      });
      if (r.status === 429) sawSignup429 = true;
    }
    assert.equal(sawSignup429, true);
    signupRateLimiter.reset();

    loginRateLimiter.reset();
    let sawLogin429 = false;
    for (let i = 0; i < 11; i += 1) {
      const r = await request.post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'wrong',
      });
      if (r.status === 429) sawLogin429 = true;
    }
    assert.equal(sawLogin429, true);
    loginRateLimiter.reset();

    askRateLimiter.reset();
    let sawAsk429 = false;
    for (let i = 0; i < 11; i += 1) {
      const r = await request
        .post('/api/matches/demo/ask')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ question: 'What is the current score?' });
      if (r.status === 429) sawAsk429 = true;
    }
    assert.equal(sawAsk429, true);
    askRateLimiter.reset();

    // 3. Simulator continues generating & persisting balls with ZERO connected WS clients
    assert.equal(wsHub.getClientCount('demo'), 0);
    const beforeCount = await Ball.countDocuments({ matchId: 'demo' });
    await simulatorManager.start('demo', {
      intervalMs: 120,
      fourDelayMs: 0,
      sixDelayMs: 0,
      wicketDelayMs: 0,
      overBreakMs: 0,
      inningsBreakMs: 0,
      cycleCooldownMs: 0,
    });
    const generatedWithZeroClients = await waitFor(
      async () => (await Ball.countDocuments({ matchId: 'demo' })) >= beforeCount + 3,
      3000,
      50
    );
    await simulatorManager.pause('demo');
    assert.equal(generatedWithZeroClients, true);
  });

  it('paginates WebSocket replay for >300 missed balls without loss, gaps, or duplicates', async () => {
    const existingMax = (await Ball.findOne({ matchId: 'demo' }).sort({ seq: -1 }).lean())?.seq || 0;
    const bulkCount = 340;
    const bulkDocs = Array.from({ length: bulkCount }, (_, idx) => ({
      matchId: 'demo',
      seq: existingMax + idx + 1,
      cycle: 99,
      innings: 1,
      over: Math.floor(idx / 6) + 1,
      ball: (idx % 6) + 1,
      runs: idx % 5 === 0 ? 4 : 1,
      extras: 0,
      totalRuns: idx % 5 === 0 ? 4 : 1,
      extraType: null,
      isLegal: true,
      wicket: false,
      batter: 'R. Sharma',
      nonStriker: 'S. Gill',
      bowler: 'M. Starc',
      commentary: 'Replay ball',
      commentaryStatus: 'generated',
      commentarySource: 'grounded-fallback',
    }));
    await Ball.insertMany(bulkDocs);

    const replaySince = existingMax;
    const { ws, messages } = await openWs(`/ws?matchId=demo&since=${replaySince}`);
    const synced = await waitFor(() => messages.some((m) => m.type === 'sync_complete'), 6000, 30);
    assert.equal(synced, true);

    const replayedSeqs = messages.filter((m) => m.type === 'ball').map((m) => m.seq);
    assert.equal(replayedSeqs.length, bulkCount);
    assert.equal(replayedSeqs[0], replaySince + 1);
    assert.equal(replayedSeqs[replayedSeqs.length - 1], replaySince + bulkCount);
    assert.equal(new Set(replayedSeqs).size, bulkCount);
    for (let i = 1; i < replayedSeqs.length; i += 1) {
      assert.equal(replayedSeqs[i], replayedSeqs[i - 1] + 1);
    }

    const syncMsg = messages.find((m) => m.type === 'sync_complete');
    assert.equal(syncMsg.replayedCount, bulkCount);
    ws.close();

    // Clean up synthetic replay cycle so subsequent tests remain clean
    await Ball.deleteMany({ matchId: 'demo', cycle: 99 });
  });

  it('handles strike rotation laws, next-over-only predictions, voiding unplayed overs, and average run rate', async () => {
    // 1. Cricket strike rotation laws
    // Odd bye rotates strike
    assert.deepEqual(
      computeStrikeRotation({
        outcome: { runs: 0, extras: 1, extraType: 'bye', wicket: false },
        strikerIdx: 0,
        nonStrikerIdx: 1,
        nextBatterIdx: 2,
        squadLength: 11,
        overJustCompleted: false,
      }),
      { strikerIdx: 1, nonStrikerIdx: 0, nextBatterIdx: 2 }
    );
    // Even leg-bye does NOT rotate strike
    assert.deepEqual(
      computeStrikeRotation({
        outcome: { runs: 0, extras: 2, extraType: 'leg-bye', wicket: false },
        strikerIdx: 0,
        nonStrikerIdx: 1,
        nextBatterIdx: 2,
        squadLength: 11,
        overJustCompleted: false,
      }),
      { strikerIdx: 0, nonStrikerIdx: 1, nextBatterIdx: 2 }
    );
    // Wide with 1 bonus run run between wickets (extras=2) DOES rotate strike
    assert.deepEqual(
      computeStrikeRotation({
        outcome: { runs: 0, extras: 2, extraType: 'wide', wicket: false },
        strikerIdx: 0,
        nonStrikerIdx: 1,
        nextBatterIdx: 2,
        squadLength: 11,
        overJustCompleted: false,
      }),
      { strikerIdx: 1, nonStrikerIdx: 0, nextBatterIdx: 2 }
    );
    // 1 leg-bye on final ball of over: crosses then end-of-over swaps -> same striker stays on strike
    assert.deepEqual(
      computeStrikeRotation({
        outcome: { runs: 0, extras: 1, extraType: 'leg-bye', wicket: false },
        strikerIdx: 0,
        nonStrikerIdx: 1,
        nextBatterIdx: 2,
        squadLength: 11,
        overJustCompleted: true,
      }),
      { strikerIdx: 0, nonStrikerIdx: 1, nextBatterIdx: 2 }
    );
    // Dot ball on final ball of over swaps ends
    assert.deepEqual(
      computeStrikeRotation({
        outcome: { runs: 0, extras: 0, extraType: null, wicket: false },
        strikerIdx: 0,
        nonStrikerIdx: 1,
        nextBatterIdx: 2,
        squadLength: 11,
        overJustCompleted: true,
      }),
      { strikerIdx: 1, nonStrikerIdx: 0, nextBatterIdx: 2 }
    );

    // 2. Only the next valid over can be predicted (far-future over rejected with 400)
    const matchNow = (await request.get('/api/matches/demo')).body.match;
    const target = matchNow.scoreboard.nextPredictionTarget;
    assert.ok(target);
    const tooFarOver = Math.min(20, target.over + 3);
    if (tooFarOver !== target.over) {
      const farPred = await request
        .post('/api/matches/demo/predictions')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ innings: target.innings, over: tooFarOver, bucket: '6-10' });
      assert.equal(farPred.status, 400);
      assert.equal(farPred.body.code, 'PREDICTION_NOT_OPEN');
    }

    // 3. Void unplayed predictions cleanly without altering already-scored predictions
    await Prediction.create({
      userId: fanUser.id,
      matchId: 'demo',
      cycle: 1,
      innings: 1,
      over: 19,
      bucket: '11+',
      status: 'pending',
      scored: false,
    });
    const voided = await voidUnplayedOverPredictions({
      matchId: 'demo',
      cycle: 1,
      innings: 1,
      afterOver: 15,
    });
    assert.equal(voided.voidedCount, 1);
    const voidDoc = await Prediction.findOne({ userId: fanUser.id, cycle: 1, innings: 1, over: 19 }).lean();
    assert.equal(voidDoc.status, 'void');
    assert.equal(voidDoc.points, 0);

    // 4. Ask the Match handles average match run rate distinctly
    askRateLimiter.reset();
    const avgRes = await request
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ question: 'What is the average run rate?' });
    assert.equal(avgRes.status, 200);
    assert.equal(avgRes.body.refused, false);
    assert.ok(avgRes.body.answer.toLowerCase().includes('average match run rate'));
    assert.ok(avgRes.body.answer.includes(String(avgRes.body.groundedFacts.matchRunRate)));
  });

  it('paces deliveries realistically across events, runs 2 full overs without overlap, handles pause/resume & restart', async () => {
    const defaultTiming = {
      intervalMs: 10000,
      fourDelayMs: 3000,
      sixDelayMs: 4000,
      wicketDelayMs: 6000,
      overBreakMs: 18000,
      inningsBreakMs: 25000,
      cycleCooldownMs: 25000,
    };

    // 1. Exact pacing table math
    assert.deepEqual(
      computeNextDeliveryPacing({ runs: 1, wicket: false, overJustCompleted: false }, defaultTiming),
      { delayMs: 10000, phase: 'live', reason: 'normal' }
    );
    assert.deepEqual(
      computeNextDeliveryPacing({ runs: 4, wicket: false, overJustCompleted: false }, defaultTiming),
      { delayMs: 13000, phase: 'live', reason: 'four' }
    );
    assert.deepEqual(
      computeNextDeliveryPacing({ runs: 6, wicket: false, overJustCompleted: false }, defaultTiming),
      { delayMs: 14000, phase: 'live', reason: 'six' }
    );
    assert.deepEqual(
      computeNextDeliveryPacing({ runs: 0, wicket: true, overJustCompleted: false }, defaultTiming),
      { delayMs: 16000, phase: 'live', reason: 'wicket' }
    );
    assert.deepEqual(
      computeNextDeliveryPacing({ runs: 0, wicket: false, overJustCompleted: true }, defaultTiming),
      { delayMs: 18000, phase: 'over_break', reason: 'over_break' }
    );
    assert.deepEqual(
      computeNextDeliveryPacing({ runs: 0, wicket: true, overJustCompleted: true }, defaultTiming),
      { delayMs: 18000, phase: 'over_break', reason: 'over_break_wicket' }
    );
    assert.deepEqual(
      computeNextDeliveryPacing({ runs: 0, wicket: false, overJustCompleted: true, transition: 'to_innings_2' }, defaultTiming),
      { delayMs: 25000, phase: 'innings_break', reason: 'innings_break' }
    );
    assert.deepEqual(
      computeNextDeliveryPacing({ runs: 4, wicket: false, overJustCompleted: false, transition: 'match_completed' }, defaultTiming),
      { delayMs: 25000, phase: 'match_completed', reason: 'match_completed' }
    );

    // 2. Run simulator continuously for 2 full completed overs with scaled event delays
    const testTiming = {
      intervalMs: 100,
      fourDelayMs: 60,
      sixDelayMs: 80,
      wicketDelayMs: 120,
      overBreakMs: 240,
      inningsBreakMs: 320,
      cycleCooldownMs: 320,
    };

    const { Match } = await import('../src/models/Match.js');
    const matchBefore = await Match.findOne({ matchId: 'demo' }).lean();
    const startSeq = matchBefore.lastSeq;
    const startOvers = matchBefore.state.completedOvers;

    const { ws, messages } = await openWs(`/ws?matchId=demo&since=${startSeq}`);
    await waitFor(() => messages.some((m) => m.type === 'sync_complete'), 2000);

    // Calling start twice MUST NOT create overlapping timers
    await simulatorManager.start('demo', testTiming);
    const secondStart = await simulatorManager.start('demo', testTiming);
    assert.equal(secondStart.running, true);
    assert.equal(simulatorManager.timers.size, 1);

    // Wait for at least 2 full overs to complete
    const twoOversDone = await waitFor(async () => {
      const m = await Match.findOne({ matchId: 'demo' }).lean();
      return (
        m.innings > matchBefore.innings ||
        m.cycle > matchBefore.cycle ||
        m.state.completedOvers >= startOvers + 2
      );
    }, 10000, 35);
    await simulatorManager.pause('demo');
    assert.equal(twoOversDone, true, 'Expected simulator to complete at least 2 overs');

    const matchAfter = await Match.findOne({ matchId: 'demo' }).lean();
    const inningsChanged =
      matchAfter.innings !== matchBefore.innings || matchAfter.cycle !== matchBefore.cycle;
    const streamBalls = messages.filter((m) => m.type === 'ball');
    if (inningsChanged) {
      assert.ok(streamBalls.length >= 1, `Expected >=1 delivery on innings transition, got ${streamBalls.length}`);
    } else {
      const expectedMinBalls = Math.max(1, 12 - (matchBefore.state.ballsInCurrentOver ?? matchBefore.state.ballsInOver ?? 0));
      assert.ok(
        streamBalls.length >= expectedMinBalls,
        `Expected >=${expectedMinBalls} deliveries across 2 overs, got ${streamBalls.length}`
      );
    }

    // Strictly monotonic sequence ordering with zero duplicates or gaps
    for (let i = 0; i < streamBalls.length; i += 1) {
      assert.equal(streamBalls[i].seq, startSeq + i + 1);
    }

    // Over-break (or innings-break) status event emitted on WS
    const breakEvents = messages.filter(
      (m) => m.type === 'match_status' && (m.phase === 'over_break' || m.phase === 'innings_break')
    );
    assert.ok(breakEvents.length >= 1, 'Expected at least one over/innings break WS event');

    // Check pause actually stops timer (no extra ball after 350ms)
    const seqAtPause = (await Match.findOne({ matchId: 'demo' }).lean()).lastSeq;
    await new Promise((r) => setTimeout(r, 350));
    const seqAfterWait = (await Match.findOne({ matchId: 'demo' }).lean()).lastSeq;
    assert.equal(seqAfterWait, seqAtPause, 'Paused simulator must not emit deliveries');

    ws.close();

    // 3. Restart safety: persisted future nextBallAt delays next delivery safely
    const futureAt = new Date(Date.now() + 260);
    await Match.updateOne(
      { matchId: 'demo' },
      { $set: { 'state.pacingPhase': 'over_break', 'state.nextBallAt': futureAt } }
    );
    const restarted = await simulatorManager.start('demo', testTiming);
    assert.equal(restarted.phase, 'over_break');
    assert.ok(restarted.lastDelayMs >= 150, `Expected remaining break delay >=150ms, got ${restarted.lastDelayMs}ms`);
    await simulatorManager.pause('demo');

    // 4. Restore default production timing metadata for cleanliness
    simulatorManager.timing = defaultTiming;
    simulatorManager.intervalMs = defaultTiming.intervalMs;
  });

  it('GET /api/fixtures serves verified 2026-27 live & upcoming cricket matches with valid UTC timestamps', async () => {
    const res = await request.get('/api/fixtures');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.live));
    assert.ok(Array.isArray(res.body.upcoming));
    assert.ok(Array.isArray(res.body.completed));
    assert.ok(res.body.live.length + res.body.upcoming.length + res.body.completed.length >= 10);
    assert.equal(res.body.source, 'schedule-snapshot');

    for (const item of [...res.body.live, ...res.body.upcoming, ...res.body.completed]) {
      assert.ok(item.id && item.title && item.venue && item.format);
      assert.ok(!Number.isNaN(new Date(item.startTime).getTime()), `Invalid startTime on ${item.id}`);
    }

    const ausNz = [...res.body.live, ...res.body.upcoming, ...res.body.completed].find(
      (f) => f.id === 'aus-nz-3rd-test-2026'
    );
    assert.ok(ausNz);
    assert.equal(ausNz.hasScorecard, true);
    assert.ok(Array.isArray(ausNz.inningsScores) && ausNz.inningsScores.length >= 1);
  });

  it('GET /api/fixtures/:id returns full verified Dec 27 scorecard details and 404 for unknown fixture', async () => {
    const indSl = await request.get('/api/fixtures/ind-sl-3rd-t20i-2026');
    assert.equal(indSl.status, 200);
    assert.equal(indSl.body.fixture.id, 'ind-sl-3rd-t20i-2026');
    assert.equal(indSl.body.fixture.details.innings[0].runs, 259);
    assert.equal(indSl.body.fixture.details.innings[0].wickets, 6);
    assert.equal(indSl.body.fixture.details.innings[0].overs, '20.0');

    const res = await request.get('/api/fixtures/aus-nz-3rd-test-2026');
    assert.equal(res.status, 200);
    assert.equal(res.body.fixture.id, 'aus-nz-3rd-test-2026');
    assert.equal(res.body.fixture.details.innings[0].runs, 109);
    assert.equal(res.body.fixture.details.innings[0].wickets, 3);
    assert.equal(res.body.fixture.details.innings[0].overs, '45.0');
    assert.equal(res.body.fixture.details.innings[1].runs, 228);

    const saEng = await request.get('/api/fixtures/sa-eng-2nd-test-2026');
    assert.equal(saEng.status, 200);
    assert.equal(saEng.body.fixture.details.innings.length, 3);
    assert.equal(saEng.body.fixture.details.innings[0].runs, 16);
    assert.equal(saEng.body.fixture.details.innings[1].runs, 267);
    assert.equal(saEng.body.fixture.details.innings[2].runs, 247);

    const bblDone = await request.get('/api/fixtures/bbl-thu-ren-2026');
    assert.equal(bblDone.status, 200);
    assert.equal(bblDone.body.fixture.status, 'completed');

    const missing = await request.get('/api/fixtures/does-not-exist');
    assert.equal(missing.status, 404);
  });

  it('supports persistent real-time emoji reactions on chat messages with toggle and validation', async () => {
    chatRateLimiter.reset();
    const sent = await request
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'What a cover drive! 🔥' });
    assert.equal(sent.status, 201);
    const msgId = sent.body.message.id;
    assert.deepEqual(sent.body.message.reactions, []);

    const { ws, messages } = await openWs('/ws?matchId=demo&since=999999');
    await waitFor(() => messages.some((m) => m.type === 'sync_complete'), 2000);

    // Unauthenticated rejected with 401
    const unauth = await request
      .post(`/api/matches/demo/chat/${msgId}/react`)
      .send({ emoji: '🔥' });
    assert.equal(unauth.status, 401);

    // Unsupported emoji rejected with 400
    const badEmoji = await request
      .post(`/api/matches/demo/chat/${msgId}/react`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ emoji: '💩' });
    assert.equal(badEmoji.status, 400);

    // Add reaction -> persisted + broadcast
    const addRes = await request
      .post(`/api/matches/demo/chat/${msgId}/react`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ emoji: '🔥' });
    assert.equal(addRes.status, 200);
    assert.equal(addRes.body.reacted, true);
    assert.equal(addRes.body.reactions.length, 1);
    assert.equal(addRes.body.reactions[0].emoji, '🔥');
    assert.equal(addRes.body.reactions[0].count, 1);

    const gotBroadcast = await waitFor(
      () => messages.some((m) => m.type === 'chat_reaction' && m.messageId === msgId),
      2000
    );
    assert.equal(gotBroadcast, true);

    // Second user adds same reaction -> count 2
    const addRes2 = await request
      .post(`/api/matches/demo/chat/${msgId}/react`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ emoji: '🔥' });
    assert.equal(addRes2.status, 200);
    assert.equal(addRes2.body.reactions[0].count, 2);

    // Verify persisted in GET /chat
    const chatList = await request.get('/api/matches/demo/chat?limit=20');
    const fetched = chatList.body.messages.find((m) => m.id === msgId);
    assert.ok(fetched);
    assert.equal(fetched.reactions[0].count, 2);

    // First user toggles off -> count 1
    const removeRes = await request
      .post(`/api/matches/demo/chat/${msgId}/react`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ emoji: '🔥' });
    assert.equal(removeRes.status, 200);
    assert.equal(removeRes.body.reacted, false);
    assert.equal(removeRes.body.reactions[0].count, 1);

    ws.close();
  });

  it('persists and broadcasts fieldEvent (catch, catch_drop, in_the_air) with matching grounded commentary', async () => {
    const { buildGroundedBallCommentary } = await import('../src/services/geminiService.js');
    const { serializeBallMessage } = await import('../src/ws/wsServer.js');

    const caughtLine = buildGroundedBallCommentary({
      over: 2,
      ball: 3,
      bowler: 'M. Starc',
      batter: 'R. Sharma',
      dismissedPlayer: 'R. Sharma',
      runs: 0,
      extras: 0,
      extraType: null,
      wicket: true,
      wicketType: 'caught',
      fieldEvent: 'catch',
    });
    assert.match(caughtLine, /CAUGHT!/i);

    const dropLine = buildGroundedBallCommentary({
      over: 2,
      ball: 4,
      bowler: 'M. Starc',
      batter: 'V. Kohli',
      runs: 2,
      extras: 0,
      extraType: null,
      wicket: false,
      wicketType: null,
      fieldEvent: 'catch_drop',
    });
    assert.match(dropLine, /CATCH DROPPED!/i);
    assert.match(dropLine, /2 runs/i);

    const airSixLine = buildGroundedBallCommentary({
      over: 2,
      ball: 5,
      bowler: 'M. Starc',
      batter: 'V. Kohli',
      runs: 6,
      extras: 0,
      extraType: null,
      wicket: false,
      wicketType: null,
      fieldEvent: 'in_the_air',
    });
    assert.match(airSixLine, /IN THE AIR/i);
    assert.match(airSixLine, /SIX!/i);

    const airSafeLine = buildGroundedBallCommentary({
      over: 2,
      ball: 6,
      bowler: 'M. Starc',
      batter: 'V. Kohli',
      runs: 1,
      extras: 0,
      extraType: null,
      wicket: false,
      wicketType: null,
      fieldEvent: 'in_the_air',
    });
    assert.match(airSafeLine, /IN THE AIR/i);
    assert.match(airSafeLine, /1 run/i);

    const wsPayload = serializeBallMessage({
      seq: 99999,
      matchId: 'demo',
      cycle: 1,
      innings: 1,
      over: 2,
      ball: 4,
      runs: 1,
      extras: 0,
      extraType: null,
      isLegal: true,
      wicket: false,
      wicketType: null,
      fieldEvent: 'catch_drop',
      batter: 'V. Kohli',
      nonStriker: 'S. Gill',
      bowler: 'M. Starc',
    });
    assert.equal(wsPayload.fieldEvent, 'catch_drop');

    // Persists cleanly on Ball model
    const saved = await Ball.create({
      matchId: 'demo',
      seq: 99998,
      cycle: 98,
      innings: 1,
      over: 1,
      ball: 1,
      runs: 1,
      extras: 0,
      totalRuns: 1,
      extraType: null,
      isLegal: true,
      wicket: false,
      wicketType: null,
      fieldEvent: 'in_the_air',
      batter: 'V. Kohli',
      nonStriker: 'S. Gill',
      bowler: 'M. Starc',
    });
    assert.equal(saved.fieldEvent, 'in_the_air');
    await Ball.deleteMany({ matchId: 'demo', cycle: 98 });
  });

  it('keeps real in-progress matches separate from the simulated demo match', async () => {
    const { LIVE_SIMULATED_MATCHES } = await import('../src/config/teams.js');
    const { Match } = await import('../src/models/Match.js');
    const { ensureAllLiveMatches } = await import('../src/services/matchService.js');

    assert.deepEqual(
      LIVE_SIMULATED_MATCHES.map((m) => m.matchId),
      ['demo']
    );

    const seeded = await ensureAllLiveMatches();
    assert.deepEqual(
      seeded.map((m) => m.matchId),
      ['demo']
    );

    // Real in-progress fixtures are NOT auto-seeded as fake simulated match docs
    assert.equal(await Match.exists({ matchId: 'ind-sl-3rd-t20i-2026' }), null);
    assert.equal(await Match.exists({ matchId: 'aus-nz-3rd-test-2026' }), null);
    assert.equal(await Match.exists({ matchId: 'sa-eng-2nd-test-2026' }), null);
  });

  it('provides isolated per-fixture winner predictions and chat rooms with emojis for real matches', async () => {
    chatRateLimiter.reset();
    const listRes = await request.get('/api/fixtures');
    const openPool = [...listRes.body.live, ...listRes.body.upcoming];
    const limitedOverMatch = openPool.find((f) => String(f.format).toUpperCase() !== 'TEST');
    const testMatch = openPool.find((f) => String(f.format).toUpperCase() === 'TEST');
    const closedMatch = listRes.body.completed[0];
    assert.ok(limitedOverMatch && testMatch && closedMatch);

    const openT20Id = limitedOverMatch.id;
    const otherMatchId = testMatch.id;

    // 1. Winner prediction on open limited-overs fixture (no draw allowed)
    const badDraw = await request
      .post(`/api/fixtures/${openT20Id}/predictions`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ pick: 'draw' });
    assert.equal(badDraw.status, 400);

    const pickRes = await request
      .post(`/api/fixtures/${openT20Id}/predictions`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ pick: 'teamA' });
    assert.equal(pickRes.status, 201);
    assert.equal(pickRes.body.myPick, 'teamA');
    assert.equal(pickRes.body.totals.teamA, 1);
    assert.equal(pickRes.body.percentages.teamA, 100);

    // Duplicate pick rejected with 409
    const dupRes = await request
      .post(`/api/fixtures/${openT20Id}/predictions`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ pick: 'teamB' });
    assert.equal(dupRes.status, 409);

    // Separate Test fixture allows draw and starts with 0 picks (strict isolation)
    const testSummary = await request
      .get(`/api/fixtures/${otherMatchId}/predictions`)
      .set('Authorization', `Bearer ${fanToken}`);
    assert.equal(testSummary.status, 200);
    assert.equal(testSummary.body.allowDraw, true);
    assert.equal(testSummary.body.totals.total, 0);
    assert.equal(testSummary.body.myPick, null);

    // 2. Real fixture chat room + emoji reaction strictly isolated from other fixture and demo
    const chatRes = await request
      .post(`/api/matches/${openT20Id}/chat`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'Excited for this match! 🔥' });
    assert.equal(chatRes.status, 201);
    const msgId = chatRes.body.message.id;

    const reactRes = await request
      .post(`/api/matches/${openT20Id}/chat/${msgId}/react`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ emoji: '🔥' });
    assert.equal(reactRes.status, 200);
    assert.equal(reactRes.body.reactions[0].count, 1);

    const otherChat = await request.get(`/api/matches/${otherMatchId}/chat?limit=20`);
    assert.equal(otherChat.status, 200);
    assert.equal(otherChat.body.messages.length, 0);

    // Completed match rejects new winner predictions with 409
    const closedRes = await request
      .post(`/api/fixtures/${closedMatch.id}/predictions`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ pick: 'teamA' });
    assert.equal(closedRes.status, 409);
  });

  it('classifies live/stumps/super-over matches accurately, parses quirky innings/series labels, and avoids 20-item truncation & duplicates', async () => {
    const {
      normalizeMatchStatus,
      parseInningTeam,
      parseMatchMeta,
      mapCricApiMatches,
    } = await import('../src/services/fixtureService.js');

    // 1. Live vs Completed vs Upcoming status normalization
    assert.equal(
      normalizeMatchStatus({
        status: 'Match tied - Super over in progress...',
        matchStarted: true,
        matchEnded: true,
      }),
      'live'
    );
    assert.equal(
      normalizeMatchStatus({
        status: 'Day 2: Stumps - India trail by 42 runs',
        matchStarted: true,
        matchEnded: false,
      }),
      'live'
    );
    assert.equal(
      normalizeMatchStatus({
        status: 'Mumbai need 45 runs in 32 balls',
        matchStarted: true,
        matchEnded: false,
      }),
      'live'
    );
    assert.equal(
      normalizeMatchStatus({
        status: 'Thailand won by 5 wkts',
        matchStarted: true,
        matchEnded: true,
      }),
      'completed'
    );
    assert.equal(
      normalizeMatchStatus({
        status: 'Match tied - Rajasthan won the Super over',
        matchStarted: true,
        matchEnded: true,
      }),
      'completed'
    );
    assert.equal(
      normalizeMatchStatus({
        status: 'Match tied',
        matchStarted: true,
        matchEnded: true,
      }),
      'completed'
    );
    assert.equal(
      normalizeMatchStatus({
        status: 'Match starts at Dec 28, 09:00 GMT',
        matchStarted: false,
        matchEnded: false,
      }),
      'upcoming'
    );

    // 2. Comma-separated CricketData inning team quirk
    const uzb = parseInningTeam('Thailand,Uzbekistan Inning 1', 'Thailand', 'Uzbekistan', 'THA', 'UZB');
    assert.equal(uzb.teamName, 'Uzbekistan');
    assert.equal(uzb.teamShortName, 'UZB');
    assert.equal(uzb.displayLabel, 'Uzbekistan');

    const andhra = parseInningTeam('Uttarakhand,Andhra Inning 1', 'Uttarakhand', 'Andhra', 'UTK', 'AND');
    assert.equal(andhra.teamName, 'Andhra');
    assert.equal(andhra.teamShortName, 'AND');

    // 3. Real series/subtitle metadata extraction
    const meta = parseMatchMeta(
      { name: 'Gujarat vs Mumbai, Group B, Vijay Hazare Trophy Elite 2026-27', matchType: 'odi' },
      'Gujarat',
      'Mumbai'
    );
    assert.equal(meta.title, 'Gujarat vs Mumbai');
    assert.equal(meta.subtitle, 'Group B');
    assert.equal(meta.series, 'Vijay Hazare Trophy Elite 2026-27');

    // 4. More than 20 rows (no truncation) + strict deduplication + accurate counts
    const rawRows = Array.from({ length: 26 }, (_, idx) => ({
      id: `fx-${idx}`,
      name: `Team ${idx}A vs Team ${idx}B, Round ${idx}, Test Series 2026`,
      matchType: 't20',
      venue: `Ground ${idx}`,
      date: '2026-12-27',
      dateTimeGMT: '2026-12-27T10:00:00',
      teams: [`Team ${idx}A`, `Team ${idx}B`],
      status:
        idx === 24
          ? 'Match tied - Super over in progress...'
          : idx === 25
          ? 'Match starts tomorrow'
          : `Team ${idx}A won by 10 runs`,
      matchStarted: idx !== 25,
      matchEnded: idx !== 24 && idx !== 25,
      score: idx === 25 ? [] : [{ r: 150, w: 5, o: 20, inning: `Team ${idx}A Inning 1` }],
    }));
    // Inject duplicate row to verify dedupe
    rawRows.push({ ...rawRows[24] });

    const mapped = mapCricApiMatches(rawRows);
    assert.equal(mapped.live.length, 1);
    assert.equal(mapped.live[0].id, 'fx-24');
    assert.equal(mapped.upcoming.length, 1);
    assert.equal(mapped.upcoming[0].id, 'fx-25');
    assert.equal(mapped.completed.length, 24);
    assert.equal(mapped.live.length + mapped.upcoming.length + mapped.completed.length, 26);
  });

  it('fetches paginated currentMatches (page 3+) and cricScore, merges without duplicates, and handles status variants & provider failures', async () => {
    const {
      normalizeMatchStatus,
      parseTeamLabel,
      parseScoreString,
      parseCricScoreMatches,
      mergeProviderMatches,
      fetchCricketDataLive,
    } = await import('../src/services/fixtureService.js');

    // 1. All live/break/upcoming/final status variants
    assert.equal(normalizeMatchStatus({ status: 'LIVE' }), 'live');
    assert.equal(normalizeMatchStatus({ status: 'IN_PROGRESS' }), 'live');
    assert.equal(normalizeMatchStatus({ status: 'IN PLAY' }), 'live');
    assert.equal(normalizeMatchStatus({ status: '1ST INNINGS' }), 'live');
    assert.equal(normalizeMatchStatus({ status: '2ND INNINGS' }), 'live');
    assert.equal(normalizeMatchStatus({ status: 'INNINGS BREAK' }), 'live');
    assert.equal(normalizeMatchStatus({ status: 'STUMPS' }), 'live');
    assert.equal(normalizeMatchStatus({ status: 'Play suspended due to rain' }), 'live');
    assert.equal(normalizeMatchStatus({ ms: 'live', status: '' }), 'live');
    assert.equal(normalizeMatchStatus({ ms: 'fixture', status: 'Match starts soon' }), 'upcoming');
    assert.equal(normalizeMatchStatus({ ms: 'result', status: 'India won by 35 runs' }), 'completed');
    // Past scheduled start time alone MUST NOT mark a match live without provider live status
    assert.equal(
      normalizeMatchStatus({
        status: '',
        matchStarted: false,
        matchEnded: false,
        dateTimeGMT: '2026-12-20T10:00:00',
      }),
      'upcoming'
    );

    // 2. cricScore team & score parsing
    assert.deepEqual(parseTeamLabel('India [IND]'), { name: 'India', shortName: 'IND' });
    assert.deepEqual(parseTeamLabel('Sri Lanka [SL]'), { name: 'Sri Lanka', shortName: 'SL' });
    assert.deepEqual(parseScoreString('259/6 (20)', 'India', 'IND'), [
      { teamShortName: 'IND', teamName: 'India', runs: 259, wickets: 6, overs: '20' },
    ]);
    assert.deepEqual(parseScoreString('141 (19.1 ov)', 'Melbourne Renegades', 'REN'), [
      { teamShortName: 'REN', teamName: 'Melbourne Renegades', runs: 141, wickets: 10, overs: '19.1' },
    ]);

    // 3. Simulated provider where IND vs SL 3rd T20I appears on page 3 (offset=50) AND in cricScore
    const makeRow = (id, name, status, matchStarted = false, matchEnded = true) => ({
      id,
      name,
      matchType: 't20',
      venue: 'Test Venue',
      date: '2026-12-27',
      dateTimeGMT: '2026-12-27T13:30:00',
      teams: ['Team A', 'Team B'],
      status,
      matchStarted,
      matchEnded,
      score: matchStarted ? [{ r: 120, w: 4, o: 15, inning: 'Team A Inning 1' }] : [],
    });

    const page1 = Array.from({ length: 25 }, (_, i) =>
      makeRow(`p1-${i}`, `Domestic ${i} vs Side ${i}, Round 1, Domestic Cup`, 'Team A won by 10 runs')
    );
    const page2 = Array.from({ length: 25 }, (_, i) =>
      makeRow(`p2-${i}`, `Domestic B${i} vs Side B${i}, Round 2, Domestic Cup`, 'Team B won by 4 wkts')
    );
    const indSlId = 'provider-ind-sl-3rd-t20i';
    const page3 = [
      {
        id: indSlId,
        name: 'India vs Sri Lanka, 3rd T20I, Sri Lanka tour of India 2026',
        matchType: 't20',
        venue: 'Maharashtra Cricket Association Stadium, Pune',
        date: '2026-12-27',
        dateTimeGMT: '2026-12-27T13:30:00',
        teams: ['India', 'Sri Lanka'],
        status: '2nd Innings - Sri Lanka need 40 runs in 12 balls',
        matchStarted: true,
        matchEnded: false,
        score: [
          { r: 259, w: 6, o: 20, inning: 'India Inning 1' },
          { r: 220, w: 7, o: 18, inning: 'Sri Lanka Inning 1' },
        ],
      },
    ];

    const calls = [];
    const mockFetch = async (url) => {
      calls.push(url);
      if (url.includes('/cricScore')) {
        return {
          ok: true,
          status: 200,
          json: {
            status: 'success',
            info: { hitsToday: 10, hitsLimit: 100 },
            data: [
              {
                id: indSlId,
                name: 'India vs Sri Lanka, 3rd T20I',
                matchType: 't20',
                series: 'Sri Lanka tour of India 2026',
                status: 'Sri Lanka need 40 runs in 12 balls',
                ms: 'live',
                t1: 'India [IND]',
                t2: 'Sri Lanka [SL]',
                t1s: '259/6 (20)',
                t2s: '220/7 (18)',
                dateTimeGMT: '2026-12-27T13:30:00',
              },
              {
                id: 'cs-only-upcoming',
                matchType: 'odi',
                series: 'Zimbabwe tour of India 2027',
                status: 'Match starts at 13:30 IST',
                ms: 'fixture',
                t1: 'India [IND]',
                t2: 'Zimbabwe [ZIM]',
                t1s: '',
                t2s: '',
                dateTimeGMT: '2027-01-03T08:00:00',
              },
            ],
          },
        };
      }
      if (url.includes('offset=0')) {
        return {
          ok: true,
          status: 200,
          json: { status: 'success', info: { hitsToday: 11, hitsLimit: 100, totalRows: 51 }, data: page1 },
        };
      }
      if (url.includes('offset=25')) {
        return {
          ok: true,
          status: 200,
          json: { status: 'success', info: { hitsToday: 12, hitsLimit: 100, totalRows: 51 }, data: page2 },
        };
      }
      return {
        ok: true,
        status: 200,
        json: { status: 'success', info: { hitsToday: 13, hitsLimit: 100, totalRows: 51 }, data: page3 },
      };
    };

    const liveRes = await fetchCricketDataLive({ apiKey: 'test-key', fetchFn: mockFetch });
    assert.equal(liveRes.ok, true);
    assert.equal(calls.length, 4); // cricScore + offset=0 + offset=25 + offset=50
    assert.equal(liveRes.providerMeta.currentMatches.pagesFetched, 3);
    assert.equal(liveRes.providerMeta.currentMatches.totalRows, 51);
    assert.equal(liveRes.data.live.length, 1);
    assert.equal(liveRes.data.live[0].id, indSlId);
    assert.equal(liveRes.data.live[0].venue, 'Maharashtra Cricket Association Stadium, Pune');
    assert.equal(liveRes.data.upcoming.length, 1);
    assert.equal(liveRes.data.upcoming[0].id, 'cs-only-upcoming');
    assert.equal(liveRes.data.completed.length, 50);

    // 4. cricScore-only match surfaces even when currentMatches omits it or fails
    const csOnlyRes = await fetchCricketDataLive({
      apiKey: 'test-key',
      fetchFn: async (url) => {
        if (url.includes('/cricScore')) {
          return {
            ok: true,
            status: 200,
            json: {
              status: 'success',
              info: { hitsToday: 5, hitsLimit: 100 },
              data: [
                {
                  id: 'cs-ind-sl',
                  matchType: 't20',
                  series: 'Sri Lanka tour of India 2026',
                  status: 'INNINGS BREAK',
                  ms: 'live',
                  t1: 'India [IND]',
                  t2: 'Sri Lanka [SL]',
                  t1s: '259/6 (20)',
                  t2s: '',
                  dateTimeGMT: '2026-12-27T13:30:00',
                },
              ],
            },
          };
        }
        return { ok: true, status: 200, json: { status: 'failure', reason: 'Hits limit exceeded' } };
      },
    });
    assert.equal(csOnlyRes.ok, true);
    assert.equal(csOnlyRes.data.live.length, 1);
    assert.equal(csOnlyRes.data.live[0].id, 'cs-ind-sl');
    assert.ok(csOnlyRes.providerMeta.error.includes('Hits limit exceeded'));

    // 5. Complete failure (timeout / rate limit) surfaces honest providerMeta.error
    const failRes = await fetchCricketDataLive({
      apiKey: 'test-key',
      fetchFn: async () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        throw err;
      },
    });
    assert.equal(failRes.ok, false);
    assert.ok(failRes.providerMeta.error.includes('timed out'));

    // 6. Empty provider response returns ok: false cleanly
    const emptyRes = await fetchCricketDataLive({
      apiKey: 'test-key',
      fetchFn: async () => ({ ok: true, status: 200, json: { status: 'success', data: [] } }),
    });
    assert.equal(emptyRes.ok, false);
    assert.ok(emptyRes.providerMeta.error);

    // 7. mergeProviderMatches deduplicates and keeps live transition accurate
    const parsedCs = parseCricScoreMatches([
      {
        id: 'same-1',
        matchType: 't20',
        status: 'IN_PROGRESS',
        ms: 'live',
        t1: 'India [IND]',
        t2: 'Sri Lanka [SL]',
        t1s: '259/6 (20)',
        dateTimeGMT: '2026-12-27T13:30:00',
      },
    ]);
    const merged = mergeProviderMatches([], parsedCs);
    assert.equal(merged.live.length, 1);
    assert.equal(merged.live[0].inningsScores[0].runs, 259);
  });

  it('uses Sportmonks Cricket API v2.0 as primary, parses scorecards & statuses, redacts tokens, and falls back to CricketData.org', async () => {
    const {
      normalizeSportmonksStatus,
      parseSportmonksFixtureListItem,
      parseSportmonksScorecard,
      fetchSportmonksLive,
    } = await import('../src/services/sportmonksService.js');
    const { resolveFixturesWithFallback } = await import('../src/services/fixtureService.js');

    // 1. Sportmonks status normalization
    assert.equal(normalizeSportmonksStatus({ status: 'NS' }), 'upcoming');
    assert.equal(normalizeSportmonksStatus({ status: '1st Innings', live: true }), 'live');
    assert.equal(normalizeSportmonksStatus({ status: '2nd Innings', live: true }), 'live');
    assert.equal(normalizeSportmonksStatus({ status: 'Innings Break', live: true }), 'live');
    assert.equal(normalizeSportmonksStatus({ status: 'Stump Day 2' }), 'live');
    assert.equal(normalizeSportmonksStatus({ status: 'Int.', live: true }), 'live');
    assert.equal(normalizeSportmonksStatus({ status: 'Delayed' }), 'live');
    assert.equal(normalizeSportmonksStatus({ status: 'Finished', note: 'India won by 17 runs' }), 'completed');
    assert.equal(normalizeSportmonksStatus({ status: 'Aban.' }), 'completed');
    assert.equal(normalizeSportmonksStatus({ status: 'Cancl.' }), 'completed');
    assert.equal(normalizeSportmonksStatus({ status: 'Postp.' }), 'upcoming');

    // 2. Full fixture & scorecard parsing
    const rawFixture = {
      id: 67365,
      round: '3rd T20I',
      type: 'T20I',
      status: '2nd Innings',
      live: true,
      note: 'Sri Lanka need 19 runs in 4 balls',
      starting_at: '2026-12-27T13:30:00.000000Z',
      localteam_id: 10,
      visitorteam_id: 11,
      localteam: { id: 10, name: 'India', code: 'IND' },
      visitorteam: { id: 11, name: 'Sri Lanka', code: 'SL' },
      league: { name: 'Sri Lanka tour of India 2026' },
      venue: { name: 'MCA Stadium', city: 'Pune' },
      tosswon: { name: 'India' },
      elected: 'batting',
      runs: [
        { team_id: 10, inning: 1, score: 259, wickets: 6, overs: 20 },
        { team_id: 11, inning: 2, score: 241, wickets: 8, overs: 19.2 },
      ],
      scoreboards: [
        { type: 'total', scoreboard: 'S1', team_id: 10, total: 259, wickets: 6, overs: 20 },
        { type: 'extra', scoreboard: 'S1', wide: 6, noballs: 0, byes: 0, legbyes: 2, penalty: 0 },
        { type: 'total', scoreboard: 'S2', team_id: 11, total: 241, wickets: 8, overs: 19.2 },
      ],
      batting: [
        {
          scoreboard: 'S1',
          team_id: 10,
          score: 66,
          ball: 25,
          four_x: 5,
          six_x: 7,
          rate: 264,
          active: false,
          batsman_out_id: 99,
          result: { name: 'LBW', is_wicket: true },
          batsman: { fullname: 'Vaibhav Sooryavanshi' },
        },
      ],
      bowling: [
        {
          scoreboard: 'S1',
          team_id: 11,
          overs: 4,
          medians: 0,
          runs: 33,
          wickets: 1,
          rate: 8.25,
          bowler: { fullname: 'Vijayakanth Viyaskanth' },
        },
      ],
    };

    const listItem = parseSportmonksFixtureListItem(rawFixture, 'livescores');
    assert.equal(listItem.id, 'sm-67365');
    assert.equal(listItem.source, 'sportmonks-live');
    assert.equal(listItem.status, 'live');
    assert.equal(listItem.venue, 'MCA Stadium, Pune');
    assert.equal(listItem.inningsScores.length, 2);

    const card = parseSportmonksScorecard(rawFixture);
    assert.equal(card.details.toss, 'India elected to bat');
    assert.equal(card.details.innings.length, 2);
    assert.equal(card.details.innings[0].extras.total, 8);
    assert.equal(card.details.innings[0].batting[0].name, 'Vaibhav Sooryavanshi');
    assert.equal(card.details.innings[0].bowling[0].wickets, 1);

    // 3. Redacts api_token from error strings
    const secretToken = 'SUPER_SECRET_SM_TOKEN_12345';
    const failSm = await fetchSportmonksLive({
      apiToken: secretToken,
      fetchFn: async (url) => {
        throw new Error(`Request failed for ${url}`);
      },
    });
    assert.equal(failSm.ok, false);
    assert.equal(failSm.providerMeta.error.includes(secretToken), false);
    assert.ok(failSm.providerMeta.error.includes('[REDACTED]'));

    // 4. Primary succeeds -> uses Sportmonks and never calls CricketData fallback
    let cdCalled = false;
    const primaryWin = await resolveFixturesWithFallback({
      sportmonksApiToken: 'sm-tok',
      cricketApiKey: 'cd-key',
      sportmonksFetcher: async () => ({
        ok: true,
        providerMeta: { provider: 'sportmonks', error: null },
        data: {
          source: 'sportmonks-live',
          liveFeedConnected: true,
          live: [listItem],
          upcoming: [{ id: 'sm-999', status: 'upcoming', startTime: '2026-12-28T08:00:00Z' }],
          completed: [],
        },
      }),
      cricketDataFetcher: async () => {
        cdCalled = true;
        return { ok: false, providerMeta: {}, data: null };
      },
    });
    assert.equal(cdCalled, false);
    assert.equal(primaryWin.data.source, 'sportmonks-live');
    assert.equal(primaryWin.data.live[0].id, 'sm-67365');

    // 5. Primary fails -> automatically falls back to CricketData.org with clear notice
    const failoverWin = await resolveFixturesWithFallback({
      sportmonksApiToken: 'sm-tok',
      cricketApiKey: 'cd-key',
      sportmonksFetcher: async () => ({
        ok: false,
        providerMeta: { provider: 'sportmonks', error: 'Invalid token' },
        data: null,
      }),
      cricketDataFetcher: async () => ({
        ok: true,
        providerMeta: { hitsToday: 10, hitsLimit: 100, error: null },
        data: {
          source: 'cricketdata-live',
          liveFeedConnected: true,
          live: [{ id: 'cd-1', status: 'live' }],
          upcoming: [{ id: 'cd-2', status: 'upcoming', startTime: '2026-12-28T08:00:00Z' }],
          completed: [],
        },
      }),
    });
    assert.equal(failoverWin.data.source, 'cricketdata-live');
    assert.equal(failoverWin.data.providerMeta.fallbackFrom, 'sportmonks');
    assert.ok(failoverWin.data.providerMeta.error.includes('Sportmonks unavailable'));
  });
});
