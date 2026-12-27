import mongoose from 'mongoose';

const fixturePredictionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    fixtureId: {
      type: String,
      required: true,
      trim: true,
    },
    pick: {
      type: String,
      enum: ['teamA', 'teamB', 'draw'],
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// One locked match-winner pick per user per real fixture
fixturePredictionSchema.index({ userId: 1, fixtureId: 1 }, { unique: true });
fixturePredictionSchema.index({ fixtureId: 1, pick: 1 });

export const FixturePrediction = mongoose.model('FixturePrediction', fixturePredictionSchema);
