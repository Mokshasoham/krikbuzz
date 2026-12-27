import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

let geminiClient = null;
let overrideProvider = null; // Allows automated tests to inject deterministic stubs if needed

// Secret-free runtime diagnostics & circuit breaker state
const diagnostics = {
  callsAttempted: 0,
  callsSucceeded: 0,
  callsFailed: 0,
  lastSuccessAt: null,
  lastErrorAt: null,
  lastErrorCode: null,
  lastErrorStatus: null,
  lastErrorMessage: null,
  consecutiveFailures: 0,
  circuitOpenUntil: 0,
  commentaryInFlight: false,
  lastCommentaryCallAt: 0,
};

function getClient() {
  if (!isGeminiConfigured()) return null;
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey: env.geminiApiKey.trim(),
      httpOptions: {
        timeout: env.geminiTimeoutMs,
        retryOptions: { attempts: 1 },
      },
    });
  }
  return geminiClient;
}

export function setGeminiTestOverride(override) {
  overrideProvider = override;
}

export function isGeminiConfigured() {
  const key = (env.geminiApiKey || '').trim();
  return Boolean(key && !key.startsWith('replace-with-'));
}

export function getGeminiDiagnostics() {
  const now = Date.now();
  const circuitOpen = diagnostics.circuitOpenUntil > now;
  return {
    geminiConfigured: isGeminiConfigured(),
    model: env.geminiModel,
    status: !isGeminiConfigured()
      ? 'not_configured'
      : circuitOpen
      ? 'circuit_open'
      : diagnostics.callsSucceeded > 0
      ? 'healthy'
      : diagnostics.callsFailed > 0
      ? 'degraded'
      : 'idle',
    circuitOpen,
    circuitRetryInSec: circuitOpen ? Math.ceil((diagnostics.circuitOpenUntil - now) / 1000) : 0,
    callsAttempted: diagnostics.callsAttempted,
    callsSucceeded: diagnostics.callsSucceeded,
    callsFailed: diagnostics.callsFailed,
    consecutiveFailures: diagnostics.consecutiveFailures,
    lastSuccessAt: diagnostics.lastSuccessAt,
    lastErrorAt: diagnostics.lastErrorAt,
    lastErrorCode: diagnostics.lastErrorCode,
    lastErrorStatus: diagnostics.lastErrorStatus,
    lastErrorMessage: diagnostics.lastErrorMessage,
    commentaryMinIntervalMs: env.geminiCommentaryMinIntervalMs,
  };
}

function sanitizeErrorMessage(raw) {
  return String(raw || 'Unknown Gemini error')
    .replace(/AIza[0-9A-Za-z_-]+/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[0-9A-Za-z._-]+/gi, 'Bearer [REDACTED]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

function classifyGeminiError(err) {
  const status = err?.status || err?.statusCode || err?.response?.status || null;
  const msg = String(err?.message || '');
  const lower = msg.toLowerCase();

  let code = 'GEMINI_ERROR';
  let cooldownMs = 0;

  if (err?.code === 'GEMINI_NOT_CONFIGURED') {
    code = 'NOT_CONFIGURED';
  } else if (status === 401 || status === 403 || /api[_\s-]?key|unauthorized|permission/.test(lower)) {
    code = 'INVALID_API_KEY';
    cooldownMs = 120_000;
  } else if (status === 404 || /not found|model.*not.*found/.test(lower)) {
    code = 'MODEL_NOT_FOUND';
    cooldownMs = 120_000;
  } else if (status === 429 || /rate[_\s-]?limit|resource[_\s-]?exhausted|quota/.test(lower)) {
    code = /quota/.test(lower) ? 'QUOTA_EXHAUSTED' : 'RATE_LIMITED';
    cooldownMs = 60_000;
  } else if (status === 400 || /invalid[_\s-]?argument/.test(lower)) {
    code = 'BAD_REQUEST';
  } else if (/timeout|timed out|aborted|deadline/.test(lower)) {
    code = 'TIMEOUT';
    if (diagnostics.consecutiveFailures >= 1) cooldownMs = 30_000;
  } else if (/empty text/.test(lower)) {
    code = 'EMPTY_RESPONSE';
  } else if (status && status >= 500) {
    code = 'UPSTREAM_5XX';
    if (diagnostics.consecutiveFailures >= 1) cooldownMs = 30_000;
  } else if (/fetch failed|enotfound|econnreset|network/.test(lower)) {
    code = 'NETWORK_ERROR';
    if (diagnostics.consecutiveFailures >= 1) cooldownMs = 30_000;
  }

  return {
    code,
    status,
    message: sanitizeErrorMessage(msg),
    cooldownMs,
  };
}

function recordGeminiSuccess() {
  diagnostics.callsSucceeded += 1;
  diagnostics.consecutiveFailures = 0;
  diagnostics.circuitOpenUntil = 0;
  diagnostics.lastSuccessAt = new Date().toISOString();
}

function recordGeminiFailure(err) {
  const info = classifyGeminiError(err);
  diagnostics.callsFailed += 1;
  diagnostics.consecutiveFailures += 1;
  diagnostics.lastErrorAt = new Date().toISOString();
  diagnostics.lastErrorCode = info.code;
  diagnostics.lastErrorStatus = info.status;
  diagnostics.lastErrorMessage = info.message;

  if (info.cooldownMs > 0) {
    diagnostics.circuitOpenUntil = Math.max(
      diagnostics.circuitOpenUntil,
      Date.now() + info.cooldownMs
    );
    logger.warn('ai.circuit_opened', {
      code: info.code,
      status: info.status,
      cooldownMs: info.cooldownMs,
      model: env.geminiModel,
    });
  }
  return info;
}

function isCircuitOpen() {
  return diagnostics.circuitOpenUntil > Date.now();
}

async function callGeminiText({
  systemInstruction,
  input,
  maxOutputTokens = 256,
  jsonSchema = null,
  timeoutMs = env.geminiTimeoutMs,
}) {
  const client = getClient();
  if (!client) {
    const err = new Error('GEMINI_API_KEY is not configured');
    err.code = 'GEMINI_NOT_CONFIGURED';
    throw err;
  }

  if (isCircuitOpen()) {
    const err = new Error(
      `Gemini circuit breaker open (${diagnostics.lastErrorCode || 'COOLDOWN'})`
    );
    err.code = 'GEMINI_CIRCUIT_OPEN';
    throw err;
  }

  const effectiveTimeout = Math.min(timeoutMs, env.geminiTimeoutMs);
  const generationConfig = {
    max_output_tokens: maxOutputTokens,
  };
  // Fast Flash-Lite models support minimal thinking for ultra-low latency
  if (/flash-lite/i.test(env.geminiModel)) {
    generationConfig.thinking_level = 'minimal';
  }

  const params = {
    model: env.geminiModel,
    system_instruction: systemInstruction,
    input,
    store: false,
    generation_config: generationConfig,
  };

  if (jsonSchema) {
    params.response_format = {
      type: 'text',
      mime_type: 'application/json',
      schema: jsonSchema,
    };
  }

  diagnostics.callsAttempted += 1;

  try {
    let timer;
    const interaction = await Promise.race([
      client.interactions.create(params, {
        timeout_ms: effectiveTimeout,
        retries: { strategy: 'none' },
      }),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Gemini request timed out after ${effectiveTimeout}ms`));
        }, effectiveTimeout + 500);
      }),
    ]).finally(() => clearTimeout(timer));

    const text = interaction?.output_text;
    if (!text || typeof text !== 'string') {
      throw new Error('Gemini returned an empty text response');
    }
    recordGeminiSuccess();
    return text.trim();
  } catch (err) {
    recordGeminiFailure(err);
    throw err;
  }
}

// Local baseline safety filter used when Gemini is not configured or unavailable.
// Kept deliberately distinct from Gemini API error handling.
const ABUSIVE_PATTERNS = [
  { category: 'profanity', regex: /\b(fuck|fucking|fucked|fucker|motherfucker|shit|bullshit|bitch|asshole|bastard|dickhead|cunt|prick|wanker)\b/i },
  { category: 'harassment', regex: /\b(idiot|moron|stupid|loser|scum|trash\s+human|retard|pathetic\s+fool|shut\s+the\s+hell\s+up|go\s+to\s+hell)\b/i },
  { category: 'threat', regex: /\b(i\s+will\s+kill|kill\s+you|murder\s+you|hope\s+you\s+die|beat\s+you\s+up|hurt\s+you|die\s+you)\b/i },
  { category: 'hate', regex: /\b(hate\s+all|go\s+back\s+to\s+where|subhuman|vermin)\b/i },
];

export function evaluateLocalModeration(text) {
  for (const rule of ABUSIVE_PATTERNS) {
    if (rule.regex.test(text)) {
      return {
        decision: 'block',
        provider: 'local-fallback',
        category: rule.category,
        reason: `Message blocked by safety policy (${rule.category})`,
      };
    }
  }
  return {
    decision: 'allow',
    provider: 'local-fallback',
    category: 'none',
    reason: '',
  };
}

/**
 * Moderates chat text using Gemini AI.
 * Strictly separates content moderation decisions (`allow` / `block`) from
 * AI provider failures (`error` / fallback).
 */
export async function moderateChatText(text) {
  if (overrideProvider?.moderate) {
    return overrideProvider.moderate(text);
  }

  if (!isGeminiConfigured() || isCircuitOpen()) {
    return {
      ...evaluateLocalModeration(text),
      apiError: isCircuitOpen() ? diagnostics.lastErrorCode : null,
      fallbackUsed: true,
    };
  }

  try {
    const rawJson = await callGeminiText({
      systemInstruction:
        'You are a strict real-time sports chat moderator for a live cricket match. ' +
        'Block profanity, insults, slurs, harassment, threats, hate speech, sexual abuse, or severe toxicity. ' +
        'Allow normal excited cricket banter (e.g., "What a shot!", "Great bowling!", "Come on India!"). ' +
        'Respond strictly in JSON matching the schema.',
      input: `Evaluate this fan chat message:\n"""${text}"""`,
      maxOutputTokens: 384,
      timeoutMs: 5000,
      jsonSchema: {
        type: 'object',
        properties: {
          allowed: { type: 'boolean' },
          category: {
            type: 'string',
            enum: ['none', 'profanity', 'harassment', 'threat', 'hate', 'sexual', 'spam'],
          },
          reason: { type: 'string' },
        },
        required: ['allowed', 'category', 'reason'],
      },
    });

    const parsed = JSON.parse(rawJson);
    if (typeof parsed.allowed !== 'boolean') {
      throw new Error('Invalid moderation schema returned by Gemini');
    }

    if (!parsed.allowed) {
      return {
        decision: 'block',
        provider: 'gemini',
        category: parsed.category || 'abuse',
        reason: parsed.reason || 'Message violates community guidelines',
        apiError: null,
        fallbackUsed: false,
      };
    }

    return {
      decision: 'allow',
      provider: 'gemini',
      category: 'none',
      reason: '',
      apiError: null,
      fallbackUsed: false,
    };
  } catch (err) {
    // Separate API failure path from policy rejection!
    logger.warn('ai.moderation_provider_error', {
      message: sanitizeErrorMessage(err.message),
      code: diagnostics.lastErrorCode || err.code || 'GEMINI_ERROR',
    });

    if (env.moderationFailClosed) {
      return {
        decision: 'error',
        provider: 'gemini',
        category: 'provider_error',
        reason: 'Moderation service is temporarily unavailable',
        apiError: sanitizeErrorMessage(err.message),
        fallbackUsed: false,
      };
    }

    const fallback = evaluateLocalModeration(text);
    return {
      ...fallback,
      apiError: sanitizeErrorMessage(err.message),
      fallbackUsed: true,
    };
  }
}

export function buildGroundedBallCommentary(ball) {
  const overLabel = `${ball.over - 1}.${ball.ball}`;
  const bowler = ball.bowler;
  const batter = ball.batter;

  if (ball.wicket) {
    if (ball.wicketType === 'caught' || ball.fieldEvent === 'catch') {
      return `${overLabel}: CAUGHT! ${bowler} dismisses ${ball.dismissedPlayer || batter} — clean catch taken.`;
    }
    const how = ball.wicketType || 'out';
    return `${overLabel}: WICKET! ${bowler} dismisses ${ball.dismissedPlayer || batter} (${how}).`;
  }
  if (ball.fieldEvent === 'catch_drop') {
    const tail =
      ball.runs > 0
        ? `${ball.runs} run${ball.runs === 1 ? '' : 's'} taken.`
        : 'Dot ball after the drop.';
    return `${overLabel}: CATCH DROPPED! ${batter} gets a life off ${bowler} — ${tail}`;
  }
  if (ball.extraType === 'wide') {
    return `${overLabel}: Wide from ${bowler}, ${ball.extras} extra run${ball.extras === 1 ? '' : 's'} added.`;
  }
  if (ball.extraType === 'no-ball') {
    const total = ball.runs + ball.extras;
    const airTag = ball.fieldEvent === 'in_the_air' ? ' In the air!' : '';
    return `${overLabel}: No-ball by ${bowler}!${airTag} ${batter} adds ${total} total run${total === 1 ? '' : 's'} to the score.`;
  }
  if (ball.extraType === 'bye') {
    return `${overLabel}: ${ball.extras} bye${ball.extras === 1 ? '' : 's'} taken off ${bowler}.`;
  }
  if (ball.extraType === 'leg-bye') {
    return `${overLabel}: ${ball.extras} leg-bye${ball.extras === 1 ? '' : 's'} off ${bowler}.`;
  }
  if (ball.runs === 6) {
    return ball.fieldEvent === 'in_the_air'
      ? `${overLabel}: IN THE AIR... SIX! ${batter} launches ${bowler} over the rope.`
      : `${overLabel}: SIX! ${batter} clears the rope off ${bowler}.`;
  }
  if (ball.runs === 4) {
    return ball.fieldEvent === 'in_the_air'
      ? `${overLabel}: IN THE AIR... FOUR! ${batter} clears the infield off ${bowler}.`
      : `${overLabel}: FOUR! ${batter} finds the boundary against ${bowler}.`;
  }
  if (ball.fieldEvent === 'in_the_air') {
    return ball.runs === 0
      ? `${overLabel}: IN THE AIR... lands safely! Dot ball for ${batter} off ${bowler}.`
      : `${overLabel}: IN THE AIR... falls safely! ${batter} takes ${ball.runs} run${ball.runs === 1 ? '' : 's'} off ${bowler}.`;
  }
  if (ball.runs === 0) {
    return `${overLabel}: Dot ball — ${bowler} keeps ${batter} quiet.`;
  }
  return `${overLabel}: ${batter} takes ${ball.runs} run${ball.runs === 1 ? '' : 's'} off ${bowler}.`;
}

export async function generateBallCommentary(ball) {
  if (overrideProvider?.commentary) {
    return overrideProvider.commentary(ball);
  }

  // Pace commentary calls & enforce single-flight so continuous simulation never
  // exhausts API quota or leaves balls stuck in `pending` state.
  const now = Date.now();
  const minGap = env.geminiCommentaryMinIntervalMs;
  const throttled = minGap > 0 && now - diagnostics.lastCommentaryCallAt < minGap;

  if (!isGeminiConfigured() || isCircuitOpen() || diagnostics.commentaryInFlight || throttled) {
    return {
      commentary: buildGroundedBallCommentary(ball),
      source: 'grounded-fallback',
    };
  }

  diagnostics.commentaryInFlight = true;
  diagnostics.lastCommentaryCallAt = now;

  const ballFacts = {
    innings: ball.innings,
    over: ball.over,
    ball: ball.ball,
    batter: ball.batter,
    bowler: ball.bowler,
    runsOffBat: ball.runs,
    extras: ball.extras,
    extraType: ball.extraType,
    totalRuns: ball.totalRuns ?? ball.runs + ball.extras,
    wicket: ball.wicket,
    wicketType: ball.wicketType,
    fieldEvent: ball.fieldEvent || null,
    dismissedPlayer: ball.dismissedPlayer,
    teamScore: ball.scoreboard
      ? `${ball.scoreboard.battingShortName} ${ball.scoreboard.runs}/${ball.scoreboard.wickets} (${ball.scoreboard.overs})`
      : null,
  };

  try {
    const line = await callGeminiText({
      systemInstruction:
        'You are a concise cricket commentator. Write EXACTLY one short sentence (max 20 words) ' +
        'describing ONLY the single ball provided in JSON. Never invent player statistics, career records, ' +
        'bowling speeds, shot directions, pitch conditions, crowd events, or prior deliveries.',
      input: JSON.stringify(ballFacts),
      maxOutputTokens: 256,
      timeoutMs: 6000,
    });

    const cleaned = line.replace(/\s+/g, ' ').replace(/^["']|["']$/g, '').trim();
    if (cleaned.length > 0) {
      return { commentary: cleaned, source: 'gemini' };
    }
    throw new Error('Empty commentary string');
  } catch (err) {
    logger.warn('ai.commentary_fallback_used', {
      matchId: ball.matchId,
      seq: ball.seq,
      code: diagnostics.lastErrorCode || err.code || 'GEMINI_ERROR',
      error: sanitizeErrorMessage(err.message),
    });
    return {
      commentary: buildGroundedBallCommentary(ball),
      source: 'grounded-fallback',
    };
  } finally {
    diagnostics.commentaryInFlight = false;
  }
}

/**
 * Generates a natural-language answer strictly from verified backend-computed facts.
 */
export async function generateGroundedAnswer({ question, groundedFacts }) {
  if (overrideProvider?.ask) {
    return overrideProvider.ask({ question, groundedFacts });
  }

  if (isGeminiConfigured() && !isCircuitOpen()) {
    try {
      const rawJson = await callGeminiText({
        systemInstruction:
          "You are Krikbuzz Live's strictly grounded match stats assistant. " +
          'You are given VERIFIED_MATCH_DATA calculated from MongoDB by the backend. ' +
          'Rules:\n' +
          '1. Answer ONLY using facts, numbers, and names present in VERIFIED_MATCH_DATA.\n' +
          '2. Never invent statistics, player histories, ages, weather, stadium capacity, rankings, or predictions.\n' +
          '3. If the question cannot be answered directly from VERIFIED_MATCH_DATA, set refused=true and explain clearly ' +
          'that you can only answer questions supported by the stored live match data.\n' +
          '4. Keep answers concise (1-3 sentences) and cite exact figures from VERIFIED_MATCH_DATA.',
        input: `VERIFIED_MATCH_DATA:\n${JSON.stringify(groundedFacts)}\n\nQUESTION:\n${question}`,
        maxOutputTokens: 768,
        timeoutMs: 7000,
        jsonSchema: {
          type: 'object',
          properties: {
            answer: { type: 'string' },
            refused: { type: 'boolean' },
          },
          required: ['answer', 'refused'],
        },
      });

      const parsed = JSON.parse(rawJson);
      if (typeof parsed.answer === 'string' && typeof parsed.refused === 'boolean') {
        return {
          answer: parsed.answer.trim(),
          refused: parsed.refused,
          source: 'gemini',
        };
      }
    } catch (err) {
      logger.warn('ai.ask_provider_error', {
        code: diagnostics.lastErrorCode || err.code || 'GEMINI_ERROR',
        message: sanitizeErrorMessage(err.message),
      });
    }
  }

  // Deterministic grounded fallback when GEMINI_API_KEY is unset or unavailable.
  return buildDeterministicGroundedAnswer(question, groundedFacts);
}

export function buildDeterministicGroundedAnswer(question, facts) {
  const q = question.toLowerCase();
  const noData = facts.totalDeliveries === 0;

  if (
    /\b(weather|temperature|rain|forecast|salary|net\s+worth|age|birthday|wife|career|odi|test\s+match|world\s+cup\s+history|stock|bitcoin|president|movie|recipe|future|who\s+will\s+win|seating\s+capacity|stadium\s+capacity|capacity)\b/i.test(
      q
    )
  ) {
    return {
      answer:
        'I cannot answer that because I only have access to verified ball-by-ball data stored for this match in MongoDB.',
      refused: true,
      source: 'grounded-fallback',
    };
  }

  if (/(top\s*scorer|most\s+runs|highest\s+scorer|leading\s+scorer|best\s+batter|best\s+batsman)/i.test(q)) {
    if (noData || !facts.topScorer) {
      return {
        answer: 'No deliveries have been recorded in the current match cycle yet, so there is no top scorer yet.',
        refused: false,
        source: 'grounded-fallback',
      };
    }
    const t = facts.topScorer;
    return {
      answer: `${t.name} (${t.team}) is currently the top scorer with ${t.runs} run${t.runs === 1 ? '' : 's'} off ${t.balls} ball${t.balls === 1 ? '' : 's'} (${t.fours} fours, ${t.sixes} sixes, SR ${t.strikeRate}).`,
      refused: false,
      source: 'grounded-fallback',
    };
  }

  if (/(most\s+wickets|top\s*bowler|highest\s+wicket|leading\s+wicket|best\s+bowler)/i.test(q)) {
    if (noData || !facts.topBowler || facts.topBowler.wickets === 0) {
      return {
        answer: noData
          ? 'No deliveries have been recorded in the current match cycle yet.'
          : `No bowler has taken a wicket yet in this match cycle (${facts.currentScore.battingShortName} ${facts.currentScore.runs}/${facts.currentScore.wickets}).`,
        refused: false,
        source: 'grounded-fallback',
      };
    }
    const w = facts.topBowler;
    return {
      answer: `${w.name} (${w.team}) has taken the most wickets so far with ${w.wickets} wicket${w.wickets === 1 ? '' : 's'} for ${w.runsConceded} runs in ${w.overs} overs (economy ${w.economy}).`,
      refused: false,
      source: 'grounded-fallback',
    };
  }

  if (/(average\s+run\s*rate|overall\s+run\s*rate|match\s+run\s*rate|combined\s+run\s*rate)/i.test(q)) {
    if (noData) {
      return {
        answer: 'No deliveries have been recorded in the current match cycle yet, so there is no average run rate yet.',
        refused: false,
        source: 'grounded-fallback',
      };
    }
    const inn1 = facts.innings1;
    const inn2 = facts.innings2;
    const totalRuns = facts.totalCycleRuns ?? inn1.runs + inn2.runs;
    const matchRR = facts.matchRunRate ?? facts.currentScore.runRate;
    let msg = `The average match run rate across the current cycle is ${matchRR} (${totalRuns} total runs).`;
    msg += ` Innings 1 (${inn1.battingTeam}): ${inn1.runRate} in ${inn1.overs} overs.`;
    if (inn2.runs > 0 || inn2.overs !== '0.0') {
      msg += ` Innings 2 (${inn2.battingTeam}): ${inn2.runRate} in ${inn2.overs} overs.`;
    }
    return { answer: msg, refused: false, source: 'grounded-fallback' };
  }

  if (/(innings?\s*1.*run\s*rate|first\s+innings.*run\s*rate)/i.test(q)) {
    const inn1 = facts.innings1;
    return {
      answer: `Innings 1 (${inn1.battingTeam}) run rate is ${inn1.runRate} (${inn1.runs}/${inn1.wickets} in ${inn1.overs} overs).`,
      refused: false,
      source: 'grounded-fallback',
    };
  }

  if (/(innings?\s*2.*run\s*rate|second\s+innings.*run\s*rate)/i.test(q)) {
    const inn2 = facts.innings2;
    if (inn2.overs === '0.0' && inn2.runs === 0) {
      return {
        answer: 'Innings 2 has not started yet, so there is no innings 2 run rate yet.',
        refused: false,
        source: 'grounded-fallback',
      };
    }
    return {
      answer: `Innings 2 (${inn2.battingTeam}) run rate is ${inn2.runRate} (${inn2.runs}/${inn2.wickets} in ${inn2.overs} overs).`,
      refused: false,
      source: 'grounded-fallback',
    };
  }

  if (/(run\s*rate|rrr|crr)/i.test(q)) {
    const cs = facts.currentScore;
    let msg = `The current run rate for ${cs.battingTeam} is ${cs.runRate} (${cs.runs}/${cs.wickets} in ${cs.overs} overs).`;
    if (facts.target !== null && cs.requiredRunRate > 0) {
      msg += ` The required run rate to chase ${facts.target} is ${cs.requiredRunRate}.`;
    }
    return { answer: msg, refused: false, source: 'grounded-fallback' };
  }

  if (/(wicket|out\b|fallen|dismiss)/i.test(q)) {
    const cs = facts.currentScore;
    const totalWickets = facts.innings1.wickets + facts.innings2.wickets;
    return {
      answer: `${cs.wickets} wicket${cs.wickets === 1 ? '' : 's'} have fallen in the current innings (${cs.battingTeam} ${cs.runs}/${cs.wickets} in ${cs.overs} overs). Across the whole match cycle, ${totalWickets} wicket${totalWickets === 1 ? '' : 's'} have fallen.`,
      refused: false,
      source: 'grounded-fallback',
    };
  }

  if (/(how\s+many\s+runs|score|total\s+runs|target|chase)/i.test(q)) {
    const cs = facts.currentScore;
    let msg = `${cs.battingTeam} have scored ${cs.runs} run${cs.runs === 1 ? '' : 's'} for ${cs.wickets} wicket${cs.wickets === 1 ? '' : 's'} in ${cs.overs} overs (run rate ${cs.runRate}).`;
    if (facts.target !== null) {
      msg += ` ${facts.innings1.battingTeam} posted ${facts.innings1.runs}/${facts.innings1.wickets}, setting a target of ${facts.target}.`;
    }
    return { answer: msg, refused: false, source: 'grounded-fallback' };
  }

  if (/(six|four|boundar)/i.test(q)) {
    return {
      answer: `So far in this match cycle, there have been ${facts.boundaries.fours} fours and ${facts.boundaries.sixes} sixes across ${facts.totalDeliveries} recorded deliveries.`,
      refused: false,
      source: 'grounded-fallback',
    };
  }

  if (/(over|ball|deliver|extra|wide|no-ball)/i.test(q)) {
    const cs = facts.currentScore;
    return {
      answer: `${cs.battingTeam} are on ${cs.overs} overs with ${cs.extras} extras in innings ${facts.innings}. ${facts.totalDeliveries} total deliveries have been stored in this cycle.`,
      refused: false,
      source: 'grounded-fallback',
    };
  }

  return {
    answer:
      'I can only answer questions supported by the stored live match data—such as the current score, wickets fallen, run rate, top scorer, top bowler, boundaries, or extras.',
    refused: true,
    source: 'grounded-fallback',
  };
}
