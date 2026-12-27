export const DEMO_TEAMS = {
  teamA: {
    name: 'India',
    shortName: 'IND',
    color: '#2563eb',
    batters: [
      'R. Sharma',
      'S. Gill',
      'V. Kohli',
      'S. Yadav',
      'R. Pant',
      'H. Pandya',
      'R. Jadeja',
      'A. Patel',
      'K. Yadav',
      'J. Bumrah',
      'M. Siraj',
    ],
    bowlers: ['J. Bumrah', 'M. Siraj', 'H. Pandya', 'A. Patel', 'K. Yadav', 'R. Jadeja'],
  },
  teamB: {
    name: 'Australia',
    shortName: 'AUS',
    color: '#eab308',
    batters: [
      'T. Head',
      'M. Marsh',
      'S. Smith',
      'G. Maxwell',
      'M. Stoinis',
      'T. David',
      'M. Wade',
      'P. Cummins',
      'M. Starc',
      'A. Zampa',
      'J. Hazlewood',
    ],
    bowlers: ['M. Starc', 'J. Hazlewood', 'P. Cummins', 'A. Zampa', 'G. Maxwell', 'M. Stoinis'],
  },
};

export const DEMO_VENUE = 'Wankhede Stadium, Mumbai';
export const DEMO_OVERS_PER_INNINGS = 20;
export const DEMO_MAX_WICKETS = 10;

/**
 * Only the dedicated `demo` match is simulated automatically.
 * Real in-progress international/BBL matches NEVER receive fake simulated balls.
 */
export const LIVE_SIMULATED_MATCHES = [
  {
    matchId: 'demo',
    title: `${DEMO_TEAMS.teamA.name} vs ${DEMO_TEAMS.teamB.name}`,
    venue: DEMO_VENUE,
    format: 'T20',
    oversPerInnings: DEMO_OVERS_PER_INNINGS,
    teams: DEMO_TEAMS,
  },
];

export function getLiveMatchConfig(matchId = 'demo') {
  return LIVE_SIMULATED_MATCHES.find((m) => m.matchId === matchId) || null;
}
