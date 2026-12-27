import { FixturePrediction } from '../models/FixturePrediction.js';
import { AppError } from '../utils/errors.js';
import { wsHub } from '../ws/wsServer.js';
import { getCricketFixtureById } from './fixtureService.js';

function computeDistribution(rows = []) {
  const totals = { teamA: 0, teamB: 0, draw: 0, total: 0 };
  for (const row of rows) {
    const key = row._id;
    if (key in totals && key !== 'total') {
      totals[key] = row.count;
      totals.total += row.count;
    }
  }
  const pct = (n) => (totals.total > 0 ? Math.round((n / totals.total) * 100) : 0);
  return {
    totals,
    percentages: {
      teamA: pct(totals.teamA),
      teamB: pct(totals.teamB),
      draw: pct(totals.draw),
    },
  };
}

export async function getFixturePredictionSummary(fixtureId, userId = null) {
  const fixture = await getCricketFixtureById(fixtureId);
  if (!fixture) {
    throw new AppError(`Fixture '${fixtureId}' not found`, 404, 'FIXTURE_NOT_FOUND');
  }

  const [agg, mine] = await Promise.all([
    FixturePrediction.aggregate([
      { $match: { fixtureId } },
      { $group: { _id: '$pick', count: { $sum: 1 } } },
    ]),
    userId ? FixturePrediction.findOne({ fixtureId, userId }).lean() : null,
  ]);

  const { totals, percentages } = computeDistribution(agg);
  return {
    fixtureId,
    allowDraw: String(fixture.format || '').toUpperCase() === 'TEST',
    closed: fixture.status === 'completed',
    totals,
    percentages,
    myPick: mine ? mine.pick : null,
    myPickedAt: mine ? mine.createdAt : null,
  };
}

export async function submitFixturePrediction({ fixtureId, user, pick }) {
  const fixture = await getCricketFixtureById(fixtureId);
  if (!fixture) {
    throw new AppError(`Fixture '${fixtureId}' not found`, 404, 'FIXTURE_NOT_FOUND');
  }

  if (fixture.status === 'completed') {
    throw new AppError('Predictions are closed for completed matches.', 409, 'PREDICTION_CLOSED');
  }

  const cleanPick = String(pick || '').trim();
  const isTest = String(fixture.format || '').toUpperCase() === 'TEST';
  const validPicks = isTest ? ['teamA', 'teamB', 'draw'] : ['teamA', 'teamB'];
  if (!validPicks.includes(cleanPick)) {
    throw new AppError(
      `Invalid pick. Allowed values: ${validPicks.join(', ')}`,
      400,
      'INVALID_PICK'
    );
  }

  try {
    await FixturePrediction.create({
      userId: user._id,
      fixtureId,
      pick: cleanPick,
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError(
        'You have already locked your prediction for this match.',
        409,
        'DUPLICATE_FIXTURE_PREDICTION'
      );
    }
    throw err;
  }

  const summary = await getFixturePredictionSummary(fixtureId, user._id);

  wsHub.broadcastEvent(fixtureId, {
    type: 'fixture_prediction',
    fixtureId,
    totals: summary.totals,
    percentages: summary.percentages,
  });

  return summary;
}
