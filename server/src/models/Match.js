import mongoose from 'mongoose';

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    shortName: { type: String, required: true },
    color: { type: String, default: '#10b981' },
    batters: [{ type: String }],
    bowlers: [{ type: String }],
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    title: { type: String, required: true },
    venue: { type: String, default: 'Wankhede Stadium, Mumbai' },
    format: { type: String, default: 'T20' },
    oversPerInnings: { type: Number, default: 20 },
    teams: {
      teamA: { type: teamSchema, required: true },
      teamB: { type: teamSchema, required: true },
    },
    status: {
      type: String,
      enum: ['upcoming', 'live', 'innings_break', 'completed'],
      default: 'live',
      required: true,
    },
    cycle: { type: Number, default: 1, min: 1 },
    innings: { type: Number, enum: [1, 2], default: 1, required: true },
    target: { type: Number, default: null },
    result: { type: String, default: null },
    lastSeq: { type: Number, default: 0 },
    state: {
      runs: { type: Number, default: 0 },
      wickets: { type: Number, default: 0 },
      extras: { type: Number, default: 0 },
      completedOvers: { type: Number, default: 0 },
      legalBallsInOver: { type: Number, default: 0 },
      strikerIdx: { type: Number, default: 0 },
      nonStrikerIdx: { type: Number, default: 1 },
      nextBatterIdx: { type: Number, default: 2 },
      bowlerIdx: { type: Number, default: 0 },
      lastBowlerIdx: { type: Number, default: -1 },
      innings1Runs: { type: Number, default: 0 },
      innings1Wickets: { type: Number, default: 0 },
      innings1Overs: { type: String, default: '0.0' },
      innings2Runs: { type: Number, default: 0 },
      innings2Wickets: { type: Number, default: 0 },
      innings2Overs: { type: String, default: '0.0' },
      paused: { type: Boolean, default: false },
      completedAt: { type: Date, default: null },
      pacingPhase: {
        type: String,
        enum: ['live', 'over_break', 'innings_break', 'match_completed', 'paused'],
        default: 'live',
      },
      nextBallAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const Match = mongoose.model('Match', matchSchema);
