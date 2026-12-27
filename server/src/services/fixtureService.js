import { env } from '../config/env.js';
import { FIXTURE_SNAPSHOT_DATE, VERIFIED_FIXTURES_2026 } from '../config/fixtures.js';
import { logger } from '../utils/logger.js';

let cache = {
  expiresAt: 0,
  data: null,
};
const detailCache = new Map(); // id -> { expiresAt, data }

const KNOWN_CODES = new Map([
  ['INDIA', 'IND'],
  ['AUSTRALIA', 'AUS'],
  ['NEW ZEALAND', 'NZ'],
  ['SOUTH AFRICA', 'SA'],
  ['ENGLAND', 'ENG'],
  ['SRI LANKA', 'SL'],
  ['PAKISTAN', 'PAK'],
  ['ZIMBABWE', 'ZIM'],
  ['WEST INDIES', 'WI'],
  ['BANGLADESH', 'BAN'],
  ['AFGHANISTAN', 'AFG'],
  ['IRELAND', 'IRE'],
  ['SCOTLAND', 'SCO'],
  ['NETHERLANDS', 'NED'],
  ['NAMIBIA', 'NAM'],
  ['THAILAND', 'THA'],
  ['UZBEKISTAN', 'UZB'],
  ['GUJARAT', 'GUJ'],
  ['MUMBAI', 'MUM'],
  ['HYDERABAD', 'HYD'],
  ['JHARKHAND', 'JHK'],
  ['SAURASHTRA', 'SAU'],
  ['HARYANA', 'HAR'],
  ['RAILWAYS', 'RLY'],
  ['MADHYA PRADESH', 'MP'],
  ['UTTARAKHAND', 'UTK'],
  ['ANDHRA', 'AND'],
  ['VIDARBHA', 'VID'],
  ['BIHAR', 'BIH'],
  ['TAMIL NADU', 'TN'],
  ['BARODA', 'BAR'],
  ['JAMMU AND KASHMIR', 'J&K'],
  ['SERVICES', 'SER'],
  ['CHANDIGARH', 'CDG'],
  ['MAHARASHTRA', 'MAH'],
  ['KARNATAKA', 'KAR'],
  ['UTTAR PRADESH', 'UP'],
  ['TRIPURA', 'TRI'],
  ['BENGAL', 'BEN'],
  ['KERALA', 'KER'],
  ['ODISHA', 'ODI'],
  ['PUDUCHERRY', 'PUD'],
  ['ASSAM', 'ASM'],
  ['PUNJAB', 'PUN'],
  ['GOA', 'GOA'],
  ['HIMACHAL PRADESH', 'HP'],
  ['DELHI', 'DEL'],
  ['CHHATTISGARH', 'CHH'],
  ['RAJASTHAN', 'RAJ'],
]);

function shortCodeFromName(name = '') {
  const clean = String(name || '').trim();
  if (!clean) return 'TM';
  const upper = clean.toUpperCase();
  if (KNOWN_CODES.has(upper)) return KNOWN_CODES.get(upper);
  if (upper.startsWith('INDIA ')) return 'IND';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.map((w) => w[0]).join('').slice(0, 3).toUpperCase();
}

function normalizeText(value = '') {
  return String(value || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Classifies CricketData.org / external matches robustly using BOTH boolean flags
 * and status text so live/stumps/super-over-in-progress matches are NEVER wrongly
 * marked Completed.
 */
export function normalizeMatchStatus(m = {}) {
  const statusText = normalizeText(m.status);

  const explicitLivePattern =
    /(super over in progress|in progress|\blive\b|\bstumps\b|\bday\s+\d+\b|\blunch\b|\btea\b|innings break|need(?:s)?\s+\d+\s+run|trail(?:s)?\s+by|lead(?:s)?\s+by|opt(?:ed)?\s+to\s+(bat|bowl|field)|elected\s+to\s+(bat|bowl|field)|bad light|rain\s+(delay|stopped|stops)|delayed|match\s+resumes|drinks\s+break)/i;

  const explicitFinalPattern =
    /(\bwon by\b|\bwon the\b|\babandoned\b|\bno result\b|\bmatch drawn\b|\bmatch tied\b(?!.*in progress)|\bcancell?ed\b|\bforfeit|\bwalkover\b)/i;

  if (statusText) {
    // Active cues (e.g. "Match tied - Super over in progress...") take precedence!
    if (explicitLivePattern.test(statusText) && !/\bwon (by|the)\b|\babandoned\b|\bno result\b|\bmatch drawn\b/i.test(statusText)) {
      return 'live';
    }
    if (explicitFinalPattern.test(statusText)) {
      return 'completed';
    }
  }

  if (m.matchEnded === true) return 'completed';
  if (m.matchStarted === true) return 'live';

  // Fallback for upcoming cues when booleans are missing
  if (statusText && /(match starts|starts at|not started|yet to begin|preview|toss at)/i.test(statusText)) {
    return 'upcoming';
  }

  if (m.dateTimeGMT) {
    const startMs = new Date(`${String(m.dateTimeGMT).replace(/\s+/g, 'T').replace(/Z+$/i, '')}Z`).getTime();
    if (Number.isFinite(startMs) && startMs > Date.now() + 10 * 60_000) {
      return 'upcoming';
    }
  }

  return 'upcoming';
}

/**
 * Parses CricketData.org inning labels cleanly — handles quirks like
 * `"Thailand,Uzbekistan Inning 1"` by choosing the batting side (`Uzbekistan`).
 */
export function parseInningTeam(rawInning = '', nameA = '', nameB = '', shortA = '', shortB = '') {
  const cleaned = String(rawInning || '')
    .replace(/\s+Inning.*$/i, '')
    .trim();

  if (!cleaned) {
    return { displayLabel: nameA || 'Team', teamName: nameA || 'Team', teamShortName: shortA || 'TM' };
  }

  const candidate = cleaned.includes(',')
    ? cleaned.split(',').map((s) => s.trim()).filter(Boolean).pop() || cleaned
    : cleaned;

  const lowerCand = candidate.toLowerCase();
  const lowerA = String(nameA || '').toLowerCase();
  const lowerB = String(nameB || '').toLowerCase();

  if (lowerB && (lowerCand === lowerB || lowerCand.includes(lowerB) || lowerB.includes(lowerCand))) {
    return { displayLabel: nameB, teamName: nameB, teamShortName: shortB || shortCodeFromName(nameB) };
  }
  if (lowerA && (lowerCand === lowerA || lowerCand.includes(lowerA) || lowerA.includes(lowerCand))) {
    return { displayLabel: nameA, teamName: nameA, teamShortName: shortA || shortCodeFromName(nameA) };
  }

  const pretty = candidate.replace(/\b\w/g, (ch) => ch.toUpperCase());
  return {
    displayLabel: pretty,
    teamName: pretty,
    teamShortName: shortCodeFromName(pretty),
  };
}

/**
 * Extracts crisp `title`, `subtitle`, and `series` from CricketData's comma-separated `name`
 * (e.g. `"Gujarat vs Mumbai, Group B, Vijay Hazare Trophy Elite 2026-27"`).
 */
export function parseMatchMeta(m = {}, nameA = 'Team A', nameB = 'Team B') {
  const rawName = String(m.name || '').trim();
  const parts = rawName ? rawName.split(',').map((p) => p.trim()).filter(Boolean) : [];
  const title = parts[0] || `${nameA} vs ${nameB}`;
  const subtitle = parts.length >= 3 ? parts[1] : (m.matchType || 'match').toUpperCase();
  const series =
    parts.length >= 3
      ? parts.slice(2).join(', ')
      : parts.length === 2
      ? parts[1]
      : 'Cricket Fixture';
  return { title, subtitle, series };
}

function parseCricApiTimestamp(m = {}) {
  if (m.dateTimeGMT) {
    const raw = String(m.dateTimeGMT).trim().replace(/\s+/g, 'T').replace(/Z+$/i, '');
    const parsed = new Date(`${raw}Z`);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  if (m.date) {
    const parsed = new Date(m.date);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return null;
}

function dedupeKey(item) {
  const teams = [normalizeText(item.teamA?.name), normalizeText(item.teamB?.name)]
    .sort()
    .join('|');
  const day = item.startTime ? String(item.startTime).slice(0, 10) : String(item.dateLabel || '');
  return `${teams}::${day}::${normalizeText(item.format)}`;
}

function stripDetailsForList(item) {
  const { details, ...rest } = item;
  return {
    ...rest,
    hasScorecard: Boolean(details?.innings?.length),
    inningsScores:
      details?.innings?.map((inn) => ({
        teamShortName: inn.teamShortName,
        teamName: inn.teamName,
        runs: inn.runs,
        wickets: inn.wickets,
        overs: inn.overs,
      })) || null,
  };
}

function classifySnapshotFixtures(nowMs = Date.now(), { includeDetails = false } = {}) {
  const live = [];
  const upcoming = [];
  const completed = [];

  for (const fx of VERIFIED_FIXTURES_2026) {
    const startMs = new Date(fx.startTime).getTime();
    const endMs = new Date(fx.endTime).getTime();
    let status = fx.status;
    if (fx.status === 'completed' || nowMs > endMs) {
      status = 'completed';
    } else if (nowMs >= startMs && nowMs <= endMs) {
      status = 'live';
    } else {
      status = 'upcoming';
    }

    const base = { ...fx, status };
    const item = includeDetails ? base : stripDetailsForList(base);
    if (status === 'live') live.push(item);
    else if (status === 'upcoming') upcoming.push(item);
    else completed.push(item);
  }

  upcoming.sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
  live.sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
  completed.sort((a, b) => new Date(b.startTime) - new Date(a.startTime));

  return {
    source: 'schedule-snapshot',
    liveFeedConnected: Boolean(env.cricketApiKey),
    snapshotDate: FIXTURE_SNAPSHOT_DATE,
    fetchedAt: new Date(nowMs).toISOString(),
    live,
    upcoming,
    completed,
  };
}

function parseCricApiScorecard(d) {
  const rawScorecard = Array.isArray(d?.scorecard) ? d.scorecard : [];
  const teamNames = Array.isArray(d?.teams) ? d.teams : [];
  const nameA = teamNames[0] || d?.teamInfo?.[0]?.name || 'Team A';
  const nameB = teamNames[1] || d?.teamInfo?.[1]?.name || 'Team B';
  const shortA = d?.teamInfo?.[0]?.shortname || shortCodeFromName(nameA);
  const shortB = d?.teamInfo?.[1]?.shortname || shortCodeFromName(nameB);
  const scoreList = Array.isArray(d?.score) ? d.score : [];
  const meta = parseMatchMeta(d, nameA, nameB);

  const innings = rawScorecard.map((inn, idx) => {
    const scoreMeta = scoreList[idx] || {};
    const rawLabel = inn.inning || scoreMeta.inning || `Innings ${idx + 1}`;
    const teamInfo = parseInningTeam(rawLabel, nameA, nameB, shortA, shortB);
    const batting = Array.isArray(inn.batting)
      ? inn.batting.map((b) => ({
          name: b.batsman?.name || b.batsman || 'Batter',
          dismissal: b['dismissal-text'] || b['dismissal-info'] || 'not out',
          runs: b.r ?? null,
          balls: b.b ?? null,
          fours: b['4s'] ?? null,
          sixes: b['6s'] ?? null,
          strikeRate: b.sr ?? null,
          notOut: /not out/i.test(String(b['dismissal-text'] || b['dismissal-info'] || '')),
        }))
      : [];
    const bowling = Array.isArray(inn.bowling)
      ? inn.bowling.map((bw) => ({
          name: bw.bowler?.name || bw.bowler || 'Bowler',
          overs: bw.o != null ? String(bw.o) : null,
          maidens: bw.m ?? null,
          runs: bw.r ?? null,
          wickets: bw.w ?? null,
          economy: bw.eco ?? null,
        }))
      : [];
    const extras = inn.extras
      ? {
          total: inn.extras.t ?? inn.extras.total ?? null,
          byes: inn.extras.b ?? inn.extras.byes ?? null,
          legByes: inn.extras.lb ?? inn.extras.legbyes ?? null,
          wides: inn.extras.w ?? inn.extras.wides ?? null,
          noBalls: inn.extras.nb ?? inn.extras['no balls'] ?? null,
        }
      : null;

    const runs =
      scoreMeta.r ??
      batting.reduce((sum, b) => sum + (Number(b.runs) || 0), 0) + (Number(extras?.total) || 0);
    const wickets = scoreMeta.w ?? batting.filter((b) => !b.notOut).length;
    const overs = scoreMeta.o != null ? String(scoreMeta.o) : null;
    const oversNum = overs ? Number.parseFloat(overs) : 0;
    const wholeOv = Math.floor(oversNum);
    const balls = Math.round((oversNum - wholeOv) * 10);
    const totalBalls = wholeOv * 6 + balls;
    const runRate = totalBalls > 0 ? Number(((runs / totalBalls) * 6).toFixed(2)) : null;

    return {
      label: rawLabel.includes(',') ? `${teamInfo.teamName} Innings` : rawLabel,
      teamShortName: teamInfo.teamShortName,
      teamName: teamInfo.teamName,
      runs,
      wickets,
      overs,
      runRate,
      extras,
      batting,
      didNotBat: [],
      fallOfWickets: [],
      bowling,
    };
  });

  // If CricketData returned summary `score[]` without full `scorecard[]`, still show innings totals
  if (innings.length === 0 && scoreList.length > 0) {
    for (const s of scoreList) {
      const teamInfo = parseInningTeam(s.inning, nameA, nameB, shortA, shortB);
      const overs = s.o != null ? String(s.o) : null;
      const oversNum = overs ? Number.parseFloat(overs) : 0;
      const totalBalls = Math.floor(oversNum) * 6 + Math.round((oversNum - Math.floor(oversNum)) * 10);
      const runRate = totalBalls > 0 && s.r != null ? Number(((s.r / totalBalls) * 6).toFixed(2)) : null;
      innings.push({
        label: `${teamInfo.teamName} Innings`,
        teamShortName: teamInfo.teamShortName,
        teamName: teamInfo.teamName,
        runs: s.r ?? 0,
        wickets: s.w ?? 0,
        overs,
        runRate,
        extras: null,
        batting: [],
        didNotBat: [],
        fallOfWickets: [],
        bowling: [],
        note: 'Detailed batter/bowler breakdown is provided when available on your CricketData plan.',
      });
    }
  }

  const toss =
    d?.tossWinner && d?.tossChoice
      ? `${d.tossWinner} elected to ${d.tossChoice}`
      : d?.tossWinner || null;

  return {
    id: d.id,
    title: meta.title,
    subtitle: meta.subtitle,
    series: meta.series,
    format: String(d.matchType || 'T20').toUpperCase(),
    venue: d.venue || 'Venue TBD',
    teamA: { name: nameA, shortName: shortA },
    teamB: { name: nameB, shortName: shortB },
    startTime: parseCricApiTimestamp(d),
    endTime: null,
    dailyStartIst: null,
    dateLabel: d.date || null,
    status: normalizeMatchStatus(d),
    scoreSummary:
      scoreList
        .map((s) => {
          const teamInfo = parseInningTeam(s.inning, nameA, nameB, shortA, shortB);
          return `${teamInfo.displayLabel}: ${s.r}/${s.w} (${s.o})`;
        })
        .join(' • ') || null,
    statusNote: d.status || '',
    source: 'cricketdata-live',
    liveFeedConnected: true,
    snapshotDate: null,
    fetchedAt: new Date().toISOString(),
    details: {
      toss,
      sessionNote: d.status || null,
      seriesNote: meta.series,
      innings,
      highlights: [],
    },
  };
}

export function mapCricApiMatches(rawList = []) {
  const seenIds = new Set();
  const live = [];
  const upcoming = [];
  const completed = [];

  for (const m of rawList) {
    if (!m?.id || seenIds.has(m.id)) continue;
    seenIds.add(m.id);

    const teamNames = Array.isArray(m.teams) ? m.teams : [];
    const nameA = teamNames[0] || m.teamInfo?.[0]?.name || 'Team A';
    const nameB = teamNames[1] || m.teamInfo?.[1]?.name || 'Team B';
    const shortA = m.teamInfo?.[0]?.shortname || shortCodeFromName(nameA);
    const shortB = m.teamInfo?.[1]?.shortname || shortCodeFromName(nameB);
    const meta = parseMatchMeta(m, nameA, nameB);

    const scoreList = Array.isArray(m.score) ? m.score : [];
    const inningsScores = scoreList.map((s) => {
      const teamInfo = parseInningTeam(s.inning, nameA, nameB, shortA, shortB);
      return {
        teamShortName: teamInfo.teamShortName,
        teamName: teamInfo.teamName,
        runs: s.r ?? null,
        wickets: s.w ?? null,
        overs: s.o != null ? String(s.o) : null,
      };
    });

    const scoreParts = inningsScores.map((inn) => `${inn.teamName}: ${inn.runs}/${inn.wickets} (${inn.overs ?? '—'})`);
    const status = normalizeMatchStatus(m);

    const item = {
      id: m.id,
      title: meta.title,
      subtitle: meta.subtitle,
      series: meta.series,
      format: String(m.matchType || 'T20').toUpperCase(),
      venue: m.venue || 'Venue TBD',
      teamA: { name: nameA, shortName: shortA },
      teamB: { name: nameB, shortName: shortB },
      startTime: parseCricApiTimestamp(m),
      endTime: null,
      dailyStartIst: null,
      dateLabel: m.date || null,
      status,
      scoreSummary: scoreParts.length > 0 ? scoreParts.join(' • ') : null,
      inningsScores: inningsScores.length > 0 ? inningsScores : null,
      hasScorecard: Boolean(m.matchStarted || inningsScores.length > 0),
      statusNote: m.status || '',
      source: 'cricketdata-live',
    };

    if (status === 'live') live.push(item);
    else if (status === 'upcoming') upcoming.push(item);
    else completed.push(item);
  }

  live.sort((a, b) => new Date(b.startTime || 0) - new Date(a.startTime || 0));
  upcoming.sort((a, b) => new Date(a.startTime || 0) - new Date(b.startTime || 0));
  completed.sort((a, b) => new Date(b.startTime || 0) - new Date(a.startTime || 0));

  return {
    source: 'cricketdata-live',
    liveFeedConnected: true,
    snapshotDate: null,
    fetchedAt: new Date().toISOString(),
    live,
    upcoming,
    completed,
  };
}

function mergeUpcomingWithoutDuplicates(primaryUpcoming = [], fallbackUpcoming = []) {
  const seenIds = new Set(primaryUpcoming.map((f) => f.id));
  const seenKeys = new Set(primaryUpcoming.map(dedupeKey));
  const merged = [...primaryUpcoming];
  for (const fx of fallbackUpcoming) {
    if (seenIds.has(fx.id)) continue;
    const key = dedupeKey(fx);
    if (seenKeys.has(key)) continue;
    seenIds.add(fx.id);
    seenKeys.add(key);
    merged.push(fx);
  }
  merged.sort((a, b) => new Date(a.startTime || 0) - new Date(b.startTime || 0));
  return merged;
}

async function fetchCricApiPage(offset = 0) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const url = `https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(
      env.cricketApiKey
    )}&offset=${offset}`;
    const res = await fetch(url, { signal: controller.signal });
    const json = await res.json();
    return { ok: res.ok, json };
  } finally {
    clearTimeout(timeout);
  }
}

export async function getCricketFixtures() {
  const now = Date.now();
  if (cache.data && now < cache.expiresAt) {
    return cache.data;
  }

  // If CRICKET_API_KEY is configured, fetch live CricketData.org feed (no artificial 20-match cap)
  if (env.cricketApiKey) {
    try {
      const page1 = await fetchCricApiPage(0);
      const json1 = page1.json;

      if (page1.ok && json1?.status === 'success' && Array.isArray(json1.data) && json1.data.length > 0) {
        let allRows = [...json1.data];
        const totalRows = Number(json1.info?.totalRows || allRows.length);
        const hitsToday = Number(json1.info?.hitsToday ?? 0);
        const hitsLimit = Number(json1.info?.hitsLimit ?? 0);
        const hasQuotaForPage2 = !hitsLimit || hitsLimit - hitsToday > 15;

        // Fetch page 2 when available & quota allows so live matches beyond #25 aren't missed
        if (totalRows > allRows.length && hasQuotaForPage2) {
          try {
            const page2 = await fetchCricApiPage(allRows.length);
            if (page2.ok && page2.json?.status === 'success' && Array.isArray(page2.json.data)) {
              allRows = allRows.concat(page2.json.data);
            }
          } catch (err) {
            logger.warn('fixtures.external_api_page2_failed', { message: err.message });
          }
        }

        const mapped = mapCricApiMatches(allRows);

        // If external currentMatches omits upcoming scheduled series, supplement without duplicates
        if (mapped.upcoming.length === 0) {
          mapped.upcoming = mergeUpcomingWithoutDuplicates(
            mapped.upcoming,
            classifySnapshotFixtures(now).upcoming
          );
        }

        cache = { data: mapped, expiresAt: now + env.cricketApiCacheMs };
        return mapped;
      }

      logger.warn('fixtures.external_api_empty_or_limited', {
        status: json1?.status,
        reason: json1?.reason,
      });
    } catch (err) {
      logger.warn('fixtures.external_api_failed', { message: err.message });
    }
  }

  const snapshot = classifySnapshotFixtures(now);
  cache = { data: snapshot, expiresAt: now + 60_000 };
  return snapshot;
}

export async function getCricketFixtureById(id) {
  const cleanId = String(id || '').trim();
  if (!cleanId) return null;

  const now = Date.now();
  const cachedDetail = detailCache.get(cleanId);
  if (cachedDetail && now < cachedDetail.expiresAt) {
    return cachedDetail.data;
  }

  const snapshotAll = classifySnapshotFixtures(now, { includeDetails: true });
  const localMatch = [...snapshotAll.live, ...snapshotAll.upcoming, ...snapshotAll.completed].find(
    (fx) => fx.id === cleanId
  );

  // For external API IDs (not in verified local snapshot), fetch live scorecard first
  if (env.cricketApiKey && !localMatch) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const url = `https://api.cricapi.com/v1/match_scorecard?apikey=${encodeURIComponent(
        env.cricketApiKey
      )}&id=${encodeURIComponent(cleanId)}`;
      const res = await fetch(url, { signal: controller.signal });
      const json = await res.json();
      if (res.ok && json?.status === 'success' && json?.data) {
        const parsed = parseCricApiScorecard(json.data);
        detailCache.set(cleanId, {
          data: parsed,
          expiresAt: now + Math.min(env.cricketApiCacheMs, 180_000),
        });
        return parsed;
      }
      logger.warn('fixtures.scorecard_api_empty', { id: cleanId, reason: json?.reason });
    } catch (err) {
      logger.warn('fixtures.scorecard_api_failed', { id: cleanId, message: err.message });
    } finally {
      clearTimeout(timeout);
    }

    // Fall back cleanly to summary innings scores from cached currentMatches list
    const list = await getCricketFixtures();
    const found = [...list.live, ...list.upcoming, ...list.completed].find((f) => f.id === cleanId);
    if (found) {
      const fallbackInnings = Array.isArray(found.inningsScores)
        ? found.inningsScores.map((inn) => ({
            label: `${inn.teamName} Innings`,
            teamShortName: inn.teamShortName,
            teamName: inn.teamName,
            runs: inn.runs ?? 0,
            wickets: inn.wickets ?? 0,
            overs: inn.overs,
            runRate: null,
            extras: null,
            batting: [],
            didNotBat: [],
            fallOfWickets: [],
            bowling: [],
            note: 'Summary score from live feed (full scorecard unavailable on current API plan/endpoint).',
          }))
        : [];
      return {
        ...found,
        source: list.source,
        liveFeedConnected: list.liveFeedConnected,
        snapshotDate: list.snapshotDate,
        fetchedAt: list.fetchedAt,
        details: found.details || {
          toss: null,
          sessionNote: found.statusNote || null,
          seriesNote: found.series || null,
          innings: fallbackInnings,
          highlights: [],
        },
      };
    }
    return null;
  }

  if (!localMatch) return null;

  const result = {
    ...localMatch,
    source: 'schedule-snapshot',
    liveFeedConnected: Boolean(env.cricketApiKey),
    snapshotDate: FIXTURE_SNAPSHOT_DATE,
    fetchedAt: new Date(now).toISOString(),
    details: localMatch.details || {
      toss: null,
      sessionNote: localMatch.statusNote || null,
      seriesNote: localMatch.series || null,
      innings: [],
      highlights: [],
    },
  };
  detailCache.set(cleanId, { data: result, expiresAt: now + 60_000 });
  return result;
}
