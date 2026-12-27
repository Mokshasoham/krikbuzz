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
 * All in-progress simulated live match rooms exposed under `/api/matches`, `/ws`,
 * `/live`, and `/match/:id` so fans can watch balls, animated umpire calls,
 * predictions, leaderboard, chat, and Ask the Match on every live match.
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
  {
    matchId: 'aus-nz-3rd-test-2026',
    title: 'Australia vs New Zealand',
    venue: 'Melbourne Cricket Ground (MCG), Melbourne',
    format: 'TEST',
    oversPerInnings: 20,
    teams: {
      teamA: {
        name: 'Australia',
        shortName: 'AUS',
        color: '#eab308',
        batters: [
          'T. Head',
          'J. Weatherald',
          'J. Clayton',
          'S. Smith',
          'C. Green',
          'J. Inglis',
          'A. Carey',
          'P. Cummins',
          'T. Murphy',
          'S. Boland',
          'J. Hazlewood',
        ],
        bowlers: ['P. Cummins', 'J. Hazlewood', 'S. Boland', 'T. Murphy', 'C. Green'],
      },
      teamB: {
        name: 'New Zealand',
        shortName: 'NZ',
        color: '#1f2937',
        batters: [
          'T. Latham',
          'D. Conway',
          'K. Williamson',
          'R. Ravindra',
          'D. Mitchell',
          'G. Phillips',
          'T. Blundell',
          'N. Smith',
          'M. Henry',
          'K. Jamieson',
          'M. Rae',
        ],
        bowlers: ['M. Henry', 'K. Jamieson', 'N. Smith', 'M. Rae', 'G. Phillips', 'R. Ravindra'],
      },
    },
  },
  {
    matchId: 'sa-eng-2nd-test-2026',
    title: 'South Africa vs England',
    venue: 'SuperSport Park, Centurion',
    format: 'TEST',
    oversPerInnings: 20,
    teams: {
      teamA: {
        name: 'South Africa',
        shortName: 'SA',
        color: '#166534',
        batters: [
          'A. Markram',
          'M. Ackerman',
          'D. Bedingham',
          'T. de Zorzi',
          'T. Bavuma',
          'R. Rickelton',
          'W. Mulder',
          'M. Jansen',
          'K. Rabada',
          'K. Maharaj',
          'D. Paterson',
        ],
        bowlers: ['K. Rabada', 'M. Jansen', 'W. Mulder', 'K. Maharaj', 'D. Paterson'],
      },
      teamB: {
        name: 'England',
        shortName: 'ENG',
        color: '#1d4ed8',
        batters: [
          'B. Duckett',
          'E. Gay',
          'J. Cox',
          'H. Brook',
          'J. Root',
          'B. Stokes',
          'D. Lawrence',
          'G. Atkinson',
          'O. Robinson',
          'J. Archer',
          'M. Potts',
        ],
        bowlers: ['O. Robinson', 'G. Atkinson', 'J. Archer', 'D. Lawrence', 'B. Stokes', 'M. Potts'],
      },
    },
  },
];

export function getLiveMatchConfig(matchId = 'demo') {
  return LIVE_SIMULATED_MATCHES.find((m) => m.matchId === matchId) || null;
}
