import { logger } from '../utils/logger.js';

function sanitizeErrorMessage(rawMessage, apiToken) {
  let msg = String(rawMessage || 'Sportmonks request failed');
  if (apiToken) {
    msg = msg.split(apiToken).join('[REDACTED]');
  }
  return msg.replace(/api_token=[^&\s]+/gi, 'api_token=[REDACTED]');
}

function normalizeText(value = '') {
  return String(value || '')
    .toLowerCase()
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isoDateOffset(nowMs, daysDelta) {
  const d = new Date(nowMs + daysDelta * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function shortCodeFromName(name = '') {
  const clean = String(name || '').trim();
  if (!clean) return 'TM';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .map((w) => w[0])
    .join('')
    .slice(0, 3)
    .toUpperCase();
}

export function normalizeSportmonksFormat(rawType = '') {
  const t = String(rawType || '').trim().toUpperCase();
  if (!t) return 'T20';
  if (t.includes('TEST') || t.includes('4DAY') || t.includes('5DAY') || t.includes('MULTI')) return 'TEST';
  if (t === 'T20I') return 'T20I';
  if (t.includes('T20')) return 'T20';
  if (t.includes('ODI') || t.includes('LIST A') || t.includes('50')) return 'ODI';
  if (t.includes('T10')) return 'T10';
  if (t.includes('100')) return '100-BALL';
  return t;
}

/**
 * Maps Sportmonks Cricket API v2.0 status strings and `live`/`note` flags into
 * Krikbuzz's normalized `'live' | 'upcoming' | 'completed'` status.
 * Never marks a match live solely because its scheduled start time has passed.
 */
export function normalizeSportmonksStatus(m = {}) {
  const status = normalizeText(m.status);
  const note = normalizeText(m.note);

  const explicitFinal =
    /^(finished|cancl\.?|cancelled|canceled|aban\.?|abandoned|no result|drawn|match drawn|awarded)$/i;
  const noteFinal =
    /(\bwon by\b|\bwon the\b|\babandoned\b|\bno result\b|\bmatch drawn\b|\bcancell?ed\b)/i;
  const liveStatus =
    /(1st innings|2nd innings|3rd innings|4th innings|innings break|tea break|lunch|dinner|stump|stumps|super over|int\.?|interrupted|delayed|\blive\b|in progress|in play|drinks|strategic timeout)/i;
  const upcomingStatus = /^(ns|not started|postp\.?|postponed|tba|fixture|scheduled|upcoming)$/i;

  if (note && /(super over in progress|in progress|in play|stumps|innings break)/i.test(note) && !noteFinal.test(note)) {
    return 'live';
  }
  if (status) {
    if (explicitFinal.test(status) || (note && noteFinal.test(note))) {
      return 'completed';
    }
    if (liveStatus.test(status)) {
      return 'live';
    }
    if (upcomingStatus.test(status)) {
      return 'upcoming';
    }
  }

  if (m.live === true) return 'live';
  if (note && noteFinal.test(note)) return 'completed';
  return 'upcoming';
}

function buildTeamMaps(m = {}) {
  const local = m.localteam || {};
  const visitor = m.visitorteam || {};
  const teamA = {
    id: local.id ?? m.localteam_id ?? null,
    name: local.name || 'Team A',
    shortName: (local.code || shortCodeFromName(local.name || 'Team A')).toUpperCase(),
  };
  const teamB = {
    id: visitor.id ?? m.visitorteam_id ?? null,
    name: visitor.name || 'Team B',
    shortName: (visitor.code || shortCodeFromName(visitor.name || 'Team B')).toUpperCase(),
  };
  const byId = new Map();
  if (teamA.id != null) byId.set(teamA.id, teamA);
  if (teamB.id != null) byId.set(teamB.id, teamB);
  return { teamA, teamB, byId };
}

function formatVenue(venue) {
  if (!venue) return 'Venue TBD';
  if (typeof venue === 'string') return venue;
  const parts = [venue.name, venue.city].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : 'Venue TBD';
}

function oversToBalls(oversVal) {
  const num = Number.parseFloat(oversVal);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const whole = Math.floor(num);
  const rem = Math.round((num - whole) * 10);
  return whole * 6 + Math.min(rem, 5);
}

function normalizeStartTime(raw) {
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function parseSportmonksFixtureListItem(m = {}, endpoint = 'livescores') {
  if (!m?.id) return null;
  const { teamA, teamB, byId } = buildTeamMaps(m);
  const rawRuns = Array.isArray(m.runs) ? [...m.runs] : [];
  rawRuns.sort((a, b) => Number(a.inning ?? 0) - Number(b.inning ?? 0));

  const inningsScores = rawRuns.map((r) => {
    const team = byId.get(r.team_id) || teamA;
    return {
      teamShortName: team.shortName,
      teamName: team.name,
      runs: r.score ?? 0,
      wickets: r.wickets ?? 0,
      overs: r.overs != null ? String(r.overs) : null,
    };
  });

  const scoreSummary =
    inningsScores.length > 0
      ? inningsScores
          .map((inn) => `${inn.teamName}: ${inn.runs}/${inn.wickets} (${inn.overs ?? '—'})`)
          .join(' • ')
      : null;

  const status = normalizeSportmonksStatus(m);
  const startTime = normalizeStartTime(m.starting_at);
  const series = m.league?.name || m.stage?.name || 'Cricket Fixture';
  const subtitle = m.round || m.stage?.name || normalizeSportmonksFormat(m.type);
  const statusNote = m.note || (m.status && m.status !== 'NS' ? m.status : '') || '';

  return {
    id: `sm-${m.id}`,
    providerId: String(m.id),
    title: `${teamA.name} vs ${teamB.name}`,
    subtitle,
    series,
    format: normalizeSportmonksFormat(m.type),
    venue: formatVenue(m.venue),
    teamA: { name: teamA.name, shortName: teamA.shortName },
    teamB: { name: teamB.name, shortName: teamB.shortName },
    startTime,
    endTime: null,
    dailyStartIst: null,
    dateLabel: startTime ? startTime.slice(0, 10) : null,
    status,
    scoreSummary,
    inningsScores: inningsScores.length > 0 ? inningsScores : null,
    hasScorecard: status === 'live' || status === 'completed' || inningsScores.length > 0,
    statusNote,
    source: 'sportmonks-live',
    providerEndpoint: endpoint,
  };
}

function inningKeyToOrder(key) {
  if (typeof key === 'number') return key;
  const match = String(key || '').match(/(\d+)/);
  return match ? Number(match[1]) : 99;
}

function formatDismissal(b) {
  if (b.active === true) return 'not out';
  const out = b.batsman_out_id != null || b.catch_stump_player_id != null || b.runout_by_id != null || b.bowling_player_id != null;
  if (!out && b.result?.is_wicket === false) return 'not out';
  if (b.result?.name && !/^batting$/i.test(String(b.result.name))) return String(b.result.name);
  return out ? 'out' : 'not out';
}

export function parseSportmonksScorecard(d = {}) {
  const base = parseSportmonksFixtureListItem(d, 'fixture');
  if (!base) return null;
  const { teamA, byId } = buildTeamMaps(d);

  const scoreboards = Array.isArray(d.scoreboards) ? d.scoreboards : [];
  const rawBatting = Array.isArray(d.batting) ? d.batting : [];
  const rawBowling = Array.isArray(d.bowling) ? d.bowling : [];
  const rawRuns = Array.isArray(d.runs) ? [...d.runs] : [];
  rawRuns.sort((a, b) => Number(a.inning ?? 0) - Number(b.inning ?? 0));

  const totalsBySb = new Map();
  const extrasBySb = new Map();
  for (const sb of scoreboards) {
    const key = String(sb.scoreboard ?? '');
    if (!key) continue;
    if (sb.type === 'total') totalsBySb.set(key, sb);
    else if (sb.type === 'extra') extrasBySb.set(key, sb);
  }

  const keySet = new Set([
    ...totalsBySb.keys(),
    ...rawBatting.map((b) => String(b.scoreboard ?? '')).filter(Boolean),
    ...rawBowling.map((bw) => String(bw.scoreboard ?? '')).filter(Boolean),
  ]);
  const sortedKeys = [...keySet].sort((a, b) => inningKeyToOrder(a) - inningKeyToOrder(b));

  const innings = sortedKeys.map((sbKey, idx) => {
    const totalSb = totalsBySb.get(sbKey);
    const extraSb = extrasBySb.get(sbKey);
    const runMeta = rawRuns[idx];

    const batRows = rawBatting.filter((b) => String(b.scoreboard ?? '') === sbKey);
    const bowlRows = rawBowling.filter((bw) => String(bw.scoreboard ?? '') === sbKey);

    const teamId = totalSb?.team_id ?? batRows[0]?.team_id ?? runMeta?.team_id ?? teamA.id;
    const team = byId.get(teamId) || teamA;

    const batting = batRows.map((b) => {
      const dismissal = formatDismissal(b);
      return {
        name: b.batsman?.fullname || b.batsman?.lastname || b.batsman?.firstname || 'Batter',
        dismissal,
        runs: b.score ?? null,
        balls: b.ball ?? null,
        fours: b.four_x ?? null,
        sixes: b.six_x ?? null,
        strikeRate: b.rate ?? null,
        notOut: dismissal === 'not out',
      };
    });

    const bowling = bowlRows.map((bw) => ({
      name: bw.bowler?.fullname || bw.bowler?.lastname || bw.bowler?.firstname || 'Bowler',
      overs: bw.overs != null ? String(bw.overs) : null,
      maidens: bw.medians ?? null,
      runs: bw.runs ?? null,
      wickets: bw.wickets ?? null,
      economy: bw.rate ?? null,
    }));

    const extrasSource = extraSb || totalSb;
    const hasExtras =
      extrasSource &&
      (extrasSource.wide != null ||
        extrasSource.noballs != null ||
        extrasSource.byes != null ||
        extrasSource.legbyes != null ||
        extrasSource.penalty != null);
    const extras = hasExtras
      ? {
          total:
            (Number(extrasSource.wide) || 0) +
            (Number(extrasSource.noballs) || 0) +
            (Number(extrasSource.byes) || 0) +
            (Number(extrasSource.legbyes) || 0) +
            (Number(extrasSource.penalty) || 0),
          byes: Number(extrasSource.byes) || 0,
          legByes: Number(extrasSource.legbyes) || 0,
          wides: Number(extrasSource.wide) || 0,
          noBalls: Number(extrasSource.noballs) || 0,
        }
      : null;

    const runs =
      totalSb?.total ??
      runMeta?.score ??
      batting.reduce((sum, b) => sum + (Number(b.runs) || 0), 0) + (Number(extras?.total) || 0);
    const wickets = totalSb?.wickets ?? runMeta?.wickets ?? batting.filter((b) => !b.notOut).length;
    const overs =
      totalSb?.overs != null
        ? String(totalSb.overs)
        : runMeta?.overs != null
        ? String(runMeta.overs)
        : null;
    const balls = oversToBalls(overs);
    const runRate = balls > 0 ? Number(((runs / balls) * 6).toFixed(2)) : null;

    return {
      label: `${team.name} Innings`,
      teamShortName: team.shortName,
      teamName: team.name,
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

  if (innings.length === 0 && rawRuns.length > 0) {
    for (const r of rawRuns) {
      const team = byId.get(r.team_id) || teamA;
      const overs = r.overs != null ? String(r.overs) : null;
      const balls = oversToBalls(overs);
      const runRate = balls > 0 && r.score != null ? Number(((r.score / balls) * 6).toFixed(2)) : null;
      innings.push({
        label: `${team.name} Innings`,
        teamShortName: team.shortName,
        teamName: team.name,
        runs: r.score ?? 0,
        wickets: r.wickets ?? 0,
        overs,
        runRate,
        extras: null,
        batting: [],
        didNotBat: [],
        fallOfWickets: [],
        bowling: [],
        note: 'Summary score from Sportmonks live feed.',
      });
    }
  }

  const tossTeam = d.tosswon?.name || byId.get(d.toss_won_team_id)?.name || null;
  const rawElected = String(d.elected || '').trim().toLowerCase();
  const electedLabel =
    rawElected === 'batting' ? 'bat' : rawElected === 'bowling' ? 'bowl' : rawElected;
  const toss =
    tossTeam && electedLabel
      ? `${tossTeam} elected to ${electedLabel}`
      : tossTeam || null;

  return {
    ...base,
    liveFeedConnected: true,
    snapshotDate: null,
    fetchedAt: new Date().toISOString(),
    details: {
      toss,
      sessionNote: d.note || d.status || null,
      seriesNote: base.series,
      innings,
      highlights: [],
    },
  };
}

async function defaultFetchJson(url, timeoutMs = 8000) {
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

export async function fetchSportmonksLive({
  apiToken,
  baseUrl = 'https://cricket.sportmonks.com/api/v2.0',
  fetchFn = defaultFetchJson,
  nowMs = Date.now(),
  maxFixturePages = 3,
} = {}) {
  const providerMeta = {
    provider: 'sportmonks',
    livescores: { status: 'skipped', rowsFetched: 0, reason: null },
    fixtures: { status: 'skipped', rowsFetched: 0, pagesFetched: 0, reason: null },
    error: null,
  };

  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  const listIncludes = 'localteam,visitorteam,league,stage,venue,runs';
  const fromDate = isoDateOffset(nowMs, -3);
  const toDate = isoDateOffset(nowMs, 14);

  const byId = new Map();

  // 1. Fetch live matches (`/livescores`)
  try {
    const liveUrl = `${cleanBase}/livescores?api_token=${encodeURIComponent(apiToken)}&include=${listIncludes}`;
    const res = await fetchFn(liveUrl);
    if (res?.ok && Array.isArray(res.json?.data)) {
      providerMeta.livescores = {
        status: 'success',
        rowsFetched: res.json.data.length,
        reason: null,
      };
      for (const raw of res.json.data) {
        const item = parseSportmonksFixtureListItem(raw, 'livescores');
        if (item) byId.set(item.id, item);
      }
    } else {
      providerMeta.livescores = {
        status: `http_${res?.status || 'error'}`,
        rowsFetched: 0,
        reason: sanitizeErrorMessage(
          res?.json?.message?.message || res?.json?.message || res?.json?.error || 'Sportmonks livescores unsuccessful',
          apiToken
        ),
      };
    }
  } catch (err) {
    providerMeta.livescores = {
      status: 'error',
      rowsFetched: 0,
      reason: sanitizeErrorMessage(
        err?.name === 'AbortError' ? 'Sportmonks livescores timed out' : err?.message,
        apiToken
      ),
    };
    logger.warn('fixtures.sportmonks_livescores_failed', { message: providerMeta.livescores.reason });
  }

  // 2. Fetch rolling fixtures window (past 3 days -> next 14 days), paginated
  try {
    let page = 1;
    let totalFetched = 0;
    let hadSuccess = false;
    while (page <= maxFixturePages) {
      const fxUrl = `${cleanBase}/fixtures?api_token=${encodeURIComponent(
        apiToken
      )}&filter[starts_between]=${fromDate},${toDate}&include=${listIncludes}&sort=starting_at&page=${page}`;
      const res = await fetchFn(fxUrl);
      if (!res?.ok || !Array.isArray(res.json?.data)) {
        if (!hadSuccess) {
          providerMeta.fixtures = {
            status: `http_${res?.status || 'error'}`,
            rowsFetched: 0,
            pagesFetched: 0,
            reason: sanitizeErrorMessage(
              res?.json?.message?.message || res?.json?.message || res?.json?.error || 'Sportmonks fixtures unsuccessful',
              apiToken
            ),
          };
        }
        break;
      }

      hadSuccess = true;
      totalFetched += res.json.data.length;
      for (const raw of res.json.data) {
        const item = parseSportmonksFixtureListItem(raw, 'fixtures');
        if (!item) continue;
        // Prefer richer/fresher `/livescores` record if match already present
        if (!byId.has(item.id)) {
          byId.set(item.id, item);
        }
      }

      const pagination = res.json?.meta?.pagination;
      const totalPages = Number(pagination?.total_pages ?? 1);
      if (page >= totalPages || res.json.data.length === 0) {
        break;
      }
      page += 1;
    }

    if (hadSuccess) {
      providerMeta.fixtures = {
        status: 'success',
        rowsFetched: totalFetched,
        pagesFetched: Math.min(page, maxFixturePages),
        reason: null,
      };
    }
  } catch (err) {
    providerMeta.fixtures = {
      status: 'error',
      rowsFetched: 0,
      pagesFetched: 0,
      reason: sanitizeErrorMessage(
        err?.name === 'AbortError' ? 'Sportmonks fixtures timed out' : err?.message,
        apiToken
      ),
    };
    logger.warn('fixtures.sportmonks_fixtures_failed', { message: providerMeta.fixtures.reason });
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

  const total = live.length + upcoming.length + completed.length;
  if (total === 0) {
    const reasons = [providerMeta.livescores.reason, providerMeta.fixtures.reason].filter(Boolean);
    providerMeta.error = reasons.length > 0 ? reasons.join(' | ') : 'Sportmonks returned no matches';
    return { ok: false, providerMeta, data: null };
  }

  if (providerMeta.livescores.status !== 'success' && providerMeta.livescores.reason) {
    providerMeta.error = `livescores: ${providerMeta.livescores.reason}`;
  } else if (providerMeta.fixtures.status !== 'success' && providerMeta.fixtures.reason) {
    providerMeta.error = `fixtures: ${providerMeta.fixtures.reason}`;
  }

  return {
    ok: true,
    providerMeta,
    data: {
      source: 'sportmonks-live',
      liveFeedConnected: true,
      snapshotDate: null,
      fetchedAt: new Date(nowMs).toISOString(),
      providerMeta,
      live,
      upcoming,
      completed,
    },
  };
}

export async function fetchSportmonksFixtureById({
  rawId,
  apiToken,
  baseUrl = 'https://cricket.sportmonks.com/api/v2.0',
  fetchFn = defaultFetchJson,
} = {}) {
  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  const includes = 'localteam,visitorteam,league,stage,venue,tosswon,runs,scoreboards,batting.batsman,bowling.bowler';
  const url = `${cleanBase}/fixtures/${encodeURIComponent(rawId)}?api_token=${encodeURIComponent(
    apiToken
  )}&include=${includes}`;
  try {
    const res = await fetchFn(url, 8000);
    if (res?.ok && res.json?.data) {
      return parseSportmonksScorecard(res.json.data);
    }
    logger.warn('fixtures.sportmonks_detail_empty', {
      id: rawId,
      status: res?.status,
      reason: sanitizeErrorMessage(res?.json?.message?.message || res?.json?.message || '', apiToken),
    });
    return null;
  } catch (err) {
    logger.warn('fixtures.sportmonks_detail_failed', {
      id: rawId,
      message: sanitizeErrorMessage(err?.message, apiToken),
    });
    return null;
  }
}
