import { env } from '../config/env.js';
import { FIXTURE_SNAPSHOT_DATE, VERIFIED_FIXTURES_2026 } from '../config/fixtures.js';
import { logger } from '../utils/logger.js';

let cache = {
  expiresAt: 0,
  data: null,
};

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

function classifySnapshotFixtures(nowMs = Date.now()) {
  const live = [];
  const upcoming = [];
  const completed = [];

  for (const fx of VERIFIED_FIXTURES_2026) {
    const startMs = new Date(fx.startTime).getTime();
    const endMs = new Date(fx.endTime).getTime();
    let status = fx.status;
    if (nowMs > endMs) {
      status = 'completed';
    } else if (nowMs >= startMs && nowMs <= endMs) {
      status = 'live';
    } else {
      status = 'upcoming';
    }

    const item = { ...fx, status };
    if (status === 'live') live.push(item);
    else if (status === 'upcoming') upcoming.push(item);
    else completed.push(item);
  }

  upcoming.sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
  live.sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
  completed.sort((a, b) => new Date(b.startTime) - new Date(a.startTime));

  return {
    source: 'schedule-snapshot',
    snapshotDate: FIXTURE_SNAPSHOT_DATE,
    fetchedAt: new Date(nowMs).toISOString(),
    live,
    upcoming,
    completed,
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
      statusNote: m.status || '',
    };

    if (item.status === 'live') live.push(item);
    else if (item.status === 'upcoming') upcoming.push(item);
    else completed.push(item);
  }

  return {
    source: 'cricketdata-live',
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
