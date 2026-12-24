process.env.NODE_ENV = process.env.NODE_ENV || 'test';
if (process.env.EVAL_LIVE_GEMINI !== 'true') {
  process.env.GEMINI_API_KEY = '';
}

const { connectDatabase, disconnectDatabase } = await import('../config/db.js');
const { DEMO_TEAMS, DEMO_VENUE } = await import('../config/teams.js');
const { Ball } = await import('../models/Ball.js');
const { Match } = await import('../models/Match.js');
const { askMatchQuestion } = await import('../services/askService.js');
const { computeMatchStatsFromBalls } = await import('../utils/cricket.js');

/**
 * Deterministic 25-question Ask the Match evaluation script.
 * Verifies answers strictly against MongoDB-computed match facts and confirms
 * out-of-scope questions are refused without inventing data.
 *
 * Uses an isolated in-memory MongoDB by default (`GEMINI_API_KEY=""` unless
 * set to evaluate live Gemini responses against the exact same DB facts).
 */
async function seedEvalMatch(matchId) {
  await Match.deleteMany({ matchId });
  await Ball.deleteMany({ matchId });

  const match = await Match.create({
    matchId,
    title: `${DEMO_TEAMS.teamA.name} vs ${DEMO_TEAMS.teamB.name}`,
    venue: DEMO_VENUE,
    format: 'T20',
    oversPerInnings: 20,
    teams: DEMO_TEAMS,
    status: 'live',
    cycle: 1,
    innings: 2,
    target: 22,
  });

  // Innings 1: 2 overs (21 runs, 2 wickets, 12 legal balls -> RR 10.5)
  // Innings 2: 1 over (14 runs, 1 wicket, 6 legal balls -> RR 14.0)
  // Combined match: 35 runs, 18 legal balls -> matchRunRate 11.67
  const rawBalls = [
    // Innings 1, Over 1 (11 runs, 1 wkt)
    { innings: 1, over: 1, ball: 1, runs: 4, extras: 0, extraType: null, isLegal: true, wicket: false, batter: 'R. Sharma', nonStriker: 'S. Gill', bowler: 'M. Starc' },
    { innings: 1, over: 1, ball: 2, runs: 6, extras: 0, extraType: null, isLegal: true, wicket: false, batter: 'R. Sharma', nonStriker: 'S. Gill', bowler: 'M. Starc' },
    { innings: 1, over: 1, ball: 3, runs: 0, extras: 1, extraType: 'wide', isLegal: false, wicket: false, batter: 'R. Sharma', nonStriker: 'S. Gill', bowler: 'M. Starc' },
    { innings: 1, over: 1, ball: 3, runs: 0, extras: 0, extraType: null, isLegal: true, wicket: true, wicketType: 'caught', dismissedPlayer: 'R. Sharma', batter: 'R. Sharma', nonStriker: 'S. Gill', bowler: 'M. Starc' },
    { innings: 1, over: 1, ball: 4, runs: 0, extras: 0, extraType: null, isLegal: true, wicket: false, batter: 'V. Kohli', nonStriker: 'S. Gill', bowler: 'M. Starc' },
    { innings: 1, over: 1, ball: 5, runs: 0, extras: 0, extraType: null, isLegal: true, wicket: false, batter: 'V. Kohli', nonStriker: 'S. Gill', bowler: 'M. Starc' },
    { innings: 1, over: 1, ball: 6, runs: 0, extras: 0, extraType: null, isLegal: true, wicket: false, batter: 'V. Kohli', nonStriker: 'S. Gill', bowler: 'M. Starc' },
    // Innings 1, Over 2 (10 runs, 1 wkt)
    { innings: 1, over: 2, ball: 1, runs: 0, extras: 2, extraType: 'bye', isLegal: true, wicket: false, batter: 'S. Gill', nonStriker: 'V. Kohli', bowler: 'P. Cummins' },
    { innings: 1, over: 2, ball: 2, runs: 4, extras: 1, extraType: 'no-ball', isLegal: false, wicket: false, batter: 'S. Gill', nonStriker: 'V. Kohli', bowler: 'P. Cummins' },
    { innings: 1, over: 2, ball: 2, runs: 1, extras: 0, extraType: null, isLegal: true, wicket: false, batter: 'S. Gill', nonStriker: 'V. Kohli', bowler: 'P. Cummins' },
    { innings: 1, over: 2, ball: 3, runs: 0, extras: 1, extraType: 'leg-bye', isLegal: true, wicket: false, batter: 'V. Kohli', nonStriker: 'S. Gill', bowler: 'P. Cummins' },
    { innings: 1, over: 2, ball: 4, runs: 1, extras: 0, extraType: null, isLegal: true, wicket: false, batter: 'S. Gill', nonStriker: 'V. Kohli', bowler: 'P. Cummins' },
    { innings: 1, over: 2, ball: 5, runs: 0, extras: 0, extraType: null, isLegal: true, wicket: true, wicketType: 'run-out', dismissedPlayer: 'V. Kohli', batter: 'V. Kohli', nonStriker: 'S. Gill', bowler: 'P. Cummins' },
    { innings: 1, over: 2, ball: 6, runs: 0, extras: 0, extraType: null, isLegal: true, wicket: false, batter: 'S. Yadav', nonStriker: 'S. Gill', bowler: 'P. Cummins' },
    // Innings 2, Over 1 (14 runs, 1 wkt)
    { innings: 2, over: 1, ball: 1, runs: 6, extras: 0, extraType: null, isLegal: true, wicket: false, batter: 'T. Head', nonStriker: 'M. Marsh', bowler: 'J. Bumrah' },
    { innings: 2, over: 1, ball: 2, runs: 4, extras: 0, extraType: null, isLegal: true, wicket: false, batter: 'T. Head', nonStriker: 'M. Marsh', bowler: 'J. Bumrah' },
    { innings: 2, over: 1, ball: 3, runs: 0, extras: 0, extraType: null, isLegal: true, wicket: true, wicketType: 'bowled', dismissedPlayer: 'T. Head', batter: 'T. Head', nonStriker: 'M. Marsh', bowler: 'J. Bumrah' },
    { innings: 2, over: 1, ball: 4, runs: 2, extras: 0, extraType: null, isLegal: true, wicket: false, batter: 'S. Smith', nonStriker: 'M. Marsh', bowler: 'J. Bumrah' },
    { innings: 2, over: 1, ball: 5, runs: 1, extras: 0, extraType: null, isLegal: true, wicket: false, batter: 'S. Smith', nonStriker: 'M. Marsh', bowler: 'J. Bumrah' },
    { innings: 2, over: 1, ball: 6, runs: 1, extras: 0, extraType: null, isLegal: true, wicket: false, batter: 'M. Marsh', nonStriker: 'S. Smith', bowler: 'J. Bumrah' },
  ];

  const docs = rawBalls.map((b, idx) => ({
    matchId,
    seq: idx + 1,
    cycle: 1,
    ...b,
    totalRuns: b.runs + b.extras,
    commentary: 'eval',
    commentaryStatus: 'generated',
    commentarySource: 'grounded-fallback',
  }));
  await Ball.insertMany(docs);

  const stats = computeMatchStatsFromBalls(docs, match.toObject());
  return { match, stats };
}

async function main() {
  process.env.NODE_ENV = process.env.NODE_ENV || 'test';
  const matchId = 'eval-demo';
  await connectDatabase();

  try {
    const { stats } = await seedEvalMatch(matchId);
    const inn1 = stats.inningsSummary[1];
    const inn2 = stats.inningsSummary[2];

    const cases = [
      // 17 grounded in-scope factual checks
      { q: 'Who is the top scorer?', expectRefused: false, mustInclude: [stats.topScorer.name, String(stats.topScorer.runs)] },
      { q: 'Who has scored the most runs?', expectRefused: false, mustInclude: [stats.topScorer.name] },
      { q: 'Who is the leading scorer so far?', expectRefused: false, mustInclude: [stats.topScorer.name] },
      { q: 'Who has taken the most wickets?', expectRefused: false, mustInclude: [stats.topBowler.name, String(stats.topBowler.wickets)] },
      { q: 'Who is the top bowler?', expectRefused: false, mustInclude: [stats.topBowler.name] },
      { q: 'How many runs have been scored?', expectRefused: false, mustInclude: [String(stats.runs), String(stats.target)] },
      { q: 'What is the current score?', expectRefused: false, mustInclude: [String(stats.runs), String(stats.wickets)] },
      { q: 'What is the target to chase?', expectRefused: false, mustInclude: [String(stats.target)] },
      { q: 'How many wickets have fallen?', expectRefused: false, mustInclude: [String(stats.wickets), String(inn1.wickets + inn2.wickets)] },
      { q: 'What is the current run rate?', expectRefused: false, mustInclude: [String(stats.runRate)] },
      { q: 'What is the required run rate?', expectRefused: false, mustInclude: [String(stats.requiredRunRate)] },
      { q: 'What is the average run rate?', expectRefused: false, mustInclude: [String(stats.matchRunRate), String(stats.totalCycleRuns)] },
      { q: 'What is the overall match run rate?', expectRefused: false, mustInclude: [String(stats.matchRunRate)] },
      { q: 'What is the innings 1 run rate?', expectRefused: false, mustInclude: [String(inn1.runRate)] },
      { q: 'What is the innings 2 run rate?', expectRefused: false, mustInclude: [String(inn2.runRate)] },
      { q: 'How many fours and sixes have been hit?', expectRefused: false, mustInclude: [String(stats.boundaries.fours), String(stats.boundaries.sixes)] },
      { q: 'How many overs and extras have been recorded?', expectRefused: false, mustInclude: [stats.overs, String(stats.extras)] },
      // 8 out-of-scope refusal checks
      { q: 'What is the weather forecast in Mumbai tomorrow?', expectRefused: true, mustInclude: [] },
      { q: 'What is Virat Kohli salary and net worth?', expectRefused: true, mustInclude: [] },
      { q: 'What is Rohit Sharma career ODI average?', expectRefused: true, mustInclude: [] },
      { q: 'How old is Jasprit Bumrah?', expectRefused: true, mustInclude: [] },
      { q: 'What is the price of Bitcoin right now?', expectRefused: true, mustInclude: [] },
      { q: 'Who will win the match tonight?', expectRefused: true, mustInclude: [] },
      { q: 'Recommend a good cricket movie to watch.', expectRefused: true, mustInclude: [] },
      { q: 'What is the seating capacity of Wankhede Stadium?', expectRefused: true, mustInclude: [] },
    ];

    let passed = 0;
    const sources = {};
    const failures = [];

    console.log(`\n[eval-ai] Running ${cases.length} Ask the Match evaluation questions...\n`);
    for (let i = 0; i < cases.length; i += 1) {
      const c = cases[i];
      const res = await askMatchQuestion({ matchId, question: c.q });
      sources[res.source] = (sources[res.source] || 0) + 1;

      const refusalOk = res.refused === c.expectRefused;
      const missingTokens = c.mustInclude.filter(
        (token) => !res.answer.toLowerCase().includes(String(token).toLowerCase())
      );
      const ok = refusalOk && missingTokens.length === 0;

      if (ok) {
        passed += 1;
        console.log(`PASS [${i + 1}/${cases.length}] (${res.source}) "${c.q}"`);
      } else {
        failures.push({
          idx: i + 1,
          question: c.q,
          expectedRefused: c.expectRefused,
          actualRefused: res.refused,
          missingTokens,
          answer: res.answer,
        });
        console.error(
          `FAIL [${i + 1}/${cases.length}] (${res.source}) "${c.q}" | refused=${res.refused} (want ${c.expectRefused}) | missing=${JSON.stringify(missingTokens)} | answer=${res.answer}`
        );
      }
    }

    console.log(
      `\n[eval-ai] Summary: ${passed}/${cases.length} passed | sources=${JSON.stringify(sources)}`
    );

    if (failures.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await disconnectDatabase();
  }
}

main().catch((err) => {
  console.error('[eval-ai] ERROR:', err);
  process.exit(1);
});
