import { env } from '../config/env.js';
import { FIXTURE_SNAPSHOT_DATE, VERIFIED_FIXTURES_2026 } from '../config/fixtures.js';
import { logger } from '../utils/logger.js';

let cache = {
  expiresAt: 0,
  data: null,
};
const detailCache = new Map(); // id -> { expiresAt, data }

function shortCodeFromName(name = '') {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'TM';
  const upper = name.toUpperCase();
  if (upper === 'INDIA' || upper.startsWith('INDIA ')) return 'IND';
  if (upper === 'AUSTRALIA') return 'AUS';
  if (upper === 'NEW ZEALAND') return 'NZ';
  if (upper === 'SOUTH AFRICA') return 'SA';
  if (upper === 'ENGLAND') return 'ENG';
  if (upper === 'SRI LANKA') return 'SL';
  if (upper === 'PAKISTAN') return 'PAK';
  if (upper === 'ZIMBABWE') return 'ZIM';
  if (upper === 'WEST INDIES') return 'WI';
  if (upper === 'BANGLADESH') return 'BAN';
  if (upper === 'AFGHANISTAN') return 'AFG';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.map((w) => w[0]).join('').slice(0, 3).toUpperCase();
}

function stripDetailsForList(item) {
  const { details, ...rest } = item;
  return {
    ...rest,
    hasScorecard: Boolean(details?.innings?.length),
    inningsScores: details?.innings?.map((inn) => ({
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

  const innings = rawScorecard.map((inn, idx) => {
    const scoreMeta = scoreList[idx] || {};
    const label = inn.inning || scoreMeta.inning || `Innings ${idx + 1}`;
    const isTeamB = label.toLowerCase().startsWith(nameB.toLowerCase());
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

    const runs = scoreMeta.r ?? batting.reduce((sum, b) => sum + (Number(b.runs) || 0), 0) + (Number(extras?.total) || 0);
    const wickets = scoreMeta.w ?? batting.filter((b) => !b.notOut).length;
    const overs = scoreMeta.o != null ? String(scoreMeta.o) : null;
    const oversNum = overs ? parseFloat(overs) : 0;
    const wholeOv = Math.floor(oversNum);
    const balls = Math.round((oversNum - wholeOv) * 10);
    const totalBalls = wholeOv * 6 + balls;
    const runRate = totalBalls > 0 ? Number(((runs / totalBalls) * 6).toFixed(2)) : null;

    return {
      label,
      teamShortName: isTeamB ? shortB : shortA,
      teamName: isTeamB ? nameB : nameA,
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

  const toss =
    d?.tossWinner && d?.tossChoice
      ? `${d.tossWinner} elected to ${d.tossChoice}`
      : d?.tossWinner || null;

  return {
    id: d.id,
    title: d.name || `${nameA} vs ${nameB}`,
    subtitle: (d.matchType || 'match').toUpperCase(),
    series: d.series_id ? 'International / League Fixture' : 'Cricket Fixture',
    format: (d.matchType || 'T20').toUpperCase(),
    venue: d.venue || 'Venue TBD',
    teamA: { name: nameA, shortName: shortA },
    teamB: { name: nameB, shortName: shortB },
    startTime: d.dateTimeGMT ? `${String(d.dateTimeGMT).replace(/\s+/g, 'T')}Z` : d.date || null,
    endTime: null,
    dailyStartIst: null,
    dateLabel: d.date || null,
    status: d.matchEnded ? 'completed' : d.matchStarted ? 'live' : 'upcoming',
    scoreSummary: scoreList.map((s) => `${s.inning?.replace(/ Inning.*/i, '') || ''}: ${s.r}/${s.w} (${s.o})`).join(' • ') || null,
    statusNote: d.status || '',
    source: 'cricketdata-live',
    snapshotDate: null,
    fetchedAt: new Date().toISOString(),
    details: {
      toss,
      sessionNote: d.status || null,
      seriesNote: null,
      innings,
      highlights: [],
    },
  };
}

function mapCricApiMatches(rawList = []) {
  const live = [];
  const upcoming = [];
  const completed = [];

  for (const m of rawList.slice(0, 20)) {
    const teamNames = Array.isArray(m.teams) ? m.teams : [];
    const nameA = teamNames[0] || m.teamInfo?.[0]?.name || 'Team A';
    const nameB = teamNames[1] || m.teamInfo?.[1]?.name || 'Team B';
    const shortA = m.teamInfo?.[0]?.shortname || shortCodeFromName(nameA);
    const shortB = m.teamInfo?.[1]?.shortname || shortCodeFromName(nameB);

    const scoreParts = Array.isArray(m.score)
      ? m.score.map((s) => `${s.inning?.replace(/ Inning.*/i, '') || ''}: ${s.r}/${s.w} (${s.o})`)
      : [];
    const inningsScores = Array.isArray(m.score)
      ? m.score.map((s) => {
          const innLabel = String(s.inning || '');
          const isTeamB = innLabel.toLowerCase().startsWith(nameB.toLowerCase());
          return {
            teamShortName: isTeamB ? shortB : shortA,
            teamName: isTeamB ? nameB : nameA,
            runs: s.r ?? null,
            wickets: s.w ?? null,
            overs: s.o != null ? String(s.o) : null,
          };
        })
      : null;

    const item = {
      id: m.id,
      title: m.name || `${nameA} vs ${nameB}`,
      subtitle: (m.matchType || 'match').toUpperCase(),
      series: m.series_id ? 'International / League Fixture' : 'Cricket Fixture',
      format: (m.matchType || 'T20').toUpperCase(),
      venue: m.venue || 'Venue TBD',
      teamA: { name: nameA, shortName: shortA },
      teamB: { name: nameB, shortName: shortB },
      startTime: m.dateTimeGMT ? `${m.dateTimeGMT.replace(/\s+/g, 'T')}Z` : m.date || null,
      endTime: null,
      dailyStartIst: null,
      dateLabel: m.date || null,
      status: m.matchEnded ? 'completed' : m.matchStarted ? 'live' : 'upcoming',
      scoreSummary: scoreParts.length > 0 ? scoreParts.join(' • ') : null,
      inningsScores: inningsScores && inningsScores.length > 0 ? inningsScores : null,
      hasScorecard: Boolean(m.matchStarted),
      statusNote: m.status || '',
    };

    if (item.status === 'live') live.push(item);
    else if (item.status === 'upcoming') upcoming.push(item);
    else completed.push(item);
  }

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

export async function getCricketFixtures() {
  const now = Date.now();
  if (cache.data && now < cache.expiresAt) {
    return cache.data;
  }

  // If optional CRICKET_API_KEY is configured on Render, fetch real-time CricketData.org feed
  if (env.cricketApiKey) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    try {
      const url = `https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(
        env.cricketApiKey
      )}&offset=0`;
      const res = await fetch(url, { signal: controller.signal });
      const json = await res.json();
      if (res.ok && json?.status === 'success' && Array.isArray(json.data) && json.data.length > 0) {
        const mapped = mapCricApiMatches(json.data);
        // Merge verified upcoming schedule if external live feed omits upcoming dates
        if (mapped.upcoming.length === 0) {
          mapped.upcoming = classifySnapshotFixtures(now).upcoming;
        }
        cache = { data: mapped, expiresAt: now + env.cricketApiCacheMs };
        return mapped;
      }
      logger.warn('fixtures.external_api_empty_or_limited', { status: json?.status, reason: json?.reason });
    } catch (err) {
      logger.warn('fixtures.external_api_failed', { message: err.message });
    } finally {
      clearTimeout(timeout);
    }
  }

  const snapshot = classifySnapshotFixtures(now);
  // Short cache for snapshot classification so time transitions stay accurate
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

  // Try verified snapshot first if id matches our curated 2026-27 fixtures
  const snapshotAll = classifySnapshotFixtures(now, { includeDetails: true });
  const localMatch = [...snapshotAll.live, ...snapshotAll.upcoming, ...snapshotAll.completed].find(
    (fx) => fx.id === cleanId
  );

  // If CRICKET_API_KEY is configured and id looks like an external API match ID, fetch live scorecard
  if (env.cricketApiKey && !localMatch) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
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
          expiresAt: now + Math.min(env.cricketApiCacheMs, 300_000),
        });
        return parsed;
      }
      logger.warn('fixtures.scorecard_api_empty', { id: cleanId, reason: json?.reason });
    } catch (err) {
      logger.warn('fixtures.scorecard_api_failed', { id: cleanId, message: err.message });
    } finally {
      clearTimeout(timeout);
    }

    // Fall back to summary from cached list if scorecard endpoint is unavailable on free tier
    const list = await getCricketFixtures();
    const found = [...list.live, ...list.upcoming, ...list.completed].find((f) => f.id === cleanId);
    if (found) {
      return {
        ...found,
        source: list.source,
        snapshotDate: list.snapshotDate,
        fetchedAt: list.fetchedAt,
        details: found.details || { toss: null, sessionNote: found.statusNote || null, innings: [], highlights: [] },
      };
    }
    return null;
  }

  if (!localMatch) return null;

  const result = {
    ...localMatch,
    source: 'schedule-snapshot',
    snapshotDate: FIXTURE_SNAPSHOT_DATE,
    fetchedAt: new Date(now).toISOString(),
    details: localMatch.details || {
      toss: null,
      sessionNote: localMatch.statusNote || null,
      seriesNote: null,
      innings: [],
      highlights: [],
    },
  };
  detailCache.set(cleanId, { data: result, expiresAt: now + 60_000 });
  return result;
}
