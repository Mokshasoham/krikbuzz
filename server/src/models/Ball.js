import mongoose from 'mongoose';

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      trim: true,
    },
    seq: {
      type: Number,
      required: true,
    },
    cycle: {
      type: Number,
      required: true,
      default: 1,
    },
    innings: {
      type: Number,
      enum: [1, 2],
      required: true,
    },
    over: {
      type: Number,
      required: true,
      min: 1,
    },
    ball: {
      type: Number,
      required: true,
      min: 1,
    },
    runs: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    extras: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    totalRuns: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    extraType: {
      type: String,
      enum: [null, 'wide', 'no-ball', 'bye', 'leg-bye'],
      default: null,
    },
    isLegal: {
      type: Boolean,
      default: true,
    },
    wicket: {
      type: Boolean,
      required: true,
      default: false,
    },
    wicketType: {
      type: String,
      enum: [null, 'bowled', 'caught', 'lbw', 'run-out', 'stumped'],
      default: null,
    },
    fieldEvent: {
      type: String,
      enum: [null, 'catch', 'catch_drop', 'in_the_air'],
      default: null,
    },
    batter: { type: String, required: true },
    nonStriker: { type: String, required: true },
    bowler: { type: String, required: true },
    dismissedPlayer: { type: String, default: null },
    commentary: { type: String, default: null },
    commentarySource: {
      type: String,
      enum: [null, 'gemini', 'grounded-fallback'],
      default: null,
    },
    commentaryStatus: {
      type: String,
      enum: ['pending', 'generated', 'failed'],
      default: 'pending',
    },
    scoreboard: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Guarantees unique monotonic sequences per match and fast `since` replay queries
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
// Fast aggregation for over totals and cycle scorecards
ballSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1 });

export const Ball = mongoose.model('Ball', ballSchema);
