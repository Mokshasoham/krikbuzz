import { env } from '../config/env.js';
import { FIXTURE_SNAPSHOT_DATE, VERIFIED_FIXTURES_2026 } from '../config/fixtures.js';
import { logger } from '../utils/logger.js';
import {
  fetchSportmonksFixtureById,
  fetchSportmonksLive,
} from './sportmonksService.js';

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
  ['NEPAL', 'NEP'],
  ['OMAN', 'OMA'],
  ['UAE', 'UAE'],
  ['UNITED ARAB EMIRATES', 'UAE'],
  ['USA', 'USA'],
  ['UNITED STATES OF AMERICA', 'USA'],
  ['CANADA', 'CAN'],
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
  return words
    .map((w) => w[0])
    .join('')
    .slice(0, 3)
    .toUpperCase();
}

function normalizeText(value = '') {
  return String(value || '')
    .toLowerCase()
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Classifies CricketData.org / external matches robustly using provider status text,
 * `ms` state (`live` / `fixture` / `result`), and boolean flags (`matchStarted` / `matchEnded`).
 * Never classifies a match as live solely because its scheduled start time has passed.
 */
export function normalizeMatchStatus(m = {}) {
  const statusText = normalizeText(m.status);
  const msState = normalizeText(m.ms);

  const explicitFinalOverride =
    /(\bwon by\b|\bwon the\b|\babandoned\b|\bno result\b|\bmatch drawn\b|\bcancell?ed\b|\bforfeit|\bwalkover\b)/i;

  const explicitLivePattern =
    /(super over in progress|in progress|in play|\blive\b|\b(?:1st|2nd|3rd|4th|first|second)\s+innings\b|innings break|\bstumps\b|\bday\s+\d+\b|\blunch\b|\btea\b|\bdinner\b|drinks break|strategic timeout|need(?:s)?\s+\d+\s+run|trail(?:s)?\s+by|lead(?:s)?\s+by|opt(?:ed)?\s+to\s+(bat|bowl|field)|elected\s+to\s+(bat|bowl|field)|bad light|rain\s+(delay|stopped|stops)|delayed|suspended|match\s+resumes|yet to bat|target\s+\d+)/i;

  const explicitFinalPattern =
    /(\bwon by\b|\bwon the\b|\babandoned\b|\bno result\b|\bmatch drawn\b|\bdrawn\b|\bmatch tied\b(?!.*in progress)|\bcancell?ed\b|\bforfeit|\bwalkover\b)/i;

  if (statusText) {
    // Active cues (e.g. "Match tied - Super over in progress...", "IN_PROGRESS", "2nd Innings")
    // take precedence unless the text already states a final result.
    if (explicitLivePattern.test(statusText) && !explicitFinalOverride.test(statusText)) {
      return 'live';
    }
    if (explicitFinalPattern.test(statusText)) {
      return 'completed';
    }
  }

  // Provider `ms` field (used by CricketData `/v1/cricScore`)
  if (msState === 'live') return 'live';
  if (msState === 'result' || msState === 'completed' || msState === 'finished') return 'completed';
  if (msState === 'fixture' || msState === 'upcoming' || msState === 'sched' || msState === 'scheduled') {
    return 'upcoming';
  }

  // Provider boolean flags (used by CricketData `/v1/currentMatches`)
  if (m.matchEnded === true) return 'completed';
  if (m.matchStarted === true) return 'live';

  return 'upcoming';
}

/**
 * Parses `cricScore` team labels such as `"India [IND]"` into `{ name, shortName }`.
 */
export function parseTeamLabel(raw = '') {
  const text = String(raw || '').trim();
  if (!text) return { name: 'TBD', shortName: 'TBD' };
  const bracket = text.match(/^(.*?)\s*\[([A-Za-z0-9&-]{2,6})\]\s*$/);
  if (bracket) {
    const name = bracket[1].trim() || bracket[2].trim();
    const shortName = bracket[2].trim().toUpperCase();
    return { name, shortName };
  }
  return { name: text, shortName: shortCodeFromName(text) };
}

/**
 * Parses `cricScore` score strings like `"259/6 (20)"`, `"141 (19.1 ov)"`,
 * or `"228/10 (75.4) & 120/2 (30)"` into structured innings objects.
 */
export function parseScoreString(raw = '', teamName = 'Team', teamShortName = 'TM') {
  const text = String(raw || '').trim();
  if (!text || /^(yet to bat|tbd|-|—)$/i.test(text)) return [];
  const parts = text
    .split('&')
    .map((p) => p.trim())
    .filter(Boolean);
  const innings = [];
  for (const part of parts) {
    const m = part.match(/^(\d+)(?:\/(\d+))?(?:\s*\(([\d.]+)(?:\s*ov(?:ers?)?)?\))?/i);
    if (!m) continue;
    innings.push({
      teamShortName,
      teamName,
      runs: Number(m[1]),
      wickets: m[2] !== undefined ? Number(m[2]) : 10,
      overs: m[3] !== undefined ? String(m[3]) : null,
    });
  }
  return innings;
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
    return {
      displayLabel: nameA || 'Team',
      teamName: nameA || 'Team',
      teamShortName: shortA || 'TM',
    };
  }

  const candidate = cleaned.includes(',')
    ? cleaned
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .pop() || cleaned
    : cleaned;

  const lowerCand = candidate.toLowerCase();
  const lowerA = String(nameA || '').toLowerCase();
  const lowerB = String(nameB || '').toLowerCase();

  if (lowerB && (lowerCand === lowerB || lowerCand.includes(lowerB) || lowerB.includes(lowerCand))) {
    return {
      displayLabel: nameB,
      teamName: nameB,
      teamShortName: shortB || shortCodeFromName(nameB),
    };
  }
  if (lowerA && (lowerCand === lowerA || lowerCand.includes(lowerA) || lowerA.includes(lowerCand))) {
    return {
      displayLabel: nameA,
      teamName: nameA,
      teamShortName: shortA || shortCodeFromName(nameA),
    };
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
  const parts = rawName
    ? rawName
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean)
    : [];
  const title = parts[0] || `${nameA} vs ${nameB}`;
  const subtitle = parts.length >= 3 ? parts[1] : String(m.matchType || 'match').toUpperCase();
  const series =
    parts.length >= 3
      ? parts.slice(2).join(', ')
      : parts.length === 2
      ? parts[1]
      : String(m.series || 'Cricket Fixture').trim() || 'Cricket Fixture';
  return { title, subtitle, series };
}

export function parseCricApiTimestamp(m = {}) {
  if (m.dateTimeGMT) {
    const raw = String(m.dateTimeGMT).trim().replace(/\s+/g, 'T');
    const hasTz = /(Z|[+-]\d{2}:\d{2})$/i.test(raw);
    const parsed = new Date(hasTz ? raw : `${raw}Z`);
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
    source: 'schedule-snapshot',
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

function classifySnapshotFixtures(nowMs = Date.now(), { includeDetails = false, providerMeta = null } = {}) {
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

    const base = { ...fx, status, source: 'schedule-snapshot' };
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
    liveFeedConnected: Boolean(env.sportmonksApiToken || env.cricketApiKey),
    snapshotDate: FIXTURE_SNAPSHOT_DATE,
    fetchedAt: new Date(nowMs).toISOString(),
    ...(providerMeta ? { providerMeta } : {}),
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

  if (innings.length === 0 && scoreList.length > 0) {
    for (const s of scoreList) {
      const teamInfo = parseInningTeam(s.inning, nameA, nameB, shortA, shortB);
      const overs = s.o != null ? String(s.o) : null;
      const oversNum = overs ? Number.parseFloat(overs) : 0;
      const totalBalls =
        Math.floor(oversNum) * 6 + Math.round((oversNum - Math.floor(oversNum)) * 10);
      const runRate =
        totalBalls > 0 && s.r != null ? Number(((s.r / totalBalls) * 6).toFixed(2)) : null;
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

    const scoreParts = inningsScores.map(
      (inn) => `${inn.teamName}: ${inn.runs}/${inn.wickets} (${inn.overs ?? '—'})`
    );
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
      providerEndpoint: 'currentMatches',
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

/**
 * Maps CricketData `/v1/cricScore` rows (rolling past 7 days + live + next 7 days).
 */
export function parseCricScoreMatches(rawList = []) {
  const seenIds = new Set();
  const items = [];

  for (const m of rawList) {
    if (!m?.id || seenIds.has(m.id)) continue;
    seenIds.add(m.id);

    const teamA = parseTeamLabel(m.t1 || m.teamInfo?.[0]?.name || 'Team A');
    const teamB = parseTeamLabel(m.t2 || m.teamInfo?.[1]?.name || 'Team B');
    const inningsScores = [
      ...parseScoreString(m.t1s, teamA.name, teamA.shortName),
      ...parseScoreString(m.t2s, teamB.name, teamB.shortName),
    ];
    const scoreParts = inningsScores.map(
      (inn) => `${inn.teamName}: ${inn.runs}/${inn.wickets} (${inn.overs ?? '—'})`
    );

    const status = normalizeMatchStatus({
      status: m.status,
      ms: m.ms,
      matchStarted: m.ms === 'live' || m.ms === 'result',
      matchEnded: m.ms === 'result',
    });

    const startTime = parseCricApiTimestamp(m);
    const meta = parseMatchMeta(
      {
        name: m.name || `${teamA.name} vs ${teamB.name}`,
        matchType: m.matchType,
        series: m.series,
      },
      teamA.name,
      teamB.name
    );

    items.push({
      id: m.id,
      title: meta.title,
      subtitle: m.series && !m.name?.includes(',') ? String(m.matchType || 'T20').toUpperCase() : meta.subtitle,
      series: String(m.series || meta.series || 'Cricket Fixture').trim(),
      format: String(m.matchType || 'T20').toUpperCase(),
      venue: m.venue || 'Venue TBD',
      teamA,
      teamB,
      startTime,
      endTime: null,
      dailyStartIst: null,
      dateLabel: startTime ? startTime.slice(0, 10) : null,
      status,
      scoreSummary: scoreParts.length > 0 ? scoreParts.join(' • ') : null,
      inningsScores: inningsScores.length > 0 ? inningsScores : null,
      hasScorecard: status === 'live' || status === 'completed' || inningsScores.length > 0,
      statusNote: m.status || '',
      source: 'cricketdata-live',
      providerEndpoint: 'cricScore',
    });
  }

  return items;
}

/**
 * Merges `currentMatches` (richer venue/score data) and `cricScore` (broader rolling
 * live/upcoming window) without duplicates, preserving accurate status classification.
 */
export function mergeProviderMatches(currentItems = [], cricScoreItems = []) {
  const byId = new Map();
  const byKey = new Map();

  const statusRank = { upcoming: 0, live: 2, completed: 3 };

  for (const item of currentItems) {
    byId.set(item.id, { ...item });
    byKey.set(dedupeKey(item), item.id);
  }

  for (const cs of cricScoreItems) {
    const existingId = byId.has(cs.id) ? cs.id : byKey.get(dedupeKey(cs));
    if (existingId && byId.has(existingId)) {
      const prev = byId.get(existingId);
      const nextStatus =
        prev.status === 'live' || cs.status === 'live'
          ? prev.status === 'completed' || cs.status === 'completed'
            ? statusRank[prev.status] >= statusRank[cs.status]
              ? prev.status
              : cs.status
            : 'live'
          : statusRank[cs.status] > statusRank[prev.status]
          ? cs.status
          : prev.status;

      byId.set(existingId, {
        ...prev,
        status: nextStatus,
        series:
          prev.series && prev.series !== 'Cricket Fixture'
            ? prev.series
            : cs.series || prev.series,
        inningsScores: prev.inningsScores?.length ? prev.inningsScores : cs.inningsScores,
        scoreSummary: prev.scoreSummary || cs.scoreSummary,
        statusNote: prev.statusNote || cs.statusNote,
        providerEndpoint: 'currentMatches+cricScore',
      });
    } else {
      byId.set(cs.id, { ...cs });
      byKey.set(dedupeKey(cs), cs.id);
    }
  }

  const live = [];
  const upcoming = [];
  const completed = [];

  for (const item of byId.values()) {
    if (item.status === 'live') live.push(item);
    else if (item.status === 'upcoming') upcoming.push(item);
    else completed.push(item);
  }

  live.sort((a, b) => new Date(b.startTime || 0) - new Date(a.startTime || 0));
  upcoming.sort((a, b) => new Date(a.startTime || 0) - new Date(b.startTime || 0));
  completed.sort((a, b) => new Date(b.startTime || 0) - new Date(a.startTime || 0));

  return { live, upcoming, completed };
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

async function defaultFetchJson(url, timeoutMs = 7000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    const json = await res.json();
    return { ok: res.ok, status: res.status, json };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Fetches live cricket fixtures from CricketData.org across BOTH:
 * 1. `/v1/cricScore` (1 hit — rolling 7-day past + ALL live + 7-day upcoming)
 * 2. `/v1/currentMatches` (paginated across `totalRows`, quota-guarded)
 *
 * Returns non-secret `providerMeta` so callers/ops can see exact row counts,
 * pagination coverage, daily quota usage, and errors without exposing API keys.
 */
export async function fetchCricketDataLive({
  apiKey,
  fetchFn = defaultFetchJson,
  maxPagesFree = 4,
  maxPagesPaid = 8,
} = {}) {
  const providerMeta = {
    hitsToday: null,
    hitsLimit: null,
    cricScore: { status: 'skipped', rowsFetched: 0, reason: null },
    currentMatches: {
      status: 'skipped',
      totalRows: 0,
      rowsFetched: 0,
      pagesFetched: 0,
      truncated: false,
      reason: null,
    },
    error: null,
  };

  let currentRaw = [];
  let cricScoreRaw = [];

  const updateQuota = (info) => {
    if (!info) return;
    if (info.hitsToday != null) providerMeta.hitsToday = Number(info.hitsToday);
    if (info.hitsLimit != null) providerMeta.hitsLimit = Number(info.hitsLimit);
  };

  // 1. Fetch `/v1/cricScore` first (1 lightweight hit across international + domestic live)
  try {
    const csUrl = `https://api.cricapi.com/v1/cricScore?apikey=${encodeURIComponent(apiKey)}`;
    const csRes = await fetchFn(csUrl);
    updateQuota(csRes?.json?.info);
    if (csRes?.ok && csRes.json?.status === 'success' && Array.isArray(csRes.json.data)) {
      cricScoreRaw = csRes.json.data;
      providerMeta.cricScore = {
        status: 'success',
        rowsFetched: cricScoreRaw.length,
        reason: null,
      };
    } else {
      providerMeta.cricScore = {
        status: csRes?.json?.status || `http_${csRes?.status || 'error'}`,
        rowsFetched: 0,
        reason: csRes?.json?.reason || 'Empty or unsuccessful cricScore response',
      };
    }
  } catch (err) {
    providerMeta.cricScore = {
      status: 'error',
      rowsFetched: 0,
      reason: err?.name === 'AbortError' ? 'cricScore timed out' : err?.message || 'cricScore failed',
    };
    logger.warn('fixtures.cricscore_failed', { message: providerMeta.cricScore.reason });
  }

  // 2. Fetch paginated `/v1/currentMatches` (richer venue & structured innings)
  try {
    const p1Url = `https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(apiKey)}&offset=0`;
    const p1 = await fetchFn(p1Url);
    updateQuota(p1?.json?.info);

    if (p1?.ok && p1.json?.status === 'success' && Array.isArray(p1.json.data)) {
      currentRaw = [...p1.json.data];
      let pagesFetched = 1;
      const totalRows = Number(p1.json.info?.totalRows ?? currentRaw.length);
      const isFreeTier = providerMeta.hitsLimit != null && providerMeta.hitsLimit <= 100;
      const maxPages = isFreeTier ? maxPagesFree : maxPagesPaid;
      const reserveQuota = isFreeTier ? 12 : 5;

      while (currentRaw.length < totalRows && pagesFetched < maxPages) {
        if (
          providerMeta.hitsLimit != null &&
          providerMeta.hitsToday != null &&
          providerMeta.hitsLimit - providerMeta.hitsToday <= reserveQuota
        ) {
          providerMeta.currentMatches.truncated = true;
          providerMeta.currentMatches.reason = `Stopped pagination to preserve quota (${providerMeta.hitsToday}/${providerMeta.hitsLimit})`;
          break;
        }
        const pageUrl = `https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(
          apiKey
        )}&offset=${currentRaw.length}`;
        const pNext = await fetchFn(pageUrl);
        updateQuota(pNext?.json?.info);
        if (
          !pNext?.ok ||
          pNext.json?.status !== 'success' ||
          !Array.isArray(pNext.json.data) ||
          pNext.json.data.length === 0
        ) {
          providerMeta.currentMatches.reason =
            pNext?.json?.reason || `Stopped pagination on page ${pagesFetched + 1}`;
          break;
        }
        currentRaw = currentRaw.concat(pNext.json.data);
        pagesFetched += 1;
      }

      if (currentRaw.length < totalRows && !providerMeta.currentMatches.truncated) {
        providerMeta.currentMatches.truncated = true;
        providerMeta.currentMatches.reason =
          providerMeta.currentMatches.reason ||
          `Fetched ${currentRaw.length} of ${totalRows} rows (page cap ${maxPages})`;
      }

      providerMeta.currentMatches = {
        ...providerMeta.currentMatches,
        status: 'success',
        totalRows,
        rowsFetched: currentRaw.length,
        pagesFetched,
      };
    } else {
      providerMeta.currentMatches = {
        ...providerMeta.currentMatches,
        status: p1?.json?.status || `http_${p1?.status || 'error'}`,
        reason: p1?.json?.reason || 'Empty or unsuccessful currentMatches response',
      };
    }
  } catch (err) {
    providerMeta.currentMatches = {
      ...providerMeta.currentMatches,
      status: 'error',
      reason:
        err?.name === 'AbortError'
          ? 'currentMatches timed out'
          : err?.message || 'currentMatches failed',
    };
    logger.warn('fixtures.external_api_failed', { message: providerMeta.currentMatches.reason });
  }

  const mappedCurrent = mapCricApiMatches(currentRaw);
  const currentFlat = [...mappedCurrent.live, ...mappedCurrent.upcoming, ...mappedCurrent.completed];
  const parsedCricScore = parseCricScoreMatches(cricScoreRaw);
  const merged = mergeProviderMatches(currentFlat, parsedCricScore);
  const totalMerged = merged.live.length + merged.upcoming.length + merged.completed.length;

  if (totalMerged === 0) {
    const reasons = [
      providerMeta.cricScore.reason,
      providerMeta.currentMatches.reason,
    ].filter(Boolean);
    providerMeta.error = reasons.length > 0 ? reasons.join(' | ') : 'Provider returned no matches';
    return { ok: false, providerMeta, data: null };
  }

  if (providerMeta.cricScore.status !== 'success' && providerMeta.cricScore.reason) {
    providerMeta.error = `cricScore: ${providerMeta.cricScore.reason}`;
  } else if (
    providerMeta.currentMatches.status !== 'success' &&
    providerMeta.currentMatches.reason
  ) {
    providerMeta.error = `currentMatches: ${providerMeta.currentMatches.reason}`;
  }

  return {
    ok: true,
    providerMeta,
    data: {
      source: 'cricketdata-live',
      liveFeedConnected: true,
      snapshotDate: null,
      fetchedAt: new Date().toISOString(),
      providerMeta,
      ...merged,
    },
  };
}

/**
 * Resolves live fixtures using priority order:
 * 1. Sportmonks Cricket API v2.0 (primary when SPORTMONKS_API_TOKEN is set)
 * 2. CricketData.org (fallback when Sportmonks is unset, fails, or returns empty)
 * 3. Schedule snapshot (last-resort fallback; never fabricates live scores over a healthy feed)
 */
export async function resolveFixturesWithFallback({
  sportmonksApiToken = env.sportmonksApiToken,
  sportmonksBaseUrl = env.sportmonksBaseUrl,
  cricketApiKey = env.cricketApiKey,
  sportmonksFetcher = fetchSportmonksLive,
  cricketDataFetcher = fetchCricketDataLive,
  nowMs = Date.now(),
} = {}) {
  let sportmonksError = null;

  // 1. Primary: Sportmonks Cricket API v2.0
  if (sportmonksApiToken) {
    const smRes = await sportmonksFetcher({
      apiToken: sportmonksApiToken,
      baseUrl: sportmonksBaseUrl,
      nowMs,
    });
    if (smRes?.ok && smRes.data) {
      const result = { ...smRes.data };
      if (result.upcoming.length === 0) {
        result.upcoming = mergeUpcomingWithoutDuplicates(
          result.upcoming,
          classifySnapshotFixtures(nowMs).upcoming
        );
      }
      return { data: result, ttlMs: env.sportmonksCacheMs };
    }
    sportmonksError = smRes?.providerMeta?.error || 'Sportmonks unavailable';
    logger.warn('fixtures.sportmonks_primary_failed', { message: sportmonksError });
  }

  // 2. Fallback: CricketData.org
  if (cricketApiKey) {
    const liveRes = await cricketDataFetcher({ apiKey: cricketApiKey });

    if (liveRes?.ok && liveRes.data) {
      const result = { ...liveRes.data };
      if (sportmonksError) {
        result.providerMeta = {
          ...result.providerMeta,
          fallbackFrom: 'sportmonks',
          sportmonksError,
          error: result.providerMeta?.error
            ? `Sportmonks failed (${sportmonksError}) | ${result.providerMeta.error}`
            : `Sportmonks unavailable — automatically using CricketData.org (${sportmonksError})`,
        };
      }

      // Only supplement upcoming scheduled fixtures if provider omitted upcoming items.
      // NEVER fabricate or inject snapshot `live` matches into a live provider response!
      if (result.upcoming.length === 0) {
        result.upcoming = mergeUpcomingWithoutDuplicates(
          result.upcoming,
          classifySnapshotFixtures(nowMs).upcoming
        );
      }

      const { hitsLimit, hitsToday } = liveRes.providerMeta || {};
      const remaining =
        hitsLimit != null && hitsToday != null ? hitsLimit - hitsToday : null;
      const ttl =
        remaining != null && remaining < 20
          ? Math.max(env.cricketApiCacheMs, 1_800_000)
          : env.cricketApiCacheMs;

      return { data: result, ttlMs: ttl };
    }

    const combinedMeta = {
      ...liveRes?.providerMeta,
      ...(sportmonksError ? { sportmonksError } : {}),
      error: [
        sportmonksError ? `Sportmonks: ${sportmonksError}` : null,
        liveRes?.providerMeta?.error ? `CricketData: ${liveRes.providerMeta.error}` : null,
      ]
        .filter(Boolean)
        .join(' | ') || 'External cricket providers unavailable',
    };
    logger.warn('fixtures.external_api_empty_or_limited', combinedMeta);
    return {
      data: classifySnapshotFixtures(nowMs, { providerMeta: combinedMeta }),
      ttlMs: 60_000,
    };
  }

  // 3. Last-resort schedule snapshot (no keys configured, or Sportmonks failed with no backup key)
  const meta = sportmonksError
    ? { provider: 'sportmonks', error: `Sportmonks: ${sportmonksError}` }
    : null;
  return {
    data: classifySnapshotFixtures(nowMs, { providerMeta: meta }),
    ttlMs: 60_000,
  };
}

export async function getCricketFixtures() {
  const now = Date.now();
  if (cache.data && now < cache.expiresAt) {
    return cache.data;
  }

  const { data, ttlMs } = await resolveFixturesWithFallback({ nowMs: now });
  cache = { data, expiresAt: now + ttlMs };
  return data;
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

  const isSportmonksId = cleanId.startsWith('sm-');

  if (isSportmonksId && env.sportmonksApiToken) {
    const rawId = cleanId.slice(3);
    const parsed = await fetchSportmonksFixtureById({
      rawId,
      apiToken: env.sportmonksApiToken,
      baseUrl: env.sportmonksBaseUrl,
    });
    if (parsed) {
      detailCache.set(cleanId, {
        data: parsed,
        expiresAt: now + Math.min(env.sportmonksCacheMs, 60_000),
      });
      return parsed;
    }
  }

  if (env.cricketApiKey && !localMatch && !isSportmonksId) {
    try {
      const url = `https://api.cricapi.com/v1/match_scorecard?apikey=${encodeURIComponent(
        env.cricketApiKey
      )}&id=${encodeURIComponent(cleanId)}`;
      const { ok, json } = await defaultFetchJson(url, 7000);
      if (ok && json?.status === 'success' && json?.data) {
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
    }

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
        source: found.source || list.source,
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

  // Summary fallback from cached list (covers Sportmonks summary-only plans or unavailable scorecards)
  if (!localMatch) {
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
        source: found.source || list.source,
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

  const result = {
    ...localMatch,
    source: 'schedule-snapshot',
    liveFeedConnected: Boolean(env.sportmonksApiToken || env.cricketApiKey),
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
