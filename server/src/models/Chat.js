import mongoose from 'mongoose';

const chatSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    userName: {
      type: String,
      required: true,
      trim: true,
    },
    userRole: {
      type: String,
      enum: ['fan', 'admin'],
      default: 'fan',
    },
    matchId: {
      type: String,
      required: true,
      trim: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    moderationProvider: {
      type: String,
      enum: ['gemini', 'local-fallback'],
      default: 'gemini',
    },
    reactions: {
      type: Map,
      of: [String],
      default: () => ({}),
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

chatSchema.index({ matchId: 1, createdAt: -1 });

export const Chat = mongoose.model('Chat', chatSchema);
