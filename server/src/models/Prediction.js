import mongoose from 'mongoose';
import { PREDICTION_BUCKETS } from '../utils/cricket.js';

const predictionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    matchId: {
      type: String,
      required: true,
      trim: true,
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
      max: 20,
    },
    bucket: {
      type: String,
      enum: PREDICTION_BUCKETS,
      required: true,
    },
    points: {
      type: Number,
      default: 0,
    },
    scored: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['pending', 'scored', 'void'],
      default: 'pending',
    },
    actualRuns: {
      type: Number,
      default: null,
    },
    actualBucket: {
      type: String,
      enum: [...PREDICTION_BUCKETS, null],
      default: null,
    },
    scoredAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Prevents duplicate predictions per user per match cycle, innings, and over
predictionSchema.index(
  { userId: 1, matchId: 1, cycle: 1, innings: 1, over: 1 },
  { unique: true }
);
predictionSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1, scored: 1 });
predictionSchema.index({ matchId: 1, scored: 1, userId: 1 });

export const Prediction = mongoose.model('Prediction', predictionSchema);
